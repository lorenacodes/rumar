import { useEffect, useRef, useState, type PointerEvent as PE } from 'react';
import { useNavigate } from 'react-router-dom';

import frases from '../../dados/fraseDestinos.json';
import perfis from '../../dados/perfilDestinos.json';
import { supabase } from '../../lib/supabase';
import { FotoDestino, temFoto } from '../../ui/foto';
import '../../styles/baralhoDestinos.css';

/**
 * Início sem conta como baralho (31/12, fundadora escolheu): uma cidade por vez, arrasta para a direita = amei,
 * esquerda = não amei. Rodadas de 5 cartas variadas; no fim, as que amou e o gosto dela; criar conta guarda.
 * Genérico: cidades da curadoria (destinos.tipos) que têm foto. Nada de preço inventado.
 */
type Dest = { id: string; nome: string; pais: string | null; regiao_nome: string | null; tipos: string[] | null; peso: number | null };
const TIPO: Record<string, string> = { praia: 'praia', natureza: 'natureza', historica: 'história', cultural: 'cultura', gastronomia: 'comida boa', aventura: 'aventura', rural: 'campo', entretenimento: 'diversão' };
const PAIS: Record<string, string> = { BR: 'Brasil', PT: 'Portugal', FR: 'França', IT: 'Itália', ES: 'Espanha', AR: 'Argentina', CL: 'Chile', UY: 'Uruguai', GB: 'Reino Unido', US: 'Estados Unidos' };
/** Frase de desejo escrita à mão por cidade, conferida no artigo da Wikipédia citado (curadoria, 31/12). */
const FRASES = frases as unknown as Record<string, { frase: string; fonte: string; url: string }>;
const PERFIS = perfis as unknown as Record<string, { publico?: Record<string, number> }>;
const FRASE: Record<string, string> = { casal: 'vão em casal', familia: 'vão em família', amigos: 'vão com amigos' };
export const CHAVE_QUERO = 'voalar.quero-ir';
/** Cartas por rodada: 5 dá para entender o gosto (fundadora, 31/12). */
const RODADA = 5;
/** A primeira rodada cobre gostos diferentes: um de cada, para aprender do que a pessoa gosta. */
const VARIEDADE = ['praia', 'historica', 'natureza', 'gastronomia', 'fora'];

/** Mistura estável por dia: muda a ordem a cada dia, igual para todos naquele dia. */
function embaralhar<T extends { id: string }>(l: T[]): T[] {
  const dia = new Date().toISOString().slice(0, 10);
  const h = (s: string) => { let x = 0; for (const c of s + dia) x = (x * 31 + c.charCodeAt(0)) | 0; return x; };
  return [...l].sort((a, b) => h(a.id) - h(b.id));
}

function onde(d: Dest) {
  const pais = d.pais ? PAIS[d.pais.toUpperCase()] ?? d.pais : null;
  return d.pais?.toUpperCase() === 'BR' ? d.regiao_nome ?? 'Brasil' : pais;
}
/** Quem vai (pesquisa com fonte, perfilDestinos.json), quando temos. */
function quemVai(d: Dest): string | null {
  const p = PERFIS[d.id]?.publico;
  if (!p) return null;
  const [k, v] = Object.entries(p).filter(([k]) => FRASE[k]).sort((a, b) => b[1] - a[1])[0] ?? [];
  return k && v ? `${v}% ${FRASE[k]}` : null;
}
/** Os lugares mais conhecidos da cidade (lugares.fama: páginas na Wikipédia, Wikidata). Sem estádio nem hotel. */
const CATS = ['atracoes', 'historico', 'praias', 'parques', 'museus', 'cultura', 'mercados'];
const limpo = (n: string) => n.replace(/\s*\([^)]*\)\s*$/, '').replace(/^(Monumento Natural|Bairro) d[aoe]s? /, '').replace(/ D([aoe]s?) /g, ' d$1 ');
/** Fora: comércio, escritório e estádio que a Wikidata marca como atração. */
const FORA = /business|center|centre|shopping|estádio|arena|stadium|hotel|edifício|torre empresarial|[&\d]|\b(museum|memorial|building|tower|bridge|square|street|station|gallery|hall|church|cathedral|palace|garden|gardens|park|market|house|center|of|the)\b/i;

function variada(l: Dest[]): Dest[] {
  const usados = new Set<string>(); const topo: Dest[] = [];
  for (const g of VARIEDADE) {
    const d = l.find((x) => !usados.has(x.id) && (g === 'fora' ? x.pais?.toUpperCase() !== 'BR' : x.pais?.toUpperCase() === 'BR' && (x.tipos ?? [])[0] === g))
      ?? l.find((x) => !usados.has(x.id) && (g === 'fora' ? x.pais?.toUpperCase() !== 'BR' : (x.tipos ?? []).includes(g)));
    if (d) { usados.add(d.id); topo.push(d); }
  }
  return [...topo, ...l.filter((x) => !usados.has(x.id))];
}
/** "praia e história": os tipos que mais aparecem nas cidades que a pessoa amou. */
function gosto(l: Dest[]): string | null {
  const n = new Map<string, number>();
  for (const d of l) for (const t of d.tipos ?? []) n.set(t, (n.get(t) ?? 0) + 1);
  const top = [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([t]) => TIPO[t] ?? t);
  return top.length ? top.join(' e ') : null;
}
/** Ícone cresce e aparece conforme a carta vai para o lado. */
const fase = (d: number) => { const t = Math.max(0, Math.min(1, d / 110)); return { opacity: t, transform: `translateY(-50%) scale(${0.4 + t * 0.8})` }; };
const juntar = (l: string[]) => l.join(', ').replace(/, ([^,]*)$/, ' e $1');

export function BaralhoDestinos() {
  const navegar = useNavigate();
  const [lista, setLista] = useState<Dest[] | null>(null);
  const [famosos, setFamosos] = useState<Record<string, string[]>>({});
  const [pos, setPos] = useState(0);
  const [inicio, setInicio] = useState(0);
  const [amei, setAmei] = useState<Dest[]>([]);
  const [dx, setDx] = useState(0);
  const [saindo, setSaindo] = useState<0 | 1 | -1>(0);
  const [mexeu, setMexeu] = useState(false);
  // 01/01/2027 (auditoria): "Não amei" e "Amei" pareciam botões mas não respondiam ao toque (o toque caía na foto,
  // a dica sumia e a cidade não andava). Agora respondem; quem escolhe tocando continua vendo os dois.
  const [porToque, setPorToque] = useState(false);
  const [estouro, setEstouro] = useState<{ dir: 1 | -1; n: number } | null>(null);
  const ini = useRef<{ x: number } | null>(null);

  // Sem rede ou banco fora do ar (31/12): avisa e tenta de novo, em vez de deixar a primeira tela vazia para sempre.
  const [falhou, setFalhou] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  useEffect(() => {
    let vivo = true;
    const limite = () => (typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(12000) : new AbortController().signal);
    setFalhou(false);
    void supabase.from('destinos').select('id, nome, pais, regiao_nome, tipos, peso').eq('tipos_fonte', 'curadoria').abortSignal(limite()).then(({ data, error }) => {
      if (!vivo) return;
      const com = ((data ?? []) as Dest[]).filter((d) => temFoto(d.nome));
      if (error || !com.length) { setFalhou(true); return; }
      void supabase.from('lugares').select('destino_id, nome, fama').in('destino_id', com.map((d) => d.id)).in('categoria', CATS)
        .eq('ativo', true).is('duplicado_de', null).neq('tipo', 'wikidata_Q483110').gte('fama', 2).order('fama', { ascending: false }).limit(3000)
        .abortSignal(limite())
        .then(({ data: ls }) => {
          // Sem os lugares famosos o baralho abre mesmo assim (com a frase ou os tipos da cidade).
          if (!vivo) return;
          const m: Record<string, string[]> = {};
          for (const l of (ls ?? []) as { destino_id: string; nome: string }[]) {
            const n = limpo(l.nome); const v = (m[l.destino_id] ??= []);
            if (v.length < 3 && n.length <= 28 && !FORA.test(n) && !v.some((x) => x === n || x.includes(n) || n.includes(x))) v.push(n);
          }
          setFamosos(m);
          // Primeiro as cidades com o que mostrar (3 lugares conhecidos), as mais buscadas antes; depois o resto.
          const tem = (d: Dest) => Boolean(FRASES[d.id]) || (m[d.id]?.length ?? 0) >= 3;
          const fortes = embaralhar(com.filter((d) => tem(d) && ((d.peso ?? 1) >= 3 || PERFIS[d.id])));
          setLista([...variada(fortes), ...embaralhar(com.filter((d) => tem(d) && !fortes.includes(d))), ...embaralhar(com.filter((d) => !tem(d)))]);
        });
    });
    return () => { vivo = false; };
  }, [tentativa]);
  useEffect(() => {
    if (!falhou) return;
    const voltou = () => setTentativa((t) => t + 1);
    window.addEventListener('online', voltou); return () => window.removeEventListener('online', voltou);
  }, [falhou]);

  const atual = lista?.[pos] ?? null;
  const proximo = lista?.[pos + 1] ?? null;
  const vistas = pos - inicio;
  const fim = lista !== null && (vistas >= RODADA || !atual);

  const soltar = (dir: 1 | -1) => {
    if (!atual || saindo) return;
    setSaindo(dir); setMexeu(true); setEstouro((e) => ({ dir, n: (e?.n ?? 0) + 1 }));
    window.setTimeout(() => {
      if (dir === 1) {
        const novo = [...amei, atual];
        setAmei(novo);
        try { localStorage.setItem(CHAVE_QUERO, JSON.stringify(novo.map((d) => ({ id: d.id, nome: d.nome, pais: d.pais, regiao: d.regiao_nome })))); } catch { /* sem espaço: segue */ }
      }
      setPos((p) => p + 1); setSaindo(0); setDx(0);
    }, 230);
  };
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') soltar(1); else if (e.key === 'ArrowLeft') soltar(-1); };
    window.addEventListener('keydown', tecla); return () => window.removeEventListener('keydown', tecla);
  });
  const aoDescer = (e: PE<HTMLDivElement>) => { ini.current = { x: e.clientX }; setMexeu(true); e.currentTarget.setPointerCapture?.(e.pointerId); };
  const aoMover = (e: PE<HTMLDivElement>) => { if (ini.current) setDx(e.clientX - ini.current.x); };
  const aoSubir = () => { if (!ini.current) return; ini.current = null; if (dx > 80) soltar(1); else if (dx < -80) soltar(-1); else setDx(0); };
  const desloc = saindo ? saindo * 520 : dx;

  if (fim) {
    const ultimas = amei.slice(-5);
    const meio = (ultimas.length - 1) / 2;
    const passo = ultimas.length > 3 ? 48 : 70;
    const seu = gosto(amei);
    return (
      <section className="bd bd--fim" aria-label="Suas escolhas">
        {ultimas.length ? (
          <div className="bd-fim-fotos" aria-hidden="true">
            {ultimas.map((d, k) => <span key={d.id} style={{ ['--k' as string]: k - meio, ['--passo' as string]: `${passo}px`, zIndex: k }}><FotoDestino nome={d.nome} credito={false} /></span>)}
          </div>
        ) : null}
        <h2 className="bd-fim-titulo">{amei.length === 0 ? 'Nenhuma te pegou?' : amei.length <= 2 ? `Você amou ${juntar(amei.map((d) => d.nome))}.` : `${amei.length} cidades com a sua cara.`}</h2>
        {amei.length > 2 ? <p className="bd-fim-nomes">{juntar(amei.map((d) => d.nome))}</p> : null}
        <p className="bd-fim-sub">{ultimas.length ? (seu ? `Seu lado: ${seu}.` : 'Bom gosto.') : 'Tem muito mais. Bora ver outras.'}</p>
        {amei.length ? <button type="button" className="r-btn raio-proprio bd-guardar" onClick={() => navegar('/conta/criar')}>Criar conta e guardar {amei.length === 1 ? 'esta' : `as ${amei.length}`}</button> : null}
        <button type="button" className={amei.length ? 'r-btn bd-mais' : 'r-btn raio-proprio bd-guardar'} onClick={() => setInicio(pos)} disabled={!atual}>Ver mais cidades</button>
      </section>
    );
  }

  return (
    <section className="bd" aria-label="Arraste: direita amei, esquerda não amei">
      <div className="bd-mesa">
        {lista === null ? (
          falhou ? (
            <div className="bd-cartao bd-cartao--vazio bd-sem-rede" role="alert">
              <b>Sem conexão agora.</b>
              <button type="button" className="r-btn raio-proprio bd-guardar" onClick={() => setTentativa((t) => t + 1)}>Tentar de novo</button>
            </div>
          ) : <div className="bd-cartao bd-cartao--vazio" aria-busy="true" />
        ) : null}
        {proximo && vistas < RODADA - 1 ? <div className="bd-cartao bd-cartao--atras" aria-hidden="true"><FotoDestino nome={proximo.nome} credito={false} /><span className="bd-sombra" /></div> : null}
        {atual ? (
          <div key={atual.id} className={!mexeu ? 'bd-cartao bd-cartao--dica' : 'bd-cartao'} onPointerDown={aoDescer} onPointerMove={aoMover} onPointerUp={aoSubir} onPointerCancel={() => { ini.current = null; setDx(0); }}
            style={mexeu ? { transform: `translateX(${desloc}px) rotate(${desloc / 24}deg)`, transition: ini.current ? 'none' : 'transform .25s ease' } : undefined}>
            <FotoDestino nome={atual.nome} credito={false} prioridade />
            <span className="bd-sombra" aria-hidden="true" />
            <span className="bd-icone bd-icone--sim" style={mexeu ? fase(desloc) : undefined} aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" fill="currentColor" /></svg></span>
            <span className="bd-icone bd-icone--nao" style={mexeu ? fase(-desloc) : undefined} aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg></span>
            <span className="bd-info">
              <small>{onde(atual)}</small>
              <b>{atual.nome}</b>
              {FRASES[atual.id] ? <span className="bd-famosos">{FRASES[atual.id]?.frase}</span> : famosos[atual.id]?.length ? <span className="bd-famosos">{juntar(famosos[atual.id] ?? [])}</span> : null}
              {quemVai(atual) ? <em>{quemVai(atual)}</em> : !famosos[atual.id]?.length && !FRASES[atual.id] ? <em>{(atual.tipos ?? []).slice(0, 2).map((t) => TIPO[t] ?? t).join(' e ')}</em> : null}
            </span>
          </div>
        ) : null}
        {estouro ? (
          <span key={estouro.n} className={`bd-estouro bd-estouro--${estouro.dir === 1 ? 'sim' : 'nao'}`} aria-hidden="true">
            {estouro.dir === 1 ? <><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" fill="currentColor" /></svg>{[0, 1, 2, 3, 4, 5].map((k) => <b key={k} style={{ ['--a' as string]: `${k * 60}deg` }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" fill="currentColor" /></svg></b>)}</> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>}
          </span>
        ) : null}
        {falhou && lista === null ? null : <div className="bd-guia" aria-hidden="true">
          <span className="bd-barras">{Array.from({ length: RODADA }, (_, k) => <i key={k} className={k < vistas ? 'cheio' : k === vistas ? 'agora' : ''} />)}</span>
          <span className="bd-frase">Qual te dá vontade de ir?</span>
        </div>}
        {(!mexeu || porToque) && atual ? (
          <div className="bd-ensina" aria-hidden="true">
            <button type="button" tabIndex={-1} className="r-btn raio-proprio bd-ensina-nao" onClick={() => { setPorToque(true); soltar(-1); }}><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg></i>Não amei</button>
            <button type="button" tabIndex={-1} className="r-btn raio-proprio bd-ensina-sim" onClick={() => { setPorToque(true); soltar(1); }}>Amei<i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" fill="currentColor" /></svg></i></button>
          </div>
        ) : null}
        <button type="button" className="r-btn bd-oculto" onClick={() => soltar(-1)} disabled={!atual}>{atual ? `Não amei ${atual.nome}` : 'Não amei'}</button>
        <button type="button" className="r-btn bd-oculto" onClick={() => soltar(1)} disabled={!atual}>{atual ? `Amei ${atual.nome}` : 'Amei'}</button>
      </div>
    </section>
  );
}
