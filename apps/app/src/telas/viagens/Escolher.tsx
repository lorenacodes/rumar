import { useEffect, useMemo, useRef, useState, type PointerEvent as PE } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { melhorDia, ordenarBaralho, periodoDo } from '../../lib/baralho';
import { encaixeNaViagem } from '../../lib/horario';
import { feriadosDoDestino } from '../../lib/feriados';
import { DESTINO_CURADORIA, horarioLegivel, lugarPorId, lugaresDoDestino } from '../../lib/catalogo';
import { mesclar } from '../../lib/grupo';
import { basePorId, candidatosRoteiro, lugaresPerto, precoVigente, SELO_POPULARIDADE } from '../../lib/lugares';
import { afinidade, distanciaKm, NOME_CATEGORIA, textoDistancia, type Lugar } from '../../lib/planejador';
import { notasDosLugares } from '../../lib/avaliacoes';
import { NOME_COZINHA } from '../../lib/comida';
import { fotosAprovadas } from '../../lib/fotosEnviadas';
import { medirFoto } from '../../lib/qualidadeFoto';
import { adicionarDoBaralho, carregarViagem, copiaRapida, desfazerDoBaralho, nivelDaViagem, type ViagemCompleta } from '../../lib/viagens';
import { useViajante } from '../../state/viajante';
import { FotoLugar, temFoto } from '../../ui/foto';
import { Info } from '../../ui/info';
import '../../styles/baralho.css';

/**
 * Escolher arrastando (28/12, D-159). Direita: entra no roteiro, no dia em que fica mais perto do que já está planejado.
 * Esquerda: pula. Para cima (ou "Ver detalhes"): mais sobre o lugar. Toque nas laterais da foto: próxima foto.
 * Só fotos coloridas e claras (lib/qualidadeFoto). Botões e teclado fazem o mesmo, para quem não arrasta.
 */
type Feito = { id: string; acao: 'quero' | 'pular'; itemId?: string | null };
type Nota = { media: number; quantidade: number };
const chavePulados = (id: string) => `bovair.baralho.${id}`;
const lerPulados = (id: string): string[] => { try { return JSON.parse(localStorage.getItem(chavePulados(id)) ?? '[]') as string[]; } catch { return []; } };
const gravarPulados = (id: string, l: string[]) => { try { localStorage.setItem(chavePulados(id), JSON.stringify(l.slice(-500))); } catch { /* sem espaço: só não lembra */ } };
const temCoord = (l: { lat?: number | null; lon?: number | null } | null | undefined): l is { lat: number; lon: number } => typeof l?.lat === 'number' && typeof l?.lon === 'number';
const fotoDe = (id: string) => Boolean(basePorId(id)?.foto) || temFoto(id);
const carregarImagem = (url: string) => new Promise<boolean>((ok) => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = url; });
const DICA = 'bovair.baralho.dica';

export function Escolher() {
  const { id = '' } = useParams();
  const navegar = useNavigate();
  const { preferencias } = useViajante();
  const [v, setV] = useState<ViagemCompleta | null | undefined>(() => copiaRapida(id));
  const [pronto, setPronto] = useState(false);
  const [baralho, setBaralho] = useState<Lugar[]>([]);
  const [pos, setPos] = useState(0);
  const [feitos, setFeitos] = useState<Feito[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  const [notas, setNotas] = useState<Map<string, Nota>>(new Map());
  const [extras, setExtras] = useState<Map<string, string[]>>(new Map());
  // Lugar de cidade colada (id → nome da cidade), para o cartão dizer onde fica.
  const [cidadeDe, setCidadeDe] = useState<Map<string, string>>(new Map());
  // Foto viva: true boa, false fora do baralho; sem chave = ainda medindo.
  const [vivas, setVivas] = useState<Map<string, boolean>>(new Map());
  const [ocupado, setOcupado] = useState(false);
  const [detalhes, setDetalhes] = useState(false);
  const [fotoIdx, setFotoIdx] = useState(0);
  // Primeira vez: o cartão balança para mostrar que é de arrastar.
  const [dica, setDica] = useState(() => { try { return !localStorage.getItem(DICA); } catch { return false; } });
  useEffect(() => { if (!dica) return; const t = window.setTimeout(() => { setDica(false); try { localStorage.setItem(DICA, '1'); } catch { /* ok */ } }, 2600); return () => window.clearTimeout(t); }, [dica]);
  // Arrastar
  const [dx, setDx] = useState(0);
  const [dy, setDy] = useState(0);
  const [saindo, setSaindo] = useState<0 | 1 | -1>(0);
  const inicio = useRef<{ x: number; y: number; esquerda: number; largura: number } | null>(null);

  useEffect(() => { void carregarViagem(id).then(setV); }, [id]);
  const destinoId = v ? v.viagem.destino_id ?? (v.viagem.destino === 'Paris' ? DESTINO_CURADORIA : null) : null;
  const grupo = useMemo(() => (v ? mesclar(v.pessoas) ?? preferencias : null), [v, preferencias]);

  // Monta o baralho uma vez por viagem (não reordena enquanto a pessoa escolhe).
  const montado = useRef(false);
  useEffect(() => {
    if (!v || !destinoId || montado.current) return;
    montado.current = true;
    const nivel = nivelDaViagem(v.viagem)?.nivel;
    const vizinhas = destinoId === DESTINO_CURADORIA ? Promise.resolve(new Map<string, string>()) : lugaresPerto(destinoId).catch(() => new Map<string, string>());
    void Promise.all([destinoId === DESTINO_CURADORIA ? Promise.resolve([]) : candidatosRoteiro(destinoId, nivel), vizinhas]).then(([, viz]) => {
      setCidadeDe(viz);
      const fora = new Set([...v.itens.map((x) => x.place_id), ...(v.viagem.roteiro_tirados ?? []), ...lerPulados(v.viagem.id)]);
      const prefs = grupo ? { ...grupo, orcamento: nivel ?? grupo.orcamento } : null;
      const daVizinha = [...viz.keys()].map((x) => lugarPorId(x)).filter((l): l is Lugar => Boolean(l));
      const lista = ordenarBaralho([...lugaresDoDestino(destinoId), ...daVizinha], fora, (lid) => {
        const b = basePorId(lid);
        return { foto: fotoDe(lid), selo: b?.selo ?? null, popularidade: b?.popularidade ?? null, curado: Boolean(b?.selo || b?.destaque) };
      }, (l) => (prefs ? afinidade(l, prefs).pontos : 0) - (viz.has(l.id) ? 1.5 : 0));
      setBaralho(lista);
      setPronto(true);
      const ids = lista.slice(0, 120).map((l) => l.id);
      void notasDosLugares(ids).then(setNotas);
      // Fotos de quem foi (aprovadas): entram depois da foto principal.
      void fotosAprovadas(ids).then((m) => setExtras(new Map([...m].map(([k, fs]) => [k, fs.filter((f) => f.tipo !== 'video').map((f) => f.url).slice(0, 4)]))));
    });
  }, [v, destinoId, grupo]);

  // Só quem edita a viagem escolhe; os outros voltam para ela.
  useEffect(() => { if (v && !(v.papel === 'dono' || v.papel === 'editor')) navegar(`/viagem/${id}`, { replace: true }); }, [v, id, navegar]);

  // Cartões a mostrar: sem os de foto apagada/escura. A partir da posição atual, mede os próximos 5 antes de mostrar.
  const visiveis = useMemo(() => baralho.filter((l) => vivas.get(l.id) !== false), [baralho, vivas]);
  useEffect(() => {
    for (const l of visiveis.slice(pos, pos + 5)) {
      if (vivas.has(l.id)) continue;
      const url = basePorId(l.id)?.foto;
      if (!url) { setVivas((m) => new Map(m).set(l.id, true)); continue; } // foto embutida (curadoria): já conferida
      // Mede a cor e já baixa a foto do cartão: ele só aparece com a foto pronta (nunca um cartão vazio).
      void medirFoto(url).then((ok) => (ok ? carregarImagem(url) : false)).then((ok) => setVivas((m) => (m.has(l.id) ? m : new Map(m).set(l.id, ok))));
    }
  }, [visiveis, pos, vivas]);
  const atual = visiveis[pos] ?? null;
  const atualPronto = atual ? vivas.get(atual.id) === true : false;
  const proximo = visiveis[pos + 1] && vivas.get(visiveis[pos + 1]!.id) === true ? visiveis[pos + 1]! : null;
  const fotosDo = (l: Lugar) => [basePorId(l.id)?.foto, ...(extras.get(l.id) ?? [])].filter((u): u is string => Boolean(u));
  useEffect(() => { setFotoIdx(0); setDetalhes(false); }, [atual?.id]);

  const escolhidos = feitos.filter((f) => f.acao === 'quero').length;
  const totalDias = v ? v.viagem.noites + 1 : 1;
  const paradas = useMemo(() => (v ? v.itens.map((it) => { const l = lugarPorId(it.place_id); return { dia: it.dia, nome: l?.nome ?? '', lat: l?.lat, lon: l?.lon }; }) : []), [v]);
  const [novas, setNovas] = useState<{ dia: number; nome: string; lat?: number; lon?: number; itemId: string }[]>([]);
  const hospedagem = v?.hospedagem && temCoord(v.hospedagem) ? v.hospedagem : null;

  // Onde entra: o dia mais perto das outras paradas e, D-187, um dia e período em que o lugar abre (horário que temos).
  const ondeEntra = (l: Lugar) => {
    const todas = [...paradas, ...novas];
    const e = melhorDia(l, todas, totalDias, hospedagem);
    const periodo = periodoDo(l);
    const enc = v ? encaixeNaViagem(l.horario, v.viagem.data_ida, v.viagem.noites, feriadosDoDestino(v.viagem.destino_id), { dia: e.dia, periodo }) : null;
    const perto = e.perto !== null ? todas[e.perto] : null;
    if (enc === 'nenhum') return { dia: e.dia, periodo, hora: null, texto: 'Não abre nos dias da viagem', perto: null, km: null };
    if (enc && (enc.dia !== e.dia || enc.periodo !== periodo)) {
      const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
      const hora = enc.abre % 60 ? `${Math.floor(enc.abre / 60)}h${String(enc.abre % 60).padStart(2, '0')}` : `${enc.abre / 60}h`;
      return { dia: enc.dia, periodo: enc.periodo, hora: `${String(Math.floor(enc.abre / 60)).padStart(2, '0')}:${String(enc.abre % 60).padStart(2, '0')}`, texto: `Cabe no dia ${enc.dia} (${SEM[enc.diaSemana]}), às ${hora}`, perto: null, km: null };
    }
    const texto = perto && e.km !== null && e.km <= 3 ? `Cabe no dia ${e.dia}, perto de ${perto.nome}` : `Cabe no dia ${e.dia}`;
    return { dia: e.dia, periodo, hora: null, texto, perto, km: e.km };
  };
  // Antes de escolher, o cartão já diz onde o lugar cabe (o que os outros apps não fazem).
  const previsao = useMemo(() => (atual && v ? ondeEntra(atual).texto : null), [atual, v, paradas, novas, totalDias, hospedagem]);
  const motivo = useMemo(() => {
    if (!atual || !grupo) return null;
    const m = afinidade(atual, grupo).motivos[0];
    return m ? `Combina com você: ${m}` : null;
  }, [atual, grupo]);

  const agir = async (acao: 'quero' | 'pular') => {
    if (!atual || !v || ocupado) return;
    setOcupado(true);
    if (acao === 'pular') {
      gravarPulados(v.viagem.id, [...lerPulados(v.viagem.id), atual.id]);
      setFeitos((f) => [...f, { id: atual.id, acao }]);
      setAviso(null);
    } else {
      const e = ondeEntra(atual);
      const itemId = await adicionarDoBaralho(v.viagem.id, atual.id, e.dia, e.periodo, e.hora);
      if (!itemId) { setAviso('Não deu para salvar. Confira a internet.'); setOcupado(false); setSaindo(0); setDx(0); return; }
      setNovas((n) => [...n, { dia: e.dia, nome: atual.nome, lat: atual.lat, lon: atual.lon, itemId }]);
      setFeitos((f) => [...f, { id: atual.id, acao, itemId }]);
      const perto = e.perto;
      setAviso(perto && e.km !== null && e.km <= 3 ? `Entrou no dia ${e.dia}, ${textoDistancia(e.km).replace(' em linha reta', '')} de ${perto.nome}.` : `Entrou no dia ${e.dia}.`);
    }
    setPos((p) => p + 1);
    setDx(0); setDy(0); setSaindo(0); setOcupado(false);
  };

  const desfazer = async () => {
    const ultimo = feitos[feitos.length - 1];
    if (!ultimo || !v || ocupado) return;
    setOcupado(true);
    if (ultimo.acao === 'quero' && ultimo.itemId) {
      await desfazerDoBaralho(ultimo.itemId);
      setNovas((n) => n.filter((x) => x.itemId !== ultimo.itemId));
    } else {
      gravarPulados(v.viagem.id, lerPulados(v.viagem.id).filter((x) => x !== ultimo.id));
    }
    setFeitos((f) => f.slice(0, -1));
    setPos((p) => Math.max(0, p - 1));
    setAviso(null);
    setOcupado(false);
  };

  const soltar = (dir: 1 | -1) => { if (!atual || ocupado) return; setDetalhes(false); setSaindo(dir); window.setTimeout(() => void agir(dir === 1 ? 'quero' : 'pular'), 200); };
  const aoDescer = (e: PE<HTMLDivElement>) => {
    if (ocupado || (e.target as HTMLElement).closest('button, a')) return;
    const r = e.currentTarget.getBoundingClientRect();
    inicio.current = { x: e.clientX, y: e.clientY, esquerda: r.left, largura: r.width };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const aoMover = (e: PE<HTMLDivElement>) => { if (inicio.current) { setDx(e.clientX - inicio.current.x); setDy(e.clientY - inicio.current.y); } };
  const aoSubir = (e: PE<HTMLDivElement>) => {
    const i = inicio.current;
    if (!i) return;
    inicio.current = null;
    const fotos = atual ? fotosDo(atual).length : 0;
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) {
      // Toque: laterais trocam a foto (como nos stories); o meio abre os detalhes.
      const x = (e.clientX - i.esquerda) / i.largura;
      if (fotos > 1 && x < 0.3) setFotoIdx((n) => Math.max(0, n - 1));
      else if (fotos > 1 && x > 0.7) setFotoIdx((n) => Math.min(fotos - 1, n + 1));
      setDx(0); setDy(0); return;
    }
    if (dy < -80 && Math.abs(dy) > Math.abs(dx)) { setDetalhes(true); setDx(0); setDy(0); return; }
    if (dx > 90) soltar(1); else if (dx < -90) soltar(-1); else { setDx(0); setDy(0); }
  };
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') soltar(1);
      else if (e.key === 'ArrowLeft') soltar(-1);
      else if (e.key === 'ArrowUp') setDetalhes(true);
      else if (e.key === 'Escape') { if (detalhes) setDetalhes(false); else concluir(); }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });

  const concluir = () => navegar(`/viagem/${id}`, { replace: true });
  const cidade = v?.viagem.destino ?? '';
  const desloc = saindo ? saindo * 640 : dx;
  const subir = !saindo && dy < 0 && Math.abs(dy) > Math.abs(dx) ? Math.max(dy, -120) / 3 : 0;
  const carregando = !pronto || (atual && !atualPronto);

  return (
    <main className="tela baralho" data-tela="baralho">
      <header className="baralho-topo">
        <div className="baralho-titulo">
          <h1>{cidade}</h1>
          <p>{escolhidos ? `${escolhidos} ${escolhidos === 1 ? 'novo' : 'novos'} no roteiro` : 'Direita entra, esquerda pula'}</p>
        </div>
        <button type="button" className="r-btn raio-proprio baralho-concluir" onClick={concluir}>
          Concluir
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </header>

      <div className="baralho-mesa" aria-live="polite">
        {carregando ? <div className="baralho-vazio baralho-vazio--leve"><p>Separando as melhores fotos de {cidade}...</p></div> : null}
        {pronto && !atual ? (
          <div className="baralho-vazio">
            <h2>{escolhidos ? 'Roteiro mais com a sua cara.' : 'Você viu todos por aqui.'}</h2>
            <p>{escolhidos ? `${escolhidos} ${escolhidos === 1 ? 'lugar entrou' : 'lugares entraram'} nos dias certos.` : 'Novos lugares chegam quando alguém da cidade cadastra.'}</p>
            <button type="button" className="r-btn raio-proprio baralho-ver" onClick={concluir}>Ver o roteiro</button>
          </div>
        ) : null}
        {proximo && atualPronto ? <Cartao key={proximo.id} l={proximo} v={v!} cidade={cidadeDe.get(proximo.id)} fotos={fotosDo(proximo)} nota={notas.get(proximo.id)} atras /> : null}
        {atual && atualPronto ? (
          <div className={`baralho-arrastar${dica && !feitos.length ? ' baralho-dica' : ''}`} key={atual.id}
            onPointerDown={aoDescer} onPointerMove={aoMover} onPointerUp={aoSubir} onPointerCancel={() => { inicio.current = null; setDx(0); setDy(0); }}
            style={{ transform: `translate(${desloc}px, ${subir}px) rotate(${desloc / 18}deg)`, transition: inicio.current ? 'none' : 'transform .2s ease' }}>
            <Cartao l={atual} v={v!} cidade={cidadeDe.get(atual.id)} fotos={fotosDo(atual)} fotoIdx={fotoIdx} nota={notas.get(atual.id)} previsao={previsao} motivo={motivo}
              aoFalhar={() => setVivas((m) => new Map(m).set(atual.id, false))} abrir={() => setDetalhes(true)} />
            <span className="baralho-carimbo baralho-carimbo--sim" style={{ opacity: Math.max(0, Math.min(1, desloc / 90)) }} aria-hidden="true">No roteiro</span>
            <span className="baralho-carimbo baralho-carimbo--nao" style={{ opacity: Math.max(0, Math.min(1, -desloc / 90)) }} aria-hidden="true">Pular</span>
          </div>
        ) : null}
      </div>

      <div className="baralho-aviso" role="status">{aviso ?? ''}</div>
      {/* Só arrastar (28/12, fundadora). Desfazer à vista; pular e pôr ficam para leitor de tela e teclado (setas). */}
      <div className="baralho-acoes">
        <button type="button" className="r-btn raio-proprio baralho-desfazer" onClick={() => void desfazer()} disabled={!feitos.length || ocupado} aria-label="Desfazer o último">
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          Desfazer
        </button>
        {atual && atualPronto ? (
          <>
            <button type="button" className="visualmente-oculto" onClick={() => soltar(-1)} disabled={ocupado}>{`Pular ${atual.nome}`}</button>
            <button type="button" className="visualmente-oculto" onClick={() => soltar(1)} disabled={ocupado}>{`Pôr ${atual.nome} no roteiro`}</button>
          </>
        ) : null}
      </div>

      {detalhes && atual ? <Detalhes l={atual} v={v!} cidade={cidadeDe.get(atual.id)} nota={notas.get(atual.id)} previsao={previsao} motivo={motivo} fechar={() => setDetalhes(false)} pular={() => soltar(-1)} quero={() => soltar(1)} abrirLugar={() => navegar(`/lugar/${atual.id}?viagem=${id}`)} /> : null}
    </main>
  );
}

/** Marcas curtas do cartão: selo da curadoria, pouco divulgado, grátis, nota de quem foi. Nada inventado. */
function marcasDo(l: Lugar, nota?: Nota) {
  const b = basePorId(l.id);
  const pouco = b?.popularidade && b.popularidade !== 'muito_conhecido' ? SELO_POPULARIDADE[b.popularidade] : null;
  return [
    b?.selo ? { t: b.selo, cls: 'selo' } : null,
    !b?.selo && pouco ? { t: pouco, cls: '' } : null,
    b?.gratuito || l.custo === 0 ? { t: 'Grátis', cls: 'gratis' } : null,
    nota && nota.quantidade > 0 ? { t: `${nota.media.toFixed(1).replace('.', ',')} de quem foi`, cls: '' } : null,
  ].filter(Boolean).slice(0, 3) as { t: string; cls: string }[];
}

/** O cartão: foto real grande (várias, quando há) e só o que faz querer ir. */
function Cartao({ l, v, cidade, fotos, fotoIdx = 0, nota, atras = false, previsao = null, motivo = null, aoFalhar, abrir }: { l: Lugar; v: ViagemCompleta; cidade?: string; fotos: string[]; fotoIdx?: number; nota?: Nota; atras?: boolean; previsao?: string | null; motivo?: string | null; aoFalhar?: () => void; abrir?: () => void }) {
  const b = basePorId(l.id);
  const hosp = v.hospedagem && temCoord(v.hospedagem) ? v.hospedagem : null;
  const km = hosp && temCoord(l) ? distanciaKm(hosp, l) : null;
  const porque = b?.destaque ?? l.curioso ?? motivo;
  const marcas = marcasDo(l, nota);
  const foto = fotos[Math.min(fotoIdx, fotos.length - 1)];
  return (
    <article className={`baralho-cartao${atras ? ' baralho-cartao--atras' : ''}`} data-vizinha={cidade || undefined} aria-hidden={atras} aria-label={atras ? undefined : l.nome}>
      <div className="baralho-foto">
        {foto ? <img key={foto} src={foto} alt="" draggable={false} onError={fotoIdx === 0 ? aoFalhar : undefined} /> : temFoto(l.id) ? <FotoLugar id={l.id} proporcao="3 / 4" credito={false} /> : <CapaSemFoto l={l} />}
      </div>
      {fotos.length > 1 && !atras ? (
        <div className="baralho-barras" aria-label={`Foto ${fotoIdx + 1} de ${fotos.length}`}>{fotos.map((f, i) => <span key={f} className={i === fotoIdx ? 'ativa' : ''} />)}</div>
      ) : null}
      <div className="baralho-texto">
        {marcas.length ? <div className="baralho-marcas">{marcas.map((m) => <span key={m.t} className={m.cls}>{m.t}</span>)}</div> : null}
        <h2>{l.nome}</h2>
        <div className="baralho-sub">{[NOME_CATEGORIA[l.categoria], cidade ?? l.area].filter(Boolean).join(' · ')}{km !== null ? ` · ${textoDistancia(km).replace(' em linha reta', '')} da hospedagem` : ''}</div>
        {porque ? <p className="baralho-porque">{porque}</p> : null}
        {previsao ? <div className="baralho-previsao"><Calendario />{previsao}</div> : null}
        {!atras && abrir ? (
          <button type="button" className="r-btn raio-proprio baralho-detalhes" onClick={abrir}>
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            Ver detalhes
          </button>
        ) : null}
      </div>
    </article>
  );
}

/** Comida e noite sem foto aberta: capa desenhada (sem foto inventada) com o tipo de lugar e a cozinha. */
function CapaSemFoto({ l }: { l: Lugar }) {
  const noite = l.categoria === 'bares' || l.slots.includes('night');
  const cozinha = (l.cozinhas ?? []).map((c) => NOME_COZINHA[c]).filter(Boolean).slice(0, 2).join(' · ');
  return (
    <div className={`baralho-capa${noite ? ' baralho-capa--noite' : ''}`} aria-hidden="true">
      <svg width="64" height="64" viewBox="0 0 24 24">{noite
        ? <path d="M5 4h14l-7 8v6m-4 2h8M8.5 8h7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        : <path d="M7 3v8m-2.5-8v4.5a2.5 2.5 0 005 0V3M7 11v10m10-18c-1.7 0-3 2.2-3 5.5S15.3 13 17 13v8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />}</svg>
      <span>{cozinha || (noite ? 'Para a noite' : 'Para comer bem')}</span>
    </div>
  );
}

const Calendario = () => <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3" fill="none" stroke="currentColor" strokeWidth="2.2" /><path d="M3 10h18M8 3v4M16 3v4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>;

/** Painel de detalhes (puxar para cima): endereço, horário, preço, melhor hora, onde cabe e as fontes. */
function Detalhes({ l, v, cidade, nota, previsao, motivo, fechar, pular, quero, abrirLugar }: { l: Lugar; v: ViagemCompleta; cidade?: string; nota?: Nota; previsao: string | null; motivo: string | null; fechar: () => void; pular: () => void; quero: () => void; abrirLugar: () => void }) {
  const b = basePorId(l.id);
  const hosp = v.hospedagem && temCoord(v.hospedagem) ? v.hospedagem : null;
  const km = hosp && temCoord(l) ? distanciaKm(hosp, l) : null;
  const preco = b?.gratuito || l.custo === 0 ? 'Grátis' : b && precoVigente(b) ? `A partir de ${(b.preco_min_centavos! / 100).toLocaleString('pt-BR', { style: 'currency', currency: b.preco_moeda ?? 'BRL' })}` : null;
  const linhas = [
    previsao ? { r: 'No seu roteiro', t: previsao } : null,
    motivo ? { r: 'Para você', t: motivo.replace('Combina com você: ', '') } : null,
    b?.destaque ? { r: 'Por que ir', t: b.destaque } : l.curioso ? { r: 'Curiosidade', t: l.curioso } : null,
    b?.melhor_horario ? { r: 'Melhor hora', t: b.melhor_horario } : null,
    l.horario ? { r: 'Horário', t: horarioLegivel(l.horario) } : null,
    preco ? { r: 'Preço', t: preco } : null,
    nota && nota.quantidade > 0 ? { r: 'De quem foi', t: `${nota.media.toFixed(1).replace('.', ',')} em ${nota.quantidade} ${nota.quantidade === 1 ? 'avaliação' : 'avaliações'}` } : null,
    l.endereco ? { r: 'Endereço', t: l.endereco } : null,
    km !== null ? { r: 'Distância', t: `${textoDistancia(km).replace(' em linha reta', '')} da hospedagem` } : null,
  ].filter(Boolean) as { r: string; t: string }[];
  return (
    <div className="baralho-painel-fundo" onClick={fechar}>
      <section className="baralho-painel" role="dialog" aria-modal="true" aria-label={`Detalhes de ${l.nome}`} onClick={(e) => e.stopPropagation()}>
        <span className="baralho-painel-alca" aria-hidden="true" />
        <div className="baralho-painel-cab">
          <div>
            <h2>{l.nome}</h2>
            <div className="baralho-painel-sub">{[NOME_CATEGORIA[l.categoria], cidade ? `em ${cidade}` : l.area].filter(Boolean).join(' · ')}</div>
          </div>
          <button type="button" className="r-btn raio-proprio baralho-painel-fechar" onClick={fechar} aria-label="Fechar detalhes" autoFocus>
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
          </button>
        </div>
        <dl>{linhas.map((x) => <div key={x.r}><dt>{x.r}</dt><dd>{x.t}</dd></div>)}</dl>
        <div className="baralho-painel-fonte">
          <button type="button" className="r-btn raio-proprio baralho-painel-link" onClick={abrirLugar}>Página do lugar</button>
          <Info rotulo="Fonte">
            {b?.foto_credito ? `Foto: ${b.foto_credito}. ` : 'Foto: Wikimedia Commons. '}
            {b?.selo_fonte ? <>Selo: <a href={b.selo_fonte} target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>{(() => { try { return new URL(b.selo_fonte).hostname.replace(/^www\./, ''); } catch { return 'fonte'; } })()}</a>. </> : null}
            Lugar: OpenStreetMap e curadoria Voalar. Fotos de quem foi: enviadas no app.
          </Info>
        </div>
        <div className="baralho-painel-acoes">
          <button type="button" className="r-btn raio-proprio baralho-painel-pular" onClick={pular}>Pular</button>
          <button type="button" className="r-btn raio-proprio baralho-painel-quero" onClick={quero}>Pôr no roteiro</button>
        </div>
      </section>
    </div>
  );
}
