import { useEffect, useMemo, useRef, useState, type PointerEvent as PE } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { melhorDia, ordenarBaralho, periodoDo } from '../../lib/baralho';
import { DESTINO_CURADORIA, lugarPorId, lugaresDoDestino } from '../../lib/catalogo';
import { mesclar } from '../../lib/grupo';
import { basePorId, candidatosRoteiro, SELO_POPULARIDADE } from '../../lib/lugares';
import { afinidade, distanciaKm, NOME_CATEGORIA, textoDistancia, type Lugar } from '../../lib/planejador';
import { notasDosLugares } from '../../lib/avaliacoes';
import { adicionarDoBaralho, carregarViagem, copiaRapida, desfazerDoBaralho, nivelDaViagem, type ViagemCompleta } from '../../lib/viagens';
import { useViajante } from '../../state/viajante';
import { FotoLugar, temFoto } from '../../ui/foto';
import { Info } from '../../ui/info';
import '../../styles/baralho.css';

/**
 * Escolher arrastando (28/12, fundadora: "cartões para arrastar, mas melhor que o deles").
 * Direita: entra no roteiro, no dia em que fica mais perto do que já está planejado, e o app diz onde entrou.
 * Esquerda: pula (não volta a aparecer nesta viagem). Botões fazem o mesmo, para quem não arrasta.
 */
type Feito = { id: string; acao: 'quero' | 'pular'; itemId?: string | null };
const chavePulados = (id: string) => `bovair.baralho.${id}`;
const lerPulados = (id: string): string[] => { try { return JSON.parse(localStorage.getItem(chavePulados(id)) ?? '[]') as string[]; } catch { return []; } };
const gravarPulados = (id: string, l: string[]) => { try { localStorage.setItem(chavePulados(id), JSON.stringify(l.slice(-500))); } catch { /* sem espaço: só não lembra */ } };
const temCoord = (l: { lat?: number | null; lon?: number | null } | null | undefined): l is { lat: number; lon: number } => typeof l?.lat === 'number' && typeof l?.lon === 'number';
const fotoDe = (id: string) => Boolean(basePorId(id)?.foto) || temFoto(id);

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
  const [notas, setNotas] = useState<Map<string, { media: number; quantidade: number }>>(new Map());
  const [semFoto, setSemFoto] = useState<Set<string>>(new Set());
  const [ocupado, setOcupado] = useState(false);
  // Arrastar
  const [dx, setDx] = useState(0);
  const [saindo, setSaindo] = useState<0 | 1 | -1>(0);
  const inicio = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => { void carregarViagem(id).then(setV); }, [id]);
  const destinoId = v ? v.viagem.destino_id ?? (v.viagem.destino === 'Paris' ? DESTINO_CURADORIA : null) : null;
  const grupo = useMemo(() => (v ? mesclar(v.pessoas) ?? preferencias : null), [v, preferencias]);

  // Monta o baralho uma vez por viagem (não reordena enquanto a pessoa escolhe).
  const montado = useRef(false);
  useEffect(() => {
    if (!v || !destinoId || montado.current) return;
    montado.current = true;
    const nivel = nivelDaViagem(v.viagem)?.nivel;
    void (destinoId === DESTINO_CURADORIA ? Promise.resolve([]) : candidatosRoteiro(destinoId, nivel)).then(() => {
      const fora = new Set([...v.itens.map((x) => x.place_id), ...(v.viagem.roteiro_tirados ?? []), ...lerPulados(v.viagem.id)]);
      const prefs = grupo ? { ...grupo, orcamento: nivel ?? grupo.orcamento } : null;
      const lista = ordenarBaralho(lugaresDoDestino(destinoId), fora, (lid) => {
        const b = basePorId(lid);
        return { foto: fotoDe(lid), selo: b?.selo ?? null, popularidade: b?.popularidade ?? null };
      }, (l) => (prefs ? afinidade(l, prefs).pontos : 0));
      setBaralho(lista);
      setPronto(true);
      void notasDosLugares(lista.slice(0, 120).map((l) => l.id)).then(setNotas);
    });
  }, [v, destinoId, grupo]);

  // Só quem edita a viagem escolhe; os outros voltam para ela.
  useEffect(() => { if (v && !(v.papel === 'dono' || v.papel === 'editor')) navegar(`/viagem/${id}`, { replace: true }); }, [v, id, navegar]);

  const visiveis = baralho.filter((l) => !semFoto.has(l.id));
  const atual = visiveis[pos] ?? null;
  const proximo = visiveis[pos + 1] ?? null;
  const escolhidos = feitos.filter((f) => f.acao === 'quero').length;
  const totalDias = v ? v.viagem.noites + 1 : 1;

  /** Paradas atuais (as da viagem + as escolhidas agora), com coordenadas, para achar o dia. */
  const paradas = useMemo(() => {
    if (!v) return [];
    const daViagem = v.itens.map((it) => ({ dia: it.dia, nome: lugarPorId(it.place_id)?.nome ?? '', lat: lugarPorId(it.place_id)?.lat, lon: lugarPorId(it.place_id)?.lon, itemId: it.id }));
    return daViagem;
  }, [v]);
  const [novas, setNovas] = useState<{ dia: number; nome: string; lat?: number; lon?: number; itemId: string }[]>([]);

  // Antes de escolher, o cartão já diz onde o lugar cabe (o que os outros apps não fazem).
  const hospedagem = v?.hospedagem && temCoord(v.hospedagem) ? v.hospedagem : null;
  const previsao = useMemo(() => {
    if (!atual || !v) return null;
    const todas = [...paradas, ...novas];
    const e = melhorDia(atual, todas, totalDias, hospedagem);
    const perto = e.perto !== null ? todas[e.perto] : null;
    return perto && e.km !== null && e.km <= 3 ? `Cabe no dia ${e.dia}, perto de ${perto.nome}` : `Cabe no dia ${e.dia}`;
  }, [atual, v, paradas, novas, totalDias, hospedagem]);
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
      const todas = [...paradas, ...novas];
      const hosp = v.hospedagem && temCoord(v.hospedagem) ? v.hospedagem : null;
      const e = melhorDia(atual, todas, totalDias, hosp);
      const itemId = await adicionarDoBaralho(v.viagem.id, atual.id, e.dia, periodoDo(atual));
      if (!itemId) { setAviso('Não deu para salvar. Confira a internet.'); setOcupado(false); setSaindo(0); setDx(0); return; }
      setNovas((n) => [...n, { dia: e.dia, nome: atual.nome, lat: atual.lat, lon: atual.lon, itemId }]);
      setFeitos((f) => [...f, { id: atual.id, acao, itemId }]);
      const perto = e.perto !== null ? todas[e.perto] : null;
      setAviso(perto && e.km !== null && e.km <= 3 ? `Entrou no dia ${e.dia}, ${textoDistancia(e.km).replace(' em linha reta', '')} de ${perto.nome}.` : `Entrou no dia ${e.dia}.`);
    }
    setPos((p) => p + 1);
    setDx(0); setSaindo(0); setOcupado(false);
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

  const soltar = (dir: 1 | -1) => { setSaindo(dir); window.setTimeout(() => void agir(dir === 1 ? 'quero' : 'pular'), 200); };
  const aoDescer = (e: PE<HTMLDivElement>) => { if (ocupado) return; inicio.current = { x: e.clientX, y: e.clientY }; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); };
  const aoMover = (e: PE<HTMLDivElement>) => { if (inicio.current) setDx(e.clientX - inicio.current.x); };
  const aoSubir = () => {
    if (!inicio.current) return;
    inicio.current = null;
    if (dx > 90) soltar(1); else if (dx < -90) soltar(-1); else setDx(0);
  };
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') soltar(1); else if (e.key === 'ArrowLeft') soltar(-1); };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });

  const voltar = () => navegar(`/viagem/${id}`, { replace: true });
  const cidade = v?.viagem.destino ?? '';
  const desloc = saindo ? saindo * 640 : dx;

  return (
    <main className="tela baralho" data-tela="baralho">
      <header className="baralho-topo">
        <button type="button" className="r-btn raio-proprio baralho-voltar" onClick={voltar} aria-label="Voltar para o roteiro">
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <div className="baralho-titulo">
          <h1>O que fazer em {cidade}?</h1>
          <p>{escolhidos ? `${escolhidos} ${escolhidos === 1 ? 'novo' : 'novos'} no roteiro` : 'Arraste para a direita o que você quer.'}</p>
        </div>
      </header>

      <div className="baralho-mesa" aria-live="polite">
        {!pronto ? <div className="baralho-vazio"><p>Separando os lugares de {cidade}...</p></div> : null}
        {pronto && !atual ? (
          <div className="baralho-vazio">
            <h2>{escolhidos ? 'Roteiro mais com a sua cara.' : 'Você viu todos por aqui.'}</h2>
            <p>{escolhidos ? `${escolhidos} ${escolhidos === 1 ? 'lugar entrou' : 'lugares entraram'} nos dias certos.` : 'Novos lugares chegam quando alguém da cidade cadastra.'}</p>
            <button type="button" className="r-btn raio-proprio baralho-ver" onClick={voltar}>Ver o roteiro</button>
          </div>
        ) : null}
        {proximo ? <Cartao key={proximo.id} l={proximo} v={v!} nota={notas.get(proximo.id)} atras aoFalhar={() => setSemFoto((s) => new Set(s).add(proximo.id))} /> : null}
        {atual ? (
          <div className="baralho-arrastar" key={atual.id}
            onPointerDown={aoDescer} onPointerMove={aoMover} onPointerUp={aoSubir} onPointerCancel={aoSubir}
            style={{ transform: `translateX(${desloc}px) rotate(${desloc / 18}deg)`, transition: inicio.current ? 'none' : 'transform .2s ease' }}>
            <Cartao l={atual} v={v!} nota={notas.get(atual.id)} previsao={previsao} motivo={motivo} aoFalhar={() => setSemFoto((s) => new Set(s).add(atual.id))} />
            <span className="baralho-carimbo baralho-carimbo--sim" style={{ opacity: Math.max(0, Math.min(1, desloc / 90)) }} aria-hidden="true">No roteiro</span>
            <span className="baralho-carimbo baralho-carimbo--nao" style={{ opacity: Math.max(0, Math.min(1, -desloc / 90)) }} aria-hidden="true">Pular</span>
          </div>
        ) : null}
      </div>

      <div className="baralho-aviso" role="status">{aviso ?? ''}</div>
      {atual ? (
        <div className="baralho-acoes">
          <button type="button" className="r-btn raio-proprio baralho-redondo baralho-pular" onClick={() => soltar(-1)} disabled={ocupado} aria-label={`Pular ${atual.nome}`}>
            <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
          </button>
          <button type="button" className="r-btn raio-proprio baralho-redondo baralho-desfazer" onClick={() => void desfazer()} disabled={!feitos.length || ocupado} aria-label="Desfazer o último">
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <button type="button" className="r-btn raio-proprio baralho-redondo baralho-quero" onClick={() => soltar(1)} disabled={ocupado} aria-label={`Pôr ${atual.nome} no roteiro`}>
            <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg>
          </button>
        </div>
      ) : null}
    </main>
  );
}

/** O cartão: foto real grande e só o que faz querer ir (o que só tem lá, se é grátis, a que distância fica). */
function Cartao({ l, v, nota, atras = false, previsao = null, motivo = null, aoFalhar }: { l: Lugar; v: ViagemCompleta; nota?: { media: number; quantidade: number }; atras?: boolean; previsao?: string | null; motivo?: string | null; aoFalhar: () => void }) {
  const b = basePorId(l.id);
  const hosp = v.hospedagem && temCoord(v.hospedagem) ? v.hospedagem : null;
  const km = hosp && temCoord(l) ? distanciaKm(hosp, l) : null;
  // Por que ir: selo da curadoria, o que torna especial, ou a curiosidade.
  const porque = b?.destaque ?? l.curioso ?? null;
  const pouco = b?.popularidade && b.popularidade !== 'muito_conhecido' ? SELO_POPULARIDADE[b.popularidade] : null;
  const marcas = [
    b?.selo ? { t: b.selo, cls: 'selo' } : null,
    !b?.selo && pouco ? { t: pouco, cls: '' } : null,
    b?.gratuito || l.custo === 0 ? { t: 'Grátis', cls: 'gratis' } : null,
    nota && nota.quantidade > 0 ? { t: `${nota.media.toFixed(1).replace('.', ',')} de quem foi`, cls: '' } : null,
  ].filter(Boolean).slice(0, 3) as { t: string; cls: string }[];
  const linha2 = [NOME_CATEGORIA[l.categoria], l.area].filter(Boolean).join(' · ');
  return (
    <article className={`baralho-cartao${atras ? ' baralho-cartao--atras' : ''}`} aria-hidden={atras} aria-label={atras ? undefined : l.nome}>
      <div className="baralho-foto">
        {b?.foto ? <img src={b.foto} alt="" draggable={false} onError={aoFalhar} /> : <FotoLugar id={l.id} proporcao="3 / 4" credito={false} />}
      </div>
      <div className="baralho-texto">
        {marcas.length ? <div className="baralho-marcas">{marcas.map((m) => <span key={m.t} className={m.cls}>{m.t}</span>)}</div> : null}
        <h2>{l.nome}</h2>
        <div className="baralho-sub">{linha2}</div>
        {porque ? <p className="baralho-porque">{porque}</p> : motivo ? <p className="baralho-porque">{motivo}</p> : null}
        {previsao ? <div className="baralho-previsao"><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3" fill="none" stroke="currentColor" strokeWidth="2.2" /><path d="M3 10h18M8 3v4M16 3v4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>{previsao}</div> : null}
        <div className="baralho-rodape">
          {km !== null ? <span>{textoDistancia(km).replace(' em linha reta', '')} da hospedagem</span> : null}
          {b?.melhor_horario ? <span>Melhor hora: {b.melhor_horario}</span> : null}
          {!atras ? (
            <Info rotulo="Fonte" escuro>
              {b?.foto_credito ? `Foto: ${b.foto_credito}. ` : 'Foto: Wikimedia Commons. '}
              {b?.selo_fonte ? <>Selo: <a href={b.selo_fonte} target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>{(() => { try { return new URL(b.selo_fonte).hostname.replace(/^www\./, ''); } catch { return 'fonte'; } })()}</a>. </> : null}
              Lugar: OpenStreetMap e curadoria Voalá.
            </Info>
          ) : null}
        </div>
      </div>
    </article>
  );
}

