import { fotoNaMedida } from '../../lib/fotoCommons';
import { CoracaoQueroIr } from '../../ui/CoracaoQueroIr';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { hojeLocal, fimDaViagem } from '../../lib/datas';
import { fotoIlustrativa, ILUSTRATIVAS_LIGADAS } from '../../lib/ilustrativa';
import { Check } from '../../ui/check';
import { tipoDoNome, variar } from '../../lib/variar';

/** Obra de trânsito não é passeio (29/12): rótula, viaduto, trevo, complexo viário, túnel, passarela. */
const VIARIO = /^(r[oó]tula|viaduto|trevo|complexo vi[aá]rio|elevado|passarela|t[uú]nel|rodovia|anel vi[aá]rio|entroncamento)\b/i;
import { Info } from '../../ui/info';
import { useNavigate } from 'react-router-dom';

import '../../styles/feed.css';
import { DESTINO_CURADORIA, horarioLegivel, LUGARES } from '../../lib/catalogo';
import { basePorId, capasPorCategoria, type CategoriaLugar, CATEGORIAS_LUGAR, type Destino, feedLugares, type LugarBase, baralhoMisto, lugaresCuriosos, lugaresEmAlta, muralGeral, nomeTipo, ORDEM_CATEGORIAS, paraLugar, precoVigente } from '../../lib/lugares';
import { dinheiro } from '../../lib/moedas';
import { curtidas } from '../../ui/videoTiktok';
import { afinidade, filtrar, NOME_CATEGORIA, type Lugar } from '../../lib/planejador';
import { listarViagens } from '../../lib/viagens';
import { curiosidades, type Curiosidade } from '../../lib/curiosidades';
import { fotosAprovadas } from '../../lib/fotosEnviadas';
import { useViajante } from '../../state/viajante';
import { FotoLugar, temFoto } from '../../ui/foto';
import { nomeLugar } from '../../lib/nomeLugar';
import { Cartas, type CartaLugar } from './Cartas';

/** Um post do feed: lugar da base (com foto do Commons ou cartão de texto) ou da curadoria de Paris. */
interface Post {
  id: string;
  nome: string;
  tipo: string;
  bairro: string | null;
  foto: string | null;
  fotoPagina: string | null;
  curioso?: string | null;
  /** Crédito de foto enviada por quem foi (@usuario), quando a foto não é do Commons. */
  creditoEnviada?: string | null;
  curadoria: boolean;
  categoria: CategoriaLugar | null;
  gratuito: boolean;
  horario: string | null;
  cozinha: string | null;
  /** Restaurante, café ou bar sem foto: foto ilustrativa do tipo (D-093). */
  ilustrativa?: string | null;
  lat?: number;
  lon?: number;
  lugar: Lugar | null;
  /** D-195: curtidas do vídeo público mais visto e preço dito nele (só se ainda vale). */
  curtidas?: number | null;
  precoVideo?: string | null;
}

const deBase = (b: LugarBase): Post => ({
  id: b.id, nome: nomeLugar(b.nome), tipo: nomeTipo(b.tipo), bairro: b.bairro, foto: b.foto, fotoPagina: b.foto_pagina, curioso: b.curioso ?? null, curadoria: false, categoria: b.categoria,
  gratuito: b.gratuito === true, horario: b.horario, cozinha: b.cozinha, lat: b.lat, lon: b.lon, lugar: paraLugar(b),
  ilustrativa: b.foto || !ILUSTRATIVAS_LIGADAS ? null : (fotoIlustrativa(b)?.arquivo ?? null),
  curtidas: b.redes_curtidas ?? null,
  precoVideo: b.preco_fonte === 'vídeo' && b.preco_min_centavos != null && b.preco_moeda && precoVigente(b) ? dinheiro(b.preco_min_centavos, b.preco_moeda) : null,
});
const deCuradoria = (l: Lugar): Post => ({
  id: l.id, nome: l.nome, tipo: NOME_CATEGORIA[l.categoria], bairro: l.area || null, foto: null, fotoPagina: null, curadoria: true, categoria: null,
  gratuito: l.custo === 0, horario: l.horario ?? null, cozinha: null, lat: l.lat, lon: l.lon, lugar: l,
});

/** Rótulo curto da categoria, para o selo do postal. */
const SELO: Partial<Record<CategoriaLugar, string>> = {
  restaurantes: 'Comer', bares: 'Bar', cafes: 'Café', 'vida-noturna': 'Noite', parques: 'Verde', praias: 'Praia', museus: 'Museu', historico: 'História',
  cultura: 'Cultura', compras: 'Compras', mercados: 'Feira', lazer: 'Lazer', atracoes: 'Ponto', hospedagem: 'Pouso', trabalho: 'Rede',
};
const hojeCurto = () => new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '').toUpperCase();

function Postal({ p, cidade, aoAbrir, viagemDoDestino, someSemFoto = false }: { p: Post; cidade: string; aoAbrir: () => void; viagemDoDestino: string | null; someSemFoto?: boolean }) {
  const { salvos, alternarSalvo, preferencias } = useViajante();
  const quero = salvos.includes(p.id);
  const [carimbou, setCarimbou] = useState(false);
  const ultimoToque = useRef(0);
  const navegar = useNavigate();
  const motivos = preferencias && p.lugar ? afinidade(p.lugar, preferencias).motivos.filter((m) => m !== 'nível da viagem') : [];
  const marcar = () => { if (!quero) setCarimbou(true); void alternarSalvo(p.id); };
  // Dois toques na frente carimbam "Quero ir"; um toque abre o lugar.
  const tocar = () => {
    const agora = Date.now();
    if (agora - ultimoToque.current < 320) {
      ultimoToque.current = 0;
      if (!quero) marcar();
      return;
    }
    ultimoToque.current = agora;
    setTimeout(() => { if (ultimoToque.current === agora) aoAbrir(); }, 330);
  };
  const [fotoFalhou, setFotoFalhou] = useState(false);
  // 29/12: o Commons às vezes recusa por excesso de pedidos (429). Tenta de novo duas vezes, com intervalo.
  const [tentativa, setTentativa] = useState(0);
  const falhouFoto = () => { if (tentativa < 2) setTimeout(() => setTentativa((t) => t + 1), 1500 * (tentativa + 1)); else setFotoFalhou(true); };
  const srcFoto = p.foto ? (tentativa ? `${p.foto}${p.foto.includes('?') ? '&' : '?'}t=${tentativa}` : p.foto) : null;
  const temImagem = p.curadoria ? temFoto(p.id) : Boolean(p.foto) && !fotoFalhou;
  // No mural geral (todas as cidades), card cuja foto não carregou some: quem chega pela primeira vez acha que quebrou.
  // Foto que falhou de vez: o cartão some (cartão branco parece app quebrado). Vale para todo mural.
  if (fotoFalhou) return null;
  const selo = (p.categoria && SELO[p.categoria]) || 'Lugar';
  const fatos = [
    p.curtidas ? `${curtidas(p.curtidas)} no TikTok` : null,
    p.precoVideo ? `a partir de ${p.precoVideo}` : null,
    p.cozinha ? `Cozinha ${p.cozinha.replace(/_/g, ' ').replace(/;/g, ', ')}` : null,
    p.gratuito ? 'Grátis' : null,
    p.horario ? `Abre ${horarioLegivel(p.horario)}` : null,
  ].filter(Boolean) as string[];

  return (
    <article className="postal" aria-label={p.nome}>
      <div className="postal-frente" role="button" tabIndex={0} aria-label={`${p.nome}: toque para ver, dois toques para marcar Quero ir`} onClick={tocar} onKeyDown={(e) => e.key === 'Enter' && aoAbrir()}
        style={temImagem || p.ilustrativa ? undefined : { aspectRatio: '16 / 9' }}>
        {temImagem ? (
          <>
            {p.curadoria ? <FotoLugar id={p.id} proporcao="4 / 3" credito={false} /> : <img key={tentativa} src={srcFoto!} alt={`Foto de ${p.nome}`} loading="lazy" draggable={false} onError={falhouFoto} />}
            <div className="postal-legenda"><small>{cidade} · {p.curioso ? (/^curios/i.test(p.curioso) ? 'Curioso' : `Curioso · ${p.curioso}`) : p.tipo}</small><b>{p.nome}</b></div>
            <span className="postal-selo" aria-hidden="true"><span><i>{selo[0]}</i>{selo}</span></span>
          </>
        ) : p.ilustrativa ? (
          <>
            <img src={`${import.meta.env.BASE_URL}${p.ilustrativa}`} alt="Foto ilustrativa do tipo de comida" loading="lazy" draggable={false} />
            <div className="postal-legenda"><small>{cidade} · {p.tipo} · foto ilustrativa</small><b>{p.nome}</b></div>
            <span className="postal-selo" aria-hidden="true"><span><i>{selo[0]}</i>{selo}</span></span>
          </>
        ) : (
          <div className="postal-sem-foto" style={{ height: '100%' }}>
            <span className="vazio" aria-hidden="true">sem foto livre ainda</span>
            <small>{cidade} · {p.tipo}</small>
            <b>{p.nome}</b>
          </div>
        )}
        {quero ? <span className={`postal-carimbo${carimbou ? ' novo' : ''}`} aria-hidden="true"><small>{cidade.slice(0, 16)}</small>Quero ir<small>{hojeCurto()}</small></span> : null}
      </div>
      {temImagem && p.creditoEnviada ? <div style={{ textAlign: 'right', fontSize: '12px', lineHeight: '24px', color: 'var(--texto-sec)', padding: '0 4px' }}>Foto: {p.creditoEnviada}</div> : null}
      {/* 26/12: sem "Foto: Commons" em cada card; autor e licença ficam na página do lugar e no Info abaixo do mural. */}

      <div className="postal-verso">
        <div>
          {motivos.length ? <span style={{ fontWeight: 600, color: 'var(--verde)' }}>Combina: {motivos.join(' · ')}</span> : null}
          {fatos.length ? <div style={{ color: 'var(--texto-sec)', fontSize: '13px', lineHeight: '18px', marginTop: '4px' }}>{fatos.join(' · ')}</div> : null}
        </div>
        <i aria-hidden="true" />
        <div className="postal-endereco">
          <div>{p.nome}</div>
          {p.bairro ? <div>{p.bairro}</div> : null}
          <div>{cidade}</div>
        </div>
      </div>

      <div className="postal-acoes">
        <CoracaoQueroIr marcado={quero} aoTocar={marcar} nome={p.nome} />
        {/* D-100: embaixo da foto só o coração. "No roteiro" aparece só quando a pessoa veio da viagem escolher lugares. */}
        {p.lugar && viagemDoDestino ? (
          <button type="button" className="r-btn postal-acao" onClick={() => navegar(`/lugar/${p.id}?viagem=${viagemDoDestino}`)}>No roteiro</button>
        ) : null}
        {typeof p.lat === 'number' && typeof p.lon === 'number' ? (
          <a className="postal-acao" href={`https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}`} target="_blank" rel="noreferrer">Mapa</a>
        ) : null}
        <span style={{ flex: 1 }} />
        <button type="button" className="r-btn postal-acao" onClick={aoAbrir} style={{ color: 'var(--azul)' }}>Ver ›</button>
      </div>
    </article>
  );
}

/** Colunas do mosaico pela largura da tela: 2 no celular, 3 no tablet, 4 no computador. */
function useColunas(): number {
  const calc = () => (typeof window === 'undefined' ? 2 : window.innerWidth >= 1100 ? 4 : window.innerWidth >= 700 ? 3 : 2);
  const [n, setN] = useState(calc);
  useEffect(() => {
    const ao = () => setN(calc());
    window.addEventListener('resize', ao);
    return () => window.removeEventListener('resize', ao);
  }, []);
  return n;
}

/**
 * Mosaico estilo Pinterest (D-094): colunas com fotos de alturas diferentes. 29/12 (fundadora: "mal formatada"):
 * cada item novo vai para a coluna mais curta, medida na tela; o que já foi posto não muda de lugar ao carregar mais.
 */
function Mosaico<T>({ itens, chave, render }: { itens: T[]; chave: (t: T) => string; render: (t: T, i: number) => ReactNode }) {
  const n = useColunas();
  const caixas = useRef<(HTMLDivElement | null)[]>([]);
  const lugar = useRef<{ n: number; m: Map<string, number> }>({ n, m: new Map() });
  const [, refazer] = useState(0);
  if (lugar.current.n !== n) lugar.current = { n, m: new Map() };
  const m = lugar.current.m;
  // Altura medida de cada coluna + estimativa dos que ainda não foram desenhados.
  const altura = Array.from({ length: n }, (_, c) => caixas.current[c]?.offsetHeight ?? 0);
  const largura = caixas.current[0]?.offsetWidth || 170;
  for (const t of itens) {
    const k = chave(t);
    if (m.has(k)) continue;
    let c = 0; for (let j = 1; j < n; j++) if (altura[j]! < altura[c]! - 1) c = j;
    m.set(k, c);
    altura[c]! += largura * 1.25 + 60;
  }
  // Depois que as fotos carregam, as alturas reais mudam: os próximos itens já usam a medida nova.
  useEffect(() => {
    const ro = new ResizeObserver(() => refazer((x) => x + 1));
    for (const el of caixas.current) if (el) ro.observe(el);
    return () => ro.disconnect();
  }, [n]);
  const colunas = Array.from({ length: n }, (_, c) => itens.map((t, i) => [t, i] as const).filter(([t]) => m.get(chave(t)) === c));
  return (
    <>
    <div className="mural-pins" style={{ ['--colunas' as string]: n }}>
      {colunas.map((col, c) => (
        <div key={c} className="mural-coluna" ref={(el) => { caixas.current[c] = el; }}>
          {col.map(([t, i]) => <div key={chave(t)} className={`pin pin-${i % 6}`}>{render(t, i)}</div>)}
        </div>
      ))}
    </div>
    <Info rotulo="Fonte das fotos" style={{ marginTop: '8px' }}>Fotos: Wikimedia Commons ou de quem foi. Autor e licença na página de cada lugar.</Info>
    </>
  );
}

/**
 * Mural de cartões-postais (D-031/D-032): selos por categoria, cada lugar um postal (frente com foto
 * e selo, verso com o porquê e o endereço), "Quero ir" carimba o postal, rolagem sem fim.
 * Só fotos livres de verdade (Wikimedia Commons); lugar sem foto aparece como o verso do postal.
 */
export function FeedLugares({ destino, aoAbrir, viagem, categoria: inicial = null, selos = false }: { destino: Destino; aoAbrir: (id: string) => void; viagem: string | null; categoria?: CategoriaLugar | 'curiosos' | 'em-alta' | null; selos?: boolean }) {
  const { preferencias } = useViajante();
  const [categoria, setCategoria] = useState<CategoriaLugar | 'curiosos' | 'em-alta' | null>(inicial);
  const [posts, setPosts] = useState<Post[]>([]);
  const [pagina, setPagina] = useState(0);
  const [fim, setFim] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [capas, setCapas] = useState<Map<CategoriaLugar, LugarBase>>(new Map());
  const [quebradas, setQuebradas] = useState<Set<CategoriaLugar>>(new Set());
  const [viagemDoDestino, setViagemDoDestino] = useState<string | null>(viagem);
  const fundo = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void capasPorCategoria(destino.id).then(setCapas);
    if (viagem) return;
    // Quem já tem viagem para esta cidade adiciona direto no roteiro dela.
    void listarViagens().then(({ minhas }) => {
      const hoje = hojeLocal();
      const v = minhas.find((x) => x.destino_id === destino.id && x.status === 'ativo' && x.papel !== 'leitor' && fimDaViagem(x) >= hoje);
      setViagemDoDestino(v?.id ?? null);
    });
  }, [destino.id, viagem]);

  useEffect(() => { setPosts([]); setPagina(0); setFim(false); }, [destino.id, categoria]);

  useEffect(() => {
    if (fim) return;
    let vivo = true;
    setCarregando(true);
    void (categoria === 'curiosos' ? lugaresCuriosos([destino.id], pagina) : categoria === 'em-alta' ? lugaresEmAlta(destino.id, pagina) : feedLugares(destino.id, pagina, categoria)).then(async ({ itens, fim: acabou }) => {
      // Sem foto do Commons: usa a foto aprovada de quem foi (D-034).
      const semFoto = itens.filter((i) => !i.foto).map((i) => i.id);
      const enviadas = semFoto.length ? await fotosAprovadas(semFoto) : new Map();
      if (!vivo) return;
      let novos = itens.map((i) => {
        const p = deBase(i);
        const f = enviadas.get(i.id)?.find((x: { tipo: string }) => x.tipo !== 'video');
        return f ? { ...p, foto: f.url, fotoPagina: null, creditoEnviada: f.usuario ? `@${f.usuario}` : 'quem foi' } : p;
      });
      if (pagina === 0 && destino.id === DESTINO_CURADORIA && !categoria) novos = [...LUGARES.filter((l) => temFoto(l.id)).map(deCuradoria), ...novos];
      // Dentro de cada página, o que mais combina com o jeito de viajar vem antes (fotos primeiro).
      // Em alta: a ordem é a das curtidas (D-195), não a do jeito de viajar.
      if (preferencias && categoria !== 'em-alta') {
        // "Para você": o que a pessoa não come ou não quer (D-041) não aparece.
        if (!categoria) novos = novos.filter((x) => !x.lugar || filtrar([x.lugar], preferencias).length > 0);
        const pontos = (x: Post) => (x.lugar ? afinidade(x.lugar, preferencias).pontos : 0) + (x.foto || x.curadoria ? 100 : 0);
        novos.sort((a, b) => pontos(b) - pontos(a));
      }
      setPosts((atual) => {
        // Sem repetir nome nem foto (26/12): o mesmo lugar às vezes vem duas vezes da base com nomes diferentes (MASP).
        const vistos = new Set(atual.flatMap((x) => [x.nome.toLowerCase(), x.foto ?? '']).filter(Boolean));
        const novo = (x: Post) => { const k = [x.nome.toLowerCase(), x.foto ?? ''].filter(Boolean); if (k.some((c) => vistos.has(c))) return false; k.forEach((c) => vistos.add(c)); return true; };
        // 29/12: variedade (nada de cinco fontes seguidas), considerando o que já está na tela.
        return [...atual, ...variar(novos.filter((x) => !VIARIO.test(x.nome)).filter(novo), atual, (x) => ({ tipo: tipoDoNome(x.nome, x.tipo && x.tipo !== 'Lugar' ? x.tipo : null), categoria: x.categoria ?? null }))];
      });
      setFim(acabou);
      setCarregando(false);
    });
    return () => { vivo = false; };
  }, [destino.id, categoria, pagina, fim, preferencias]);

  // Rolagem sem fim: perto do fim da lista, carrega a próxima página.
  useEffect(() => {
    const alvo = fundo.current;
    if (!alvo || fim) return;
    const obs = new IntersectionObserver((e) => { if (e[0]?.isIntersecting && !carregando) setPagina((n) => n + 1); }, { rootMargin: '600px' });
    obs.observe(alvo);
    return () => obs.disconnect();
  }, [carregando, fim, posts.length]);

  const cats = useMemo(() => ORDEM_CATEGORIAS.filter((c) => c !== 'transporte' && (capas.has(c) || !capas.size)), [capas]);

  return (
    <section aria-label={`Feed de lugares em ${destino.nome}`}>
      {/* 26/12: os selos repetiam a fileira de filtros de cima; ficam desligados. */}
      {selos ? (
      <div className="mural-selos" role="group" aria-label="Selos por categoria">
        <button type="button" className="r-btn mural-selo" aria-pressed={!categoria} onClick={() => setCategoria(null)}>
          <span className="mural-selo-borda"><span style={{ fontSize: '16px' }}>Bo</span></span>Para você
        </button>
        <button type="button" className="r-btn mural-selo" aria-pressed={categoria === 'curiosos'} onClick={() => setCategoria(categoria === 'curiosos' ? null : 'curiosos')}>
          <span className="mural-selo-borda"><span style={{ fontSize: '15px' }}>?!</span></span>Curiosos
        </button>
        {cats.map((c) => {
          const capa = capas.get(c);
          return (
            <button key={c} type="button" className="r-btn mural-selo" aria-pressed={categoria === c} onClick={() => setCategoria(categoria === c ? null : c)}>
              <span className="mural-selo-borda"><span>{capa?.foto && !quebradas.has(c) ? <img {...fotoNaMedida(capa.foto)} alt="" loading="lazy" onError={() => setQuebradas((q) => new Set(q).add(c))} /> : CATEGORIAS_LUGAR[c].nome[0]}</span></span>
              {CATEGORIAS_LUGAR[c].nome.split(' ')[0]}
            </button>
          );
        })}
      </div>
      ) : null}
      <Mosaico itens={posts} chave={(p) => p.id} render={(p) => <Postal p={p} cidade={destino.nome} aoAbrir={() => aoAbrir(p.id)} viagemDoDestino={viagemDoDestino} />} />
      {carregando ? <div className="mural-esqueleto" role="status" aria-label="Carregando mais lugares" /> : null}
      <div ref={fundo} style={{ height: '1px' }} />
      {fim && !carregando ? (
        <p style={{ fontSize: '13px', lineHeight: '18px', color: 'var(--texto-sec)', textAlign: 'center', margin: '16px 0 0' }}>
          {posts.length ? 'Você viu tudo por aqui.' : 'Nada nesta categoria ainda.'}
        </p>
      ) : null}
    </section>
  );
}

/**
 * Descobrir sem escolher cidade (D-036): postais de várias cidades — favoritas e das próximas
 * viagens primeiro, depois as que têm mais lugares fotografados — intercaladas, rolagem sem fim.
 */
export function FeedGeral({ cidades, aoAbrir }: { cidades: { destino_id: string; nome: string }[]; aoAbrir: (id: string) => void }) {
  const { preferencias } = useViajante();
  const navegar = useNavigate();
  const [categoria, setCategoria] = useState<CategoriaLugar | 'curiosos' | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [pagina, setPagina] = useState(0);
  const [fim, setFim] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const ids = cidades.map((c) => c.destino_id);
  const nomesExtras = useRef(new Map<string, string>());
  const nome = useMemo(() => new Map(cidades.map((c) => [c.destino_id, c.nome])), [cidades]);
  const chave = ids.join(',');

  useEffect(() => { setPosts([]); setPagina(0); setFim(false); }, [chave, categoria]);
  useEffect(() => {
    if (fim || !ids.length) return;
    let vivo = true;
    setCarregando(true);
    // Sem filtro: baralho misto (3 do Brasil e 2 de fora a cada 5, um tema por carta).
    const carregar = !categoria
      ? baralhoMisto(pagina, (b) => Boolean(b.foto)).then((r) => { r.nomes.forEach((v, k) => nomesExtras.current.set(k, v)); return r; })
      : categoria === 'curiosos' ? lugaresCuriosos(ids, pagina) : muralGeral(ids, pagina, categoria);
    void carregar.then(({ itens, fim: acabou }) => {
      if (!vivo) return;
      // D-100: no mural geral só entra o que tem foto (as imagens são o principal); sem foto continua na lista da cidade.
      let novos = itens.map(deBase).filter((x) => (x.curadoria ? temFoto(x.id) : Boolean(x.foto || x.ilustrativa)));
      if (preferencias) {
        // No baralho misto a ordem é a regra (Brasil/fora e temas); o jeito de viajar só ordena os filtros.
        if (categoria) {
          const pontos = (x: Post) => (x.lugar ? afinidade(x.lugar, preferencias).pontos : 0);
          novos = [...novos].sort((a, b) => pontos(b) - pontos(a));
        }
      }
      setPosts((atual) => [...atual, ...novos.filter((x) => !atual.some((y) => y.id === x.id || (!!x.foto && y.foto === x.foto)))]);
      setFim(acabou);
      setCarregando(false);
    });
    return () => { vivo = false; };
  }, [chave, categoria, pagina, fim, preferencias]); // eslint-disable-line react-hooks/exhaustive-deps


  const cartas = useMemo<CartaLugar[]>(() => posts.map((p) => ({
    id: p.id, nome: p.nome, cidade: nome.get(basePorId(p.id)?.destino_id ?? '') ?? nomesExtras.current.get(basePorId(p.id)?.destino_id ?? '') ?? '', tipo: p.tipo, foto: p.foto, curadoria: p.curadoria, curioso: p.curioso, porque: basePorId(p.id)?.porque ?? null, gratuito: p.gratuito, categoria: p.categoria ?? p.lugar?.categoria ?? null, tipoBase: basePorId(p.id)?.tipo ?? null,
  })), [posts, nome]);
  return (
    <section aria-label="Mural de lugares">
      {/* D-100: no mural geral, só as fotos (sem fileira de categorias). Categorias ficam dentro de cada cidade. */}
      {/* 28/12 (fundadora): no mural geral, cartas de arrastar no lugar da grade. Direita: Quero ir; esquerda: pula. */}
      <Cartas itens={cartas} aoAbrir={aoAbrir} fim={fim} pedirMais={() => { if (!carregando && !fim) setPagina((n) => n + 1); }} />
    </section>
  );
}

/** Convite para as Curiosidades do mundo (D-039), no topo do Descobrir. */
export function ConviteCuriosidades() {
  const navegar = useNavigate();
  const [c, setC] = useState<Curiosidade | null>(null);
  useEffect(() => void curiosidades(0, 1).then((l) => setC(l[0] ?? null)), []);
  if (!c) return null;
  return (
    <button type="button" className="r-btn convite-curiosidades" onClick={() => navegar(`/curiosos?c=${c.id}`)} aria-label={`Curiosidades do mundo: ${c.nome}`}
      style={{ position: 'relative', display: 'block', width: '100%', height: '150px', marginTop: '12px', overflow: 'hidden', background: 'var(--fundo-escuro)', textAlign: 'left' }}>
      <img {...fotoNaMedida(c.foto)} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: 'saturate(1.1) contrast(1.05) brightness(0.8)' }} onError={() => setC(null)} />
      <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '30px 14px 12px', background: 'linear-gradient(transparent, rgba(6,14,36,.85))', color: '#fff' }}>
        <span style={{ display: 'block', font: "600 13px/17px 'Inter'", color: 'var(--amarelo)' }}>Curiosidades do mundo</span>
        <span style={{ display: 'block', font: "600 19px/23px 'Inter'", letterSpacing: '-0.02em' }}>{c.nome}</span>
        <span style={{ display: 'block', fontSize: '13px', opacity: 0.9 }}>Lugares estranhos e incríveis. Ver ›</span>
      </span>
    </button>
  );
}
