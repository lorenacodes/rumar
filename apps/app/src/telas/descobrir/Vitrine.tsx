import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { guardado } from '../../lib/guardado';
import { supabase } from '../../lib/supabase';
import { CATEGORIAS_LUGAR, nomesDestinos } from '../../lib/lugares';
import { curiosidades, type Curiosidade } from '../../lib/curiosidades';
import { motivoDeViagem } from '../../lib/motivoDeViagem';
import { nomeLugar } from '../../lib/nomeLugar';
import type { CategoriaLugar } from '../../lib/lugares';
import { Avatar } from '../../ui/avatar';
import { Estrelas } from '../../ui/estrelas';
import { FotoMini } from '../../ui/fotoMini';
import { CoracaoDestino } from '../../ui/coracaoDestino';
import { Info } from '../../ui/info';
import { adicionarItem, listarViagens } from '../../lib/viagens';
import { hojeLocal } from '../../lib/datas';
import { buscarParaOndeDa, rotaCidadeComVoo, type DestinoVoo } from '../../lib/paraOndeDa';
import { CabeEmQuanto, escolherHoje, voosNoBolso, EspecialDaEpoca, FicouMaisBarato, HojeNoVoalar, NaSuaCidade, type ItemHoje } from './Hoje';
import { fotoDoDestino } from '../../lib/storyViagem';
import { carregarPerfil, salvarCidadeDeSaida, useSessao } from '../../conta/servico';
import { SugestoesCidade, useCampoCidade } from '../../ui/sugestoesCidade';
import { NOME_ACESSIVEL, OBJETIVOS, type Acessivel, type Objetivo } from '../../lib/avaliacoes';
import { socialDasFotos, type SocialDaFoto } from '../../lib/fotoSocial';
import { Reacoes } from '../social/LugaresEFotos';
import { useViajante } from '../../state/viajante';
import { usePlano } from '../../state/plano';
import type { Preferencias } from '../../lib/planejador';

/**
 * Descobrir (29/12, fundadora): a página é um feed. O que gente de perfil público viveu (foto, nota, comentário),
 * intercalado com fileiras do que mais se procura numa viagem (pesquisa MTur/Nexus e IBGE 2025: praia em
 * primeiro, depois comida e cultura, depois natureza). Arrastar cartas fica num botão ao lado da busca.
 */
type Post = {
  avaliacao_id: string; user_id: string; nome: string | null; username: string | null; place_id: string; lugar: string;
  destino_id: string; nota: number; comentario: string | null; criada_em: string; fotos: string[]; gasto_centavos: number | null;
  foto_ids: string[]; acessivel: Acessivel | null; wifi: string | null; objetivo: Objetivo | null; periodo: 'manha' | 'tarde' | 'noite' | null; querem_ir: number | null; roteiro_id: string | null;
};
type Cartao = { onde?: string; destino?: string | null; id: string; nome: string; categoria: CategoriaLugar | null; foto: string | null; selo?: string | null; linha?: string | null; rota?: string };
type Fileira = { chave: string; titulo: string; sub: string; info?: string; itens: Cartao[] };

const COMER = ['restaurantes', 'cafes', 'bares', 'mercados'];
const COLS = 'id, nome, categoria, foto, selo, destino_id, fama';
type Linha = { id: string; nome: string; categoria: CategoriaLugar; foto: string | null; selo: string | null; destino_id: string; fama: number | null };

// A ordem muda a cada dia, mas fica estável no dia (sempre há algo novo para ver).
const semente = Math.floor(Date.now() / 864e5);
function embaralhar<T>(l: T[]): T[] {
  let s = semente;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  return l.map((x) => ({ x, k: r() })).sort((a, b) => a.k - b.k).map((y) => y.x);
}

async function cidadesDe(linhas: { destino_id: string }[]) { return nomesDestinos(linhas.map((l) => l.destino_id)); }

export type Bolso = 'economico' | 'intermediario' | 'conforto';
const reais = (c: number) => `R$ ${Math.round(c / 100).toLocaleString('pt-BR')}`;
const mes = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');

/** Passagens de verdade saindo da cidade da pessoa (Aviasales, função "voos"), a mais barata de cada destino. */
type Voos = { lista: DestinoVoo[]; fotos: Map<string, { url: string } | null> };
async function buscarVoosDaSaida(saida: { nome: string; iata: string } | null): Promise<Voos | null> {
  if (!saida) return null;
  const r = await buscarParaOndeDa(saida.iata, 5, 1).catch(() => null);
  const lista = r?.lista ?? [];
  if (!lista.length) return null;
  const fotos = await Promise.all(lista.slice(0, 20).map((d) => fotoDoDestino(d.destino.id).catch(() => null)));
  return { lista, fotos: new Map(lista.slice(0, 20).map((d, i) => [d.destino.id, fotos[i] ? { url: fotos[i]!.url } : null])) };
}
function fileiraPassagens(saida: { nome: string } | null, bolso: Bolso, v: Voos | null): Fileira | null {
  if (!saida || !v || v.lista.length < 3) return null;
  // Só destino com foto entra na fileira (cartão em branco não gera vontade).
  const lista = v.lista.filter((d) => v.fotos.get(d.destino.id)?.url).slice(0, 14);
  if (lista.length < 3) return null;
  return {
    chave: 'passagens',
    titulo: bolso === 'conforto' ? `Para onde voar saindo de ${saida.nome}` : `Passagens baratas saindo de ${saida.nome}`,
    sub: bolso === 'conforto' ? 'Ida e volta, com data marcada.' : 'Ida e volta pelo menor preço visto.',
    info: 'Menor preço visto no Aviasales, ida e volta, 1 pessoa. Muda a toda hora: confira antes de comprar.',
    itens: lista.map((d) => ({ id: d.destino.id, nome: d.destino.nome, categoria: null, foto: v.fotos.get(d.destino.id)?.url ?? null,
      selo: `Ida e volta ${reais(d.voo.preco)}`, linha: `Em ${mes(d.voo.ida)}`, rota: rotaCidadeComVoo(d.destino.id, d.voo) })),
  };
}

type Exp = { id: string; destino_id: string; titulo: string; nivel: Bolso; gratis: boolean; preco_min_centavos: number | null; preco_texto: string | null; place_id: string | null };
async function fileiraExperiencias(bolso: Bolso): Promise<Fileira | null> {
  // Brasil e mundo. "Conforto" ainda tem poucas na base: entra junto com as de nível médio.
  let q = supabase.from('experiencias').select('id, destino_id, titulo, nivel, gratis, preco_min_centavos, preco_texto, place_id').limit(300);
  q = bolso === 'economico' ? q.or('gratis.eq.true,nivel.eq.economico') : bolso === 'conforto' ? q.in('nivel', ['conforto', 'intermediario']) : q.eq('nivel', bolso);
  const todas = ((await q).data ?? []) as Exp[];
  const lista = bolso === 'conforto' ? [...todas.filter((e) => e.nivel === 'conforto'), ...embaralhar(todas.filter((e) => e.nivel !== 'conforto'))] : embaralhar(todas);
  const v = new Set<string>();
  const escolhidas = lista.filter((e) => (v.has(e.destino_id) ? false : (v.add(e.destino_id), true))).slice(0, 12);
  if (escolhidas.length < 3) return null;
  const ids = escolhidas.map((e) => e.place_id).filter((x): x is string => Boolean(x));
  const { data: lug } = ids.length ? await supabase.from('lugares').select('id, foto').in('id', ids) : { data: [] };
  const fotoLugar = new Map(((lug ?? []) as { id: string; foto: string | null }[]).map((l) => [l.id, l.foto]));
  const [nomes, fotosCidade] = await Promise.all([cidadesDe(escolhidas), Promise.all(escolhidas.map((e) => (e.place_id && fotoLugar.get(e.place_id) ? null : fotoDoDestino(e.destino_id).catch(() => null))))]);
  const titulo = { economico: 'Experiências que cabem no bolso', intermediario: 'Experiências que valem cada real', conforto: 'Experiências que valem a viagem' }[bolso];
  return {
    chave: 'experiencias', titulo, sub: 'O que só dá para viver lá.', info: 'Preço com fonte em cada experiência (site oficial ou guia). Confira antes de ir.',
    itens: escolhidas.map((e, i) => ({ id: e.id, nome: e.titulo, categoria: null, foto: (e.place_id ? fotoLugar.get(e.place_id) : null) ?? fotosCidade[i]?.url ?? null,
      selo: e.gratis ? 'De graça' : e.preco_min_centavos ? `A partir de ${reais(e.preco_min_centavos)}` : e.preco_texto, linha: nomes.get(e.destino_id) ?? null,
      rota: e.place_id ? `/lugar/${e.place_id}` : `/descobrir?d=${e.destino_id}` })),
  };
}

async function carregarFileiras(bolso: Bolso): Promise<Fileira[]> {
  const [prem, praias, natureza, gratis, cur, salvos, passagens, exps] = await Promise.all([
    supabase.from('lugares').select(COLS).eq('ativo', true).like('destino_id', 'br-%').not('selo', 'is', null).in('categoria', COMER).limit(80),
    supabase.from('lugares').select(COLS).eq('ativo', true).like('destino_id', 'br-%').eq('categoria', 'praias').not('foto', 'is', null).not('fama', 'is', null).order('fama', { ascending: false }).limit(40),
    supabase.from('lugares').select(COLS).eq('ativo', true).like('destino_id', 'br-%').eq('categoria', 'parques').not('foto', 'is', null).not('fama', 'is', null).order('fama', { ascending: false }).limit(40),
    supabase.from('lugares').select(COLS).eq('ativo', true).like('destino_id', 'br-%').eq('gratuito', true).not('foto', 'is', null).not('categoria', 'in', '(transporte,trabalho,hospedagem)').order('fama', { ascending: false, nullsFirst: false }).limit(60),
    curiosidades(0, 14),
    supabase.rpc('mais_salvos_no_app', { limite: 14 }),
    Promise.resolve(null as Fileira | null), // passagens chegam depois (a busca de voos é lenta)
    fileiraExperiencias(bolso),
  ]);
  const p = (prem.data ?? []) as Linha[];
  const pr = (praias.data ?? []) as Linha[];
  const na = (natureza.data ?? []) as Linha[];
  const gr = (gratis.data ?? []) as Linha[];
  const sv = (salvos.data ?? []) as { place_id: string; pessoas: number }[];
  const lugaresSalvos = sv.length >= 4 ? ((await supabase.from('lugares').select(COLS).in('id', sv.map((x) => x.place_id))).data ?? []) as Linha[] : [];
  const nomes = await cidadesDe([...p, ...pr, ...na, ...gr, ...lugaresSalvos]);
  const cartao = (l: Linha, extra: Partial<Cartao> = {}): Cartao => ({ id: l.id, nome: nomeLugar(l.nome), categoria: l.categoria, foto: l.foto, selo: l.selo, linha: nomes.get(l.destino_id) ?? null, destino: l.destino_id, ...extra });
  // Premiados: no "sem limite", estrelas Michelin na frente; no máximo dois da mesma cidade.
  const michelin = (l: Linha) => /michelin/i.test(l.selo ?? '');
  const porCidade = new Map<string, number>();
  const premiados = (bolso === 'conforto' ? [...p.filter(michelin), ...embaralhar(p.filter((l) => !michelin(l)))] : embaralhar(p))
    .filter((l) => { const n = porCidade.get(l.destino_id) ?? 0; porCidade.set(l.destino_id, n + 1); return n < 2; }).slice(0, 14);
  const umaPorCidade = (l: Linha[]) => { const v = new Set<string>(); return l.filter((x) => (v.has(x.destino_id) ? false : (v.add(x.destino_id), true))); };
  const praiasOrd = umaPorCidade([...pr.filter((l) => l.selo), ...pr.filter((l) => !l.selo)]).slice(0, 14);
  const ordem = new Map(sv.map((x, i) => [x.place_id, i]));
  const f: Record<string, Fileira | null> = {
    passagens,
    experiencias: exps,
    gratis: { chave: 'gratis', titulo: 'De graça e lindo', sub: 'Não custa nada e vale a viagem.', itens: umaPorCidade(gr).slice(0, 14).map((l) => cartao(l, { selo: 'De graça' })) },
    praias: { chave: 'praias', titulo: 'Praias para sonhar', sub: 'As premiadas e as mais famosas do Brasil.', info: 'Selo com fonte: Tripadvisor Travellers\' Choice 2025. As outras seguem a fama na Wikipédia.', itens: praiasOrd.map((l) => cartao(l)) },
    premiados: { chave: 'premiados', titulo: bolso === 'conforto' ? 'Estrelas e prêmios para comer' : 'Premiados para comer e beber', sub: 'Cada um com o prêmio que ganhou.', info: 'Prêmios de guias e votações públicas (Michelin, Comida di Buteco, guias locais). Fonte em cada lugar.', itens: premiados.map((l) => cartao(l)) },
    historias: { chave: 'historias', titulo: 'Lugares com história', sub: 'Cada um tem algo que só existe lá.', info: 'Resumo e foto da Wikipédia e da Wikimedia Commons.', itens: cur.map((c: Curiosidade) => ({ id: c.id, nome: c.nome, categoria: null, foto: c.foto, linha: c.porque ?? c.pais, onde: c.pais ?? undefined, destino: c.destino_id, rota: `/curiosos?c=${c.id}` })) },
    natureza: { chave: 'natureza', titulo: 'Natureza que vale a viagem', sub: 'Parques, trilhas e paisagens do Brasil.', itens: umaPorCidade(na).slice(0, 14).map((l) => cartao(l)) },
    salvos: { chave: 'salvos', titulo: 'Os mais salvos no voalar', sub: 'Onde a galera do app quer ir.', itens: lugaresSalvos.sort((a, b) => (ordem.get(a.id) ?? 0) - (ordem.get(b.id) ?? 0)).map((l) => cartao(l)) },
  };
  // A ordem muda com o bolso: quem tem pouco vê primeiro o que é barato ou de graça; quem tem muito, o luxo.
  return ORDEM[bolso].map((k) => f[k]).filter((x): x is Fileira => Boolean(x && x.itens.length >= 3));
}

const ORDEM: Record<Bolso, string[]> = {
    economico: ['passagens', 'gratis', 'experiencias', 'praias', 'historias', 'natureza', 'premiados', 'salvos'],
    intermediario: ['passagens', 'praias', 'experiencias', 'premiados', 'gratis', 'historias', 'natureza', 'salvos'],
    conforto: ['experiencias', 'premiados', 'praias', 'passagens', 'historias', 'natureza', 'gratis', 'salvos'],
};

async function urlsDasFotos(posts: Post[]): Promise<Map<string, string>> {
  const caminhos = posts.flatMap((p) => p.fotos);
  if (!caminhos.length) return new Map();
  const { data } = await supabase.storage.from('fotos-enviadas').createSignedUrls(caminhos, 60 * 60 * 6);
  const m = new Map<string, string>();
  for (const d of data ?? []) if (d.signedUrl && d.path) m.set(d.path, d.signedUrl);
  return m;
}

function quando(iso: string): string {
  const dias = Math.floor((Date.now() - Date.parse(iso)) / 864e5);
  if (dias < 1) return 'hoje';
  if (dias < 2) return 'ontem';
  if (dias < 30) return `há ${dias} dias`;
  return new Date(iso).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
}

function CartaoPost({ p, urls, cidade, social, aoSocial, viagem, dica = false }: { p: Post; urls: Map<string, string>; cidade: string | null; social: SocialDaFoto | null; aoSocial: (s: SocialDaFoto) => void; viagem: string | null; /** Mostra a dica do ícone de viagem (só no primeiro post, só uma vez). */ dica?: boolean }) {
  const { salvos, alternarSalvo } = useViajante();
  const sessao = useSessao();
  const navegar = useNavigate();
  // 29/12 (fundadora): o que a pessoa contou na avaliação, curto, para quem vai depois.
  const detalhes = [
    p.periodo ? { manha: 'De manhã', tarde: 'À tarde', noite: 'À noite' }[p.periodo] : null,
    p.wifi ? (p.wifi === 'sim' ? 'Wi-Fi livre' : 'Sem Wi-Fi livre') : null,
    p.acessivel ? NOME_ACESSIVEL[p.acessivel] : null,
    p.objetivo ? OBJETIVOS.find(([k]) => k === p.objetivo)?.[1] ?? null : null,
    p.gasto_centavos ? `${reais(p.gasto_centavos)} por pessoa` : null,
  ].filter((x): x is string => Boolean(x));
  const quero = salvos.includes(p.place_id);
  const salvoNoInicio = useRef(quero);
  const fotos = p.fotos.map((c) => urls.get(c)).filter((u): u is string => Boolean(u));
  const nome = p.nome?.trim() || (p.username ? `@${p.username}` : 'Viajante');
  const queroBotao = (
    <button type="button" className={`r-btn vit-quero${quero ? ' ativo' : ''}`} aria-pressed={quero} aria-label={quero ? 'Tirar de Quero ir' : 'Quero ir'} onClick={() => (sessao ? void alternarSalvo(p.place_id) : navegar('/entrar'))}>
      <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" fill={quero ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
      <span>Quero ir</span>
    </button>
  );
  const n = (p.querem_ir ?? 0) + (quero && !salvoNoInicio.current ? 1 : 0) - (!quero && salvoNoInicio.current ? 1 : 0);
  const roteiro = p.roteiro_id ? (
    <Link to={`/r/${p.roteiro_id}`} className="vit-post-roteiro">Ver o roteiro dessa viagem</Link>
  ) : null;
  // 29/12 (fundadora): do post para a viagem em um toque. Com viagem para a cidade, entra no roteiro; sem, abre uma nova com ele.
  const [levado, setLevado] = useState<'nao' | 'indo' | 'sim'>('nao');
  // 29/12 (fundadora): "Leve para sua viagem" só quando existe viagem para a cidade do post.
  const [fechou, setFechou] = useState(() => Boolean(localStorage.getItem('voalar.dica-levar')));
  const comDica = dica && Boolean(viagem) && !fechou;
  const fecharDica = () => { localStorage.setItem('voalar.dica-levar', '1'); setFechou(true); };
  const levar = async () => {
    if (comDica) fecharDica();
    if (!sessao) return navegar('/entrar');
    if (levado === 'sim' && viagem) return navegar(`/viagem/${viagem}?aba=roteiro`);
    if (!viagem) return;
    setLevado('indo');
    const ok = await adicionarItem(viagem, p.place_id, 1, 'afternoon');
    setLevado(ok ? 'sim' : 'nao');
  };
  // 29/12 (fundadora: "muito gritando"): ícone discreto, na cor das outras ações; o texto fica só para leitor de tela.
  // 31/12 (fundadora: "pode criar um monte de viagem que nunca vai fazer"): a mala só aparece com viagem para a
  // cidade. Sem viagem, vale o "Quero ir": o lugar entra no roteiro quando ela criar a viagem para lá.
  const levarBotao = !viagem ? null : (
    <span className="vit-post-levar-caixa">
    {comDica ? <button type="button" className="r-btn vit-dica" onClick={fecharDica}>Leve para sua viagem</button> : null}
    <button type="button" className={`r-btn vit-post-levar${levado === 'sim' ? ' feito' : ''}`} onClick={() => void levar()} disabled={levado === 'indo'}
      aria-label={levado === 'sim' ? 'Está na sua viagem. Abrir roteiro' : 'Pôr na minha viagem'}>
      {/* O mesmo ícone da aba Viagens, com "+" (ou visto) no canto. */}
      <svg width="28" height="28" viewBox="0 0 26 26" aria-hidden="true">
        <rect x="2.5" y="8" width="16" height="11.5" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="M7.5 8V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 13.5 6v2M2.5 13h16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="19.5" cy="18.5" r="5" fill={levado === 'sim' ? '#2F7D4F' : '#C8553D'} stroke="#fff" strokeWidth="1.6" />
        {levado === 'sim'
          ? <path d="m17.4 18.6 1.5 1.5 2.7-2.9" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          : <path d="M19.5 16.4v4.2M17.4 18.5h4.2" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />}
      </svg>
    </button>
    </span>
  );
  const lugar = (
    <Link to={`/lugar/${p.place_id}`} className="vit-post-sobre">
      <b>{nomeLugar(p.lugar)}</b>
      <Estrelas nota={p.nota} tamanho={14} />
    </Link>
  );
  const meio = (
    <>
      {n > 0 ? <p className="vit-post-querem">{n === 1 ? '1 pessoa quer ir' : `${n} pessoas querem ir`}</p> : null}
      {p.comentario ? <p className="vit-post-texto"><b>{nome.split(' ')[0]}</b> {p.comentario}</p> : null}
      {detalhes.length ? <p className="vit-post-detalhes">{detalhes.join('  ·  ')}</p> : null}
      {roteiro}
    </>
  );
  return (
    <article className="vit-post" aria-label={`${nome} em ${nomeLugar(p.lugar)}`}>
      <Link to={`/pessoa/${p.user_id}`} className="vit-post-quem">
        <Avatar userId={p.user_id} nome={nome} tamanho={38} />
        <span><b>{nome}</b><small>{cidade ? `${cidade} · ` : ''}{quando(p.criada_em)}</small></span>
      </Link>
      {fotos.length ? (
        <div className="vit-post-foto">
          {/* 31/12 (fundadora): o nome por cima da foto não segura o dedo; arrastar em qualquer parte passa a foto
              e um toque abre o lugar. */}
          <div className={`vit-post-fotos${fotos.length > 1 ? ' varias' : ''}`} onClick={() => navegar(`/lugar/${p.place_id}`)}>
            {fotos.map((u) => <img key={u} src={u} alt="" loading="lazy" />)}
          </div>
          {fotos.length > 1 ? <span className="vit-post-n">1/{fotos.length}</span> : null}
          {lugar}
        </div>
      ) : <div className="vit-post-semfoto">{lugar}</div>}
      <div className="vit-post-reacoes">
        {p.foto_ids?.[0] && social
          ? <Reacoes foto={p.foto_ids[0]} social={social} aoMudar={aoSocial} semConta={sessao ? undefined : () => navegar('/entrar')} coracao={queroBotao} extra={levarBotao} curto meio={meio} />
          : <div className="lf-reacoes"><div className="lf-reacoes-botoes">{queroBotao}{levarBotao}</div>{meio}</div>}
      </div>
    </article>
  );
}

const NOMES_BOLSO: Record<Bolso, string> = { economico: 'Pouco', intermediario: 'No meio', conforto: 'Sem limite' };
/** "Seu bolso" compacto (29/12): um chip só; tocando, abre as três opções. */
function SeuBolso({ bolso, escolher }: { bolso: Bolso; escolher: (b: Bolso) => void }) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => { if (!caixa.current?.contains(e.target as Node)) setAberto(false); };
    document.addEventListener('pointerdown', fora);
    return () => document.removeEventListener('pointerdown', fora);
  }, [aberto]);
  return (
    <div className="vit-bolso" ref={caixa}>
      <button type="button" className="r-btn raio-proprio vit-bolso-chip" aria-haspopup="true" aria-expanded={aberto} onClick={() => setAberto((x) => !x)}>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v2.5M4 7.5V17a2 2 0 0 0 2 2h14V9.5H6.5A2.5 2.5 0 0 1 4 7.5zM16.5 14.2h.01" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        Bolso: <b>{NOMES_BOLSO[bolso]}</b>
        <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {aberto ? (
        <div className="vit-bolso-menu" role="radiogroup" aria-label="Seu bolso">
          {(Object.keys(NOMES_BOLSO) as Bolso[]).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={bolso === k} className="r-btn raio-proprio" onClick={() => { escolher(k); setAberto(false); }}>{NOMES_BOLSO[k]}</button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function FileiraCartoes({ f }: { f: Fileira }) {
  const navegar = useNavigate();
  // Cartão cuja foto não carrega some (cartão em branco parece quebrado).
  const [falhou, setFalhou] = useState<Set<string>>(new Set());
  return (
    <section aria-label={f.titulo} className="vit-fileira">
      <h2>{f.titulo}</h2>
      <p>{f.sub}{f.info ? <Info rotulo="Fonte" style={{ display: 'inline', marginLeft: '8px' }}>{f.info}</Info> : null}</p>
      <div role="list" className="fileira perto-fileira">
        {f.itens.filter((c) => !falhou.has(c.id)).map((c) => (
          <div key={c.id} role="listitem" className="cartao-com-coracao">
          <button type="button" className="r-btn perto-cartao" onClick={() => navegar(c.rota ?? `/lugar/${c.id}`)}
            aria-label={[c.nome, c.selo, c.linha].filter(Boolean).join(', ')}>
            {c.foto ? <FotoMini url={c.foto} className="perto-foto" aoFalhar={() => setFalhou((x) => new Set(x).add(c.id))} /> : (
              // Premiado sem foto ainda: vira medalha com o prêmio (nada de foto inventada).
              <span className="perto-foto vit-medalha" aria-hidden="true">
                <svg width="44" height="44" viewBox="0 0 48 48"><path d="M16 4h6l3 10h-6zM32 4h-6l-3 10h6z" fill="rgba(255,255,255,.55)" /><circle cx="24" cy="29" r="13" fill="none" stroke="#fff" strokeWidth="2.4" /><path d="m24 21.5 2.3 4.7 5.2.8-3.8 3.6.9 5.1-4.6-2.4-4.6 2.4.9-5.1-3.8-3.6 5.2-.8z" fill="#fff" /></svg>
                <em>{c.selo}</em>
              </span>
            )}
            <b>{c.nome}</b>
            {c.foto && c.selo ? <small className="selo-linha">{c.selo}</small> : null}
            {c.linha ? <small className="vit-linha">{c.linha}</small> : c.categoria ? <small>{CATEGORIAS_LUGAR[c.categoria].nome}</small> : null}
          </button>
          {/* 01/01/2027: nos cartões de passagem (o id é de cidade), o coração guarda o destino sem abrir a cidade. */}
          {f.chave === 'passagens' ? <CoracaoDestino destino={{ id: c.id, nome: c.nome }} sobreFoto className="coracao-no-cartao" /> : null}
          </div>
        ))}
      </div>
    </section>
  );
}

export function Vitrine() {
  const [fileiras, setFileiras] = useState<Fileira[] | null>(null);
  const [semRede, setSemRede] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const [posts, setPosts] = useState<Post[]>([]);
  const [social, setSocial] = useState<Map<string, SocialDaFoto>>(new Map());
  const [urls, setUrls] = useState<Map<string, string>>(new Map());
  const [cidades, setCidades] = useState<Map<string, string>>(new Map());
  const [fim, setFim] = useState(false);
  const carregando = useRef(false);
  const fundo = useRef<HTMLDivElement>(null);

  // Bolso (29/12, fundadora): o mesmo "orçamento" do perfil de viajante; sem perfil, fica no aparelho.
  const { preferencias, definirPreferencias } = useViajante();
  const [bolso, setBolsoLocal] = useState<Bolso>(() => preferencias?.orcamento ?? ((localStorage.getItem('voalar.bolso') as Bolso | null) ?? 'economico'));
  const escolherBolso = (b: Bolso) => {
    setBolsoLocal(b); localStorage.setItem('voalar.bolso', b);
    if (preferencias) void definirPreferencias({ ...preferencias, orcamento: b } as Preferencias);
  };
  const { origem } = usePlano();
  const [saida, setSaida] = useState<{ nome: string; iata: string } | null | undefined>(undefined);
  useEffect(() => {
    const de = (c: typeof origem) => (c?.aeroportos?.[0]?.iata ? { nome: c.nome, iata: c.aeroportos[0].iata } : null);
    // 29/12 (desempenho): a mesma cidade em objeto novo não refaz as fileiras (antes, tudo era buscado 2 vezes).
    const trocar = (n: { nome: string; iata: string } | null) => setSaida((a) => (a && n && a.iata === n.iata && a.nome === n.nome ? a : n));
    if (de(origem)) { trocar(de(origem)); return; }
    void carregarPerfil().then((pf) => trocar(de(pf?.origem ?? null))).catch(() => setSaida(null));
  }, [origem]);
  // 29/12: viagens da pessoa por cidade, para o "Levar para a viagem" dos posts.
  const sessaoV = useSessao();
  const [minhas, setMinhas] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    if (!sessaoV) return;
    const hoje = hojeLocal();
    void listarViagens().then((v) => setMinhas(new Map(v.minhas
      .filter((x) => x.status === 'ativo' && x.papel !== 'leitor' && x.destino_id && (!x.data_ida || new Date(Date.parse(x.data_ida) + (x.noites ?? 0) * 864e5).toISOString().slice(0, 10) >= hoje))
      .map((x) => [x.destino_id!, x.id] as const)))).catch(() => {});
  }, [sessaoV]);
  // A busca de voos é uma só por cidade de saída (serve à fileira, ao "Hoje", ao "cabe" e ao "ficou mais barato").
  const [voos, setVoos] = useState<Voos | null>(null);
  const cacheVoos = useRef(new Map<string, Promise<Voos | null>>());
  const voosPromessa = (s: { nome: string; iata: string } | null) => {
    if (!s) return Promise.resolve(null);
    if (!cacheVoos.current.has(s.iata)) cacheVoos.current.set(s.iata, buscarVoosDaSaida(s));
    return cacheVoos.current.get(s.iata)!;
  };
  useEffect(() => { if (saida) void voosPromessa(saida).then(setVoos); }, [saida]); // eslint-disable-line react-hooks/exhaustive-deps
  // "Hoje no voalar" com preço nos três (29/12, fundadora): história e passeio grátis vêm das cidades com passagem.
  const [extrasHoje, setExtrasHoje] = useState<{ historias: ItemHoje[]; gratis: ItemHoje[]; motivos: ItemHoje[] }>({ historias: [], gratis: [], motivos: [] });
  // 01/01/2027: o "Hoje" só mostra cidades com passagem dentro do bolso escolhido.
  const listaNoBolso = voosNoBolso(voos?.lista ?? null, bolso);
  useEffect(() => {
    const ids = (listaNoBolso ?? []).map((d) => d.destino.id).slice(0, 60);
    if (!ids.length) return;
    const nomeDe = new Map((voos?.lista ?? []).map((d) => [d.destino.id, d.destino.nome]));
    // 01/01/2027: lugares e fotos (sem preço) das cidades com passagem ficam 6 h no aparelho; a próxima abertura mostra
    // o "Hoje" sem esperar 4 pedidos. Se algum falhar, nada é guardado (não vira "Hoje" vazio na próxima).
    const chaveExtras = `hoje-extras|${ids.join(',')}`;
    void guardado(chaveExtras, 6 * 3_600_000, () => Promise.all([
      supabase.from('curiosidades').select('id, nome, foto, pais, destino_id').in('destino_id', ids).not('foto', 'is', null).order('fama', { ascending: false }).limit(60),
      supabase.from('lugares').select('id, nome, foto, destino_id').eq('ativo', true).in('destino_id', ids).eq('gratuito', true).not('foto', 'is', null)
        .in('categoria', ['praias', 'parques', 'atracoes', 'historico', 'museus', 'cultura']).order('fama', { ascending: false, nullsFirst: false }).limit(80),
      supabase.from('lugares').select('id, nome, foto, destino_id').eq('ativo', true).in('destino_id', ids).not('foto', 'is', null).not('fama', 'is', null)
        .in('categoria', ['historico', 'museus']).order('fama', { ascending: false }).limit(80),
      // 01/01/2027: lugares com "por que vale" (trecho da Wikipédia) nas cidades com passagem: o "Hoje" um por vez.
      supabase.from('lugares').select('id, nome, foto, destino_id, porque, porque_url, gratuito').eq('ativo', true).in('destino_id', ids)
        .not('foto', 'is', null).not('porque', 'is', null).not('categoria', 'in', '(hospedagem,transporte,trabalho)').order('fama', { ascending: false, nullsFirst: false }).limit(300),
    ]).then((rs) => {
      if (rs.some((r) => r.error)) throw new Error('hoje_extras');
      return rs.map((r) => ({ data: r.data as unknown[] | null })) as [{ data: unknown[] | null }, { data: unknown[] | null }, { data: unknown[] | null }, { data: unknown[] | null }];
    })).then(([c, g, h, mo]) => setExtrasHoje({
      // Pela fama (os mais conhecidos têm fotos melhores); a memória do dia faz a fila andar.
      motivos: (((mo.data ?? []) as { id: string; nome: string; foto: string; destino_id: string; porque: string; porque_url: string | null; gratuito: boolean | null }[]).filter((x) => motivoDeViagem(x.porque, x.nome)).map((x) => ({
        id: x.id, nome: nomeLugar(x.nome), foto: x.foto, linha: '', rota: `/lugar/${x.id}`, destino: x.destino_id, cidade: nomeDe.get(x.destino_id) ?? null,
        motivo: x.porque, motivoUrl: x.porque_url, gratis: x.gratuito === true }))),
      historias: [
        ...embaralhar(((c.data ?? []) as { id: string; nome: string; foto: string; destino_id: string }[]).map((x) => ({
          id: x.id, nome: x.nome, foto: x.foto, linha: '', rota: `/curiosos?c=${x.id}`, destino: x.destino_id, cidade: nomeDe.get(x.destino_id) ?? null }))),
        ...embaralhar(((h.data ?? []) as { id: string; nome: string; foto: string; destino_id: string }[]).map((x) => ({
          id: x.id, nome: nomeLugar(x.nome), foto: x.foto, linha: '', rota: `/lugar/${x.id}`, destino: x.destino_id, cidade: nomeDe.get(x.destino_id) ?? null }))),
      ],
      gratis: embaralhar(((g.data ?? []) as { id: string; nome: string; foto: string; destino_id: string }[]).map((x) => ({
        id: x.id, nome: nomeLugar(x.nome), foto: x.foto, linha: '', rota: `/lugar/${x.id}`, destino: x.destino_id, cidade: nomeDe.get(x.destino_id) ?? null }))),
    }), () => undefined);
  }, [voos, bolso]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (saida === undefined) return;
    setFileiras(null);
    setSemRede(false);
    let vivo = true;
    void carregarFileiras(bolso).catch(() => [] as Fileira[]).then(async (l) => {
      if (!vivo) return;
      // Nada veio (sem rede ou banco fora do ar, 31/12): avisa e tenta de novo, sem esqueleto eterno.
      if (!l.length) { setSemRede(true); return; }
      setFileiras(l);
      const p = fileiraPassagens(saida, bolso, await voosPromessa(saida));
      if (!vivo || !p) return;
      // Entra na posição que o bolso pede, depois das fileiras que vêm antes dela.
      const antes = ORDEM[bolso].slice(0, ORDEM[bolso].indexOf('passagens'));
      setFileiras((atual) => {
        const lista = (atual ?? []).filter((x) => x.chave !== 'passagens');
        const i = lista.filter((x) => antes.includes(x.chave)).length;
        return [...lista.slice(0, i), p, ...lista.slice(i)];
      });
    });
    return () => { vivo = false; };
  }, [bolso, saida, tentativa]);
  useEffect(() => {
    if (!semRede) return;
    const voltou = () => setTentativa((t) => t + 1);
    window.addEventListener('online', voltou); return () => window.removeEventListener('online', voltou);
  }, [semRede]);
  const mais = async () => {
    if (carregando.current || fim) return;
    carregando.current = true;
    const antes = posts[posts.length - 1]?.criada_em ?? null;
    const { data } = await supabase.rpc('feed_publico', { antes, limite: 8 });
    const novos = (data ?? []) as Post[];
    const [u, c, so] = await Promise.all([urlsDasFotos(novos), cidadesDe(novos), socialDasFotos(novos.map((n) => n.foto_ids?.[0]).filter((x): x is string => Boolean(x)))]);
    setSocial((m) => new Map([...m, ...so]));
    setUrls((m) => new Map([...m, ...u]));
    setCidades((m) => new Map([...m, ...c]));
    setPosts((l) => [...l, ...novos.filter((n) => !l.some((x) => x.avaliacao_id === n.avaliacao_id))]);
    if (novos.length < 8) setFim(true);
    carregando.current = false;
  };
  useEffect(() => { void mais(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const el = fundo.current;
    if (!el || fim) return;
    const o = new IntersectionObserver((e) => { if (e[0]?.isIntersecting) void mais(); }, { rootMargin: '600px' });
    o.observe(el);
    return () => o.disconnect();
  }); // eslint-disable-line react-hooks/exhaustive-deps

  // Intercala: dois posts, uma fileira; o que sobrar de fileiras vem no fim.
  // "Hoje no voalar" tira um item de cada fileira; ele não se repete logo abaixo.
  const itensHoje = escolherHoje(listaNoBolso, voos?.fotos ?? new Map(), extrasHoje.historias, extrasHoje.gratis, extrasHoje.motivos);
  const usadosHoje = new Set(itensHoje.map((i) => i.id));
  const blocos: React.ReactNode[] = [];
  const fs = (fileiras ?? []).map((f) => ({ ...f, itens: f.itens.filter((c) => !usadosHoje.has(c.id)) })).filter((f) => f.itens.length >= 3);
  // A fileira de passagens tem botões "Até R$ X" (só o preço da passagem, que é o que temos de verdade).
  const fileira = () => {
    const f = fs.shift();
    if (!f) return;
    blocos.push(f.chave === 'passagens' && saida
      ? <CabeEmQuanto key="passagens" lista={voos?.lista ?? null} fotos={voos?.fotos ?? new Map()} saida={saida.nome} inicial={{ economico: 500, intermediario: 1200, conforto: 0 }[bolso]} fora={usadosHoje} />
      : <FileiraCartoes key={f.chave} f={f} />);
  };
  fileira();
  posts.forEach((p, i) => {
    blocos.push(<CartaoPost key={p.avaliacao_id} p={p} urls={urls} cidade={cidades.get(p.destino_id) ?? null} social={p.foto_ids?.[0] ? social.get(p.foto_ids[0]) ?? { curtidas: 0, euCurti: false, comentarios: 0 } : null} aoSocial={(x) => setSocial((m) => new Map(m).set(p.foto_ids[0]!, x))}
      viagem={minhas.get(p.destino_id) ?? null} dica={minhas.has(p.destino_id) && !blocos.some((x) => (x as { type?: unknown; props?: { viagem?: string | null } }).type === CartaoPost && Boolean((x as { props: { viagem?: string | null } }).props.viagem))} />);
    if (i % 2 === 1) fileira();
  });
  while (fs.length) fileira();

  return (
    <div className="vitrine">
      <SeuBolso bolso={bolso} escolher={escolherBolso} />
      {saida === null ? <DeOndeSai /> : null}
      <FicouMaisBarato lista={voos?.lista ?? null} />
      <HojeNoVoalar itens={itensHoje} temPreco={itensHoje.some((i) => i.linha.startsWith('Ida e volta'))} />
      <EspecialDaEpoca />
      {saida ? <NaSuaCidade cidade={saida.nome} /> : null}
      {fileiras ? blocos : semRede ? (
        <div role="alert" className="vit-sem-rede">
          <p>Sem conexão agora.</p>
          <button type="button" className="r-btn" onClick={() => setTentativa((t) => t + 1)}>Tentar de novo</button>
        </div>
      ) : <div className="mural-esqueleto" role="status" aria-label="Carregando" />}
      <div ref={fundo} aria-hidden="true" style={{ height: '1px' }} />
    </div>
  );
}

/**
 * 01/01/2027 (auditoria): sem cidade de saída (sem conta, ou conta sem cidade) o Descobrir não mostrava passagens e não
 * dizia por quê. Uma pergunta só, com o mesmo campo e a mesma gravação do "Para onde dá" (salvarCidadeDeSaida):
 * sem conta fica só neste aparelho (plano.origem) e vai para o perfil ao criar a conta; com conta grava no perfil.
 */
function DeOndeSai() {
  const campo = useCampoCidade('', null);
  useEffect(() => { if (campo.escolhida) void salvarCidadeDeSaida(campo.escolhida); }, [campo.escolhida]);
  return (
    <section className="vit-saida" aria-label="Cidade de onde você sai">
      <label htmlFor="vit-saida"><b>De onde você sai?</b> Mostramos as passagens mais baratas.</label>
      <input id="vit-saida" className="r-input" placeholder="Sua cidade" value={campo.texto}
        onChange={(e) => campo.digitar(e.target.value)} onFocus={campo.focar} {...campo.atributos} aria-expanded={campo.sugestoes.length > 0} />
      <SugestoesCidade campo={campo} />
      <Info rotulo="Privacidade" style={{ marginTop: '6px' }}>Sem conta, a cidade fica só neste aparelho. Ao criar a conta, ela vai para o seu perfil, que você pode mudar a qualquer hora.</Info>
    </section>
  );
}
