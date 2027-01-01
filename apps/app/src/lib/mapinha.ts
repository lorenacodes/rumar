import { assinarComMini } from './miniatura';
/**
 * Mapinha da cidade (D-155): logo depois de entrar, a pessoa toca nos lugares que quer ver.
 * Vale para qualquer destino: os lugares vêm da RPC `mapinha_da_cidade` (famosos, pouco conhecidos e grátis).
 */
import { supabase } from './supabase';
import { encaixeNaViagem } from './horario';
import { feriadosDoDestino } from './feriados';
import { eu, listarViagens, posicaoPeloPeriodo, registrar, type Viagem } from './viagens';
import { meusFavoritos } from './social';
import { destinoPorId, destinoPorNome, type Destino } from './lugares';
import { hojeLocal } from './datas';
import { md5 } from './md5';
import { useViajante } from '../state/viajante';

export type TipoMapinha = 'viajantes' | 'famoso' | 'praia' | 'escondido' | 'noite' | 'gratis';
export interface LugarMapinha {
  id: string;
  place_id: string | null;
  nome: string;
  lat: number;
  lon: number;
  foto: string | null;
  texto: string | null;
  categoria: string | null;
  tipo: TipoMapinha;
  fonte: string | null;
  fonte_url: string | null;
}

export const ROTULO_TIPO: Record<TipoMapinha, string> = { viajantes: 'Foto de quem foi', famoso: 'Clássico', praia: 'Praia', escondido: 'Pouco conhecido', noite: 'À noite', gratis: 'Grátis' };
export const NOME_FILTRO: Record<TipoMapinha | 'todos', string> = { todos: 'Todos', viajantes: 'De quem foi', famoso: 'Famosos', praia: 'Praias', escondido: 'Pouco conhecidos', noite: 'À noite', gratis: 'Grátis' };

const NOME_CATEGORIA: Record<string, string> = {
  atracoes: 'Ponto turístico', historico: 'Lugar histórico', natureza: 'Natureza', praias: 'Praia', museus: 'Museu',
  parques: 'Parque', mirantes: 'Mirante', cultura: 'Cultura', mercados: 'Mercado', bares: 'Bar', 'vida-noturna': 'Vida noturna',
};
/** Frase curta do cartão: o texto da curadoria ou, sem ele, o tipo do lugar. */
export const fraseDoLugar = (l: LugarMapinha) => l.texto ?? (l.categoria ? NOME_CATEGORIA[l.categoria] ?? '' : '');

/** Foto em 500 px direto do servidor de imagens da Wikimedia (mais leve que o link do Commons). */
export function fotoPequena(url: string): string {
  const m = url.match(/commons\.wikimedia\.org\/wiki\/Special:FilePath\/([^?#]+)/i);
  if (!m) return url;
  const nome = decodeURIComponent(m[1]!).replace(/ /g, '_');
  const h = md5(nome), cod = encodeURIComponent(nome);
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${h[0]}/${h.slice(0, 2)}/${cod}/500px-${cod}${/\.(svg|tiff?)$/i.test(nome) ? '.png' : ''}`;
}

/** Lugares no miolo da cidade (até ~9 km do ponto do meio), para enquadrar o mapa. Com poucos, usa todos. */
export function nucleo<T extends { lat: number; lon: number }>(lista: T[]): T[] {
  const med = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]!;
  const la = med(lista.map((l) => l.lat)), lo = med(lista.map((l) => l.lon));
  const km = (l: T) => Math.hypot((l.lat - la) * 111, (l.lon - lo) * 111 * Math.cos((la * Math.PI) / 180));
  const perto = lista.filter((l) => km(l) <= 9);
  return perto.length >= Math.min(3, lista.length) ? perto : lista;
}

const cache = new Map<string, LugarMapinha[]>();
export async function lugaresDoMapinha(destinoId: string): Promise<LugarMapinha[]> {
  if (cache.has(destinoId)) return cache.get(destinoId)!;
  const { data, error } = await supabase.rpc('mapinha_da_cidade', { p_destino: destinoId });
  if (error) return [];
  const lista = ((data ?? []) as LugarMapinha[]).filter((l) => Number.isFinite(l.lat) && Number.isFinite(l.lon));
  // 28/12 (fundadora): lugares que os usuários cadastram e fotografam entram no mapinha com a foto deles.
  const deViajantes = await lugaresComFotoDeViajante(destinoId).catch(() => []);
  for (const v of deViajantes) {
    const ja = lista.find((l) => l.place_id === v.place_id);
    if (ja) { if (!ja.foto) ja.foto = v.foto; } else lista.unshift(v);
  }
  cache.set(destinoId, lista);
  return lista;
}

/** Lugares da cidade com foto aprovada de quem foi (a mais recente de cada lugar, até 12). */
async function lugaresComFotoDeViajante(destinoId: string): Promise<LugarMapinha[]> {
  // Só perfis públicos e fotos aprovadas (filtrado no banco).
  const { data } = await supabase.rpc('fotos_viajantes_da_cidade', { p_destino: destinoId });
  const linhas = (data ?? []) as { place_id: string; caminho: string; nome: string; lat: number; lon: number; categoria: string; destaque: string | null }[];
  const lugares = new Map(linhas.map((l) => [l.place_id, { id: l.place_id, nome: l.nome, lat: l.lat, lon: l.lon, categoria: l.categoria, destaque: l.destaque }]));
  const pares = linhas.map((l) => [l.place_id, l.caminho] as const);
  if (!pares.length) return [];
  // Foto no alfinete do mapa: a miniatura basta.
  const ass = await assinarComMini('fotos-enviadas', pares.map(([, c]) => c));
  const url = new Map([...ass].map(([c, u]) => [c, u.mini]));
  return pares.map(([id, c]) => { const l = lugares.get(id)!; return { id: `v-${id}`, place_id: id, nome: l.nome, lat: l.lat, lon: l.lon, foto: url.get(c) ?? null, texto: l.destaque, categoria: l.categoria, tipo: 'viajantes' as const, fonte: 'Foto de quem foi', fonte_url: null }; })
    .filter((l) => l.foto && Number.isFinite(l.lat) && Number.isFinite(l.lon));
}

/** Próxima viagem da pessoa (ainda não terminou), para o mapinha já abrir nessa cidade. */
export async function proximaViagem(): Promise<Viagem | null> {
  const { minhas } = await listarViagens();
  const hoje = hojeLocal();
  const ativas = minhas.filter((v) => v.status !== 'convidado' && !v.encerrada_em && v.destino_id && v.motivo == null)
    .filter((v) => { const fim = new Date(v.data_ida + 'T12:00:00'); fim.setDate(fim.getDate() + v.noites); return fim.toISOString().slice(0, 10) >= hoje; })
    .sort((a, b) => a.data_ida.localeCompare(b.data_ida));
  return ativas[0] ?? null;
}

/** Em que cidade abrir: a da próxima viagem; senão a primeira favorita. */
export async function cidadeInicial(): Promise<{ destino: Destino; viagem: Viagem | null } | null> {
  const v = await proximaViagem().catch(() => null);
  if (v?.destino_id) {
    const d = await destinoPorId(v.destino_id);
    if (d) return { destino: d, viagem: v };
  }
  const favs = await meusFavoritos().catch(() => []);
  for (const f of favs) {
    const d = f.destino_id ? await destinoPorId(f.destino_id) : await destinoPorNome(f.nome);
    if (d) return { destino: d, viagem: null };
  }
  return null;
}

/** Favoritas da pessoa, como atalho na hora de escolher a cidade do mapinha (até 4). */
export async function favoritasDoMapinha(): Promise<Destino[]> {
  const favs = await meusFavoritos().catch(() => []);
  const out: Destino[] = [];
  for (const f of favs.slice(0, 6)) {
    const d = f.destino_id ? await destinoPorId(f.destino_id) : await destinoPorNome(f.nome);
    if (d && !out.some((x) => x.id === d.id)) out.push(d);
    if (out.length === 4) break;
  }
  return out;
}

// Escolhidos antes de existir a viagem: entram nela quando for criada (Nova viagem).
const CHAVE = 'bovair.mapinha.guardados';
interface Pendentes { destinoId: string; lugares: Pick<LugarMapinha, 'place_id' | 'nome'>[]; em: number }
export function guardarPendentes(destinoId: string, lugares: LugarMapinha[]) {
  try { localStorage.setItem(CHAVE, JSON.stringify({ destinoId, lugares: lugares.map(({ place_id, nome }) => ({ place_id, nome })), em: Date.now() } satisfies Pendentes)); } catch { /* sem armazenamento */ }
}
export function tomarPendentes(destinoId: string): Pendentes['lugares'] {
  try {
    const p = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as Pendentes | null;
    if (!p || p.destinoId !== destinoId || Date.now() - p.em > 30 * 86400000) return [];
    localStorage.removeItem(CHAVE);
    return p.lugares;
  } catch {
    return [];
  }
}

/** Põe os escolhidos no roteiro, um por dia (à tarde), sem repetir o que já está lá. Devolve quantos entraram. */
export type ResultadoColocar = { postos: number; semEncaixe: { place_id: string; nome: string }[] };
/**
 * Põe salvos no roteiro (31/12; horários 01/01/2027, D-187). Cada lugar vai para o dia e o período em que o horário
 * que temos diz que ele abre (o mais perto do dia que cabia na divisão). Se o horário diz que não abre em nenhum dia da
 * viagem, ele NÃO entra: volta em `semEncaixe` e continua nos salvos, para a pessoa decidir. Sem horário (não
 * sabemos), entra como antes. `mesmoAssim`: lugares que a pessoa escolheu pôr apesar do aviso (entram marcados como
 * escolha consciente, horario_ciente). `porSemEncaixe`: escolha manual de um lugar (o "+" da cidade, o mapinha): entra
 * mesmo sem encaixe, sem marcar como ciente, e o aviso do roteiro mostra o conflito com a alternativa.
 */
export async function colocarNaViagem(tripId: string, noites: number, lugares: Pick<LugarMapinha, 'place_id' | 'nome'>[],
  { mesmoAssim = new Set<string>(), porSemEncaixe = false }: { mesmoAssim?: Set<string>; porSemEncaixe?: boolean } = {}): Promise<ResultadoColocar> {
  // 31/12: tudo num pedido só (antes, 3 pedidos em fila por lugar deixavam "Criar viagem" com ~9 s).
  const ids = lugares.map((l) => l.place_id).filter(Boolean);
  const [{ data: ja }, uid, { data: trip }, { data: hs }] = await Promise.all([
    supabase.from('trip_items').select('id, place_id, dia, ordem, periodo').eq('trip_id', tripId), eu(),
    supabase.from('trips').select('data_ida, destino_id').eq('id', tripId).maybeSingle(),
    ids.length ? supabase.from('lugares').select('id, horario').in('id', ids) : Promise.resolve({ data: [] as { id: string; horario: string | null }[] }),
  ]);
  const horarioDe = new Map(((hs ?? []) as { id: string; horario: string | null }[]).map((x) => [x.id, x.horario]));
  const t = trip as { data_ida: string; destino_id: string | null } | null;
  const feriado = feriadosDoDestino(t?.destino_id);
  const itens = (ja ?? []) as { id: string; place_id: string; dia: number; ordem: number; periodo: string }[];
  const tem = new Set(itens.map((i) => i.place_id));
  // Paradas de cada dia, na memória: cada salvo entra na posição do período (antes do jantar e da noite), não no fim.
  // 01/01/2027: antes entrava no fim e virava "23h40" depois do bar (Teatro Santa Isabel, Recife).
  const porDia = new Map<number, { id?: string; ordem: number; periodo: string }[]>();
  for (const i of itens) porDia.set(i.dia, [...(porDia.get(i.dia) ?? []), { id: i.id, ordem: i.ordem ?? 0, periodo: i.periodo }]);
  const descer = new Map<string, number>();
  const dias = Math.max(1, noites + 1);
  let jaEstavam = 0;
  const semEncaixe: ResultadoColocar['semEncaixe'] = [];
  type Novo = { trip_id: string; dia: number; periodo: string; ordem: number; hora: string | null; place_id: string; nome_livre: string | null; adicionado_por: string | null; situacao: string; horario_ciente: boolean };
  const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const novos = lugares.flatMap((l, k): Novo[] => {
    let dia = (k % dias) + 1;
    if (l.place_id && tem.has(l.place_id)) { jaEstavam++; return []; }
    // Passeio sem lugar na base (ex.: tour da prefeitura) entra com o nome.
    if (!l.place_id) return [{ trip_id: tripId, dia, periodo: 'afternoon', ordem: 900 + k, hora: null, place_id: `livre-${crypto.randomUUID()}`, nome_livre: l.nome.slice(0, 80), adicionado_por: uid, situacao: 'confirmado', horario_ciente: false }];
    let periodo = 'afternoon'; let hora: string | null = null; let ciente = false;
    const e = t?.data_ida ? encaixeNaViagem(horarioDe.get(l.place_id), t.data_ida, noites, feriado, { dia, periodo }) : null;
    if (e === 'nenhum') {
      if (mesmoAssim.has(l.place_id)) ciente = true; // viu que não abre nos dias da viagem e pediu para pôr
      else if (!porSemEncaixe) { semEncaixe.push({ place_id: l.place_id, nome: l.nome }); return []; }
    } else if (e) {
      dia = e.dia; periodo = e.periodo;
      if (e.abre > ({ morning: 540, afternoon: 840, evening: 1080, night: 1260 } as Record<string, number>)[e.periodo]!) hora = hhmm(e.abre);
    }
    const doDia = porDia.get(dia) ?? [];
    const p = posicaoPeloPeriodo(doDia, periodo);
    for (const x of doDia) if (x.ordem >= p.ordem) { x.ordem += 1; if (x.id) descer.set(x.id, x.ordem); }
    doDia.push({ ordem: p.ordem, periodo }); porDia.set(dia, doDia);
    return [{ trip_id: tripId, dia, periodo, ordem: p.ordem, hora, place_id: l.place_id, nome_livre: null, adicionado_por: uid, situacao: 'confirmado', horario_ciente: ciente }];
  });
  if (!novos.length) return { postos: jaEstavam, semEncaixe };
  // Abre espaço (da maior ordem para a menor) e depois insere tudo num pedido só.
  for (const [id, ordem] of [...descer].sort((a, b) => b[1] - a[1])) await supabase.from('trip_items').update({ ordem }).eq('id', id);
  const { error } = await supabase.from('trip_items').insert(novos);
  if (error) return { postos: jaEstavam, semEncaixe };
  const postos = new Set(novos.map((n) => n.place_id));
  const nomes = lugares.filter((l) => !l.place_id || postos.has(l.place_id)).map((l) => l.nome).filter(Boolean);
  await registrar(tripId, novos.length === 1 && nomes[0] ? `Adicionou ${nomes[0]} ao roteiro.` : `Adicionou ${novos.length} lugares ao roteiro.`);
  return { postos: jaEstavam + novos.length, semEncaixe };
}

/** Sem apagar: o que a pessoa tocou no "+" da cidade (para mostrar na lista de salvos antes de criar a viagem). */
export function verPendentes(destinoId: string): Pendentes['lugares'] {
  try {
    const p = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as Pendentes | null;
    return p && p.destinoId === destinoId && Date.now() - p.em <= 30 * 86400000 ? p.lugares : [];
  } catch { return []; }
}

export type SalvoDaCidade = { place_id: string; nome: string; foto: string | null; horario?: string | null };
/**
 * Lugares que a pessoa marcou "Quero ir" numa cidade (31/12). 01/01/2027: também sem conta (os salvos do aparelho)
 * e com a foto, para a lista "Salvos nesta cidade" no resumo da viagem e na aba Roteiro (a pessoa escolhe quais entram).
 */
export async function queroIrNaCidade(destinoId: string): Promise<SalvoDaCidade[]> {
  const { data: s } = await supabase.auth.getSession();
  const uid = s.session?.user.id;
  const doAparelho = useViajante.getState().salvos;
  const doBanco = uid ? (((await supabase.from('saved_places').select('place_id').eq('user_id', uid).limit(500)).data ?? []) as { place_id: string }[]).map((x) => x.place_id) : [];
  const ids = [...new Set([...doBanco, ...doAparelho])].filter((x) => !x.startsWith('livre-'));
  if (!ids.length) return [];
  const { data } = await supabase.from('lugares').select('id, nome, foto, horario').eq('destino_id', destinoId).in('id', ids.slice(0, 400));
  return ((data ?? []) as { id: string; nome: string; foto: string | null; horario: string | null }[]).map((l) => ({ place_id: l.id, nome: l.nome, foto: l.foto, horario: l.horario }));
}
