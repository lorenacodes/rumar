import { useEffect, useRef, useState, type PointerEvent as PE } from 'react';
import { useNavigate } from 'react-router-dom';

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
function gancho(d: Dest): string {
  const p = PERFIS[d.id]?.publico;
  if (p) { const [k, v] = Object.entries(p).filter(([k]) => FRASE[k]).sort((a, b) => b[1] - a[1])[0] ?? []; if (k && v) return `${v}% ${FRASE[k]}`; }
  return (d.tipos ?? []).slice(0, 3).map((t) => TIPO[t] ?? t).join(' · ');
}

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
const juntar = (l: string[]) => l.join(', ').replace(/, ([^,]*)$/, ' e $1');

export function BaralhoDestinos() {
  const navegar = useNavigate();
  const [lista, setLista] = useState<Dest[] | null>(null);
  const [pos, setPos] = useState(0);
  const [inicio, setInicio] = useState(0);
  const [amei, setAmei] = useState<Dest[]>([]);
  const [dx, setDx] = useState(0);
  const [saindo, setSaindo] = useState<0 | 1 | -1>(0);
  const [mexeu, setMexeu] = useState(false);
  const ini = useRef<{ x: number } | null>(null);

  useEffect(() => {
    void supabase.from('destinos').select('id, nome, pais, regiao_nome, tipos, peso').eq('tipos_fonte', 'curadoria').then(({ data }) => {
      const com = ((data ?? []) as Dest[]).filter((d) => temFoto(d.nome));
      const fortes = embaralhar(com.filter((d) => (d.peso ?? 1) >= 3 || PERFIS[d.id]));
      setLista([...variada(fortes), ...embaralhar(com.filter((d) => (d.peso ?? 1) < 3 && !PERFIS[d.id]))]);
    });
  }, []);

  const atual = lista?.[pos] ?? null;
  const proximo = lista?.[pos + 1] ?? null;
  const vistas = pos - inicio;
  const fim = lista !== null && (vistas >= RODADA || !atual);

  const soltar = (dir: 1 | -1) => {
    if (!atual || saindo) return;
    setSaindo(dir); setMexeu(true);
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
    const ultimas = amei.slice(-3);
    const seu = gosto(amei);
    return (
      <section className="bd bd--fim" aria-label="Suas escolhas">
        {ultimas.length ? (
          <div className="bd-fim-fotos" aria-hidden="true">
            {ultimas.map((d, k) => <span key={d.id} style={{ ['--k' as string]: k - (ultimas.length - 1) / 2 + 1 }}><FotoDestino nome={d.nome} credito={false} /></span>)}
          </div>
        ) : null}
        <h2 className="bd-fim-titulo">{ultimas.length ? `Você amou ${juntar(ultimas.map((d) => d.nome))}.` : 'Nenhuma te pegou?'}</h2>
        <p className="bd-fim-sub">{ultimas.length ? (seu ? `Seu lado: ${seu}.` : 'Bom gosto.') : 'Tem muito mais. Bora ver outras.'}</p>
        {amei.length ? <button type="button" className="r-btn raio-proprio bd-guardar" onClick={() => navegar('/conta/criar')}>Criar conta e guardar {amei.length === 1 ? 'esta' : `as ${amei.length}`}</button> : null}
        <button type="button" className={amei.length ? 'r-btn bd-mais' : 'r-btn raio-proprio bd-guardar'} onClick={() => setInicio(pos)} disabled={!atual}>Ver mais cidades</button>
        <button type="button" className="r-btn bd-mais" onClick={() => navegar('/descobrir')}>Continuar sem conta</button>
      </section>
    );
  }

  return (
    <section className="bd" aria-label="Arraste: direita amei, esquerda não amei">
      <div className="bd-mesa">
        {lista === null ? <div className="bd-cartao bd-cartao--vazio" aria-busy="true" /> : null}
        {proximo && vistas < RODADA - 1 ? <div className="bd-cartao bd-cartao--atras" aria-hidden="true"><FotoDestino nome={proximo.nome} credito={false} /><span className="bd-sombra" /></div> : null}
        {atual ? (
          <div key={atual.id} className={!mexeu ? 'bd-cartao bd-cartao--dica' : 'bd-cartao'} onPointerDown={aoDescer} onPointerMove={aoMover} onPointerUp={aoSubir} onPointerCancel={() => { ini.current = null; setDx(0); }}
            style={mexeu ? { transform: `translateX(${desloc}px) rotate(${desloc / 24}deg)`, transition: ini.current ? 'none' : 'transform .25s ease' } : undefined}>
            <FotoDestino nome={atual.nome} credito={false} prioridade />
            <span className="bd-sombra" aria-hidden="true" />
            <span className="bd-selo bd-selo--sim" style={mexeu ? { opacity: Math.max(0, Math.min(1, desloc / 80)) } : undefined} aria-hidden="true">Amei</span>
            <span className="bd-selo bd-selo--nao" style={mexeu ? { opacity: Math.max(0, Math.min(1, -desloc / 80)) } : undefined} aria-hidden="true">Não amei</span>
            <span className="bd-info">
              <small>{onde(atual)}</small>
              <b>{atual.nome}</b>
              <em>{gancho(atual)}</em>
            </span>
          </div>
        ) : null}
        <div className="bd-guia" aria-hidden="true">
          <span className="bd-barras">{Array.from({ length: RODADA }, (_, k) => <i key={k} className={k < vistas ? 'cheio' : k === vistas ? 'agora' : ''} />)}</span>
          <span className="bd-frase">Qual te dá vontade de ir?</span>
        </div>
        {!mexeu && atual ? (
          <div className="bd-ensina" aria-hidden="true">
            <span className="bd-ensina-nao"><svg width="18" height="18" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>Não amei</span>
            <span className="bd-ensina-sim">Amei<svg width="18" height="18" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
          </div>
        ) : null}
        <button type="button" className="r-btn bd-oculto" onClick={() => soltar(-1)} disabled={!atual}>{atual ? `Não amei ${atual.nome}` : 'Não amei'}</button>
        <button type="button" className="r-btn bd-oculto" onClick={() => soltar(1)} disabled={!atual}>{atual ? `Amei ${atual.nome}` : 'Amei'}</button>
      </div>
    </section>
  );
}
