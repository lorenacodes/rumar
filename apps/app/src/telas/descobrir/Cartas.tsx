import { useEffect, useId, useMemo, useRef, useState, type PointerEvent as PE } from 'react';

import { useViajante } from '../../state/viajante';
import { FotoLugar, temFoto } from '../../ui/foto';
import '../../styles/cartas.css';

/**
 * Descobrir em cartas (28/12, fundadora): uma foto grande por vez. Direita: Quero ir (salva). Esquerda: pula.
 * Toque: abre o lugar. Enquanto arrasta, um coração (ou um X) cresce no meio e a mesa brilha na cor do gesto.
 * Desfazer sempre à vista. Teclado (setas) e leitor de tela fazem o mesmo, sem arrastar.
 */
export interface CartaLugar {
  id: string;
  nome: string;
  cidade: string;
  tipo: string;
  foto: string | null;
  curadoria: boolean;
  curioso?: string | null;
  gratuito?: boolean;
}

const CHAVE = 'bovair.descobrir.pulados';
const lerPulados = (): string[] => { try { return JSON.parse(localStorage.getItem(CHAVE) ?? '[]') as string[]; } catch { return []; } };
const gravarPulados = (l: string[]) => { try { localStorage.setItem(CHAVE, JSON.stringify(l.slice(-800))); } catch { /* sem espaço: só não lembra */ } };
const DICA = 'bovair.descobrir.dica';

type Feito = { id: string; acao: 'quero' | 'pular' };

export function Cartas({ itens, aoAbrir, pedirMais, fim }: { itens: CartaLugar[]; aoAbrir: (id: string) => void; pedirMais: () => void; fim: boolean }) {
  const { salvos, alternarSalvo } = useViajante();
  // Fora do baralho: o que a pessoa já pulou ou já salvou (fotografia do começo, para não sumir no meio do gesto).
  const [fora] = useState(() => new Set([...lerPulados(), ...salvos]));
  const [falhou, setFalhou] = useState<Set<string>>(new Set());
  const candidatos = useMemo(() => itens.filter((c) => !fora.has(c.id) && !falhou.has(c.id) && (c.curadoria ? temFoto(c.id) : Boolean(c.foto))), [itens, fora, falhou]);
  // Só entra no baralho com a foto já baixada: nunca um cartão vazio ou com foto quebrada.
  const [prontas, setProntas] = useState<Set<string>>(new Set());
  const lista = useMemo(() => {
    const l: CartaLugar[] = [];
    for (const c of candidatos) { if (c.curadoria || prontas.has(c.id)) l.push(c); else break; }
    return l;
  }, [candidatos, prontas]);
  const [pos, setPos] = useState(0);
  const [feitos, setFeitos] = useState<Feito[]>([]);
  const [dx, setDx] = useState(0);
  const [dy, setDy] = useState(0);
  const [saindo, setSaindo] = useState<0 | 1 | -1>(0);
  const [estouro, setEstouro] = useState<{ dir: 1 | -1; n: number } | null>(null);
  const [aviso, setAviso] = useState('');
  const inicio = useRef<{ x: number; y: number } | null>(null);
  const [dica, setDica] = useState(() => { try { return !localStorage.getItem(DICA); } catch { return false; } });
  useEffect(() => { if (!dica) return; const t = window.setTimeout(() => { setDica(false); try { localStorage.setItem(DICA, '1'); } catch { /* ok */ } }, 2600); return () => window.clearTimeout(t); }, [dica]);

  const atual = lista[pos] ?? null;
  const proximo = lista[pos + 1] ?? null;
  const depois = lista[pos + 2] ?? null;
  // Pede mais lugares antes de acabar (o baralho nunca para de repente).
  useEffect(() => { if (!fim && candidatos.length - pos < 10) pedirMais(); }, [candidatos.length, pos, fim]); // eslint-disable-line react-hooks/exhaustive-deps
  // Baixa as próximas fotos antes de mostrar (as que falham saem do baralho).
  const pedidas = useRef(new Set<string>());
  useEffect(() => {
    for (const c of candidatos.slice(pos, pos + 8)) {
      if (c.curadoria || !c.foto || pedidas.current.has(c.id)) continue;
      pedidas.current.add(c.id);
      const i = new Image();
      i.onload = () => setProntas((s) => new Set(s).add(c.id));
      i.onerror = () => setFalhou((s) => new Set(s).add(c.id));
      i.src = c.foto;
    }
  }, [candidatos, pos]);

  const agir = (dir: 1 | -1) => {
    if (!atual) return;
    if (dir === 1) {
      if (!salvos.includes(atual.id)) void alternarSalvo(atual.id);
      setAviso(`${atual.nome} está em Quero ir.`);
    } else {
      gravarPulados([...lerPulados(), atual.id]);
      setAviso('');
    }
    setFeitos((f) => [...f, { id: atual.id, acao: dir === 1 ? 'quero' : 'pular' }]);
    setPos((p) => p + 1);
    setDx(0); setDy(0); setSaindo(0);
  };
  const soltar = (dir: 1 | -1) => {
    if (!atual || saindo) return;
    setSaindo(dir);
    setEstouro((e) => ({ dir, n: (e?.n ?? 0) + 1 }));
    window.setTimeout(() => agir(dir), 230);
  };
  const desfazer = () => {
    const u = feitos[feitos.length - 1];
    if (!u || saindo) return;
    if (u.acao === 'quero' && salvos.includes(u.id)) void alternarSalvo(u.id);
    if (u.acao === 'pular') gravarPulados(lerPulados().filter((x) => x !== u.id));
    setFeitos((f) => f.slice(0, -1));
    setPos((p) => Math.max(0, p - 1));
    setAviso('');
  };

  const aoDescer = (e: PE<HTMLDivElement>) => {
    if (saindo || (e.target as HTMLElement).closest('button, a')) return;
    inicio.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const aoMover = (e: PE<HTMLDivElement>) => { if (inicio.current) { setDx(e.clientX - inicio.current.x); setDy(e.clientY - inicio.current.y); } };
  const aoSubir = () => {
    if (!inicio.current) return;
    inicio.current = null;
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) { setDx(0); setDy(0); if (atual) aoAbrir(atual.id); return; }
    if (dx > 90) soltar(1); else if (dx < -90) soltar(-1); else { setDx(0); setDy(0); }
  };
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement | null;
      if (alvo && /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName)) return;
      if (e.key === 'ArrowRight') soltar(1);
      else if (e.key === 'ArrowLeft') soltar(-1);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });

  const desloc = saindo ? saindo * 620 : dx;
  const forca = Math.max(-1, Math.min(1, desloc / 110));
  const arrastando = Boolean(inicio.current);

  if (!atual) {
    return (
      <section className="cartas" aria-label="Lugares para conhecer">
        <div className="cartas-mesa">
          <div className="cartas-vazio">
            {fim ? <><b>Você viu todos por aqui.</b><span>Novos lugares chegam toda semana.</span></> : <span>Separando as melhores fotos...</span>}
          </div>
        </div>
        <Acoes feitos={feitos.length} desfazer={desfazer} />
      </section>
    );
  }

  return (
    <section className="cartas" aria-label="Lugares para conhecer">
      <div className="cartas-mesa" data-forca={forca > 0.05 ? 'sim' : forca < -0.05 ? 'nao' : undefined}
        style={{ ['--forca' as string]: String(Math.abs(forca)) }}>
        <span className="cartas-aura cartas-aura--sim" style={{ opacity: Math.max(0, forca) }} aria-hidden="true" />
        <span className="cartas-aura cartas-aura--nao" style={{ opacity: Math.max(0, -forca) }} aria-hidden="true" />
        {depois ? <Carta c={depois} camada={2} /> : null}
        {proximo ? <Carta c={proximo} camada={1} subir={Math.abs(forca)} /> : null}
        <div className={`cartas-arrastar${dica && !feitos.length ? ' cartas-dica' : ''}`} key={atual.id}
          onPointerDown={aoDescer} onPointerMove={aoMover} onPointerUp={aoSubir} onPointerCancel={() => { inicio.current = null; setDx(0); setDy(0); }}
          style={{ transform: `translate(${desloc}px, ${saindo ? 40 : dy / 5}px) rotate(${desloc / 16}deg)`, transition: arrastando ? 'none' : 'transform .23s cubic-bezier(.2,.7,.3,1)' }}>
          <Carta c={atual} camada={0} aoFalhar={() => setFalhou((s) => new Set(s).add(atual.id))} />
        </div>
        {/* O símbolo cresce no meio enquanto arrasta; ao soltar, estoura. */}
        <span className="cartas-simbolo" aria-hidden="true"
          style={{ opacity: saindo ? 0 : Math.min(1, Math.abs(forca) * 1.4), transform: `translate(-50%, -50%) scale(${0.4 + Math.abs(forca) * 0.7}) rotate(${forca * -12}deg)` }}>
          {forca >= 0 ? <Coracao /> : <Xis />}
        </span>
        {estouro ? <span key={estouro.n} className={`cartas-estouro cartas-estouro--${estouro.dir === 1 ? 'sim' : 'nao'}`} aria-hidden="true">{estouro.dir === 1 ? <Coracao /> : <Xis />}</span> : null}
        {estouro?.dir === 1 ? <span key={`f${estouro.n}`} className="cartas-faiscas" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} />)}</span> : null}
      </div>
      <div className="cartas-aviso" role="status">{aviso}</div>
      <Acoes feitos={feitos.length} desfazer={desfazer}>
        <button type="button" className="visualmente-oculto" onClick={() => soltar(-1)}>{`Pular ${atual.nome}`}</button>
        <button type="button" className="visualmente-oculto" onClick={() => soltar(1)}>{`Quero ir: ${atual.nome}`}</button>
      </Acoes>
    </section>
  );
}

function Acoes({ feitos, desfazer, children }: { feitos: number; desfazer: () => void; children?: React.ReactNode }) {
  return (
    <div className="cartas-acoes">
      <button type="button" className="r-btn cartas-desfazer" onClick={desfazer} disabled={!feitos} aria-label="Desfazer o último">
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        Desfazer
      </button>
      <span className="cartas-legenda" aria-hidden="true">
        <span className="cartas-legenda-x"><Xis /></span>pular
        <span className="cartas-legenda-sep" />
        quero ir<span className="cartas-legenda-c"><Coracao /></span>
      </span>
      {children}
    </div>
  );
}

function Carta({ c, camada, subir = 0, aoFalhar }: { c: CartaLugar; camada: 0 | 1 | 2; subir?: number; aoFalhar?: () => void }) {
  const escala = camada === 0 ? 1 : camada === 1 ? 0.95 + subir * 0.05 : 0.9;
  const desce = camada === 0 ? 0 : camada === 1 ? 14 - subir * 14 : 28;
  return (
    <article className={`carta carta--${camada}`} aria-hidden={camada !== 0} aria-label={camada === 0 ? c.nome : undefined}
      style={camada ? { transform: `translateY(${desce}px) scale(${escala})` } : undefined}>
      <div className="carta-foto">
        {c.curadoria ? <FotoLugar id={c.id} proporcao="3 / 4" credito={false} /> : <img src={c.foto!} alt={camada === 0 ? `Foto de ${c.nome}` : ''} draggable={false} onError={aoFalhar} />}
      </div>
      {camada < 2 ? (
        <div className="carta-texto">
          <small>{[c.cidade, c.tipo].filter(Boolean).join(' · ')}{c.gratuito ? ' · Grátis' : ''}</small>
          <h3>{c.nome}</h3>
          {c.curioso && !/^curios/i.test(c.curioso) ? <p>{c.curioso}</p> : null}
        </div>
      ) : null}
    </article>
  );
}

/** Coração com volume (desenho próprio, sem emoji): gradiente, brilho e sombra. */
function Coracao() {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 100 92" width="100%" height="100%">
      <defs>
        <linearGradient id={`c${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FF8A73" /><stop offset=".55" stopColor="#E4573F" /><stop offset="1" stopColor="#B8402B" /></linearGradient>
        <radialGradient id={`b${id}`} cx=".3" cy=".25" r=".5"><stop offset="0" stopColor="#fff" stopOpacity=".85" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
      </defs>
      <path d="M50 88C20 66 4 49 4 28 4 14 15 4 28 4c9 0 17 5 22 13C55 9 63 4 72 4c13 0 24 10 24 24 0 21-16 38-46 60z" fill={`url(#c${id})`} stroke="#fff" strokeWidth="3.5" />
      <path d="M50 88C20 66 4 49 4 28 4 14 15 4 28 4c9 0 17 5 22 13C55 9 63 4 72 4c13 0 24 10 24 24 0 21-16 38-46 60z" fill={`url(#b${id})`} />
    </svg>
  );
}

/** X com volume, no tom neutro da marca. */
function Xis() {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%">
      <defs>
        <linearGradient id={`x${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8C7E74" /><stop offset="1" stopColor="#4E423A" /></linearGradient>
      </defs>
      <path d="M22 10 50 38 78 10a8.5 8.5 0 0 1 12 12L62 50l28 28a8.5 8.5 0 0 1-12 12L50 62 22 90a8.5 8.5 0 0 1-12-12l28-28L10 22a8.5 8.5 0 0 1 12-12z" fill={`url(#x${id})`} stroke="#fff" strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M24 16 50 42 76 16" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
