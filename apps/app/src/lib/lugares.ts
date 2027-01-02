import { guardado } from './guardado';
/**
 * Destinos e lugares de qualquer cidade (banco do Voalar, coletados do OpenStreetMap pela
 * automação "Lugares"). O app só lê; a coleta é agendada e com limites.
 *
 * Nada aqui finge completude: a tabela `cobertura` diz o que já foi buscado em cada cidade,
 * quantos lugares vieram, de quando são os dados e se a busca bateu no limite (parcial).
 */
import { sinalNivel } from './nivel';
import { gruposDeCozinha, TERMOS_COZINHA, type Cozinha } from './comida';
import { faixaDoLugar, type Faixa } from './nivel';
import { supabase } from './supabase';
import { lugaresDeExperiencia, lugaresDeNoite } from './experiencias';
import { registrarLugares } from './catalogo';
import type { Categoria, Lugar, Periodo } from './planejador';
import { nomeLugar } from './nomeLugar';
import { emVoo } from './emVoo';

export interface Destino {
  id: string;
  nome: string;
  regiao: string | null;
  regiao_nome: string | null;
  pais: string;
  lat: number;
  lon: number;
  capital: boolean;
  raio_km: number;
  tipos: string[];
  peso: number;
}

export interface LugarBase {
  id: string;
  /** Em quantas Wikipédias o lugar tem artigo (D-036); nulo = ainda não medido ou sem Wikidata. */
  fama?: number | null;
  /** Por que é curioso (catacumba, cripta, ruínas…), quando a coleta marcou (D-038). */
  curioso?: string | null;
  /** Por que vale a pena: trecho do artigo da Wikipédia/Wikivoyage em português, com o link (29/12). */
  porque?: string | null;
  porque_url?: string | null;
  /** Opções de dieta informadas no mapa: vegetariano, vegano, so_vegetariano, so_vegano, sem_gluten (D-042). */
  dieta_opcoes?: string[] | null;
  /** Pesquisa (Fase 1): quão conhecido é, o que torna especial, história e melhor hora. */
  popularidade?: 'muito_conhecido' | 'regional' | 'pouco_divulgado' | 'descoberta_local' | null;
  destaque?: string | null;
  /** Selo da curadoria (D-151): motivo curto e a fonte pública que o comprova. */
  selo?: string | null;
  selo_fonte?: string | null;
  historia?: string | null;
  melhor_horario?: string | null;
  destino_id: string;
  /** Lugares do CNPJ: false = localizado só pela rua (o número não bateu). */
  local_preciso?: boolean | null;
  fonte: 'osm' | 'curadoria' | 'pesquisa' | 'cnpj';
  fonte_id: string;
  nome: string;
  categoria: CategoriaLugar;
  tipo: string;
  lat: number;
  lon: number;
  endereco: string | null;
  bairro: string | null;
  telefone: string | null;
  site: string | null;
  horario: string | null;
  /** 01/01/2027: origem do horário (vazio = OpenStreetMap), link e data da conferência. */
  horario_fonte?: string | null;
  horario_url?: string | null;
  horario_em?: string | null;
  horario_tipo?: 'visitacao' | 'funcionamento' | null;
  horario_nota?: string | null;
  cozinha: string | null;
  estrelas: number | null;
  preco_min_centavos: number | null;
  preco_max_centavos: number | null;
  /** Detalhe curto do preço (inteira, meia, o que inclui), mesma fonte e data do preço (D-195). */
  preco_detalhe?: string | null;
  /** Dias da semana com entrada grátis (0 = domingo). */
  gratis_dias?: number[] | null;
  /** Prato que serve várias pessoas, visto em vídeo (D-195): nome, preço do prato inteiro e quantas pessoas. */
  divide_item?: string | null;
  divide_centavos?: number | null;
  divide_pessoas?: number | null;
  /** Em que refeição o lugar se encaixa, visto em vídeo (cafe, almoco, lanche, jantar). */
  refeicoes?: string[] | null;
  preco_moeda: string | null;
  preco_fonte: string | null;
  /** 02/01/2027 (D-195): data do preço; com preco_fonte = 'vídeo', a fonte é video_url. Mais de 12 meses: não mostra. */
  preco_em?: string | null;
  /** Vídeo público mais curtido sobre o lugar (TikTok), data e curtidas: o "em alta nas redes". */
  video_url?: string | null;
  video_em?: string | null;
  redes_curtidas?: number | null;
  gratuito: boolean | null;
  foto: string | null;
  foto_pagina: string | null;
  /** Autor e licença (fotos do Flickr via Openverse, D-088). */
  foto_credito?: string | null;
  verificado: boolean;
  dados_de: string | null;
}

export interface Cobertura { categoria: CategoriaLugar; quantidade: number; limite_atingido: boolean; raio_km: number | null; fonte: string; dados_de: string | null; atualizado_em: string }

export type CategoriaLugar = 'restaurantes' | 'bares' | 'cafes' | 'hospedagem' | 'museus' | 'parques' | 'praias' | 'atracoes' | 'historico' | 'cultura' | 'compras' | 'mercados' | 'vida-noturna' | 'lazer' | 'transporte' | 'trabalho';

/** Nome, e como cada categoria entra no roteiro (null = não entra: hospedagem, transporte). */
export const CATEGORIAS_LUGAR: Record<CategoriaLugar, { nome: string; roteiro: { categoria: Categoria; tags: string[]; slots: Periodo[]; ingresso?: false } | null }> = {
  atracoes: { nome: 'Pontos turísticos', roteiro: { categoria: 'passeios', tags: ['photography', 'history_culture'], slots: ['morning', 'afternoon', 'evening'] } },
  praias: { nome: 'Praias', roteiro: { categoria: 'natureza', tags: ['nature_outdoors', 'photography', 'beach'], slots: ['morning', 'afternoon'] } },
  museus: { nome: 'Museus', roteiro: { categoria: 'cultura', tags: ['museums_art', 'history_culture'], slots: ['morning', 'afternoon'] } },
  historico: { nome: 'Centro histórico e monumentos', roteiro: { categoria: 'cultura', tags: ['history_culture', 'photography'], slots: ['morning', 'afternoon'] } },
  parques: { nome: 'Parques e natureza', roteiro: { categoria: 'natureza', tags: ['nature_outdoors'], slots: ['morning', 'afternoon'] } },
  restaurantes: { nome: 'Restaurantes', roteiro: { categoria: 'gastronomia', tags: ['food_drink'], slots: ['afternoon', 'evening'], ingresso: false } },
  cafes: { nome: 'Cafés e doces', roteiro: { categoria: 'cafes', tags: ['food_drink'], slots: ['morning', 'afternoon'], ingresso: false } },
  bares: { nome: 'Bares', roteiro: { categoria: 'bares', tags: ['nightlife', 'food_drink'], slots: ['evening', 'night'], ingresso: false } },
  mercados: { nome: 'Mercados e feiras', roteiro: { categoria: 'compras', tags: ['local_markets', 'food_drink'], slots: ['morning', 'afternoon'], ingresso: false } },
  compras: { nome: 'Compras', roteiro: { categoria: 'compras', tags: ['shopping'], slots: ['afternoon'], ingresso: false } },
  cultura: { nome: 'Teatros e espaços culturais', roteiro: { categoria: 'cultura', tags: ['museums_art'], slots: ['afternoon', 'evening'] } },
  'vida-noturna': { nome: 'Casas de shows e baladas', roteiro: { categoria: 'bares', tags: ['nightlife'], slots: ['night'], ingresso: false } },
  lazer: { nome: 'Lazer e diversão', roteiro: { categoria: 'entretenimento', tags: ['photography'], slots: ['morning', 'afternoon'] } },
  hospedagem: { nome: 'Hospedagem', roteiro: null },
  transporte: { nome: 'Transporte', roteiro: null },
  // Trabalho e networking (D-046): fora do roteiro automático; aparece para quem viaja a trabalho.
  trabalho: { nome: 'Trabalho e networking', roteiro: null },
};
export const ORDEM_CATEGORIAS = Object.keys(CATEGORIAS_LUGAR) as CategoriaLugar[];

const TIPO: Record<string, string> = {
  restaurant: 'Restaurante', fast_food: 'Lanchonete', food_court: 'Praça de alimentação', bar: 'Bar', pub: 'Pub', biergarten: 'Cervejaria ao ar livre', cafe: 'Café', ice_cream: 'Sorveteria',
  pastry: 'Confeitaria', confectionery: 'Doceria', chocolate: 'Chocolateria', hotel: 'Hotel', guest_house: 'Pousada', hostel: 'Hostel', apartment: 'Apartamento', chalet: 'Chalé', camp_site: 'Camping',
  museum: 'Museu', park: 'Parque', garden: 'Jardim', nature_reserve: 'Reserva natural', national_park: 'Parque nacional', beach: 'Praia', attraction: 'Atração', viewpoint: 'Mirante', bairro: 'Bairro',
  theatre: 'Teatro', arts_centre: 'Centro cultural', cinema: 'Cinema', gallery: 'Galeria', mall: 'Shopping', department_store: 'Loja de departamentos', gift: 'Presentes', craft: 'Artesanato', art: 'Arte',
  souvenir: 'Lembranças', marketplace: 'Mercado', farm: 'Produtos da roça', nightclub: 'Balada', events_venue: 'Casa de eventos', music_venue: 'Casa de shows', zoo: 'Zoológico', aquarium: 'Aquário',
  theme_park: 'Parque temático', artwork: 'Obra de arte', water_park: 'Parque aquático', marina: 'Marina', station: 'Estação', bus_station: 'Rodoviária', ferry_terminal: 'Terminal de barcos', aerodrome: 'Aeroporto',
  historic_monument: 'Monumento', historic_castle: 'Castelo', historic_fort: 'Forte', historic_ruins: 'Ruínas', historic_church: 'Igreja histórica', historic_building: 'Prédio histórico',
  historic_archaeological_site: 'Sítio arqueológico', historic_city_gate: 'Portão histórico', historic_manor: 'Solar', historic_monastery: 'Mosteiro', historic_palace: 'Palácio',
  place_of_worship: 'Igreja ou templo', fountain: 'Chafariz', library: 'Biblioteca', clock: 'Relógio histórico', yes: 'Lugar histórico', townhall: 'Prefeitura', monastery: 'Mosteiro',
  planetarium: 'Planetário', community_centre: 'Centro comunitário', social_centre: 'Centro comunitário', love_hotel: 'Motel', sambadrome: 'Sambódromo', conference_centre: 'Centro de convenções',
  public_building: 'Prédio público', coworking_space: 'Coworking', hackerspace: 'Hackerspace', makerspace: 'Makerspace', university: 'Universidade',
  office_company: 'Centro de inovação', office_research: 'Centro de pesquisa', office_association: 'Associação', office_coworking: 'Coworking', office_government: 'Centro de inovação', sports_centre: 'Centro esportivo', information: 'Informação turística', motel: 'Motel', memorial: 'Memorial', historic_memorial: 'Memorial',
};
/** Tipos que não são programa de viagem (vêm junto na coleta): ficam fora do app. */
export const TIPOS_FORA = ['school', 'college', 'university', 'clinic', 'hospital', 'parking', 'fire_station', 'drinking_water', 'bench', 'courthouse', 'social_facility', 'shelter', 'swingerclub', 'toilets'];
/** Nome do tipo em português; tipo desconhecido vira "Lugar" (nunca o código em inglês). */
export const nomeTipo = (t: string) => TIPO[t] ?? (t.startsWith('historic_') ? 'Lugar histórico' : t.startsWith('office_') ? 'Centro de inovação' : 'Lugar');

export const normalizar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

// ---------------------------------------------------------------- destinos
const cacheDestinos = new Map<string, Destino>();
const COLS_DEST = 'id, nome, regiao, regiao_nome, pais, lat, lon, capital, raio_km, tipos, peso';

export async function buscarDestinos(termo: string, limite = 8, tipo?: string): Promise<Destino[]> {
  const q = normalizar(termo);
  let consulta = supabase.from('destinos').select(COLS_DEST).order('peso', { ascending: false }).order('nome').limit(limite);
  if (q) consulta = consulta.ilike('busca', `${q}%`);
  if (tipo) consulta = consulta.contains('tipos', [tipo]);
  const { data } = await consulta;
  let lista = (data ?? []) as Destino[];
  // Começo do nome primeiro; se vier pouco, procura no meio do nome também.
  if (q && lista.length < limite) {
    const { data: meio } = await supabase.from('destinos').select(COLS_DEST).ilike('busca', `%${q}%`).order('peso', { ascending: false }).limit(limite);
    lista = [...lista, ...((meio ?? []) as Destino[]).filter((d) => !lista.some((x) => x.id === d.id))].slice(0, limite);
  }
  for (const d of lista) cacheDestinos.set(d.id, d);
  return lista;
}

export function destinoPorId(id: string): Promise<Destino | null> {
  return emVoo(`destino:${id}`, () => buscarDestinoPorId(id));
}

async function buscarDestinoPorId(id: string): Promise<Destino | null> {
  if (cacheDestinos.has(id)) return cacheDestinos.get(id)!;
  const { data } = await supabase.from('destinos').select(COLS_DEST).eq('id', id).maybeSingle();
  if (data) cacheDestinos.set(id, data as Destino);
  return (data as Destino | null) ?? null;
}

/** Destino pelo nome (ex.: viagens antigas que só guardavam "Paris"). */
export async function destinoPorNome(nome: string, regiao?: string | null): Promise<Destino | null> {
  let q = supabase.from('destinos').select(COLS_DEST).eq('busca', normalizar(nome)).order('peso', { ascending: false }).limit(1);
  if (regiao) q = q.eq('regiao', regiao);
  const { data } = await q;
  const d = (data?.[0] as Destino | undefined) ?? null;
  if (d) cacheDestinos.set(d.id, d);
  return d;
}

export const rotuloDestino = (d: Pick<Destino, 'nome' | 'regiao' | 'pais'>) => (d.pais === 'BR' ? `${d.nome} — ${d.regiao}` : `${d.nome}, ${NOME_PAIS[d.pais] ?? d.pais}`);
export const NOME_PAIS: Record<string, string> = { BR: 'Brasil', FR: 'França', PT: 'Portugal', ES: 'Espanha', IT: 'Itália', GB: 'Reino Unido', US: 'Estados Unidos', AR: 'Argentina', CL: 'Chile', UY: 'Uruguai' };
export const NOME_TIPO_DESTINO: Record<string, string> = { praia: 'Praia', historica: 'Histórica', natureza: 'Natureza', gastronomia: 'Gastronomia', cultural: 'Cultural', rural: 'Rural', aventura: 'Aventura', entretenimento: 'Diversão' };

// ---------------------------------------------------------------- lugares
/** D-195: preço com data só vale por 12 meses (preço sem data, de antes, continua valendo). */
export function precoVigente(b: Pick<LugarBase, 'preco_min_centavos' | 'preco_em'>, hoje = new Date()): boolean {
  if (b.preco_min_centavos == null) return false;
  if (!b.preco_em) return true;
  const limite = new Date(hoje); limite.setFullYear(limite.getFullYear() - 1);
  return new Date(b.preco_em + 'T12:00:00') >= limite;
}
const DIAS_PLURAL = ['aos domingos', 'às segundas', 'às terças', 'às quartas', 'às quintas', 'às sextas', 'aos sábados'];
/** "Grátis às quartas" / "Grátis às terças e aos domingos" (D-195). */
export function gratisNosDias(dias: number[] | null | undefined): string | null {
  const d = [...new Set((dias ?? []).filter((x) => x >= 0 && x <= 6))].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  if (!d.length) return null;
  if (d.length === 7) return 'Grátis todos os dias';
  const t = d.map((x) => DIAS_PLURAL[x]);
  return `Grátis ${t.length === 1 ? t[0] : `${t.slice(0, -1).join(', ')} e ${t[t.length - 1]}`}`;
}
/** Detalhe e dia grátis valem enquanto o preço vale (12 meses da data). */
export function detalheVigente(b: Pick<LugarBase, 'preco_em'>, hoje = new Date()): boolean {
  return precoVigente({ preco_min_centavos: 0, preco_em: b.preco_em }, hoje);
}
const NOME_REFEICAO: Record<string, string> = { cafe: 'Café da manhã', almoco: 'Almoço', lanche: 'Lanche', jantar: 'Jantar' };
/** "Almoço e jantar" a partir de ['almoco','jantar'], na ordem do dia (D-195). */
export function refeicoesTexto(r: string[] | null | undefined): string | null {
  const l = ['cafe', 'almoco', 'lanche', 'jantar'].filter((x) => r?.includes(x)).map((x, i) => (i ? NOME_REFEICAO[x]!.toLowerCase() : NOME_REFEICAO[x]!));
  if (!l.length) return null;
  return l.length === 1 ? l[0]! : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`;
}
/** "out/2026" a partir de "2026-10-03". */
export function mesAno(data: string): string {
  const [a, m] = data.split('-');
  return `${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][Number(m) - 1] ?? m}/${a}`;
}
/** Id do vídeo do TikTok no link público (só aceita o formato gravado pela pesquisa). */
export function idVideoTiktok(url: string | null | undefined): string | null {
  return url?.match(/^https:\/\/www\.tiktok\.com\/@[A-Za-z0-9._-]+\/video\/(\d{8,25})$/)?.[1] ?? null;
}
/** A partir de quantas curtidas o lugar ganha o selo "Em alta nas redes". */
export const CURTIDAS_EM_ALTA = 1000;
const COLS = 'id, destino_id, fonte, fonte_id, nome, categoria, tipo, relevancia, lat, lon, endereco, bairro, telefone, site, horario, horario_fonte, horario_url, horario_em, horario_tipo, horario_nota, cozinha, estrelas, preco_min_centavos, preco_max_centavos, preco_moeda, preco_fonte, preco_em, preco_detalhe, gratis_dias, divide_item, divide_centavos, divide_pessoas, refeicoes, video_url, video_em, redes_curtidas, gratuito, foto, foto_pagina, foto_credito, verificado, dados_de, fama, curioso, dieta_opcoes, popularidade, destaque, historia, melhor_horario, local_preciso, selo, selo_fonte, porque, porque_url';
const bases = new Map<string, LugarBase>();
export const basePorId = (id: string) => bases.get(id) ?? null;

export interface Filtros {
  destino: string;
  categoria?: CategoriaLugar | null;
  termo?: string;
  precoMin?: number | null;
  precoMax?: number | null;
  soGratis?: boolean;
  pagina?: number;
  porPagina?: number;
  /** D-084: tipos de cozinha, opções de dieta informadas, faixa (especial / em conta) e só bem avaliados (4+). */
  cozinhas?: Cozinha[];
  dieta?: ('vegetariano' | 'vegano' | 'sem_gluten')[];
  faixa?: Faixa | null;
  bemAvaliados?: boolean;
  /** Só os que a pesquisa marcou como pouco divulgados ou descoberta local. */
  escondidos?: boolean;
}

/** Lugares com nota média 4+ (das avaliações de quem foi). */
async function bemAvaliados(destino: string): Promise<Map<string, { media: number; quantidade: number }>> {
  // A média já vem pronta da visão v_notas_lugares (antes o app baixava todas as avaliações).
  const { data } = await supabase.from('v_notas_lugares').select('place_id, media, quantidade').eq('destino_id', destino).limit(2000);
  return new Map(((data ?? []) as { place_id: string; media: number; quantidade: number }[]).map((a) => [a.place_id, { media: Number(a.media), quantidade: a.quantidade }]));
}

export async function buscarLugares(f: Filtros): Promise<{ lugares: LugarBase[]; total: number }> {
  const porPagina = f.porPagina ?? 30;
  const pagina = f.pagina ?? 0;
  let q = supabase.from('lugares').select(COLS, { count: 'exact' }).eq('destino_id', f.destino);
  if (f.categoria) q = q.eq('categoria', f.categoria);
  // 29/12: aeroporto e rodoviária não são passeio; no "Tudo" só aparecem se a pessoa buscar pelo nome.
  else if (!f.termo?.trim()) q = q.neq('categoria', 'transporte');
  q = q.not('tipo', 'in', `(${TIPOS_FORA.join(',')})`);
  if (f.termo?.trim()) q = q.ilike('busca', `%${normalizar(f.termo)}%`);
  if (f.soGratis) q = q.eq('gratuito', true);
  if (f.precoMin != null) q = q.gte('preco_max_centavos', f.precoMin);
  if (f.precoMax != null) q = q.lte('preco_min_centavos', f.precoMax);
  const termos = [...new Set((f.cozinhas ?? []).flatMap((c) => TERMOS_COZINHA[c] ?? []))];
  if (termos.length) q = q.or(termos.map((t) => `cozinha.ilike.%${t.replace(/[,()%]/g, '')}%`).join(','));
  if (f.escondidos) q = q.in('popularidade', ['pouco_divulgado', 'descoberta_local']);
  if (f.dieta?.length) q = q.overlaps('dieta_opcoes', f.dieta.flatMap((d) => (d === 'sem_gluten' ? ['sem_gluten'] : [d, `so_${d}`])));
  let notas: Map<string, { media: number; quantidade: number }> | null = null;
  if (f.bemAvaliados) {
    notas = await bemAvaliados(f.destino);
    const ids = [...notas].filter(([, x]) => x.media >= 4).map(([id]) => id);
    if (!ids.length) return { lugares: [], total: 0 };
    q = q.in('id', ids.slice(0, 300));
  }
  // Faixa: pré-filtro no banco (sem misturar com o filtro de cozinha) e a regra exata aqui (D-084).
  if (f.faixa === 'especial' && !termos.length) q = q.or('fama.not.is.null,curioso.not.is.null,estrelas.gte.4');
  if (f.faixa === 'em-conta' && !termos.length) q = q.or('tipo.in.(fast_food,food_court,cafe,ice_cream,bakery,pastry),preco_max_centavos.lte.5000,cozinha.ilike.%regional%,cozinha.ilike.%brasileir%,cozinha.ilike.%sandu%,cozinha.ilike.%pastel%,cozinha.ilike.%lanche%,cozinha.ilike.%tapioca%,cozinha.ilike.%aça%,cozinha.ilike.%cuscuz%,cozinha.ilike.%frango%,cozinha.ilike.%hot dog%');
  // Primeiro os mais documentados (foto, Wikidata, cozinha, horário); redes e fast-food depois.
  const { data, count } = await q.order('relevancia', { ascending: false }).order('nome').range(pagina * porPagina, pagina * porPagina + porPagina - 1);
  let lugares = (data ?? []) as LugarBase[];
  if (f.faixa) lugares = lugares.filter((b) => faixaDoLugar(b, notas?.get(b.id)) === f.faixa);
  guardar(lugares);
  return { lugares, total: f.faixa ? lugares.length : count ?? lugares.length };
}

/** Item do feed: um lugar da base, com ou sem foto. */
export type ItemFeed = LugarBase & { relevancia?: number };

const FEED_POR_PAGINA = 12;
/** Muda a cada abertura do app: o mural começa de um ponto diferente e as cidades vêm em outra ordem. */
const GIRO = Math.floor(Math.random() * 1_000_000);
function embaralhar<T>(lista: T[], semente: number): T[] {
  const l = [...lista]; let x = semente || 1;
  for (let i = l.length - 1; i > 0; i--) { x = (x * 1103515245 + 12345) % 2147483648; const j = x % (i + 1); [l[i], l[j]] = [l[j]!, l[i]!]; }
  return l;
}
/**
 * Feed do Descobrir: primeiro os lugares com foto (Wikimedia Commons), dos mais conhecidos aos
 * menos; quando acabam, os sem foto mais relevantes (aparecem como cartão de texto, sem foto
 * inventada). Transporte e o que não é programa de viagem ficam de fora.
 */
export async function feedLugares(destino: string, pagina: number, categoria?: CategoriaLugar | null): Promise<{ itens: ItemFeed[]; fim: boolean }> {
  const base = (contar = false) => {
    let q = (contar ? supabase.from('lugares').select('id', { count: 'exact', head: true }) : supabase.from('lugares').select(COLS)).eq('destino_id', destino).neq('categoria', 'transporte').gte('relevancia', 0)
      // Trabalho e networking só no selo próprio (não entra no "Para você" de quem viaja a lazer).
      .neq('categoria', categoria === 'trabalho' ? '__nenhuma__' : 'trabalho')
      .not('tipo', 'in', `(${[...TIPOS_FORA, 'fast_food', 'food_court', 'department_store'].join(',')})`);
    if (categoria) q = q.eq('categoria', categoria);
    return q;
  };
  const { count } = await base(true).not('foto', 'is', null);
  const comFoto = count ?? 0;
  const de = pagina * FEED_POR_PAGINA;
  const ate = de + FEED_POR_PAGINA - 1;
  let itens: ItemFeed[] = [];
  if (de < comFoto) {
    // Os 12 mais conhecidos ficam no topo, misturados; o resto começa de um ponto que muda a cada abertura.
    const fixo = Math.min(12, comFoto);
    const resto = comFoto - fixo;
    const ordem = () => base().not('foto', 'is', null).order('fama', { ascending: false, nullsFirst: false }).order('relevancia', { ascending: false }).order('id');
    if (pagina === 0) {
      itens = embaralhar(((await ordem().range(0, fixo - 1)).data ?? []) as ItemFeed[], GIRO);
    } else if (resto > 0) {
      const ini = fixo + ((de - fixo + (GIRO % resto)) % resto);
      const fimFaixa = Math.min(ini + FEED_POR_PAGINA - 1, comFoto - 1);
      itens = ((await ordem().range(ini, fimFaixa)).data ?? []) as ItemFeed[];
      const falta = FEED_POR_PAGINA - itens.length;
      if (falta > 0 && de + itens.length < comFoto) itens = [...itens, ...(((await ordem().range(fixo, fixo + falta - 1)).data ?? []) as ItemFeed[])];
      itens = embaralhar(itens, GIRO + pagina);
    }
  }
  if (itens.length < FEED_POR_PAGINA) {
    const inicio = Math.max(0, de - comFoto);
    const { data } = await base().is('foto', null).gte('relevancia', 2).order('relevancia', { ascending: false }).order('id').range(inicio, inicio + (FEED_POR_PAGINA - itens.length) - 1);
    itens = [...itens, ...((data ?? []) as ItemFeed[])];
  }
  guardar(itens);
  return { itens, fim: itens.length < FEED_POR_PAGINA };
}

/** Uma foto por categoria, para os "destaques" redondos no topo do feed. */
export async function capasPorCategoria(destino: string): Promise<Map<CategoriaLugar, LugarBase>> {
  const cats = ORDEM_CATEGORIAS.filter((c) => c !== 'transporte' && c !== 'trabalho');
  const res = await Promise.all(cats.map((c) => supabase.from('lugares').select(COLS).eq('destino_id', destino).eq('categoria', c).not('foto', 'is', null).order('relevancia', { ascending: false }).limit(1)));
  const mapa = new Map<CategoriaLugar, LugarBase>();
  res.forEach((r, i) => { const l = (r.data ?? [])[0] as LugarBase | undefined; if (l) mapa.set(cats[i]!, l); });
  guardar([...mapa.values()]);
  return mapa;
}

export async function cobertura(destino: string): Promise<Cobertura[]> {
  const { data } = await supabase.from('cobertura').select('categoria, quantidade, limite_atingido, raio_km, fonte, dados_de, atualizado_em').eq('destino_id', destino);
  return (data ?? []) as Cobertura[];
}

export async function pedirCidade(destino: string): Promise<boolean> {
  const { error } = await supabase.rpc('pedir_cidade', { d: destino });
  return !error;
}

/** Lugares por id (de viagens e salvos), registrando no catálogo para o resto do app. */
/** Repõe lugares guardados (viagem sem internet, D-067). */
export function reporLugares(lista: LugarBase[]) { guardar(lista); }

/** Ids de lugares que moram na tabela `lugares` (o resto é curadoria embutida no app ou item livre).
 *  29/12: faltava `wd-` (Wikidata, 4 mil lugares famosos): a página do lugar voltava para o Descobrir
 *  e o lugar sumia de viagens e salvos. */
export const ID_DA_BASE = /^(osm|wd|pesq|cnpj|usr|cur)-/;

export async function lugaresPorIds(ids: string[]): Promise<LugarBase[]> {
  const faltam = [...new Set(ids)].filter((id) => ID_DA_BASE.test(id) && !bases.has(id));
  for (let i = 0; i < faltam.length; i += 100) {
    // Inclui inativos: um lugar que saiu da fonte continua aparecendo na viagem de quem o escolheu.
    const { data } = await supabase.from('lugares').select(COLS).in('id', faltam.slice(i, i + 100));
    guardar((data ?? []) as LugarBase[]);
  }
  return ids.map((id) => bases.get(id)).filter((x): x is LugarBase => Boolean(x));
}

/** Candidatos para montar um roteiro automático: os mais documentados de cada categoria. */
export function candidatosRoteiro(destino: string, nivel?: 'economico' | 'intermediario' | 'conforto', cozinhas: Cozinha[] = [], diferente = false): Promise<Lugar[]> {
  // 29/12 (desempenho): o Descobrir pedia a mesma lista 2 vezes seguidas (efeito refeito ao chegar preferências).
  return emVoo(`candidatos:${destino}:${nivel ?? ''}:${cozinhas.join(',')}:${diferente}`, () => buscarCandidatos(destino, nivel, cozinhas, diferente));
}

async function buscarCandidatos(destino: string, nivel: 'economico' | 'intermediario' | 'conforto' | undefined, cozinhas: Cozinha[], diferente: boolean): Promise<Lugar[]> {
  const cats = ORDEM_CATEGORIAS.filter((c) => CATEGORIAS_LUGAR[c].roteiro);
  const consultas = cats.map((c) => supabase.from('lugares').select(COLS).eq('destino_id', destino).eq('categoria', c).gte('relevancia', 0).not('tipo', 'in', `(${TIPOS_FORA.join(',')})`).order('fama', { ascending: false, nullsFirst: false }).order('relevancia', { ascending: false }).limit(c === 'restaurantes' || c === 'atracoes' ? 40 : 20));
  // Viagem de nível conforto: traz também restaurantes de cozinha especial e programas pagos
  // (parque temático, marina, zoológico…) que podem não estar entre os mais documentados.
  if (nivel === 'conforto') {
    consultas.push(supabase.from('lugares').select(COLS).eq('destino_id', destino).eq('categoria', 'restaurantes').eq('tipo', 'restaurant')
      .or('cozinha.ilike.%frances%,cozinha.ilike.%french%,cozinha.ilike.%japon%,cozinha.ilike.%sushi%,cozinha.ilike.%churrascaria%,cozinha.ilike.%frutos do mar%,cozinha.ilike.%italian%,cozinha.ilike.%portugu%,cozinha.ilike.%mediterranean%,cozinha.ilike.%peru%,cozinha.ilike.%fine dining%')
      .not('site', 'is', null).gte('relevancia', 0).order('relevancia', { ascending: false }).limit(30));
    consultas.push(supabase.from('lugares').select(COLS).eq('destino_id', destino).in('tipo', ['theme_park', 'water_park', 'marina', 'zoo', 'aquarium']).not('fama', 'is', null).gte('relevancia', 0).order('fama', { ascending: false }).limit(15));
  }
  // Fugir do comum (D-078): os lugares curiosos e os mais reconhecidos da cidade entram na disputa.
  if (diferente || nivel === 'conforto' || nivel === 'intermediario') {
    consultas.push(supabase.from('lugares').select(COLS).eq('destino_id', destino).not('curioso', 'is', null).not('tipo', 'in', `(${TIPOS_FORA.join(',')})`).order('fama', { ascending: false, nullsFirst: false }).limit(20));
  }
  // Comida da pessoa (D-041): restaurantes das cozinhas que ela adora ou que a dieta favorece,
  // mesmo que não estejam entre os mais conhecidos da cidade.
  const termos = [...new Set(cozinhas.flatMap((c) => TERMOS_COZINHA[c] ?? []))];
  if (termos.length) {
    consultas.push(supabase.from('lugares').select(COLS).eq('destino_id', destino).in('categoria', ['restaurantes', 'cafes'])
      .or(termos.map((t) => `cozinha.ilike.%${t.replace(/[,()%]/g, '')}%`).join(',')).not('tipo', 'in', '(fast_food,food_court)')
      .gte('relevancia', 0).order('relevancia', { ascending: false }).limit(25));
  }
  // Quem não come carne: também os lugares que informam opção vegetariana/vegana no mapa (D-042).
  if (cozinhas.includes('vegetariana')) {
    consultas.push(supabase.from('lugares').select(COLS).eq('destino_id', destino).in('categoria', ['restaurantes', 'cafes'])
      .overlaps('dieta_opcoes', ['vegetariano', 'vegano', 'so_vegetariano', 'so_vegano']).gte('relevancia', 0).order('relevancia', { ascending: false }).limit(25));
  }
  // Experiências pesquisadas (D-080): os lugares delas entram na disputa e ganham preferência no roteiro.
  const exp = await lugaresDeExperiencia(destino).catch(() => new Set<string>());
  const noite = await lugaresDeNoite(destino).catch(() => new Set<string>());
  if (exp.size) consultas.push(supabase.from('lugares').select(COLS).in('id', [...exp]));
  const res = await Promise.all(consultas);
  const vistos = new Set<string>();
  const todos = res.flatMap((r) => (r.data ?? []) as LugarBase[]).filter((b) => (vistos.has(b.id) ? false : (vistos.add(b.id), true)));
  guardar(todos);
  // Sem categoria de roteiro (cinema, teatro, balada, rede): fica no Descobrir, fora do roteiro automático.
  return todos.filter((b) => !FORA_DO_ROTEIRO.has(b.tipo)).map(paraLugar).filter((l) => l !== null).map((l) => (exp.has(l!.id) ? { ...l!, experiencia: true, ...(noite.has(l!.id) ? { soNoite: true } : {}) } : l)) as Lugar[];
}

/**
 * Lugares das cidades vizinhas (até 30 km do centro), para quem topa ir além (28/12, fundadora). Entram no baralho,
 * onde a pessoa escolhe; o roteiro automático continua só na cidade. Genérico, por coordenada (ex.: Barra dos
 * Coqueiros para Aracaju, Olinda para Recife). Traz comida e noite com curadoria (selo ou destaque) e passeios com
 * foto, dos mais conhecidos. Devolve id do lugar → nome da cidade vizinha.
 */
export const RAIO_VIZINHAS_KM = 30;
export async function lugaresPerto(destino: string): Promise<Map<string, string>> {
  const { data: d } = await supabase.from('destinos').select('lat, lon').eq('id', destino).maybeSingle();
  const c = d as { lat: number | null; lon: number | null } | null;
  if (c?.lat == null || c.lon == null) return new Map();
  const g = RAIO_VIZINHAS_KM / 100;
  const { data: viz } = await supabase.from('destinos').select('id, nome, lat, lon').neq('id', destino)
    .gte('lat', c.lat - g).lte('lat', c.lat + g).gte('lon', c.lon - g).lte('lon', c.lon + g).limit(40);
  const perto = ((viz ?? []) as { id: string; nome: string; lat: number; lon: number }[])
    .filter((v) => Math.hypot((v.lat - c.lat!) * 111, (v.lon - c.lon!) * 111 * Math.cos((c.lat! * Math.PI) / 180)) <= RAIO_VIZINHAS_KM);
  if (!perto.length) return new Map();
  const nomes = new Map(perto.map((v) => [v.id, v.nome]));
  const ids = [...nomes.keys()];
  const [comida, passeios] = await Promise.all([
    supabase.from('lugares').select(COLS).in('destino_id', ids).eq('ativo', true)
      .in('categoria', ['restaurantes', 'bares', 'cafes', 'vida-noturna']).or('selo.not.is.null,destaque.not.is.null').limit(60),
    supabase.from('lugares').select(COLS).in('destino_id', ids).eq('ativo', true).not('foto', 'is', null)
      .not('categoria', 'in', '(hospedagem,transporte,trabalho)').not('tipo', 'in', `(${TIPOS_FORA.join(',')})`)
      .order('fama', { ascending: false, nullsFirst: false }).order('relevancia', { ascending: false }).limit(40),
  ]);
  const lista = [...(comida.data ?? []), ...(passeios.data ?? [])] as LugarBase[];
  guardar(lista);
  return new Map(lista.map((b) => [b.id, nomes.get(b.destino_id) ?? '']));
}

/** Busca por nome um lugar da cidade (restaurante, ponto turístico, hotel...), para registrar onde a pessoa foi (D-061). */
export async function procurarNaCidade(destino: string, termo: string): Promise<LugarBase[]> {
  const t = termo.trim().replace(/[,()%]/g, '');
  if (t.length < 2) return [];
  const { data } = await supabase.from('lugares').select(COLS).eq('destino_id', destino).eq('ativo', true).or(`nome.ilike.%${t}%,bairro.ilike.%${t}%`)
    .not('categoria', 'in', '(transporte)').order('relevancia', { ascending: false }).limit(12);
  const lista = (data ?? []) as LugarBase[];
  guardar(lista);
  return lista;
}

function guardar(lista: LugarBase[]) {
  for (const l of lista) bases.set(l.id, l);
  registrarLugares(lista.map(paraLugar).filter((l) => l !== null) as Lugar[]);
}

/** Converte um lugar da base no formato do planejador (roteiro, mapa, orçamento). */
/** Tipos que não entram no roteiro automático: dependem de ingresso para um show/sessão ou são redes. */
// 26/12: casa de show e balada entram (só no horário da noite, ver planejador.serve): sem elas o roteiro não tinha noite.
const FORA_DO_ROTEIRO = new Set(['bairro', 'cinema', 'theatre', 'events_venue', 'fast_food', 'food_court', 'department_store']);

/** Estátuas, bustos, placas, chafarizes, relógios: ficam no Descobrir e perdem força no roteiro. */
const PONTOS_MENORES = new Set(['historic_monument', 'historic_memorial', 'memorial', 'artwork', 'fountain', 'clock', 'historic_city_gate']);

export function paraLugar(b: LugarBase & { relevancia?: number }): (Lugar & { destino: string; ingresso?: boolean; foto?: string | null; base: true; destaque: boolean }) | null {
  const r = FORA_DO_ROTEIRO.has(b.tipo) ? null : CATEGORIAS_LUGAR[b.categoria]?.roteiro;
  const descricao = [nomeTipo(b.tipo), b.cozinha].filter(Boolean).join(' · ');
  return {
    id: b.id, nome: nomeLugar(b.nome), descricao, categoria: r?.categoria ?? 'passeios', area: b.bairro ?? '',
    tags: r?.tags ?? [], slots: r?.slots ?? ['afternoon'], energia: 1, caminhada: 'low',
    // custo: 0 só quando a fonte diz que é grátis; 1 = "não sabemos" (nunca exibido como preço).
    custo: b.gratuito ? 0 : 1, local: false, lotado: false, lat: b.lat, lon: b.lon,
    endereco: b.endereco, horario: b.horario, horarioOrigem: origemDoHorario(b), gratisDias: detalheVigente(b) ? b.gratis_dias ?? null : null, precoVideo: precoVigente(b) && b.preco_min_centavos != null ? { min: b.preco_min_centavos, max: b.preco_max_centavos ?? null, moeda: b.preco_moeda ?? 'BRL' } : null, refeicoes: b.refeicoes?.length ? b.refeicoes as import('./planejador').Refeicao[] : undefined, site: b.site, osm: b.fonte === 'osm' ? `https://www.openstreetmap.org/${b.fonte_id}` : undefined,
    destino: b.destino_id, ...(r?.ingresso === false ? { ingresso: false } : {}), foto: b.foto, base: true,
    // Lugar bem documentado (foto/Wikidata/horário): tende a ser um dos mais conhecidos.
    destaque: (b.relevancia ?? 0) >= 3 || (b.fama ?? 0) >= 3,
    fama: b.fama ?? 0,
    cozinhas: gruposDeCozinha(b.cozinha),
    opcoesDieta: b.dieta_opcoes ?? [],
    pais: b.destino_id.slice(0, 2),
    nivel: sinalNivel(b),
    curioso: b.curioso ?? null,
    ...(PONTOS_MENORES.has(b.tipo) ? { menor: true } : {}),
  };
}

export type ResultadoBusca = { tipo: 'cidade' | 'lugar'; id: string; nome: string; detalhe: string | null; destino_id: string; categoria: string | null; foto: string | null };
/** Busca do Descobrir (31/12): cidades e lugares juntos, sem acento e tolerante a erro de digitação (busca_geral). */
export async function buscaGeral(termo: string, limite = 8): Promise<ResultadoBusca[]> {
  // Banco frio (57014): a nova tentativa fica no fetch das leituras (lib/supabase.ts), para todas as consultas.
  const { data, error } = await supabase.rpc('busca_geral', { termo, limite });
  if (error) throw error;
  return (data ?? []) as ResultadoBusca[];
}

/** Cidades com mais lugares fotografados (para o Descobrir sem cidade escolhida, D-036). */
export async function cidadesEmDestaque(n = 16): Promise<{ destino_id: string; nome: string; pais: string }[]> {
  return guardado(`cidades-destaque-${n}`, 12 * 3600e3, async () => {
    const { data, error } = await supabase.rpc('cidades_em_destaque', { n });
    if (error) throw error;
    return (data ?? []) as { destino_id: string; nome: string; pais: string }[];
  });
}

/** Mural de várias cidades, intercaladas, só com foto, os mais reconhecidos primeiro. */
export async function muralGeral(ids: string[], pagina: number, categoria?: CategoriaLugar | null): Promise<{ itens: ItemFeed[]; fim: boolean }> {
  const { data } = await supabase.rpc('mural_geral', { ids: embaralhar(ids.slice(0, 40), GIRO), cat: categoria ?? null, pagina, por_pagina: 12 });
  const itens = embaralhar((data ?? []) as ItemFeed[], GIRO + pagina);
  guardar(itens);
  return { itens, fim: itens.length < 12 };
}

/** D-195: o que está em alta nas redes na cidade (curtidas do vídeo público mais curtido de cada lugar). */
export async function lugaresEmAlta(destino: string, pagina: number, porPagina = 12): Promise<{ itens: ItemFeed[]; fim: boolean }> {
  const { data } = await supabase.from('lugares').select(COLS).eq('destino_id', destino).not('redes_curtidas', 'is', null)
    .eq('ativo', true).is('duplicado_de', null).order('redes_curtidas', { ascending: false }).range(pagina * porPagina, pagina * porPagina + porPagina - 1);
  const itens = (data ?? []) as ItemFeed[];
  guardar(itens);
  return { itens, fim: itens.length < porPagina };
}
const comEmAlta = new Map<string, Promise<boolean>>();
/** A cidade já tem algum lugar com o dado das redes? (uma consulta por cidade, guardada) */
export function temEmAlta(destino: string): Promise<boolean> {
  let p = comEmAlta.get(destino);
  if (!p) {
    p = Promise.resolve(supabase.from('lugares').select('id').eq('destino_id', destino).not('redes_curtidas', 'is', null).limit(1))
      .then(({ data }) => !!data?.length, () => false);
    comEmAlta.set(destino, p);
  }
  return p;
}

/** Lugares curiosos (catacumbas, criptas, ruínas, grutas…), de algumas cidades ou de todas (D-038). */
export async function lugaresCuriosos(ids: string[] | null, pagina: number, porPagina = 12): Promise<{ itens: ItemFeed[]; fim: boolean }> {
  const { data } = await supabase.rpc('lugares_curiosos', { ids, pagina, por_pagina: porPagina });
  const vistos = new Set<string>();
  const itens = ((data ?? []) as ItemFeed[]).filter((l) => (vistos.has(l.nome.toLowerCase()) ? false : (vistos.add(l.nome.toLowerCase()), true)));
  guardar(itens);
  return { itens, fim: (data ?? []).length < porPagina };
}

/** Nome das cidades (para mostrar onde fica cada lugar). */
export async function nomesDestinos(ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const { data } = await supabase.from('destinos').select('id, nome').in('id', [...new Set(ids)].slice(0, 100));
  return new Map((data ?? []).map((d) => [d.id as string, d.nome as string]));
}

/** Explorar cidades do Brasil por estado e por tipo (praia, natureza, histórica…) (D-084). */
export const TIPOS_CIDADE: Record<string, string> = { praia: 'Praia', natureza: 'Natureza', historica: 'Histórica', cultural: 'Cultural', gastronomia: 'Gastronomia', aventura: 'Aventura', rural: 'Campo', entretenimento: 'Diversão' };
export const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];
export async function explorarCidades(f: { uf?: string | null; tipo?: string | null }): Promise<Destino[]> {
  let q = supabase.from('destinos').select('*').like('id', 'br-%');
  if (f.uf) q = q.eq('regiao', f.uf);
  if (f.tipo) q = q.contains('tipos', [f.tipo]);
  if (!f.uf && !f.tipo) q = q.gte('peso', 2);
  const { data } = await q.order('peso', { ascending: false }).order('nome').limit(60);
  return (data ?? []) as Destino[];
}

/** Selo de popularidade: só o que ajuda a decidir (o "muito conhecido" não precisa de selo). */
export const SELO_POPULARIDADE: Record<string, string> = { regional: 'Conhecido na cidade', pouco_divulgado: 'Pouco divulgado', descoberta_local: 'Descoberta local' };

/** De onde veio a pesquisa de um lugar (várias fontes). */
export async function fontesDoLugar(id: string): Promise<{ url: string; titulo: string | null; tipo: string }[]> {
  const { data } = await supabase.from('lugar_fontes').select('url, titulo, tipo').eq('lugar_id', id).order('consultado_em', { ascending: false }).limit(6);
  return (data ?? []) as { url: string; titulo: string | null; tipo: string }[];
}

/** D-198 (fundadora, 02/01/2027): cardápio com o preço de cada item. Item visto há mais de 12 meses some. */
export type ItemCardapio = { id: number; secao: 'entrada' | 'prato' | 'rodizio' | 'bebida' | 'sobremesa'; nome: string; preco_centavos: number; serve_pessoas: number | null };
export const SECOES_CARDAPIO: [ItemCardapio['secao'], string][] = [['rodizio', 'Rodízio e buffet'], ['entrada', 'Entradas'], ['prato', 'Pratos'], ['sobremesa', 'Sobremesas'], ['bebida', 'Bebidas']];
/** Todo "R$ 12,90" do detalhe já aparece como preço de algum item do cardápio? */
export function detalheNoCardapio(detalhe: string, itens: { preco_centavos: number }[]): boolean {
  if (!itens.length) return false;
  const valores = [...detalhe.matchAll(/R\$\s*([\d.]+(?:,\d{1,2})?)/g)].map((m) => Math.round(Number(m[1]!.replace(/\./g, '').replace(',', '.')) * 100));
  const precos = new Set(itens.map((i) => i.preco_centavos));
  return valores.length > 0 && valores.every((v) => precos.has(v));
}

export async function cardapioDoLugar(id: string): Promise<ItemCardapio[]> {
  const limite = new Date(); limite.setFullYear(limite.getFullYear() - 1);
  const { data } = await supabase.from('cardapio').select('id, secao, nome, preco_centavos, serve_pessoas')
    .eq('lugar_id', id).gte('visto_em', limite.toISOString().slice(0, 10)).order('preco_centavos').limit(80);
  return (data ?? []) as ItemCardapio[];
}

/**
 * Baralho do Descobrir (29/12, fundadora): a cada 5 cartas, 3 do Brasil e 2 de fora, e cada uma de um tema:
 * praia, arte e cultura, natureza, muito visitado e lugar curioso. As 2 vagas de fora giram a cada bloco,
 * para aparecer praia lá fora e lugar curioso aqui também.
 */
const TEMAS_BARALHO: (CategoriaLugar | 'curiosos')[] = ['praias', 'museus', 'parques', 'atracoes', 'curiosos'];
let cidadesBaralho: Promise<{ br: string[]; fora: string[]; nomes: Map<string, string> }> | null = null;
function cidadesDoBaralho() {
  cidadesBaralho ??= (async () => {
    const [br, fora] = await Promise.all([
      supabase.from('destinos').select('id, nome').like('id', 'br-%').order('peso', { ascending: false }).limit(60),
      supabase.from('destinos').select('id, nome').not('id', 'like', 'br-%').order('peso', { ascending: false }).limit(60),
    ]);
    const l = (r: { data: unknown }) => (r.data ?? []) as { id: string; nome: string }[];
    return { br: l(br).map((d) => d.id), fora: l(fora).map((d) => d.id), nomes: new Map([...l(br), ...l(fora)].map((d) => [d.id, d.nome])) };
  })();
  return cidadesBaralho;
}
export async function baralhoMisto(pagina: number, temFotoBoa: (i: ItemFeed) => boolean): Promise<{ itens: ItemFeed[]; nomes: Map<string, string>; fim: boolean }> {
  const { br, fora, nomes } = await cidadesDoBaralho();
  const sorteio = (ids: string[]) => embaralhar(ids, GIRO + pagina).slice(0, 30);
  const busca = (ids: string[], tema: CategoriaLugar | 'curiosos') => (tema === 'curiosos'
    ? supabase.rpc('lugares_curiosos', { ids: sorteio(ids), pagina, por_pagina: 8 })
    : supabase.rpc('mural_geral', { ids: sorteio(ids), cat: tema === 'museus' ? (['museus', 'cultura', 'historico'] as const)[pagina % 3] : tema, pagina, por_pagina: 8 }))
    .then((r) => embaralhar(((r.data ?? []) as ItemFeed[]).filter(temFotoBoa), GIRO + pagina));
  const pools = await Promise.all(TEMAS_BARALHO.flatMap((t) => [busca(br, t), busca(fora, t)]));
  // Contra o "mais do mesmo": a ordem dos temas muda a cada bloco; nunca a mesma cidade duas vezes na página;
  // nunca dois seguidos do mesmo país (fora) ou da mesma cidade (Brasil).
  const itens: ItemFeed[] = [];
  const usados = new Set<string>();
  const cidadesUsadas = new Set<string>();
  const regiao = (d: string) => (d.startsWith('br-') ? d : d.split('-')[0]!);
  for (let bloco = 0; bloco < 2; bloco++) {
    const n = pagina * 2 + bloco;
    const deFora = new Set([(n * 2) % 5, (n * 2 + 1) % 5]);
    const ordem = embaralhar([0, 1, 2, 3, 4], GIRO + n * 7);
    for (const s of ordem) {
      const anterior = itens.at(-1)?.destino_id;
      const serve = (x: ItemFeed) => !usados.has(x.id) && !cidadesUsadas.has(x.destino_id) && (!anterior || regiao(x.destino_id) !== regiao(anterior));
      const p = pools[s * 2 + (deFora.has(s) ? 1 : 0)]!;
      const outro = pools[s * 2 + (deFora.has(s) ? 0 : 1)]!;
      const i = p.find(serve) ?? outro.find(serve) ?? p.find((x) => !usados.has(x.id));
      if (i) { usados.add(i.id); cidadesUsadas.add(i.destino_id); itens.push(i); }
    }
  }
  guardar(itens);
  return { itens, nomes, fim: pagina > 30 || itens.length === 0 };
}

/** 01/01/2027 (auditoria de horários): de onde veio o horário e quando foi conferido, para mostrar no (i). */
/** Origem do horário (D-186/D-187). `oficial`: pesquisado em fonte oficial ou institucional (horario_fonte); senão,
 * base aberta (OpenStreetMap), que pode estar velha: o app diz "provavelmente". */
export type OrigemHorario = { fonte: string; url: string | null; em: string | null; oficial: boolean; tipo: 'visitacao' | 'funcionamento'; nota: string | null };
export function origemDoHorario(b: Pick<LugarBase, 'horario' | 'fonte' | 'dados_de' | 'horario_fonte' | 'horario_url' | 'horario_em' | 'horario_tipo' | 'horario_nota'>): OrigemHorario | null {
  if (!b.horario) return null;
  const tipo = b.horario_tipo === 'visitacao' ? 'visitacao' : 'funcionamento';
  if (b.horario_fonte) return { fonte: b.horario_fonte, url: b.horario_url ?? null, em: b.horario_em ?? null, oficial: true, tipo, nota: b.horario_nota ?? null };
  return { fonte: b.fonte === 'osm' ? 'OpenStreetMap' : 'base de lugares', url: null, em: b.dados_de ?? null, oficial: false, tipo, nota: b.horario_nota ?? null };
}
