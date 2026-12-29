import { fotoNaMedida } from '../../lib/fotoCommons';
import { useEffect, useId, useMemo, useRef, useState, type PointerEvent as PE } from 'react';
import { supabase } from '../../lib/supabase';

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
  porque?: string | null;
  gratuito?: boolean;
  /** Categoria e tipo do lugar: o baralho aprende o gosto por eles. */
  categoria?: string | null;
  tipoBase?: string | null;
}

// Gosto aprendido nas cartas (28/12, fundadora): cada Quero ir soma na categoria e no tipo; cada pulo tira um pouco.
const CHAVE_GOSTO = 'bovair.descobrir.gosto';
type Gosto = Record<string, number>;
const lerGosto = (): Gosto => { try { return JSON.parse(localStorage.getItem(CHAVE_GOSTO) ?? '{}') as Gosto; } catch { return {}; } };
const gravarGosto = (g: Gosto) => { try { localStorage.setItem(CHAVE_GOSTO, JSON.stringify(g)); } catch { /* sem espaço: só não aprende */ } };
const chavesDo = (c: CartaLugar) => [c.categoria ? `c:${c.categoria}` : null, c.tipoBase ? `t:${c.tipoBase}` : null].filter((x): x is string => Boolean(x));
/** Pontos de um lugar para o gosto: o tipo pesa mais que a categoria (é mais parecido). */
export const pontosDoGosto = (c: CartaLugar, g: Gosto) => (c.categoria ? g[`c:${c.categoria}`] ?? 0 : 0) + 1.5 * (c.tipoBase ? g[`t:${c.tipoBase}`] ?? 0 : 0);

const CHAVE = 'bovair.descobrir.pulados';
const lerPulados = (): string[] => { try { return JSON.parse(localStorage.getItem(CHAVE) ?? '[]') as string[]; } catch { return []; } };
const gravarPulados = (l: string[]) => { try { localStorage.setItem(CHAVE, JSON.stringify(l.slice(-800))); } catch { /* sem espaço: só não lembra */ } };
// 29/12 (fundadora: "arrastei e continua aparecendo"): com conta, o "não quero" fica no banco, não só no aparelho.
const pularNaConta = (id: string, sim: boolean) => void supabase.auth.getSession().then(({ data }) => {
  const uid = data.session?.user.id;
  if (!uid) return;
  // O pedido ao banco só sai quando alguém espera a resposta (then).
  const pedido = sim ? supabase.from('lugares_pulados').upsert({ user_id: uid, place_id: id }, { onConflict: 'user_id,place_id', ignoreDuplicates: true }) : supabase.from('lugares_pulados').delete().eq('user_id', uid).eq('place_id', id);
  void pedido.then(() => undefined);
});
const DICA = 'bovair.descobrir.dica';

type Feito = { id: string; acao: 'quero' | 'pular' };

export function Cartas({ itens, aoAbrir, pedirMais, fim }: { itens: CartaLugar[]; aoAbrir: (id: string) => void; pedirMais: () => void; fim: boolean }) {
  const { salvos, alternarSalvo } = useViajante();
  // Fora do baralho: o que a pessoa já pulou ou já salvou (fotografia do começo, para não sumir no meio do gesto).
  const [fora, setFora] = useState(() => new Set([...lerPulados(), ...salvos]));
  // O que veio da conta (pulados e salvos de outro aparelho) entra depois, sem mexer nos cartões já vistos ou à vista.
  const [daConta, setDaConta] = useState<string[]>([]);
  useEffect(() => {
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return;
      const { data: l } = await supabase.from('lugares_pulados').select('place_id').limit(5000);
      const ids = ((l ?? []) as { place_id: string }[]).map((x) => x.place_id);
      setDaConta(ids);
      // Pulados que só estavam neste aparelho sobem para a conta.
      const naConta = new Set(ids);
      const subir = lerPulados().filter((id) => !naConta.has(id)).slice(-500);
      if (subir.length) void supabase.from('lugares_pulados').upsert(subir.map((place_id) => ({ user_id: data.session!.user.id, place_id })), { onConflict: 'user_id,place_id', ignoreDuplicates: true }).then(() => undefined);
    });
  }, []);
  const [falhou, setFalhou] = useState<Set<string>>(new Set());
  const [gosto, setGosto] = useState<Gosto>(lerGosto);
  // Os cartões já vistos (e os dois à vista) ficam na ordem; o resto se reordena pelo gosto a cada escolha.
  const fixos = useRef<string[]>([]);
  useEffect(() => {
    const novos = [...daConta, ...salvos].filter((id) => !fora.has(id) && !fixos.current.includes(id));
    if (novos.length) setFora((f) => new Set([...f, ...novos]));
  }, [daConta, salvos]); // eslint-disable-line react-hooks/exhaustive-deps
  const candidatos = useMemo(() => {
    const base = itens.filter((c) => !fora.has(c.id) && !falhou.has(c.id) && (c.curadoria ? temFoto(c.id) : Boolean(c.foto)));
    const porId = new Map(base.map((c) => [c.id, c]));
    const fixo = new Set(fixos.current);
    const cabeca = fixos.current.map((id) => porId.get(id)).filter((c): c is CartaLugar => Boolean(c));
    const resto = base.map((c, i) => ({ c, i, pts: pontosDoGosto(c, gosto) })).filter((x) => !fixo.has(x.c.id))
      .sort((a, b) => b.pts - a.pts || a.i - b.i).map((x) => x.c);
    return [...cabeca, ...resto];
  }, [itens, fora, falhou, gosto]);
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
  // Prévia (primeira vez): o cartão vai à direita com o coração, à esquerda com o X e volta.
  const [demo, setDemo] = useState(() => { try { return !localStorage.getItem(DICA); } catch { return false; } });
  const [demoDx, setDemoDx] = useState(0);
  const temCarta = lista.length > 0;
  useEffect(() => {
    if (!demo || !temCarta) return;
    const passos: [number, number][] = [[700, 115], [1900, 0], [2400, -115], [3600, 0]];
    const ts = passos.map(([t, x]) => window.setTimeout(() => setDemoDx(x), t));
    ts.push(window.setTimeout(() => { setDemo(false); try { localStorage.setItem(DICA, '1'); } catch { /* ok */ } }, 4200));
    return () => ts.forEach((t) => window.clearTimeout(t));
  }, [demo, temCarta]);
  const pararDemo = () => { if (demo) { setDemo(false); setDemoDx(0); try { localStorage.setItem(DICA, '1'); } catch { /* ok */ } } };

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
      // Foto que demora demais sai do baralho: uma só não pode travar as outras (fundadora viu a mesa vazia, 28/12).
      window.setTimeout(() => { if (!i.complete || !i.naturalWidth) setFalhou((s) => new Set(s).add(c.id)); }, 7000);
      i.src = c.foto;
    }
  }, [candidatos, pos]);

  const agir = (dir: 1 | -1) => {
    if (!atual) return;
    for (const c of lista.slice(0, pos + 3)) if (!fixos.current.includes(c.id)) fixos.current.push(c.id);
    const g = { ...gosto };
    for (const k of chavesDo(atual)) g[k] = Math.max(-3, Math.min(8, (g[k] ?? 0) + (dir === 1 ? 1 : -0.4)));
    setGosto(g); gravarGosto(g);
    if (dir === 1) {
      if (!salvos.includes(atual.id)) void alternarSalvo(atual.id);
      setAviso(`${atual.nome} está em Quero ir.`);
    } else {
      gravarPulados([...lerPulados(), atual.id]); pularNaConta(atual.id, true);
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
    if (u.acao === 'pular') { gravarPulados(lerPulados().filter((x) => x !== u.id)); pularNaConta(u.id, false); }
    const carta = candidatos.find((c) => c.id === u.id);
    if (carta) { const g = { ...gosto }; for (const k of chavesDo(carta)) g[k] = (g[k] ?? 0) - (u.acao === 'quero' ? 1 : -0.4); setGosto(g); gravarGosto(g); }
    setFeitos((f) => f.slice(0, -1));
    setPos((p) => Math.max(0, p - 1));
    setAviso('');
  };

  const aoDescer = (e: PE<HTMLDivElement>) => {
    if (saindo || (e.target as HTMLElement).closest('button, a')) return;
    pararDemo();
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

  const desloc = saindo ? saindo * 620 : demo ? demoDx : dx;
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
        <div className="cartas-arrastar" key={atual.id}
          onPointerDown={aoDescer} onPointerMove={aoMover} onPointerUp={aoSubir} onPointerCancel={() => { inicio.current = null; setDx(0); setDy(0); }}
          style={{ transform: `translate(${desloc}px, ${saindo ? 40 : dy / 5}px) rotate(${desloc / 16}deg)`, transition: arrastando ? 'none' : demo ? 'transform .55s cubic-bezier(.45,0,.2,1)' : 'transform .23s cubic-bezier(.2,.7,.3,1)' }}>
          <Carta c={atual} camada={0} aoFalhar={() => setFalhou((s) => new Set(s).add(atual.id))} />
        </div>
        {/* O símbolo cresce no meio enquanto arrasta; ao soltar, estoura. */}
        <span className={`cartas-simbolo${demo ? ' cartas-simbolo--demo' : ''}`} aria-hidden="true"
          style={{ opacity: saindo ? 0 : Math.min(1, Math.abs(forca) * 1.4), transform: `translate(-50%, -50%) scale(${0.4 + Math.abs(forca) * 0.7}) rotate(${forca * -12}deg)` }}>
          {forca >= 0 ? <Coracao /> : <Xis />}
          <b className="cartas-simbolo-rotulo">{forca >= 0 ? 'Quero ir' : 'Pular'}</b>
        </span>
        {estouro ? <span key={estouro.n} className={`cartas-estouro cartas-estouro--${estouro.dir === 1 ? 'sim' : 'nao'}`} aria-hidden="true">{estouro.dir === 1 ? <Coracao /> : <Xis />}</span> : null}
        {estouro?.dir === 1 ? <span key={`f${estouro.n}`} className="cartas-faiscas" aria-hidden="true">{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <i key={i}>{i % 2 ? null : <Coracao />}</i>)}</span> : null}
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
        {c.curadoria ? <FotoLugar id={c.id} proporcao="3 / 4" credito={false} /> : <img {...fotoNaMedida(c.foto!)} alt={camada === 0 ? `Foto de ${c.nome}` : ''} draggable={false} onError={aoFalhar} />}
      </div>
      {camada < 2 ? (
        <div className="carta-texto">
          <small>{[c.cidade, c.tipo].filter(Boolean).join(' · ')}{c.gratuito ? ' · Grátis' : ''}</small>
          <h3>{c.nome}</h3>
          {c.porque ? <p className="carta-porque">{c.porque} <span>Wikipédia</span></p> : c.curioso && !/^curios/i.test(c.curioso) ? <p>{c.curioso}</p> : null}
        </div>
      ) : null}
    </article>
  );
}

/**
 * Coração e X "inflados" (desenho próprio, sem emoji): a luz especular sobre a forma borrada dá o volume de balão,
 * uma sombra interna afunda as bordas e um aro branco grosso separa da foto.
 */
function Inflado({ id, d, cor, viewBox, aro = 7 }: { id: string; d: string; cor: [string, string, string]; viewBox: string; aro?: number }) {
  return (
    <svg viewBox={viewBox} width="100%" height="100%" style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id={`g${id}`} x1=".2" y1="0" x2=".8" y2="1"><stop offset="0" stopColor={cor[0]} /><stop offset=".5" stopColor={cor[1]} /><stop offset="1" stopColor={cor[2]} /></linearGradient>
        <filter id={`f${id}`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="7" result="b" />
          <feSpecularLighting in="b" surfaceScale="7" specularConstant=".9" specularExponent="22" lightingColor="#ffffff" result="s">
            <fePointLight x="-40" y="-80" z="160" />
          </feSpecularLighting>
          <feComposite in="s" in2="SourceAlpha" operator="in" result="si" />
          <feOffset in="SourceAlpha" dx="0" dy="-6" result="o" />
          <feGaussianBlur in="o" stdDeviation="5" result="ob" />
          <feComposite in="SourceAlpha" in2="ob" operator="out" result="borda" />
          <feFlood floodColor="#000" floodOpacity=".22" />
          <feComposite in2="borda" operator="in" result="sombra" />
          <feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="sombra" /><feMergeNode in="si" /></feMerge>
        </filter>
      </defs>
      <path d={d} fill="#fff" stroke="#fff" strokeWidth={aro * 2} strokeLinejoin="round" />
      <path d={d} fill={`url(#g${id})`} filter={`url(#f${id})`} />
    </svg>
  );
}
const CORACAO = 'M50 90C19 68 4 50 4 29 4 15 15 5 28.5 5 37.5 5 45.5 10 50 18 54.5 10 62.5 5 71.5 5 85 5 96 15 96 29c0 21-15 39-46 61z';
const XIS = 'M24 9 50 35 76 9a10.5 10.5 0 0 1 15 15L65 50l26 26a10.5 10.5 0 0 1-15 15L50 65 24 91A10.5 10.5 0 0 1 9 76l26-26L9 24A10.5 10.5 0 0 1 24 9z';
function Coracao() { const id = useId().replace(/:/g, ''); return <Inflado id={id} d={CORACAO} viewBox="0 0 100 95" cor={['#FF9A86', '#F2563F', '#C2352A']} />; }
function Xis() { const id = useId().replace(/:/g, ''); return <Inflado id={id} d={XIS} viewBox="0 0 100 100" cor={['#8FD3E8', '#3E9BBC', '#22627D']} />; }
