import { useEffect, useMemo, useRef, useState, type PointerEvent as PE } from 'react';
import { useNavigate } from 'react-router-dom';

import perfis from '../../dados/perfilDestinos.json';
import { supabase } from '../../lib/supabase';
import { CampoDinheiro, paraUrl } from '../../ui/CampoDinheiro';
import { FotoDestino, temFoto } from '../../ui/foto';
import '../../styles/baralhoDestinos.css';

/**
 * Início sem conta como baralho (31/12, fundadora escolheu): uma cidade por vez, arrasta para a direita = quero ir,
 * esquerda = passo. Com 3 "quero ir", a pessoa diz quanto tem e vê para onde dá; criar conta guarda as escolhidas.
 * Genérico: cidades da curadoria (destinos.tipos) que têm foto. Nada de preço inventado.
 */
type Dest = { id: string; nome: string; pais: string | null; regiao_nome: string | null; tipos: string[] | null; peso: number | null };
const TIPO: Record<string, string> = { praia: 'praia', natureza: 'natureza', historica: 'história', cultural: 'cultura', gastronomia: 'comida boa', aventura: 'aventura', rural: 'campo', entretenimento: 'diversão' };
const PAIS: Record<string, string> = { BR: 'Brasil', PT: 'Portugal', FR: 'França', IT: 'Itália', ES: 'Espanha', AR: 'Argentina', CL: 'Chile', UY: 'Uruguai', GB: 'Reino Unido', US: 'Estados Unidos' };
const PERFIS = perfis as unknown as Record<string, { publico?: Record<string, number> }>;
const FRASE: Record<string, string> = { casal: 'vão em casal', familia: 'vão em família', amigos: 'vão com amigos' };
export const CHAVE_QUERO = 'voalar.quero-ir';
const META = 3;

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

export function BaralhoDestinos() {
  const navegar = useNavigate();
  const [lista, setLista] = useState<Dest[] | null>(null);
  const [pos, setPos] = useState(0);
  const [quero, setQuero] = useState<Dest[]>([]);
  const [dx, setDx] = useState(0);
  const [saindo, setSaindo] = useState<0 | 1 | -1>(0);
  const [valor, setValor] = useState('');
  const ini = useRef<{ x: number } | null>(null);

  useEffect(() => {
    void supabase.from('destinos').select('id, nome, pais, regiao_nome, tipos, peso').eq('tipos_fonte', 'curadoria').then(({ data }) => {
      const com = ((data ?? []) as Dest[]).filter((d) => temFoto(d.nome));
      // Os mais conhecidos primeiro (peso), misturados por dia; depois o resto.
      setLista([...embaralhar(com.filter((d) => (d.peso ?? 1) >= 3 || PERFIS[d.id])), ...embaralhar(com.filter((d) => (d.peso ?? 1) < 3 && !PERFIS[d.id]))]);
    });
  }, []);

  const atual = lista?.[pos] ?? null;
  const proximo = lista?.[pos + 1] ?? null;
  const pronto = quero.length >= META;

  const soltar = (dir: 1 | -1) => {
    if (!atual || saindo) return;
    setSaindo(dir);
    window.setTimeout(() => {
      if (dir === 1) {
        const novo = [...quero, atual];
        setQuero(novo);
        try { localStorage.setItem(CHAVE_QUERO, JSON.stringify(novo.map((d) => ({ id: d.id, nome: d.nome, pais: d.pais, regiao: d.regiao_nome })))); } catch { /* sem espaço: segue */ }
      }
      setPos((p) => p + 1); setSaindo(0); setDx(0);
    }, 220);
  };
  const aoDescer = (e: PE<HTMLDivElement>) => { if ((e.target as HTMLElement).closest('button')) return; ini.current = { x: e.clientX }; e.currentTarget.setPointerCapture?.(e.pointerId); };
  const aoMover = (e: PE<HTMLDivElement>) => { if (ini.current) setDx(e.clientX - ini.current.x); };
  const aoSubir = () => { if (!ini.current) return; ini.current = null; if (dx > 80) soltar(1); else if (dx < -80) soltar(-1); else setDx(0); };

  const desloc = saindo ? saindo * 520 : dx;
  const nomes = useMemo(() => quero.map((d) => d.nome), [quero]);

  if (pronto) {
    return (
      <section className="bd bd--fim" aria-label="Para onde dá">
        <div className="bd-fim-fotos" aria-hidden="true">
          {quero.slice(-3).map((d, k) => <span key={d.id} style={{ ['--k' as string]: k }}><FotoDestino nome={d.nome} credito={false} /></span>)}
        </div>
        <h2 className="bd-fim-titulo">{nomes.slice(-3).join(', ').replace(/, ([^,]*)$/, ' e $1')}. Bom gosto.</h2>
        <p className="bd-fim-sub">Quanto você tem para viajar?</p>
        <form className="bd-valor" onSubmit={(e) => { e.preventDefault(); navegar(`/para-onde-da${valor ? `?v=${paraUrl(valor)}` : ''}`); }}>
          <CampoDinheiro rotulo="Quanto você tem para viajar, em reais" placeholder="2.000,00" valor={valor} aoMudar={setValor} style={{ flex: 1 }} />
          <button type="submit" className="r-btn raio-proprio bd-seta" aria-label="Ver para onde dá">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </button>
        </form>
        <button type="button" className="r-btn raio-proprio bd-guardar" onClick={() => navegar('/conta/criar')}>Criar conta e guardar as {quero.length}</button>
        <button type="button" className="r-btn bd-mais" onClick={() => setQuero([])}>Ver mais cidades</button>
      </section>
    );
  }

  return (
    <section className="bd" aria-label="Escolha para onde quer ir">
      <div className="bd-mesa">
        {lista === null ? <div className="bd-cartao bd-cartao--vazio" aria-busy="true" /> : null}
        {proximo ? <div className="bd-cartao bd-cartao--atras" aria-hidden="true"><FotoDestino nome={proximo.nome} credito={false} /><span className="bd-sombra" /></div> : null}
        {atual ? (
          <div key={atual.id} className={pos === 0 && !dx ? 'bd-cartao bd-cartao--dica' : 'bd-cartao'} onPointerDown={aoDescer} onPointerMove={aoMover} onPointerUp={aoSubir} onPointerCancel={() => { ini.current = null; setDx(0); }}
            style={{ transform: `translateX(${desloc}px) rotate(${desloc / 24}deg)`, transition: ini.current ? 'none' : 'transform .25s ease' }}>
            <FotoDestino nome={atual.nome} credito={false} prioridade />
            <span className="bd-sombra" aria-hidden="true" />
            <span className="bd-selo bd-selo--sim" style={{ opacity: Math.max(0, Math.min(1, desloc / 80)) }} aria-hidden="true">Quero ir</span>
            <span className="bd-selo bd-selo--nao" style={{ opacity: Math.max(0, Math.min(1, -desloc / 80)) }} aria-hidden="true">Passo</span>
            <span className="bd-info">
              <small>{onde(atual)}</small>
              <b>{atual.nome}</b>
              <em>{gancho(atual)}</em>
            </span>
          </div>
        ) : null}
        <div className="bd-guia" aria-hidden="true">
          <span className="bd-pontos">{Array.from({ length: META }, (_, k) => <i key={k} className={k < quero.length ? 'cheio' : ''} />)}</span>
          <span className="bd-frase">{quero.length ? `Mais ${META - quero.length} e a gente mostra para onde dá` : 'Escolha 3 cidades que dão vontade'}</span>
        </div>
        <div className="bd-botoes">
          <button type="button" className="r-btn raio-proprio bd-btn bd-btn--nao" onClick={() => soltar(-1)} disabled={!atual} aria-label={atual ? `Passo ${atual.nome}` : 'Passo'}>
            <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg>
          </button>
          <button type="button" className="r-btn raio-proprio bd-btn bd-btn--sim" onClick={() => soltar(1)} disabled={!atual} aria-label={atual ? `Quero ir a ${atual.nome}` : 'Quero ir'}>
            <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" fill="currentColor" /></svg>
          </button>
        </div>
      </div>
      <button type="button" className="r-btn bd-sei" onClick={() => navegar('/viagens/nova')}>Já sei para onde vou</button>
    </section>
  );
}
