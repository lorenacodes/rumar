import { SalvosForaDoRoteiro } from './SalvosNaCidade';
import { fotoNaMedida } from '../../lib/fotoCommons';
import { FotosQuePassam } from '../../ui/FotosQuePassam';
import { CampoDinheiro, centavosDoTexto, textoDeCentavos } from '../../ui/CampoDinheiro';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { hojeLocal } from '../../lib/datas';
import { OndeVouFicar } from './OndeVouFicar';
import { hospedagensDeQuemFoi, type HospedagemRecomendada } from '../../lib/quemFoi';
import { BlocoNetworking } from '../descobrir/Networking';
import { Experiencias } from '../descobrir/Experiencias';
import { precosDeExperiencias } from '../../lib/experiencias';
import { climaDaViagem, textoDoDia, type Clima, type DiaClima } from '../../lib/clima';
import { internacional } from '../../lib/linhaDoTempo';
import { Mala } from './Mala';
import { compartilharTexto } from '../../lib/curiosidades';
import { Check } from '../../ui/check';
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import CAMBIO from '../../dados/cambio.json';
import PRECOS from '../../dados/precos-paris.json';
import { DESTINO_CURADORIA, enderecoCurto, lugarPorId, lugaresDoDestino , horarioLegivel } from '../../lib/catalogo';
import { basePorId, candidatosRoteiro, destinoPorId, type Destino } from '../../lib/lugares';
import { mesclar, paraQuem } from '../../lib/grupo';
import { calcular, faltaNoCusto, sugerirAjustes, textoFalta, type Precos } from '../../lib/orcamento';
import { corDoDia, MapaPorDia } from '../../ui/MapaPorDia';
import { agendaDoDia, porDoSol, textoHora, type ParadaAgenda } from '../../lib/agenda';
import { feriadosDoDestino } from '../../lib/feriados';
import { abertoEm, abreNoPeriodo, encaixeNaViagem, faixasDoDia } from '../../lib/horario';
import { comprimento, melhorOrdem } from '../../lib/ordem';
import { linkGoogleMaps, melhorAPe, modoDaRota, temposDosTrechos, textoMinutos, trechoEstimado, type Rota, type Trecho } from '../../lib/rotas';
import { afinidade, distanciaKm, NOME_CATEGORIA, rotaMapa, textoDistancia, type Gosto, type Lugar, type Periodo } from '../../lib/planejador';
import { minhasAmizades, type Amizade } from '../../lib/social';
import {
  acompanhar, adicionarGasto, adicionarItem, informarHospedagem, marcarCafeIncluso, salvarHospedagem, hoteisLigados, atualizarViagem, buscarHoteis, carregarViagem, confirmarSugestao, convidar, escolherHotel,
  marcarFeito, montarRoteiro, nivelDaViagem, remontarSeRegrasMudaram, moverItem, moverParaDia, moverParaOHorario, manterApesarDoHorario, mudarHora, reordenarDia, removerGasto, removerItem, trocarItem, outraOpcao, type Busca, type Item, type ViagemCompleta,
  textoMotivo,
  apagarViagem,
  copiaRapida,
  sairDaViagem,
} from '../../lib/viagens';
import { converter, dinheiro, taxa } from '../../lib/moedas';
import { NOME_NIVEL, TEXTO_NIVEL, type Nivel } from '../../lib/nivel';
import { usePlano } from '../../state/plano';
import { useViajante } from '../../state/viajante';
import { AbaDinheiro, PlanejadoReal, textoCotacao } from './Dinheiro';
import { AbaEtapas, Seta } from './Etapas';
import { montarJornada } from './jornada';
import { Abas } from '../../ui/abas';
import '../../styles/viagemNova.css';
import '../../styles/baralho.css';
import { IconeCusto, Rosca } from './Rosca';
import { Conversa, ListaDoGrupo, Mural, useConversa } from './Grupo';
import { hospedagensPerto, textoKm, type HospedagemPerto } from '../../lib/hospedagemPerto';
import { FotoLugar, temFoto } from '../../ui/foto';
import { VoceEstaAqui } from './VoceEstaAqui';
import { Mapa, type Ponto } from '../../ui/Mapa';
import { Aviso, BotaoContorno, BotaoPrincipal, Voltar } from '../../ui/pecas';
import { AvisoPassagemDaViagem } from '../s25/AvisoPassagem';
import { EventosNaViagem } from './EventosNaViagem';
import { compartilharConvite, linkDeConvite } from '../../lib/convite';
import { dadosStory, linkDoRoteiro, verRoteiro } from '../../lib/roteiroPublico';
import { Info } from '../../ui/info';
import { IconeCompartilhar, JanelaStory } from '../../ui/embarque';
import { MapaGoogle } from '../../ui/mapaGoogle';
import { numerosDaViagem, textoCarimbo } from '../../lib/numerosViagem';
import { linkSeguro } from '../../lib/seguro';
import { gastosDosLugares, minhasNotas, tempoDeVisita, type GastoLugar } from '../../lib/avaliacoes';
import { Estrelas } from '../../ui/estrelas';
import { AlbumDaViagem } from './Album';
import { OndeFui } from './OndeFui';
import { AbasDeTexto, botaoTexto, campo, dataMais, euros, periodo as textoPeriodo, reais, Rotulo, Segmentos, Selo } from './comum';
import { ondeEstou } from '../../lib/localizacao';
import { IconeOutraOpcao } from '../../ui/outraOpcao';

type Aba = 'etapas' | 'roteiro' | 'mapa' | 'hospedagem' | 'dinheiro' | 'grupo';
const HORA: Record<string, string> = { morning: '9h30', afternoon: '14h', evening: '18h30', night: '21h30' };
const FAIXA: Record<string, string> = { morning: 'Manhã', afternoon: 'Tarde', evening: 'Noite', night: 'Noite' };
const P_PARIS = PRECOS as unknown as Precos;
const SEM_PRECOS: Precos = { lugares: {}, transporte: {} };
// Preços conferidos existem só para a curadoria de Paris; nas outras cidades, nada é estimado sem fonte.
let P: Precos = P_PARIS;
const destinoDe = (v: ViagemCompleta) => v.viagem.destino_id ?? (v.viagem.destino === 'Paris' ? DESTINO_CURADORIA : null);
const EURO = (CAMBIO as { moedas: Record<string, { venda: number; data: string }> }).moedas.EUR ?? null;
const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const GOSTO_TAG: Record<Gosto, string[]> = { museus: ['museums_art', 'history_culture'], comer: ['food_drink'], cafes: ['food_drink'], noite: ['nightlife'], parques: ['nature_outdoors'], compras: ['shopping'], fotos: ['photography'], feiras: ['local_markets'], gente: ['meet_people'], lgbt: ['lgbtqia'] };
const temCoord = (l?: Lugar | null): l is Lugar & { lat: number; lon: number } => typeof l?.lat === 'number';

/** Preço de cada lugar da viagem fora da curadoria: visto em vídeo (com a data) ou gasto mediano de quem foi. */
function precosDosLugares(lugares: Lugar[], gastos: Map<string, GastoLugar>): Precos['lugares'] {
  const r: Precos['lugares'] = {};
  for (const l of lugares) {
    const pv = l.precoVideo;
    if (pv && (pv.moeda === 'BRL' || pv.moeda === 'EUR')) r[l.id] = { min: pv.min, max: pv.max ?? pv.min, selo: 'estimativa', fonte: 'Preço visto no lugar, com a data', url: '', moeda: pv.moeda };
    else { const g = gastos.get(l.id); if (g && (g.moeda === 'BRL' || g.moeda === 'EUR')) r[l.id] = { min: g.mediana_centavos, max: g.mediana_centavos, selo: 'estimativa', fonte: `Gasto de quem foi (${g.quantidade} ${g.quantidade === 1 ? 'pessoa' : 'pessoas'})`, url: '', moeda: g.moeda }; }
  }
  return r;
}

function precoTexto(l: Lugar, gasto?: GastoLugar | null): { texto: string; reserva: boolean } {
  const p0 = P.lugares[l.id];
  // Preço derivado (vídeo, quem foi) é mostrado com a origem, abaixo; aqui só a curadoria oficial.
  const p = p0 && !/^(Preço recente|Gasto de quem foi)/.test(p0.fonte) ? p0 : undefined;
  // 26/12: preço de experiência pesquisada vem em reais (moeda BRL); só a curadoria de Paris é em euro.
  const m = (c: number) => ((p as { moeda?: string }).moeda === 'BRL' ? reais(c) : euros(c));
  if (p) return { texto: p.min === 0 ? 'Grátis' : p.min === p.max ? `${m(p.min)} por pessoa` : `${m(p.min)} a ${m(p.max)} por pessoa`, reserva: Boolean(p.reserva) };
  // 02/01 (fundadora): faixa de preço no cartão dá confiança, só o valor (a origem fica no lugar e em Custos).
  // Vídeo recente primeiro, depois o gasto de quem foi.
  const pv = l.precoVideo;
  if (pv) return { texto: `${pv.max == null ? 'A partir de ' : ''}${dinheiro(pv.min, pv.moeda)}${pv.max && pv.max !== pv.min ? ` a ${dinheiro(pv.max, pv.moeda)}` : ''}`, reserva: false };
  if (gasto) return { texto: `Cerca de ${dinheiro(gasto.mediana_centavos, gasto.moeda)} por pessoa`, reserva: false };
  if ((l as Lugar & { ingresso?: boolean }).ingresso === false) return { texto: 'Preço do consumo não informado', reserva: false };
  if (l.custo === 0) return { texto: 'Grátis', reserva: false };
  return { texto: 'Preço não confirmado', reserva: false };
}

export function Viagem() {
  const { id = '' } = useParams();
  const navegar = useNavigate();
  const [params, setParams] = useSearchParams();
  // Abre na hora com a cópia deste aparelho; a versão do servidor chega logo depois.
  const [v, setV] = useState<ViagemCompleta | null | undefined>(() => copiaRapida(id));
  const registrada = Boolean((v?.viagem.diagnostico as { registrada?: boolean } | undefined)?.registrada);
  // Durante a viagem, a viagem abre no roteiro de hoje (a lista de etapas não ajuda quem já chegou).
  const viajando = v ? (() => { const n = Math.round((Date.parse(`${hojeLocal()}T12:00:00Z`) - Date.parse(`${v.viagem.data_ida}T12:00:00Z`)) / 864e5) + 1; return n >= 1 && n <= v.viagem.noites + 1; })() : false;
  // Organização (28/12): a viagem abre no roteiro; Etapas e Hospedagem viram atalhos dentro dele.
  const pedida = params.get('aba') ?? 'roteiro';
  const soOlha = v ? !v.papel : false;
  const aba = ((registrada || soOlha) && ['etapas', 'hospedagem', 'dinheiro', 'orcamento', 'grupo'].includes(pedida) ? 'roteiro' : pedida === 'orcamento' ? 'dinheiro' : pedida) as Aba;
  const [dia, setDia] = useState(1);
  // Durante a viagem, o roteiro abre no dia de hoje (uma vez por viagem aberta).
  const diaAjustado = useRef<string | null>(null);
  useEffect(() => {
    if (!v || diaAjustado.current === v.viagem.id) return;
    diaAjustado.current = v.viagem.id;
    const n = Math.round((Date.parse(`${hojeLocal()}T12:00:00Z`) - Date.parse(`${v.viagem.data_ida}T12:00:00Z`)) / 864e5) + 1;
    if (n > 1 && n <= v.viagem.noites + 1) setDia(n);
  }, [v]);
  const local = useLocation();
  const recarregar = useCallback(() => void carregarViagem(id).then(setV), [id]);
  // Sempre fresco: ao abrir/navegar, ao vivo (Realtime), ao voltar para o app e, por
  // garantia, a cada 15 s enquanto a tela está visível (se o ao vivo cair, ninguém fica
  // olhando uma versão velha da viagem).
  useEffect(() => setV((atual) => (atual?.viagem.id === id ? atual : copiaRapida(id))), [id]);
  useEffect(() => {
    recarregar();
  }, [recarregar, local.key]);
  useEffect(() => {
    const parar = acompanhar(id, recarregar);
    const aoVoltar = () => document.visibilityState === 'visible' && recarregar();
    document.addEventListener('visibilitychange', aoVoltar);
    // 28/12: a internet voltou: espera o envio do que ficou guardado e mostra a versão nova (some o aviso vermelho).
    let espera: ReturnType<typeof setTimeout> | undefined;
    const online = () => { clearTimeout(espera); espera = setTimeout(recarregar, 1500); };
    window.addEventListener('online', online);
    const relogio = setInterval(() => document.visibilityState === 'visible' && recarregar(), 15_000);
    return () => (parar(), document.removeEventListener('visibilitychange', aoVoltar), window.removeEventListener('online', online), clearTimeout(espera), clearInterval(relogio));
  }, [id, recarregar]);

  const { preferencias } = useViajante();
  // 26/12 (fundadora): regras do roteiro mudaram? Viagem futura remonta sozinha, sem mexer no que a pessoa fez.
  const remontada = useRef<string | null>(null);
  useEffect(() => {
    if (!v || v.offline || remontada.current === v.viagem.id || !(v.papel === 'dono' || v.papel === 'editor')) return;
    remontada.current = v.viagem.id;
    void remontarSeRegrasMudaram(v.viagem, v.itens, v.pessoas, preferencias).then((mudou) => mudou && recarregar());
  }, [v, preferencias, recarregar]);
  const { paisResidencia, paisPassaporte, moedaReferencia, idiomasFalados, origem } = usePlano();
  const [story, setStory] = useState(false);
  const grupo = useMemo(() => {
    const base = v ? mesclar(v.pessoas) ?? preferencias : null;
    // Os motivos do roteiro usam o mesmo nível de gasto que montou o roteiro (orçamento manda).
    return base && v ? { ...base, orcamento: nivelDaViagem(v.viagem)?.nivel ?? base.orcamento } : base;
  }, [v, preferencias]);
  const itens = useMemo(() => (v?.itens ?? []).map((it) => ({ it, l: lugarPorId(it.place_id) })).filter((x): x is { it: Item; l: Lugar } => Boolean(x.l)), [v]);
  const [destino, setDestino] = useState<Destino | null>(null);
  // Clima da viagem (D-088): previsão, clima típico ou o que fez.
  const [clima, setClima] = useState<Clima | null>(null);
  useEffect(() => {
    setClima(null);
    if (destino?.lat == null || destino.lon == null || !v) return;
    void climaDaViagem(destino.lat, destino.lon, v.viagem.data_ida, v.viagem.noites).then(setClima);
  }, [destino?.lat, destino?.lon, v?.viagem.data_ida, v?.viagem.noites]); // eslint-disable-line react-hooks/exhaustive-deps
  const [, setPool] = useState(0);
  const destinoId = v ? destinoDe(v) : null;
  useEffect(() => {
    if (!destinoId) return;
    void destinoPorId(destinoId).then(setDestino);
    // Lugares da cidade para trocar paradas e ver no mapa.
    if (destinoId !== DESTINO_CURADORIA) void candidatosRoteiro(destinoId).then(() => setPool((n) => n + 1));
  }, [destinoId]);
  // Preços das experiências pesquisadas entram no custo, com a fonte (D-090).
  const [precosExp, setPrecosExp] = useState<Precos['lugares']>({});
  useEffect(() => { setPrecosExp({}); if (destinoId && destinoId !== DESTINO_CURADORIA) void precosDeExperiencias(destinoId).then(setPrecosExp); }, [destinoId]);
  // Gasto por pessoa que quem foi informou (mediana) de cada lugar da viagem: cartão do roteiro e custos.
  const [gastosQuemFoi, setGastosQuemFoi] = useState<Map<string, GastoLugar>>(new Map());
  const idsViagem = [...new Set((v?.itens ?? []).map((i) => i.place_id))].sort().join(',');
  useEffect(() => {
    let vivo = true;
    if (!idsViagem || v?.offline) return;
    void gastosDosLugares(idsViagem.split(',')).then((m) => { if (vivo) setGastosQuemFoi(m); }, () => undefined);
    return () => { vivo = false; };
  }, [idsViagem, v?.offline]); // eslint-disable-line react-hooks/exhaustive-deps
  const P0 = destinoId === DESTINO_CURADORIA ? P_PARIS : Object.keys(precosExp).length ? { lugares: precosExp, transporte: {} } : SEM_PRECOS;
  // 02/01 (fundadora): o preço do lugar entra no custo. Fonte oficial primeiro; depois o visto em vídeo; depois quem foi.
  P = { ...P0, lugares: { ...precosDosLugares(itens.map((x) => x.l), gastosQuemFoi), ...P0.lugares } };
  const orc = useMemo(() => {
    if (!v) return null;
    const entrada = {
      itens: itens.filter((x) => x.it.situacao === 'confirmado').map((x) => ({ dia: x.it.dia, periodo: x.it.periodo, ordem: x.it.ordem, lugar: x.l })),
      precos: P, catalogo: lugaresDoDestino(destinoId),
      hospedagem: v.hospedagem && v.hospedagem.fonte !== 'informado por você' ? { nome: v.hospedagem.nome, total: v.hospedagem.total_centavos, moeda: v.hospedagem.moeda, fonte: v.hospedagem.fonte, cotadoEm: v.hospedagem.cotado_em, lat: v.hospedagem.lat, lon: v.hospedagem.lon } : null,
      gastos: v.gastos.map((g) => ({ categoria: g.categoria, descricao: g.descricao, valor: g.valor_centavos, moeda: g.moeda })),
      viajantes: v.viagem.viajantes, noites: v.viagem.noites, euroEmReais: EURO?.venda ?? null, prefereTransporte: grupo?.deslocamento === 'transporte',
      moedaLocal: destinoId === DESTINO_CURADORIA ? 'EUR' as const : 'BRL' as const,
    };
    const o = calcular(entrada);
    // O orçamento é guardado na moeda de planejamento da viagem; a comparação é feita em reais.
    const limiteBRL = v.viagem.orcamento_centavos ? converter(v.viagem.orcamento_centavos, taxa(v.viagem.moeda_planejamento ?? 'BRL', 'BRL')) : null;
    return { o, limiteBRL, sugestoes: limiteBRL ? sugerirAjustes(entrada, o, limiteBRL) : [] };
  }, [v, itens, grupo, precosExp, gastosQuemFoi]);
  const j = useMemo(() => (v && orc ? montarJornada(v, orc.o.semCambio ? null : orc.o.provavelBRL, { paisResidencia, paisPassaporte, moedaReferencia, idiomasFalados }, undefined, destino?.pais) : null), [v, orc, paisResidencia, paisPassaporte, moedaReferencia, idiomasFalados, destino]);

  if (v === null) return <Navigate to="/viagens" replace />;
  if (!v) return <main className="tela" aria-busy="true" style={{ padding: '40px 20px' }}>Carregando a viagem…</main>;
  const pode = v.papel === 'dono' || v.papel === 'editor';
  const total = v.viagem.noites + 1;
  const falta = orc ? faltaNoCusto(orc.o, v.gastos) : null;
  const parcial = Boolean(falta && (falta.itens.length || falta.passeiosSemPreco));
  const irPara = (a: string) => setParams({ aba: a }, { replace: true });
  const terminou = Date.parse(`${v.viagem.data_ida}T12:00:00Z`) + v.viagem.noites * 864e5 < Date.parse(`${hojeLocal()}T12:00:00Z`);

  return (
    <main className="tela" data-tela="viagem" data-real="viagem">
      {/* Topo com fotos do destino passando: a viagem começa pelo desejo, não pelos números. */}
      <div className="viagem-capa" style={{ position: 'relative', height: 'calc(300px + env(safe-area-inset-top))', background: 'var(--marinho)', overflow: 'hidden' }}>
        <FotosQuePassam destinoId={v.viagem.destino_id ?? null} nome={v.viagem.destino} lugares={[...v.itens].sort((a, b) => a.dia - b.dia || a.ordem - b.ordem).map((x) => x.place_id)} />
        <span aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 1, pointerEvents: 'none', background: 'var(--capa-degrade, linear-gradient(0deg, rgba(11,31,75,.92) 0%, rgba(11,31,75,.35) 55%, rgba(11,31,75,.15) 100%))' }} />
        <div style={{ position: 'absolute', left: '16px', top: 'calc(14px + env(safe-area-inset-top))', zIndex: 3 }}><Voltar para="/viagens" sobreFoto /></div>
        {/* D-144: viagem terminada vira story com os números dela (botão discreto, sem texto). */}
        {terminou ? (
          <button type="button" className="r-btn embarque-compartilhar" aria-label={`Compartilhar a viagem para ${v.viagem.destino}`} onClick={() => setStory(true)}
            style={{ top: 'calc(16px + env(safe-area-inset-top))', right: '16px' }}>
            <IconeCompartilhar />
          </button>
        ) : null}
        {story ? (
          <JanelaStory destinoId={v.viagem.destino_id ?? null} aoFechar={() => setStory(false)}
            dados={{ id: v.viagem.id, destino: v.viagem.destino, origem: origem?.nome, dataIda: v.viagem.data_ida, noites: v.viagem.noites, numero: '', legenda: '',
              numeros: numerosDaViagem(itens.map(({ it, l }) => ({ dia: it.dia, ordem: it.ordem, feito: it.feito, place_id: it.place_id, categoria: l.categoria, lat: l.lat, lon: l.lon })), v.viagem.noites),
              carimbo: textoCarimbo(v.viagem.data_ida) }} />
        ) : null}
        <div className="viagem-capa-texto" style={{ position: 'absolute', left: '20px', right: '20px', bottom: '16px', zIndex: 2, color: '#fff' }}>
          <div className="viagem-capa-periodo" style={{ font: "600 14px 'Inter'", color: 'var(--amarelo)' }}>{textoPeriodo(v.viagem.data_ida, v.viagem.noites)} · {v.viagem.viajantes} {v.viagem.viajantes === 1 ? 'pessoa' : 'pessoas'}</div>
          <h1 className="titulo-capa" style={{ margin: '2px 0 0', font: "600 30px/35px 'Inter'", letterSpacing: '-0.02em' }}>{v.viagem.destino}</h1>
          {textoMotivo(v.viagem) ? <div style={{ marginTop: '2px', fontSize: '14px', fontWeight: 600, opacity: 0.9 }}>{textoMotivo(v.viagem)}</div> : null}
          {/* D-159: clima logo abaixo do nome (primeiro dia da viagem). */}
          {clima?.dias[0] ? <div className="viagem-capa-clima">{clima.fonte === 'previsao' ? 'Previsão' : clima.fonte === 'tipico' ? 'Clima típico' : 'Fez'}: {textoDoDia(clima.dias[0], clima.fonte)}</div> : null}
        </div>
      </div>
      <div className="viagem-corpo" style={{ padding: '6px 20px 0' }}>
        {/* No celular o "lado" some (display: contents) e tudo segue na mesma ordem; no computador vira coluna fixa à direita. */}
        <aside className="viagem-lado">
        {aba === 'grupo' ? <QuemVe v={v} recarregar={recarregar} /> : null}
        {v.offline ? (
          <div role="status" style={{ marginTop: '8px', padding: '10px 12px', borderRadius: '10px', background: 'var(--fundo-escuro)', color: '#fff', fontSize: '14px', lineHeight: '19px' }}>
            Sem internet: versão salva {new Date(v.offline).toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}. Gastos e paradas feitas salvam depois.
          </div>
        ) : null}
        {soOlha && !v.offline && v.viagem.destino_id && itens.length ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '10px', padding: '12px 14px', borderRadius: '14px', background: 'var(--cartao-1)' }}>
            <span style={{ flex: 1, fontSize: '14px', lineHeight: '19px' }}><b style={{ display: 'block', fontSize: '15px' }}>Gostou desse roteiro?</b>Faça a mesma viagem, nas suas datas.</span>
            <button type="button" className="r-btn" onClick={() => navegar(`/viagens/nova?d=${v.viagem.destino_id}&roteiro=${v.viagem.id}&noites=${v.viagem.noites}`)}
              style={{ flex: 'none', minHeight: '44px', padding: '0 16px', borderRadius: '999px', background: 'var(--amarelo)', color: 'var(--marinho)', fontWeight: 700, fontSize: '14px' }}>Seguir este roteiro</button>
          </div>
        ) : null}
        {/* D-100: custo numa linha clara, sem caixa escura. O que falta somar fica na aba Dinheiro. */}
        {/* 27/12: só no resumo (Etapas) e só com valor; zerado, a Etapas já tem "Quanto custa essa viagem?". */}
        {orc && !registrada && v.papel && aba === 'etapas' && orc.o.provavelBRL > 0 ? (
          <button type="button" className="r-btn cartao-app" onClick={() => irPara('dinheiro')} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', width: '100%', minHeight: '64px', marginTop: '12px', padding: '0 16px', boxSizing: 'border-box', borderRadius: '18px', color: 'var(--texto)', textAlign: 'left' }}>
            <span>
              <span style={{ display: 'block', fontSize: '13px', color: 'var(--texto-sec)' }}>{parcial ? 'Custo provável até agora' : 'Custo provável'}{orc.o.semCambio ? ' (falta o câmbio)' : ''}</span>
              <b style={{ font: "700 18px 'Inter'" }}>{orc.o.provavelBRL > 0 ? reais(orc.o.provavelBRL) : 'Nada somado ainda'}</b>
            </span>
            <span style={{ fontSize: '14px', color: 'var(--texto-sec)' }}>{orc.o.provavelBRL > 0 ? `${reais(orc.o.porPessoaBRL)} por pessoa` : 'Anotar custos'} ›</span>
          </button>
        ) : null}
        </aside>
        <div className="viagem-principal">
        {/* 28/12 (fundadora, navegação): preparar só no roteiro e antes de viajar; durante a viagem abre direto no dia. */}
        {aba === 'roteiro' && !registrada && v.papel && j && j.etapa !== 'durante' ? <Preparar j={j} temHospedagem={Boolean(v.hospedagem)} irPara={irPara} /> : null}
        <div style={{ marginTop: '12px' }}>
          <AbasDeTexto icones rotulo="Partes da viagem" valor={aba} aoMudar={(a) => setParams({ aba: a }, { replace: true })}
            opcoes={!v.papel
              // Quem só olha a viagem de um amigo: roteiro e mapa (sem dinheiro, hospedagem nem etapas).
              ? [{ id: 'roteiro', nome: registrada ? 'Lugares' : 'Roteiro' }, { id: 'mapa', nome: 'Mapa' }]
              : registrada
              // Viagem só registrada (D-060): lugares visitados, mapa e quem foi junto.
              // Quem foi junto só aparece se foi mais de uma pessoa.
              ? [{ id: 'roteiro', nome: 'Lugares' }, { id: 'mapa', nome: 'Mapa' }, ...(v.viagem.viajantes > 1 || v.membros.length > 1 ? [{ id: 'grupo', nome: `Quem foi (${v.membros.filter((m) => m.status === 'ativo').length})` }] : [])]
              : [{ id: 'roteiro', nome: 'Roteiro' }, { id: 'mapa', nome: 'Mapa' }, { id: 'dinheiro', nome: 'Dinheiro' }, { id: 'grupo', nome: `Grupo (${v.membros.filter((m) => m.status === 'ativo').length})` }]} />
        </div>
        {!registrada && (aba === 'roteiro' || aba === 'mapa') ? (
          <div role="tablist" aria-label="Dias" className="dias-tira">
            {Array.from({ length: total }, (_, i) => i + 1).map((n) => {
              const d = new Date(`${dataMais(v.viagem.data_ida, n - 1)}T12:00:00Z`);
              const ativo = n === dia;
              return (
                <button key={n} type="button" role="tab" aria-selected={ativo} aria-label={`Dia ${n}, ${SEMANA[d.getUTCDay()]} ${d.getUTCDate()}`} className="r-btn" onClick={() => setDia(n)}>
                  <span className="dias-tira-semana">{SEMANA[d.getUTCDay()]}</span>
                  <span className="dias-tira-num">{d.getUTCDate()}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        {aba === 'etapas' && v.papel && !registrada && !v.offline ? <AvisoPassagemDaViagem tripId={v.viagem.id} /> : null}
        {aba === 'etapas' && j && orc ? <AbaEtapas v={v} j={j} pode={pode} recarregar={recarregar} irPara={irPara} resumoFinal={<PlanejadoReal v={v} j={j} orc={orc.o} comCompartilhar />} /> : null}
        {aba === 'etapas' && j && v.papel && !registrada && j.etapa !== 'volta' && !j.ctx.encerrada ? (
          <Mala tripId={v.viagem.id} noites={v.viagem.noites} internacional={internacional(j.ctx)} clima={clima} trabalho={v.viagem.motivo === 'trabalho'}
            praia={Boolean(destino?.tipos?.includes('praia')) || itens.some((x) => x.l.tags.includes('beach'))} />
        ) : null}
        {(aba === 'etapas' || aba === 'hospedagem') ? (
          <button type="button" className="r-btn viagem-subvoltar" onClick={() => irPara('roteiro')}>‹ {aba === 'etapas' ? 'Preparar a viagem' : 'Onde ficar'}</button>
        ) : null}
        {aba === 'roteiro' && registrada ? <LugaresOndeFui v={v} itens={itens} pode={pode} recarregar={recarregar} /> : null}
        {/* D-200: "Você está aqui?" durante a viagem, só com o app aberto. */}
        {aba === 'roteiro' && !registrada && viajando && pode ? <VoceEstaAqui tripId={v.viagem.id} diaDeHoje={Math.round((Date.parse(`${hojeLocal()}T12:00:00Z`) - Date.parse(`${v.viagem.data_ida}T12:00:00Z`)) / 864e5) + 1} itens={itens} recarregar={recarregar} /> : null}
        {/* D-200: no fim da viagem, o mapa do que a pessoa marcou como feito. */}
        {aba === 'roteiro' && !registrada && terminou && itens.filter(({ it }) => it.feito).length >= 2 ? (
          <section aria-label="Sua viagem no mapa" style={{ marginTop: '14px' }}>
            <h2 style={{ margin: 0, font: "600 18px 'Inter'", letterSpacing: '-0.02em' }}>Sua viagem no mapa</h2>
            <MapaOndeEstive v={v} itens={itens.filter(({ it }) => it.feito)} />
          </section>
        ) : null}
        {aba === 'roteiro' && !registrada ? <EventosNaViagem destinoId={v.viagem.destino_id} ida={v.viagem.data_ida} volta={dataMais(v.viagem.data_ida, v.viagem.noites)} /> : null}
        {aba === 'roteiro' && !registrada ? <AbaRoteiro v={v} dia={dia} itens={itens} pode={pode} grupo={grupo} recarregar={recarregar} clima={clima} gastos={gastosQuemFoi} /> : null}
        {aba === 'mapa' ? (registrada ? <MapaOndeEstive v={v} itens={itens} /> : <AbaMapa v={v} dia={dia} itens={itens} setDia={setDia} />) : null}
        {aba === 'hospedagem' ? <AbaHospedagem v={v} itens={itens} pode={pode} recarregar={recarregar} destino={destino} /> : null}
        {aba === 'dinheiro' && orc && j ? <AbaDinheiro v={v} j={j} orc={orc.o} pode={pode} recarregar={recarregar} resumo={<AbaOrcamento v={v} orc={orc} itens={itens} pode={pode} recarregar={recarregar} moeda={j.moedaPlano} cotacao={textoCotacao(j.moedaDestino, j.moedaPlano)} />} /> : null}
        {aba === 'grupo' ? <GrupoDaViagem v={v} pode={pode} recarregar={recarregar} /> : null}
        {/* Álbum só a partir do início da viagem (D-089), no fim do roteiro (28/12: antes ficava no topo de todas as abas). */}
        {aba === 'roteiro' && (registrada || v.viagem.data_ida <= hojeLocal()) ? <AlbumDaViagem v={v} lugares={itens.map((x) => x.l)} pode={pode || v.papel === 'leitor'} recarregar={recarregar} /> : null}
        {v.papel === 'dono' && !v.offline && (aba === 'grupo' || (registrada && aba === 'roteiro')) ? <ApagarViagem id={v.viagem.id} /> : null}
        {v.papel !== 'dono' && !v.offline && aba === 'grupo' ? <SairDaViagem id={v.viagem.id} /> : null}
        <div style={{ height: '24px' }} />
        </div>
      </div>
      <Abas ativa="viagem" />
    </main>
  );
}

/** Quem não é dono (entrou por convite ou link) pode sair; a viagem continua para os outros (26/12). */
function SairDaViagem({ id }: { id: string }) {
  const navegar = useNavigate();
  const sair = async () => {
    if (!window.confirm('Sair desta viagem? Ela continua para o resto do grupo.')) return;
    await sairDaViagem(id); navegar('/viagens', { replace: true });
  };
  return (
    <div style={{ marginTop: '28px', textAlign: 'center' }}>
      <button type="button" className="r-btn" onClick={() => void sair()} style={{ minHeight: '44px', color: 'var(--vermelho)', font: "600 15px 'Inter'" }}>Sair da viagem</button>
    </div>
  );
}

/** Só o dono vê. Pede confirmação; apaga roteiro, fotos e gastos de todos (D-070). */
function ApagarViagem({ id }: { id: string }) {
  const navegar = useNavigate();
  const [erro, setErro] = useState(false);
  const apagar = async () => {
    if (!window.confirm('Apagar a viagem para todos? Roteiro, fotos e gastos somem.')) return;
    if (await apagarViagem(id)) navegar('/viagens', { replace: true }); else setErro(true);
  };
  return (
    <div style={{ marginTop: '28px', textAlign: 'center' }}>
      <button type="button" className="r-btn" onClick={() => void apagar()} style={{ minHeight: '44px', color: 'var(--vermelho)', font: "600 15px 'Inter'" }}>Apagar viagem</button>
      {erro ? <p role="alert" style={{ fontSize: '14px', color: 'var(--vermelho)', margin: '4px 0 0' }}>Não deu para apagar. Tente de novo.</p> : null}
    </div>
  );
}

// ---------------------------------------------------------------- Nível de gasto do roteiro (D-030)
function NivelDoRoteiro({ v, pode, recarregar }: { v: ViagemCompleta; pode: boolean; recarregar: () => void }) {
  const { preferencias } = useViajante();
  const [aberto, setAberto] = useState(false);
  const [refazendo, setRefazendo] = useState(false);
  const info = nivelDaViagem(v.viagem);
  const perfil = (mesclar(v.pessoas) ?? preferencias)?.orcamento ?? 'intermediario';
  const nivel: Nivel = info?.nivel ?? perfil;
  const c = info?.calculo;
  const origem = info?.escolhido
    ? 'Escolhido por você'
    : c
      ? `Pelo orçamento: ${dinheiro(c.porPessoaDia, c.moeda, 0)} por pessoa por dia`
      : 'Pelo seu jeito de viajar';
  const conta = c ? `Orçamento ÷ ${v.viagem.viajantes} ${v.viagem.viajantes === 1 ? 'pessoa' : 'pessoas'} ÷ ${v.viagem.noites + 1} dias. ` : 'Informe o orçamento em Dinheiro para o roteiro se ajustar a ele. '
  const refazer = async (novo: Nivel | null) => {
    if (!window.confirm('Refazer o roteiro neste nível? As mudanças manuais no roteiro serão substituídas.')) return;
    setRefazendo(true);
    if (novo !== (v.viagem.nivel ?? null)) await atualizarViagem(v.viagem.id, { nivel: novo }, novo ? `Nível da viagem: ${NOME_NIVEL[novo]}.` : 'Nível da viagem: pelo orçamento.');
    await montarRoteiro({ ...v.viagem, nivel: novo }, v.pessoas, preferencias);
    setRefazendo(false);
    setAberto(false);
    recarregar();
  };
  return (
    <div data-nivel={nivel} style={{ background: '#fff', borderRadius: '18px', padding: '12px 16px', marginBottom: '14px', boxShadow: '0 1px 2px rgba(80,50,30,.06), 0 8px 24px rgba(80,50,30,.07)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
        <div style={{ font: "600 15px 'Inter'" }}>Roteiro nível {NOME_NIVEL[nivel]}</div>
        {pode ? <button type="button" className="r-btn" aria-expanded={aberto} onClick={() => setAberto(!aberto)} style={{ minHeight: '44px', color: 'var(--azul)', fontWeight: 600 }}>Mudar {aberto ? '▴' : '▾'}</button> : null}
      </div>
      <div style={{ fontSize: '13px', lineHeight: '18px', color: 'var(--texto-sec)' }}>{origem}</div>
      <Info rotulo="Como funciona">{conta}{TEXTO_NIVEL[nivel]}</Info>
      {aberto ? (
        <div style={{ marginTop: '6px' }}>
          {(['economico', 'intermediario', 'conforto'] as Nivel[]).map((n) => (
            <button key={n} type="button" className="r-btn" disabled={refazendo} onClick={() => void refazer(n)}
              style={{ display: 'block', width: '100%', textAlign: 'left', minHeight: '48px', borderTop: '1px solid var(--linha)', fontWeight: n === nivel ? 700 : 500 }}>
              {n === nivel ? <Check /> : ''}{NOME_NIVEL[n]}{c && c.nivel === n ? ' (o que o orçamento sugere)' : ''}
            </button>
          ))}
          {info?.escolhido && c ? (
            <button type="button" className="r-btn" disabled={refazendo} onClick={() => void refazer(null)} style={{ display: 'block', width: '100%', textAlign: 'left', minHeight: '48px', borderTop: '1px solid var(--linha)', color: 'var(--azul)', fontWeight: 600 }}>Voltar a seguir o orçamento</button>
          ) : null}
          <button type="button" className="r-btn" disabled={refazendo} onClick={() => void refazer(v.viagem.nivel ?? null)} style={{ display: 'block', width: '100%', textAlign: 'left', minHeight: '48px', borderTop: '1px solid var(--linha)', color: 'var(--azul)', fontWeight: 600 }}>
            {refazendo ? 'Refazendo…' : 'Refazer o roteiro neste nível'}
          </button>
          <div style={{ fontSize: '12px', lineHeight: '17px', color: 'var(--texto-sec)', paddingTop: '4px' }}>
            Como decidimos: a fonte dos lugares (OpenStreetMap) quase nunca traz preço. Usamos o tipo de lugar e a cozinha (por exemplo, parque temático e restaurante de cozinha especial contam como programa de nível mais alto; lanchonete e sorveteria, como simples). Confira os preços antes de ir.
          </div>
        </div>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------- Roteiro (lista editável)
/** "Como foi?" (D-047): depois que a viagem começa, avaliar os lugares e mandar fotos e vídeos. */
function ComoFoi({ v, itens }: { v: ViagemCompleta; itens: { it: Item; l: Lugar }[] }) {
  const navegar = useNavigate();
  const hoje = hojeLocal();
  const vistos = new Set<string>();
  const [todosAbertos, setTodosAbertos] = useState(false);
  // Só o que já passou (dias anteriores a hoje ou marcados como feitos): nada de avaliar o que ainda vem.
  const diaDeHoje = Math.round((Date.parse(`${hoje}T12:00:00Z`) - Date.parse(`${v.viagem.data_ida}T12:00:00Z`)) / 864e5) + 1;
  const hotelId = v.hospedagem?.hotel_id.startsWith('lugar:') ? v.hospedagem.hotel_id.slice(6) : null;
  const todos = [
    ...(hotelId ? [{ id: hotelId, nome: v.hospedagem!.nome, sub: 'Onde você ficou' }] : []),
    ...itens.filter(({ it }) => it.feito || it.dia < diaDeHoje).filter(({ l }) => (vistos.has(l.id) ? false : (vistos.add(l.id), true))).map(({ l, it }) => ({ id: l.id, nome: l.nome, sub: it.feito ? 'Você foi' : '' })),
  ];
  const chave = todos.map((x) => x.id).join(',');
  const [notas, setNotas] = useState<Map<string, number> | null>(null);
  useEffect(() => { void minhasNotas(chave.split(',').filter(Boolean)).then(setNotas); }, [chave]);
  if (v.viagem.data_ida > hoje || !todos.length) return null;
  // Primeiro o que falta avaliar; os avaliados mostram a nota e "Editar".
  const lista = [...todos].sort((a, b) => Number(notas?.has(a.id) ?? false) - Number(notas?.has(b.id) ?? false)).slice(0, todosAbertos ? 12 : 3);
  const faltam = notas ? todos.filter((x) => !notas.has(x.id)).length : null;
  return (
    <section aria-label="Como foi" style={{ marginBottom: '14px', padding: '14px', borderRadius: '16px', background: 'var(--cartao-2)' }}>
      <h2 style={{ margin: 0, font: "600 18px 'Inter'", letterSpacing: '-0.02em' }}>Como foi?</h2>
      <p style={{ fontSize: '14px', color: 'var(--texto-sec)', margin: '2px 0 0' }}>{faltam === 0 ? 'Você avaliou todos. Obrigado!' : 'Sua nota ajuda quem vai depois.'}</p>
      <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0 }}>
        {lista.map((x) => {
          const nota = notas?.get(x.id);
          return (
            <li key={x.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', borderTop: '1px solid var(--linha)', padding: '4px 0' }}>
              <span style={{ minWidth: 0 }}>
                <b style={{ display: 'block', fontSize: '15px' }}>{x.nome}</b>
                {nota ? <Estrelas nota={nota} tamanho={13} /> : x.sub ? <span style={{ fontSize: '13px', color: x.sub === 'Você foi' ? 'var(--verde)' : 'var(--texto-sec)' }}>{x.sub}</span> : null}
              </span>
              <button type="button" className="r-btn" onClick={() => navegar(`/lugar/${x.id}?viagem=${v.viagem.id}#avaliar=1`)}
                style={{ flex: 'none', minHeight: '44px', padding: '0 4px', font: "600 14px 'Inter'", color: 'var(--azul)' }}>{nota ? 'Editar' : 'Avaliar'}</button>
            </li>
          );
        })}
      </ul>
      {!todosAbertos && todos.length > 3 ? (
        <button type="button" className="r-btn alvo-toque" onClick={() => setTodosAbertos(true)} style={{ marginTop: '6px', color: 'var(--texto)', fontWeight: 600, fontSize: '14px' }}>Ver todos ({todos.length})</button>
      ) : v.viagem.destino_id ? (
        <button type="button" className="r-btn alvo-toque" onClick={() => navegar(`/descobrir?d=${v.viagem.destino_id}&modo=lista`)} style={{ marginTop: '6px', color: 'var(--azul)', fontWeight: 600, fontSize: '14px' }}>Avaliar outro lugar de {v.viagem.destino} ›</button>
      ) : null}
    </section>
  );
}

/** Viagem só registrada (D-060/061): onde foi e como foi, sem dias nem nível de roteiro. */
function LugaresOndeFui({ v, itens, pode, recarregar }: { v: ViagemCompleta; itens: { it: Item; l: Lugar }[]; pode: boolean; recarregar: () => void }) {
  return (
    <section style={{ marginTop: '14px' }}>
      {pode ? <OndeFui v={v} recarregar={recarregar} /> : null}
      {itens.length || v.hospedagem ? <ComoFoi v={v} itens={itens} /> : null}
      {!itens.length && !v.hospedagem && !pode ? <p style={{ fontSize: '15px', color: 'var(--texto-sec)' }}>Nenhum lugar registrado.</p> : null}
    </section>
  );
}

/** Compartilhar o roteiro inteiro como texto (D-087), para mandar no WhatsApp ou guardar. Sem hotel nem gastos. */
function BotaoCompartilharRoteiro({ v, itens, recarregar }: { v: ViagemCompleta; itens: { it: Item; l: Lugar }[]; recarregar: () => void }) {
  const [aviso, setAviso] = useState<string | null>(null);
  // D-145: a dona compartilha o link do roteiro (abre sem conta, sem datas, grupo ou gastos). Quem só ajuda manda o texto.
  const compartilharLink = async () => {
    if (v.viagem.visibilidade !== 'publica') {
      if (!window.confirm('Para ter um link, o roteiro fica aberto: quem tiver o link vê os lugares e as suas fotos deles. Datas, grupo e gastos não aparecem.')) return;
      await atualizarViagem(v.viagem.id, { visibilidade: 'publica' });
      recarregar();
    }
    const dados = await verRoteiro(v.viagem.id);
    if (dados) setStory(dadosStory(v.viagem.id, dados.r, dados.paradas));
  };
  const [story, setStory] = useState<ReturnType<typeof dadosStory> | null>(null);
  const texto = () => {
    const dias = [...new Set(itens.map((x) => x.it.dia))].sort((a, b) => a - b);
    const linhas = [`Roteiro: ${v.viagem.destino} · ${textoPeriodo(v.viagem.data_ida, v.viagem.noites)}`];
    for (const d of dias) {
      const data = new Date(`${dataMais(v.viagem.data_ida, d - 1)}T12:00:00Z`).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '');
      linhas.push('', `Dia ${d} (${data})`);
      for (const { it, l } of itens.filter((x) => x.it.dia === d).sort((a, b) => a.it.ordem - b.it.ordem)) linhas.push(`${it.hora ? `${it.hora.slice(0, 5).replace(':', 'h')} ` : ''}${l.nome}`);
    }
    linhas.push('', 'Feito no Voalar.');
    return linhas.join('\n');
  };
  return (
    <span>
      <button type="button" className="r-btn" onClick={() => v.papel === 'dono' ? void compartilharLink() : void compartilharTexto(`Roteiro: ${v.viagem.destino}`, texto()).then((r) => { if (r === 'copiado') { setAviso('Roteiro copiado'); setTimeout(() => setAviso(null), 2500); } })}
        style={{ minHeight: '40px', padding: '0 2px', color: 'var(--azul)', font: "600 14px 'Inter'" }}>Compartilhar</button>
      {aviso ? <span role="status" style={{ display: 'block', fontSize: '13px', color: 'var(--verde)', textAlign: 'right' }}>{aviso}</span> : null}
      {story ? <JanelaStory dados={story} destinoId={v.viagem.destino_id ?? null} link={linkDoRoteiro(v.viagem.id)} aoFechar={() => setStory(null)} /> : null}
    </span>
  );
}

/** Rótulo embaixo do horário: refeição quando é restaurante, senão a parte do dia. */
function rotuloDoHorario(it: Item, l: Lugar): string {
  const h = it.hora?.slice(0, 2) ?? '';
  if (l.categoria === 'gastronomia') return h && h < '11' ? 'Café' : (h ? h < '17' : it.periodo === 'afternoon') ? 'Almoço' : 'Jantar';
  if (l.categoria === 'cafes' && h && h < '11') return 'Café da manhã';
  if (l.categoria === 'cafes' && h && h >= '17') return 'Lanche';
  return FAIXA[it.periodo] ?? '';
}

/** Quem vê a viagem (D-055), à vista no topo: só o grupo, amigos ou todos com conta. */
function QuemVe({ v, recarregar }: { v: ViagemCompleta; recarregar: () => void }) {
  const [aberto, setAberto] = useState(false);
  const NOME = { privada: 'Só o grupo vê', amigos: 'Amigos veem', publica: 'Público' } as const;
  if (v.papel !== 'dono') return <div style={{ fontSize: '13px', color: 'var(--texto-sec)', marginTop: '2px' }}>{NOME[v.viagem.visibilidade]}</div>;
  return (
    <div style={{ marginTop: '4px' }}>
      <button type="button" className="r-btn" aria-expanded={aberto} onClick={() => setAberto(!aberto)} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', minHeight: '34px', marginTop: '6px', padding: '0 12px', borderRadius: '999px', background: 'var(--cartao-1)', fontSize: '13px', fontWeight: 600, color: 'var(--texto)' }}>
        {NOME[v.viagem.visibilidade]}<span style={{ color: 'var(--texto-sec)', fontWeight: 500 }}> · Mudar</span>
      </button>
      {aberto ? (
        <div role="radiogroup" aria-label="Quem pode ver" style={{ display: 'grid', gap: '6px', marginTop: '4px' }}>
          {([['privada', 'Só o grupo', 'Só quem está na viagem.'], ['amigos', 'Amigos', 'Seus amigos veem roteiro e fotos.'], ['publica', 'Todos', 'Quem tiver o link vê o roteiro e suas fotos. Datas e gastos, não.']] as const).map(([id, nome, texto]) => (
            <button key={id} type="button" role="radio" aria-checked={v.viagem.visibilidade === id} className="r-btn"
              onClick={() => void atualizarViagem(v.viagem.id, { visibilidade: id }).then(() => { setAberto(false); recarregar(); })}
              style={{ textAlign: 'left', padding: '10px 12px', borderRadius: '10px', background: v.viagem.visibilidade === id ? 'var(--fundo-escuro)' : 'var(--cartao-2)', color: v.viagem.visibilidade === id ? '#fff' : 'var(--texto)' }}>
              <b style={{ display: 'block', fontSize: '15px' }}>{nome}</b>
              <span style={{ fontSize: '13px', opacity: 0.85 }}>{texto}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Café da manhã (D-054): quando o hotel não serve (ou a pessoa ainda não disse), sugere cafés
 * perto do hotel; sem hotel escolhido, perto da primeira parada do dia.
 */
function CafeDaManha({ v, dia, primeira, usados, pode, recarregar, refeicoes }: { v: ViagemCompleta; dia: number; primeira: Lugar | null; usados: Set<string>; pode: boolean; recarregar: () => void; refeicoes?: string[] }) {
  const h = v.hospedagem;
  // Quem disse que não toma café da manhã fora não vê a sugestão (D-121).
  if (refeicoes && !refeicoes.includes('cafe')) return null;
  const jaTem = v.itens.some((x) => x.dia === dia && (x.hora ?? '99') < '10:30' && lugaresDoDestino(destinoDe(v)).find((o) => o.id === x.place_id)?.categoria === 'cafes');
  if (!pode || h?.cafe_incluso === true || jaTem) return null;
  const origem = h && typeof h.lat === 'number' && typeof h.lon === 'number' ? { lat: h.lat, lon: h.lon } : temCoord(primeira) ? primeira : null;
  if (!origem) return null;
  // D-121: aparece todo dia. Até 1,5 km; sem nada, até 3 km. Café de outro dia pode repetir (só não o do mesmo dia).
  const doDia = new Set(v.itens.filter((x) => x.dia === dia).map((x) => x.place_id));
  const todos = lugaresDoDestino(destinoDe(v)).filter((o) => o.categoria === 'cafes' && temCoord(o) && !doDia.has(o.id))
    .map((o) => ({ o, km: distanciaKm(origem, o as { lat: number; lon: number }), outroDia: usados.has(o.id) }))
    .sort((a, b) => Number(a.outroDia) - Number(b.outroDia) || a.km - b.km);
  const perto = (todos.some((x) => x.km <= 1.5) ? todos.filter((x) => x.km <= 1.5) : todos.filter((x) => x.km <= 3)).slice(0, 2);
  return (
    <div style={{ marginTop: '12px', padding: '10px 12px', borderRadius: '12px', background: 'var(--cartao-2)' }}>
      <div style={{ fontSize: '15px', fontWeight: 600 }}>Café da manhã {h ? 'perto do hotel' : 'perto da primeira parada'}</div>
      {!perto.length ? (
        <a className="r-btn" href={`https://www.google.com/maps/search/caf%C3%A9+da+manh%C3%A3/@${origem.lat},${origem.lon},16z`} target="_blank" rel="noreferrer"
          style={{ display: 'inline-flex', alignItems: 'center', minHeight: '44px', fontSize: '14px', fontWeight: 600, color: 'var(--azul)' }}>Ver cafés no mapa</a>
      ) : null}
      {perto.map(({ o, km }) => (
        <div key={o.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', minHeight: '44px' }}>
          <span style={{ minWidth: 0, fontSize: '14px' }}><b>{o.nome}</b> <span style={{ color: 'var(--texto-sec)' }}>· {textoDistancia(km).replace(' em linha reta', '')}</span></span>
          <button type="button" className="r-btn" onClick={() => void adicionarItem(v.viagem.id, o.id, dia, 'morning', false, '08:30', true).then(recarregar)} style={{ ...acao, flex: 'none', color: 'var(--azul)' }} aria-label={`Incluir ${o.nome} às 8h30`}>Incluir</button>
        </div>
      ))}
      {h ? <button type="button" className="r-btn" onClick={() => void marcarCafeIncluso(v.viagem.id, true).then(recarregar)} style={{ minHeight: '36px', fontSize: '13px', color: 'var(--azul)', fontWeight: 600 }}>O hotel já serve café</button> : null}
    </div>
  );
}

function AbaRoteiro({ v, dia, itens, pode, grupo, recarregar, clima, gastos }: { v: ViagemCompleta; dia: number; itens: { it: Item; l: Lugar }[]; pode: boolean; grupo: ReturnType<typeof mesclar>; recarregar: () => void; clima: Clima | null; gastos: Map<string, GastoLugar> }) {
  const navegar = useNavigate();
  const { alternarSalvo, salvos, preferencias } = useViajante();
  const [trocando, setTrocando] = useState<string | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  // "Outra opção" (26/12, fundadora): mesma categoria, perto de onde a pessoa está (se ela deixar) ou da parada.
  const [buscandoOutra, setBuscandoOutra] = useState<string | null>(null);
  const [semOutra, setSemOutra] = useState<string | null>(null);
  // 01/01/2027 (fundadora): lugar sem foto da base mostra a foto de quem foi (ex.: Odoyá). Um pedido para o dia todo.
  const [comFotoEnviada, setComFotoEnviada] = useState<Set<string>>(new Set());
  const semFotoDaBase = itens.filter(({ it, l }) => it.dia === dia && !basePorId(l.id)?.foto && !temFoto(l.id) && !l.id.startsWith('livre-')).map(({ l }) => l.id).sort().join(',');
  useEffect(() => {
    if (!semFotoDaBase) return;
    let vivo = true;
    void import('../../lib/fotosEnviadas').then((m) => m.fotosAprovadas(semFotoDaBase.split(','))).then((mapa) => {
      if (vivo) setComFotoEnviada((antes) => new Set([...antes, ...[...mapa].filter(([, fs]) => fs.some((f) => f.tipo !== 'video')).map(([k]) => k)]));
    }, () => undefined);
    return () => { vivo = false; };
  }, [semFotoDaBase]);
  // D-187: se o lugar abre no dia e hora da parada (false só quando o horário diz que está fechado).
  const abreNaParada = (o: Lugar, dia: number, inicio: number) => {
    const d = new Date(`${v.viagem.data_ida}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + dia - 1);
    const data = d.toISOString().slice(0, 10);
    const hd = ((inicio % 1440) + 1440) % 1440;
    return abertoEm(o.horario, d.getUTCDay(), `${String(Math.floor(hd / 60)).padStart(2, '0')}:${String(hd % 60).padStart(2, '0')}`, 60, { data, feriado: feriadoDaViagem(data) }) !== false;
  };
  const pedirOutra = async (it: Item, l: Lugar) => {
    setBuscandoOutra(it.id); setSemOutra(null);
    const aqui = await ondeEstou();
    // Só usa a localização se a pessoa já estiver na cidade (até 30 km da parada).
    const ref = aqui && temCoord(l) && distanciaKm(aqui, l as { lat: number; lon: number }) <= 30 ? aqui : temCoord(l) ? (l as { lat: number; lon: number }) : null;
    const recusados = new Set(v.viagem.roteiro_tirados ?? []);
    const todos = lugaresDoDestino(destinoDe(v)).filter((o) => o.id !== l.id && !usados.has(o.id) && !recusados.has(o.id) && o.categoria === l.categoria);
    const inicio = agendaDoItem.get(it.id);
    const mesmoHorario = todos.filter((o) => o.slots.includes(it.periodo as Periodo) && (inicio === undefined || abreNaParada(o, it.dia, inicio)));
    const opcoes = (mesmoHorario.length ? mesmoHorario : todos)
      .map((o) => ({ o, km: ref && temCoord(o) ? distanciaKm(ref, o as { lat: number; lon: number }) : 99 }))
      // Perto primeiro (faixas de 1,5 km); dentro da faixa, o mais conhecido.
      .sort((a, b) => Math.floor(a.km / 1.5) - Math.floor(b.km / 1.5) || (b.o.fama ?? 0) - (a.o.fama ?? 0) || a.km - b.km);
    const escolha = opcoes[0]?.o;
    if (escolha) await executar(outraOpcao(it, escolha.id)); else setSemOutra(it.id);
    setBuscandoOutra(null);
  };
  const doDia = itens.filter((x) => x.it.dia === dia).sort((a, b) => a.it.ordem - b.it.ordem);
  const usados = new Set(itens.map((x) => x.l.id));
  const executar = async (p: Promise<unknown>) => (await p, recarregar());
  // 29/12 (fundadora): tempo a pé e de carro entre as paradas, pelas ruas; o dia começa na hospedagem, se ela tiver lugar no mapa.
  const hotel = v.hospedagem?.lat != null && v.hospedagem?.lon != null ? { id: 'hotel', lat: v.hospedagem.lat, lon: v.hospedagem.lon } : null;
  const sequencia = [...(hotel ? [hotel] : []), ...doDia.map(({ l }) => l).filter(temCoord).map((l) => ({ id: l.id, lat: l.lat as number, lon: l.lon as number }))];
  const chaveSeq = sequencia.map((p) => p.id).join('>');
  const [trechos, setTrechos] = useState<Map<string, Trecho>>(new Map());
  useEffect(() => {
    const par = (i: number) => `${sequencia[i]!.id}>${sequencia[i + 1]!.id}`;
    setTrechos(new Map(sequencia.slice(0, -1).map((a, i) => [par(i), trechoEstimado(a, sequencia[i + 1]!)])));
    let vivo = true;
    void temposDosTrechos(sequencia).then((ts) => { if (vivo && ts.length) setTrechos(new Map(ts.map((t, i) => [par(i), t]))); });
    return () => { vivo = false; };
  }, [chaveSeq]); // eslint-disable-line react-hooks/exhaustive-deps
  // 29/12 (fundadora: "agregar mais valor"): horário real de cada parada = visita da anterior + caminho até ela.
  const dataDia = dataMais(v.viagem.data_ida, dia - 1);
  const dowDia = new Date(`${dataDia}T12:00:00Z`).getUTCDay();
  // Tempo real de visita (avaliações de quem foi, 3+); sem isso, estimativa por tipo de lugar.
  const [tempoReal, setTempoReal] = useState<Map<string, number>>(new Map());
  const idsDia = doDia.map(({ l }) => l.id).join(',');
  useEffect(() => { if (idsDia) void tempoDeVisita(idsDia.split(',')).then(setTempoReal).catch(() => {}); }, [idsDia]);
  const agenda = agendaDoDia(doDia.map(({ it, l }) => ({ l, periodo: it.periodo, hora: it.hora?.slice(0, 5) ?? null, minutos: tempoReal.get(l.id) ?? null })),
    doDia.slice(0, -1).map(({ l }, i) => { const t = trechos.get(`${l.id}>${doDia[i + 1]!.l.id}`); return t ? (melhorAPe(t) ? t.aPe : t.carro) : null; }), dowDia,
    { data: dataDia, ehFeriado: feriadosDoDestino(v.viagem.destino_id) });
  const agendaDoItem = new Map(doDia.map(({ it }, k) => [it.id, agenda[k]!.inicio]));
  // D-187: "Manter apesar do horário" fica gravado na parada (vale para todos da viagem); aqui só a resposta imediata.
  const [mantidos, setMantidos] = useState<Set<string>>(new Set());
  const feriadoDaViagem = feriadosDoDestino(v.viagem.destino_id);
  const refSol = doDia.find(({ l }) => temCoord(l))?.l;
  const sol = refSol && clima?.fuso !== undefined ? porDoSol(refSol.lat as number, refSol.lon as number, dataDia, clima.fuso) : null;
  // O lugar ao ar livre onde a pessoa estará no pôr do sol ganha o destaque.
  const iSol = sol === null ? -1 : doDia.findIndex(({ l }, i) => (l.tags.includes('beach') || l.tags.includes('photography') || l.categoria === 'natureza') && agenda[i]!.inicio <= sol && agenda[i]!.fim + 30 >= sol);
  // Cabeçalho do dia (D-049): data por extenso e um resumo que dá para entender de relance.
  const data = new Date(`${v.viagem.data_ida}T12:00:00Z`);
  data.setUTCDate(data.getUTCDate() + dia - 1);
  const dataLonga0 = data.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const dataLonga = dataLonga0.charAt(0).toUpperCase() + dataLonga0.slice(1);
  let andando = 0;
  // 27/12 (fundadora): o maior trecho do dia dá ideia do deslocamento.
  let maiorTrecho = 0;
  for (let i = 0; i < doDia.length - 1; i++) { const a2 = doDia[i]!.l; const b2 = doDia[i + 1]!.l; if (temCoord(a2) && temCoord(b2)) { const d = distanciaKm(a2, b2); andando += d; maiorTrecho = Math.max(maiorTrecho, d); } }
  const resumo = [doDia.length ? `${doDia.length} ${doDia.length === 1 ? 'parada' : 'paradas'}` : null, andando > 0 ? `${textoDistancia(andando).replace(' em linha reta', '')} entre elas` : null, dia === 1 ? 'dia de chegada' : dia === v.viagem.noites + 1 ? 'dia de volta' : null].filter(Boolean).join(' · ');

  return (
    <section style={{ marginTop: '14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
        <h2 style={{ margin: 0, font: "600 20px/26px 'Inter'", letterSpacing: '-0.02em' }}>Dia {dia}</h2>
        {itens.length ? <BotaoCompartilharRoteiro v={v} itens={itens} recarregar={recarregar} /> : null}
      </div>
      <div style={{ fontSize: '15px', color: 'var(--texto-sec)' }}>{dataLonga}{doDia.length ? ` · ${doDia.length} ${doDia.length === 1 ? 'parada' : 'paradas'}` : ''}{sol !== null ? ` · pôr do sol ${textoHora(sol)}` : ''}</div>
      {(() => {
        const dc = clima?.dias.find((d) => d.data === dataMais(v.viagem.data_ida, dia - 1));
        return dc && clima ? (
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', flexWrap: 'wrap', marginTop: '4px' }}>
            <span style={{ fontSize: '14px', fontWeight: 600 }}>{clima.fonte === 'previsao' ? 'Previsão' : clima.fonte === 'tipico' ? 'Clima típico' : 'Fez'}: {textoDoDia(dc, clima.fonte)}</span>
            <Info rotulo="Fonte">{clima.fonte === 'tipico' ? 'Mesmas datas do ano passado, ' : ''}Open-Meteo (CC BY 4.0). Pode mudar: confira perto da data.</Info>
          </div>
        ) : null;
      })()}
      {!doDia.length ? <p style={{ fontSize: '15px', color: 'var(--texto-sec)' }}>Dia livre. Adicione lugares quando quiser.</p> : null}

      {pode && !v.offline && clima?.fonte === 'previsao' ? <PlanoDeChuva v={v} doDia={doDia} usados={usados} diaClima={clima.dias.find((d) => d.data === dataDia) ?? null} dataDia={dataDia} recarregar={recarregar} /> : null}
      {pode && !v.offline ? <ForaDoCaminho doDia={doDia} itens={itens} dataIda={v.viagem.data_ida} recarregar={recarregar} /> : null}
      {pode && !v.offline ? <OrdemAutomatica doDia={doDia} hotel={hotel} dataDoDia={dataMais(v.viagem.data_ida, dia - 1)} recarregar={recarregar} /> : null}
      {pode && !v.offline ? <EntradaBaralho v={v} usados={usados} /> : null}
      {dia > 1 ? <CafeDaManha v={v} dia={dia} primeira={doDia[0]?.l ?? null} usados={usados} pode={pode} recarregar={recarregar} refeicoes={grupo?.refeicoes} /> : null}
      {doDia.length ? (hotel && trechos.get(`hotel>${doDia[0]!.l.id}`)
        ? <div className="trecho-hotel"><span>Da hospedagem</span><LinhaTrecho t={trechos.get(`hotel>${doDia[0]!.l.id}`)!} de={hotel} para={doDia[0]!.l as { lat: number; lon: number }} /></div>
        : !hotel && pode && !v.offline && temCoord(doDia[0]!.l)
          ? <button type="button" className="r-btn trecho-convite" onClick={() => navegar(`/viagem/${v.viagem.id}?aba=hospedagem`)}>
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20V8l9-5 9 5v12M9 20v-6h6v6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>
              <span>Mande o link da hospedagem e veja o tempo até cada lugar.</span>
            </button>
          : null) : null}
      <ol aria-label={`Paradas do dia ${dia}`} style={{ listStyle: 'none', margin: '14px 0 0', padding: 0 }}>
        {doDia.map(({ it, l }, i) => {
          const prox = doDia[i + 1]?.l;
          const preco = precoTexto(l, gastos.get(l.id));
          const precoReal = !/não confirmado|não informado/i.test(preco.texto);
          const motivos = grupo ? afinidade(l, grupo).motivos : [];
          const quem = paraQuem(v.pessoas, (Object.keys(GOSTO_TAG) as Gosto[]).filter((g) => GOSTO_TAG[g].some((t) => l.tags.includes(t))));
          const ag = agenda[i]!;
          // D-187: trocar só por lugar que não esteja sabidamente fechado nesse dia e hora (sem horário conta como aberto).
          const alternativas = lugaresDoDestino(destinoDe(v)).filter((o) => !usados.has(o.id) && o.categoria === l.categoria && o.slots.includes(it.periodo as Periodo) && abreNaParada(o, it.dia, ag.inicio))
            .map((o) => ({ o, km: temCoord(o) && temCoord(l) ? distanciaKm(o, l) : 9 })).sort((a, b) => a.km - b.km).slice(0, 4);
          const hora = textoHora(ag.inicio);
          const ciente = Boolean(it.horario_ciente) || mantidos.has(it.id);
          // Com o bloco de conflito no cartão, a coluna só fica vermelha (o motivo não se repete).
          const conflito = ag.horario.estado === 'fechado' && !ciente && !it.feito;
          const marca = it.feito || conflito ? null : marcaDoHorario(ag, l, ciente);
          const ultimo = i === doDia.length - 1;
          return (
            <li key={it.id} style={{ display: 'grid', gridTemplateColumns: '56px 1fr', columnGap: '10px' }}>
              {/* Horário e linha do tempo */}
              <div style={{ position: 'relative' }}>
                <div style={{ font: "700 14px/20px 'Inter'", color: conflito ? 'var(--horario-fechado, #B3261E)' : undefined }}>{hora}</div>
                {marca ? <div className={`parada-marca parada-marca--${marca.cor}`}>{marca.texto}</div>
                  : <div style={{ fontSize: '13px', color: 'var(--texto-sec)' }}>{l.categoria === 'gastronomia' || l.categoria === 'cafes' ? rotuloDoHorario(it, l) : `até ${textoHora(ag.fim)}`}</div>}
                <span aria-hidden="true" style={{ position: 'absolute', right: '-6px', top: '6px', width: '10px', height: '10px', borderRadius: '50%', background: it.feito ? 'var(--verde)' : 'var(--amarelo)', boxShadow: '0 0 0 3px var(--fundo)' }} />
                {!ultimo ? <span aria-hidden="true" style={{ position: 'absolute', right: '-2px', top: '20px', bottom: '-6px', width: '2px', background: 'var(--linha)' }} /> : null}
              </div>
              <div style={{ minWidth: 0, paddingLeft: '8px', paddingBottom: ultimo ? 0 : '6px' }}>
                <article className="roteiro-cartao" style={{ background: '#fff', borderRadius: '16px', padding: '10px', overflow: 'hidden' }}>
                  {/* 26/12 (fundadora): o roteiro mostra a foto do lugar grande, para dar vontade de ir. Só foto real. */}
                  {basePorId(l.id)?.foto || temFoto(l.id) || comFotoEnviada.has(l.id) ? (
                    // A foto abre o lugar (o nome logo abaixo é o botão acessível); o "@" de quem postou abre o perfil.
                    <div className="roteiro-foto" onClick={() => navegar(`/lugar/${l.id}?viagem=${v.viagem.id}`)}
                      style={{ display: 'block', width: 'calc(100% + 20px)', margin: '-10px -10px 10px', overflow: 'hidden', borderRadius: '16px 16px 0 0', cursor: 'pointer' }}>
                      <FotoLugar id={l.id} proporcao="16 / 9" credito={false} passando />
                    </div>
                  ) : null}
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                  <button type="button" className="r-btn" onClick={() => navegar(`/lugar/${l.id}?viagem=${v.viagem.id}`)} aria-label={`${l.nome}: detalhes`}
                    style={{ display: 'flex', gap: '10px', alignItems: 'center', flex: 1, minWidth: 0, textAlign: 'left' }}>
                    <span style={{ minWidth: 0 }}>
                      <span style={{ display: 'block', font: "600 16px/21px 'Inter'", letterSpacing: '-0.02em', textDecoration: it.feito ? 'line-through' : 'none' }}>{l.nome}</span>
                      <span style={{ display: 'block', fontSize: '13px', lineHeight: '18px', color: 'var(--texto-sec)' }}>{[NOME_CATEGORIA[l.categoria], l.area || enderecoCurto(l.endereco)].filter(Boolean).join(' · ')}</span>
                      {precoReal ? <span style={{ display: 'block', fontSize: '13px', fontWeight: 600 }}>{preco.texto}{preco.reserva ? <span style={{ color: 'var(--ambar)' }}> · compre antes</span> : null}</span> : null}
                    </span>
                  </button>
                  {pode && !it.feito ? (
                    <button type="button" className="r-btn" aria-label={`Outra opção no lugar de ${l.nome}`} title="Outra opção" disabled={buscandoOutra === it.id}
                      onClick={() => void pedirOutra(it, l)}
                      style={{ flex: '0 0 auto', width: '40px', height: '40px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: '8px', background: 'var(--fundo)', color: 'var(--azul)', opacity: buscandoOutra === it.id ? 0.5 : 1 }}>
                      <IconeOutraOpcao />
                    </button>
                  ) : null}
                  </div>
                  {semOutra === it.id ? <div style={{ fontSize: '13px', color: 'var(--texto-sec)', marginTop: '4px' }}>Sem outra opção dessa categoria por perto.</div> : null}
                  {it.situacao === 'sugerido' ? <div style={{ font: "600 13px 'Inter'", color: 'var(--ambar)', marginTop: '6px' }}>Sugestão de um participante</div> : null}
                  {/* Uma linha só: para quem é, ou o motivo principal (ex.: "opção vegetariana"). */}
                  {quem || motivos.length ? <div style={{ fontSize: '13px', lineHeight: '17px', color: 'var(--texto-sec)', marginTop: '6px' }}>{quem ?? motivos[0]}</div> : null}
                  {/* 26/12 (fundadora): praia no roteiro lembra de ir pronto para o mar. */}
                  {i === iSol && sol !== null ? <div className="parada-sol"><IconeSol />{ag.fim < sol ? `Fique até ${textoHora(sol)}: pôr do sol daqui` : `Pôr do sol às ${textoHora(sol)} daqui`}</div> : null}
                  {ag.esperaAbrir && !ag.fechaAntes ? <div style={{ fontSize: '13px', color: 'var(--texto-sec)', marginTop: '6px' }}>Abre às {textoHora(ag.inicio)}.</div> : null}
                  {conflito ? (() => {
                    // A saída em um toque: o dia e a hora em que o lugar abre, dentro da viagem (D-187).
                    const enc = encaixeNaViagem(l.horario, v.viagem.data_ida, v.viagem.noites, feriadoDaViagem, { dia: it.dia, periodo: it.periodo });
                    const alt = enc && enc !== 'nenhum' ? enc : null;
                    const hhmm = alt ? `${String(Math.floor(alt.abre / 60)).padStart(2, '0')}:${String(alt.abre % 60).padStart(2, '0')}` : null;
                    const rotulo = alt ? (alt.dia === it.dia ? `Ir às ${horaCurta(alt.abre)}` : `Ir ${artigo(DIA_CURTO[alt.diaSemana]!)} ${DIA_CURTO[alt.diaSemana]}, ${horaCurta(alt.abre)}`) : '';
                    return (
                      <AvisoHorario l={l} ag={ag} diaSemana={dowDia} data={dataDia} pode={pode} alternativa={alt ? { rotulo } : null}
                        mover={() => alt && void executar(moverParaOHorario(it, alt.dia, alt.periodo, hhmm))}
                        mudar={() => setEditando(it.id)}
                        manter={() => { setMantidos((m) => new Set(m).add(it.id)); void manterApesarDoHorario(it); }} />
                    );
                  })() : null}
                  {l.tags.includes('beach') ? <div style={{ fontSize: '13px', lineHeight: '18px', fontWeight: 600, marginTop: '6px' }}>Vá de roupa de banho e leve toalha.</div> : null}
                  {/* 28/12 (organização): uma ação à mostra; o resto fica em "Mais". */}
                  <div style={{ display: 'flex', gap: '6px', marginTop: '8px', flexWrap: 'wrap' }}>
                    {pode && it.situacao === 'sugerido' ? <button type="button" className="r-btn" onClick={() => void executar(confirmarSugestao(it))} style={acao}>Confirmar</button> : null}
                    {pode ? <button type="button" className="r-btn" aria-expanded={editando === it.id} onClick={() => setEditando(editando === it.id ? null : it.id)} style={acao}>{editando === it.id ? 'Fechar' : 'Mais'}</button> : null}
                    {!pode ? <button type="button" className="r-btn" onClick={() => void alternarSalvo(l.id)} style={acao}>{salvos.includes(l.id) ? 'Na lista Quero ir' : '+ Quero ir'}</button> : null}
                    {!pode && temCoord(l) ? <a href={`https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lon}`} target="_blank" rel="noreferrer" style={{ ...acao, display: 'inline-flex', alignItems: 'center', color: 'var(--azul)', textDecoration: 'none' }}>Como chegar</a> : null}
                  </div>
                  {pode && editando === it.id ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px', paddingTop: '8px', borderTop: '1px solid var(--linha)' }}>
                      {pode ? <button type="button" className="r-btn" aria-pressed={Boolean(it.feito)} onClick={() => void executar(marcarFeito(it, !it.feito))} style={{ ...acao, color: it.feito ? 'var(--verde)' : 'var(--texto)' }}>{it.feito ? <><Check />Feito</> : 'Feito'}</button> : null}
                      {temCoord(l) ? <a href={`https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lon}`} target="_blank" rel="noreferrer" style={{ ...acao, display: 'inline-flex', alignItems: 'center', color: 'var(--azul)', textDecoration: 'none' }}>Como chegar</a> : null}
                      <label style={{ ...acao, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>Horário
                        <input type="time" defaultValue={it.hora?.slice(0, 5) ?? ''} onBlur={(e) => { const h = e.target.value; if (h !== (it.hora?.slice(0, 5) ?? '')) { marcarOrdemManual(it); void executar(mudarHora(it, h || null)); } }} style={{ border: 0, background: 'transparent', font: "600 13px 'Inter'", color: 'var(--texto)', width: '84px' }} />
                      </label>
                      <button type="button" className="r-btn" disabled={i === 0} aria-label="Subir" onClick={() => (marcarOrdemManual(it), void executar(Promise.all([moverItem(it, dia, doDia[i - 1]!.it.ordem), moverItem(doDia[i - 1]!.it, dia, it.ordem)])))} style={acao}>Subir</button>
                      <button type="button" className="r-btn" disabled={ultimo} aria-label="Descer" onClick={() => (marcarOrdemManual(it), void executar(Promise.all([moverItem(it, dia, doDia[i + 1]!.it.ordem), moverItem(doDia[i + 1]!.it, dia, it.ordem)])))} style={acao}>Descer</button>
                      <label style={{ ...acao, display: 'inline-flex', alignItems: 'center' }}>
                        <span className="visualmente-oculto">Mudar de dia</span>
                        <select value={dia} onChange={(e) => { try { localStorage.setItem(`dia-manual:${it.id}`, '1'); } catch { /* sem armazenamento */ } void executar(moverParaDia(it, Number(e.target.value))); }} style={{ border: 0, background: 'transparent', font: "600 13px 'Inter'", color: 'var(--texto)' }}>
                          {Array.from({ length: v.viagem.noites + 1 }, (_, n) => {
                            // D-187: o mesmo "fechado" da ficha do lugar, para não levar a parada a um dia em que não abre.
                            const d = new Date(`${v.viagem.data_ida}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n);
                            const data = d.toISOString().slice(0, 10);
                            const fecha = n + 1 !== dia && abreNoPeriodo(l.horario, d.getUTCDay(), it.periodo, { data, feriado: feriadoDaViagem(data) }) === false;
                            return <option key={n} value={n + 1}>Dia {n + 1}{fecha ? ' · fechado' : ''}</option>;
                          })}
                        </select>
                      </label>
                      <button type="button" className="r-btn" onClick={() => setTrocando(trocando === it.id ? null : it.id)} style={acao}>Trocar</button>
                      <button type="button" className="r-btn" aria-label={`Tirar ${l.nome}`} onClick={() => void executar(removerItem(it))} style={{ ...acao, color: 'var(--vermelho)' }}>Tirar</button>
                    </div>
                  ) : null}
                  {trocando === it.id ? (
                    <div style={{ marginTop: '8px' }}>
                      <div style={{ fontSize: '13px', color: 'var(--texto-sec)' }}>Trocar por (mais perto primeiro):</div>
                      {alternativas.length ? alternativas.map(({ o, km: d }) => (
                        <button key={o.id} type="button" className="r-btn" onClick={() => (setTrocando(null), void executar(trocarItem(it, o.id)))} style={{ display: 'block', minHeight: '40px', textAlign: 'left', fontSize: '14px' }}>
                          <b>{o.nome}</b> · {d < 9 ? textoDistancia(d).replace(' em linha reta', '') : o.area}
                        </button>
                      )) : <div style={{ fontSize: '14px' }}>Nenhuma alternativa por perto.</div>}
                    </div>
                  ) : null}
                </article>
                {prox && trechos.get(`${l.id}>${prox.id}`) ? <LinhaTrecho t={trechos.get(`${l.id}>${prox.id}`)!} de={l as { lat: number; lon: number }} para={prox as { lat: number; lon: number }} /> : null}
              </div>
            </li>
          );
        })}
      </ol>
      {pode ? (
        <div style={{ marginTop: '14px' }}>
          <BotaoContorno onClick={() => navegar(`/descobrir?d=${destinoDe(v) ?? ""}&viagem=${v.viagem.id}&dia=${dia}`)}>+ Adicionar lugar no dia {dia}</BotaoContorno>
        </div>
      ) : null}
      {pode ? <SalvosForaDoRoteiro tripId={v.viagem.id} destinoId={v.viagem.destino_id ?? null} cidade={v.viagem.destino} noites={v.viagem.noites} dataIda={v.viagem.data_ida}
        noRoteiro={v.itens.map((x) => x.place_id)} tirados={v.viagem.roteiro_tirados ?? []} recarregar={recarregar} /> : null}
      <div style={{ marginTop: '22px' }}>
      {v.viagem.destino_id ? <Experiencias destino={{ id: v.viagem.destino_id }} cidade={v.viagem.destino} preferencias={grupo ?? preferencias ?? null} titulo="Experiências para esta viagem" max={3} naViagem={pode ? { id: v.viagem.id, dia } : undefined} /> : null}
      {preferencias?.networking && v.viagem.destino_id ? <div style={{ marginBottom: '14px' }}><BlocoNetworking destinoId={v.viagem.destino_id} cidade={v.viagem.destino} area={preferencias.area} /></div> : null}
        <ComoFoi v={v} itens={itens} />
        {pode && v.viagem.data_ida <= hojeLocal() ? <OndeFui v={v} recarregar={recarregar} /> : null}
      </div>
      <div style={{ marginTop: '18px' }}><NivelDoRoteiro v={v} pode={pode} recarregar={recarregar} /></div>
    </section>
  );
}
const acao = { minHeight: '36px', padding: '0 10px', border: '1px solid var(--linha)', font: "600 13px 'Inter'" } as const;

/** Lugar ao ar livre: com chuva forte perde a graça. */
const aoArLivre = (l: Lugar) => l.tags.includes('beach') || l.categoria === 'natureza' || /\b(praia|parque|mirante|trilha|cachoeira|lagoa|jardim)\b/i.test(l.nome);
/** Lugar coberto que segura um dia de chuva. */
// Teatro, cinema e casa de show só valem à noite (de dia não há o que ver); de dia: museu, mercado, galeria, igreja.
const coberto = (l: Lugar, noite: boolean) => !aoArLivre(l) && (/\b(teatro|cinema|casa de show)\b/i.test(l.nome) || l.categoria === 'entretenimento' || l.categoria === 'bares'
  ? noite && l.categoria !== 'bares'
  : l.tags.includes('museums_art') || l.categoria === 'compras' || /\b(museu|mercado|galeria|centro cultural|shopping|aqu[aá]rio|memorial|igreja|bas[ií]lica|catedral|convento|mosteiro|pal[aá]cio|solar)\b/i.test(l.nome));

/**
 * Plano de chuva (29/12, fundadora: "tem que ficar padrão"): só com previsão de verdade (até 15 dias), nunca com
 * clima típico. Chuva provável no dia: cada parada ao ar livre troca sozinha por um lugar coberto perto (até 3 km),
 * aberto naquela hora. Uma linha avisa, com "Voltar" para desfazer. Vale para qualquer cidade.
 */
function PlanoDeChuva({ v, doDia, usados, diaClima, dataDia, recarregar }: { v: ViagemCompleta; doDia: { it: Item; l: Lugar }[]; usados: Set<string>; diaClima: DiaClima | null; dataDia: string; recarregar: () => void }) {
  const [trocas, setTrocas] = useState<{ it: Item; de: Lugar; para: Lugar; km: number }[]>([]);
  const tentou = useRef('');
  const chuvoso = Boolean(diaClima && ((diaClima.chuva ?? 0) >= 60 || (diaClima.codigo !== null && ((diaClima.codigo >= 61 && diaClima.codigo <= 67) || (diaClima.codigo >= 80 && diaClima.codigo <= 82) || diaClima.codigo >= 95))));
  const chave = doDia.map((x) => x.it.place_id).join(',') + chuvoso;
  useEffect(() => {
    if (!chuvoso || tentou.current === chave) return;
    tentou.current = chave;
    const dow = new Date(`${dataDia}T12:00:00Z`).getUTCDay();
    const ja = new Set(usados);
    const recusados = new Set(v.viagem.roteiro_tirados ?? []);
    const feitas: { it: Item; de: Lugar; para: Lugar; km: number }[] = [];
    for (const { it, l } of doDia) {
      if (it.feito || !aoArLivre(l) || !temCoord(l)) continue;
      try { if (localStorage.getItem(`chuva-feito:${it.id}`)) continue; } catch { /* segue */ }
      const opcao = lugaresDoDestino(destinoDe(v))
        .filter((o) => !ja.has(o.id) && !recusados.has(o.id) && coberto(o, it.periodo === 'evening' || it.periodo === 'night') && temCoord(o) && abertoEm(o.horario, dow, horaDoItem(it), 60, { data: dataDia }) !== false)
        .map((o) => ({ o, km: distanciaKm(l as { lat: number; lon: number }, o as { lat: number; lon: number }) }))
        .filter((x) => x.km <= 3)
        .sort((a, b) => Number(Boolean(basePorId(b.o.id)?.foto)) - Number(Boolean(basePorId(a.o.id)?.foto)) || (b.o.fama ?? 0) - (a.o.fama ?? 0) || a.km - b.km)[0];
      if (!opcao) continue;
      ja.add(opcao.o.id);
      try { localStorage.setItem(`chuva-feito:${it.id}`, l.id); } catch { /* segue */ }
      feitas.push({ it, de: l, para: opcao.o, km: opcao.km });
    }
    if (!feitas.length) return;
    void Promise.all(feitas.map((f) => trocarItem(f.it, f.para.id))).then(() => { setTrocas(feitas); recarregar(); });
  }, [chave]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!trocas.length) return null;
  return (
    <div className="chuva-aviso">
      <IconeChuva />
      <div style={{ flex: 1, minWidth: 0 }}>
        <b>Previsão de chuva. Trocamos o que era ao ar livre.</b>
        {trocas.map((t) => (
          <div key={t.it.id} className="chuva-troca">
            <span>{t.de.nome} por <b>{t.para.nome}</b></span>
            <button type="button" className="r-btn" onClick={() => void trocarItem(t.it, t.de.id).then(() => { setTrocas((x) => x.filter((y) => y.it.id !== t.it.id)); recarregar(); })}>Voltar</button>
          </div>
        ))}
      </div>
    </div>
  );
}
function IconeChuva() {
  return <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" style={{ flex: 'none' }}><path d="M7 15a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17 8a3.5 3.5 0 0 1 0 7z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /><path d="M8 18l-1 2M12 18l-1 2M16 18l-1 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>;
}

/**
 * 29/12 (fundadora: "automaticamente"): parada longe de todas as outras do dia, mas perto de outro dia, vai
 * sozinha para lá, se estiver aberta naquele dia e hora. Quem mudou o lugar de dia com as próprias mãos manda.
 */
function ForaDoCaminho({ doDia, itens, dataIda, recarregar }: { doDia: { it: Item; l: Lugar }[]; itens: { it: Item; l: Lugar }[]; dataIda: string; recarregar: () => void }) {
  const [feito, setFeito] = useState<string | null>(null);
  const tentou = useRef('');
  const chave = doDia.map((x) => x.it.id).join(',') + '|' + itens.length;
  useEffect(() => {
    if (tentou.current === chave || doDia.length < 2) return;
    tentou.current = chave;
    for (const { it, l } of doDia) {
      if (!temCoord(l)) continue;
      try { if (localStorage.getItem(`dia-manual:${it.id}`)) continue; } catch { /* segue */ }
      const outros = doDia.filter((x) => x.it.id !== it.id && temCoord(x.l));
      if (!outros.length || Math.min(...outros.map((x) => distanciaKm(l, x.l as { lat: number; lon: number }))) < 4) continue;
      const perto = itens.filter((x) => x.it.dia !== it.dia && temCoord(x.l))
        .map((x) => ({ x, km: distanciaKm(l, x.l as { lat: number; lon: number }) })).filter((y) => y.km <= 2)
        .filter((y) => { const data = dataMais(dataIda, y.x.it.dia - 1); return abertoEm(l.horario, new Date(`${data}T12:00:00Z`).getUTCDay(), horaDoItem(it), 60, { data }) !== false; })
        .sort((x1, x2) => x1.km - x2.km)[0];
      if (!perto) continue;
      // 01/01/2027: entra na posição do período dela no novo dia (antes ia para o fim: "23h45").
      void moverParaDia(it, perto.x.it.dia).then(() => { setFeito(`Levamos ${l.nome} para o dia ${perto.x.it.dia}: fica perto de ${perto.x.l.nome}.`); recarregar(); });
      return;
    }
  }, [chave]); // eslint-disable-line react-hooks/exhaustive-deps
  return feito ? <div className="ordem-aviso"><Check />{feito}</div> : null;
}

/** Hora de uma parada do roteiro ("09:30"). */
const horaDoItem = (it: Item) => it.hora?.slice(0, 5) ?? ({ morning: '09:30', afternoon: '14:00', evening: '18:30', night: '21:30' } as Record<string, string>)[it.periodo] ?? '10:00';
const chaveManual = (it: Item) => `ordem-manual:${it.trip_id}:${it.dia}`;
/** Quem mexeu na ordem com as próprias mãos manda: a organização automática não desfaz. */
const marcarOrdemManual = (it: Item) => { try { localStorage.setItem(chaveManual(it), '1'); } catch { /* sem armazenamento */ } };

/**
 * 29/12 (fundadora: "já seja automático" e "conferir o horário de funcionamento"): quando o dia vai e volta,
 * reorganiza sozinho pelo caminho mais curto saindo da hospedagem. Refeições ficam na hora delas e nenhum lugar
 * vai para um horário em que está fechado. Avisa numa linha, sem pedir nada.
 */
function OrdemAutomatica({ doDia, hotel, dataDoDia, recarregar }: { doDia: { it: Item; l: Lugar }[]; hotel: { lat: number; lon: number } | null; dataDoDia: string; recarregar: () => void }) {
  const [feito, setFeito] = useState<number | null>(null);
  const tentou = useRef('');
  const chave = doDia.map((x) => x.it.id + x.it.ordem).join(',');
  useEffect(() => {
    if (tentou.current === chave) return;
    tentou.current = chave;
    const comCoord = doDia.filter(({ l }) => temCoord(l));
    if (comCoord.length < 3 || comCoord.length !== doDia.length) return;
    try { if (localStorage.getItem(chaveManual(doDia[0]!.it))) return; } catch { /* segue */ }
    const dow = new Date(`${dataDoDia}T12:00:00Z`).getUTCDay();
    const pts = comCoord.map(({ l }) => ({ lat: l.lat as number, lon: l.lon as number }));
    const refeicao = (l: Lugar) => l.categoria === 'gastronomia' || l.categoria === 'bares' || l.categoria === 'cafes';
    const ordem = melhorOrdem(pts, {
      inicio: hotel, fixo: comCoord.map(({ l }) => refeicao(l)),
      pode: (k, pos) => abertoEm(comCoord[k]!.l.horario, dow, horaDoItem(comCoord[pos]!.it), 60, { data: dataDoDia }) !== false,
    });
    const agora = comprimento(pts, hotel); const depois = comprimento(ordem.map((k) => pts[k]!), hotel);
    if (agora - depois < 0.8 || (agora - depois) / agora < 0.15) return;
    void reordenarDia(comCoord.map((x) => x.it), ordem).then(() => { setFeito(agora - depois); recarregar(); });
  }, [chave]); // eslint-disable-line react-hooks/exhaustive-deps
  if (feito === null) return null;
  return <div className="ordem-aviso"><Check />Organizamos pelo caminho mais curto: {feito.toFixed(1).replace('.', ',')} km a menos.</div>;
}

/** Trecho entre duas paradas: carro e a pé; o jeito que compensa vem primeiro e em destaque. Toque abre a rota no Google Maps. */
function LinhaTrecho({ t, de, para }: { t: Trecho; de: { lat: number; lon: number }; para: { lat: number; lon: number } }) {
  const ape = melhorAPe(t);
  const pe = <span key="pe" className={`trecho-modo${ape ? ' melhor' : ''}`}><IconeAPe />{textoMinutos(t.aPe)}</span>;
  const car = <span key="car" className={`trecho-modo${ape ? '' : ' melhor'}`}><IconeCarro />{textoMinutos(t.carro)}</span>;
  return (
    <a className="trecho" href={rotaMapa(de, para, ape ? 'walking' : 'driving')} target="_blank" rel="noreferrer"
      aria-label={`${textoMinutos(t.aPe)} a pé, ${textoMinutos(t.carro)} de carro${t.estimado ? ', estimado' : ''}. Abrir rota`}>
      {ape ? [pe, car] : [car, pe]}
      <span className="trecho-km">{t.km < 1 ? `${Math.round(t.km * 1000 / 50) * 50} m` : `${t.km.toFixed(1).replace('.', ',')} km`}</span>
    </a>
  );
}
function IconeSol() {
  return <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 17h16M7 17a5 5 0 0 1 10 0M12 7V4M5.6 10.6 3.5 8.5M18.4 10.6l2.1-2.1M8 21h8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>;
}
function IconeAPe() {
  return <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="13" cy="4" r="2" fill="currentColor" /><path d="M10 21l2-6-2-3 1-4 4 3 3 1M9 12l-3 2M12 15l3 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
function IconeCarro() {
  return <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16v-4l2-5h12l2 5v4zM4 16v2h3v-2M17 16v2h3v-2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /><circle cx="8" cy="13" r="1.2" fill="currentColor" /><circle cx="16" cy="13" r="1.2" fill="currentColor" /></svg>;
}

/** Entrada do "Escolher arrastando" (28/12): três fotos reais da cidade empilhadas. Some se não houver fotos. */
function EntradaBaralho({ v, usados }: { v: ViagemCompleta; usados: Set<string> }) {
  const navegar = useNavigate();
  const fotos = lugaresDoDestino(destinoDe(v)).filter((o) => !usados.has(o.id) && basePorId(o.id)?.foto && !o.menor)
    .sort((a, b) => (b.fama ?? 0) - (a.fama ?? 0)).slice(0, 3).map((o) => basePorId(o.id)!.foto!);
  if (fotos.length < 3) return null;
  return (
    <button type="button" className="r-btn raio-proprio baralho-entrada" onClick={() => navegar(`/viagem/${v.viagem.id}/escolher`)}>
      <span className="baralho-entrada-pilha" aria-hidden="true">{fotos.map((f) => <img key={f} src={f} alt="" loading="lazy" />)}</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <b>Escolher arrastando</b>
        <small>O que você quiser entra no dia certo.</small>
      </span>
      <Seta />
    </button>
  );
}

// ---------------------------------------------------------------- Mapa
/** Viagem registrada (D-072): mapa da cidade com todos os lugares onde a pessoa disse que esteve, sem dias. */
function MapaOndeEstive({ v, itens }: { v: ViagemCompleta; itens: { it: Item; l: Lugar }[] }) {
  const navegar = useNavigate();
  const [sel, setSel] = useState<string | null>(null);
  const vistos = new Set<string>();
  const lugares = itens.filter(({ l }) => temCoord(l) && (vistos.has(l.id) ? false : (vistos.add(l.id), true)));
  const pontos: Ponto[] = [
    ...lugares.map(({ l }) => ({ id: l.id, lat: l.lat!, lon: l.lon!, rotulo: '●', titulo: l.nome, tipo: 'parada' as const })),
    ...(v.hospedagem?.lat && v.hospedagem.lon ? [{ id: 'hotel', lat: v.hospedagem.lat, lon: v.hospedagem.lon, rotulo: 'H', titulo: v.hospedagem.nome, tipo: 'hotel' as const }] : []),
  ];
  const escolhido = sel && sel !== 'hotel' ? lugares.find((x) => x.l.id === sel)?.l : null;
  if (!pontos.length) return <p style={{ marginTop: '14px', fontSize: '15px', color: 'var(--texto-sec)' }}>Marque os lugares que você visitou.</p>;
  return (
    <section style={{ marginTop: '12px' }}>
      <div style={{ fontSize: '14px', color: 'var(--texto-sec)', marginBottom: '8px' }}>{lugares.length} {lugares.length === 1 ? 'lugar' : 'lugares'} onde você esteve em {v.viagem.destino}</div>
      <Mapa pontos={pontos} altura="min(56vh, 420px)" aoEscolher={setSel} selecionado={sel} />
      <div style={{ fontSize: '12px', color: 'var(--texto-sec)', marginTop: '4px' }}>Mapa © OpenStreetMap · OpenFreeMap. H = hospedagem.</div>
      {escolhido ? (
        <button type="button" className="r-btn" onClick={() => navegar(`/lugar/${escolhido.id}`)} style={{ display: 'flex', gap: '10px', width: '100%', textAlign: 'left', marginTop: '10px', padding: '10px', border: '1px solid var(--linha)' }}>
          <span style={{ width: '64px', flex: 'none' }}><FotoLugar id={escolhido.id} proporcao="1 / 1" credito={false} /></span>
          <span style={{ flex: 1 }}><b style={{ font: "600 16px 'Inter'" }}>{escolhido.nome}</b><span style={{ display: 'block', fontSize: '14px', color: 'var(--azul)', fontWeight: 600 }}>Ver o lugar</span></span>
        </button>
      ) : sel === 'hotel' && v.hospedagem ? <p style={{ fontSize: '14px' }}><b>{v.hospedagem.nome}</b> · onde você ficou</p> : null}
    </section>
  );
}

function AbaMapa({ v, dia, itens, setDia }: { v: ViagemCompleta; dia: number; itens: { it: Item; l: Lugar }[]; setDia: (n: number) => void }) {
  const navegar = useNavigate();
  const [sel, setSel] = useState<string | null>(null);
  const [todos, setTodos] = useState(false);
  // 29/12 (fundadora): todos os dias num mapa só, cada um com sua cor; tocar "Dia N" abre aquele dia.
  const diasComLugar = Array.from({ length: v.viagem.noites + 1 }, (_, i) => i + 1)
    .map((n) => ({ dia: n, pontos: itens.filter((x) => x.it.dia === n && temCoord(x.l)).sort((a, b) => a.it.ordem - b.it.ordem).map((x) => ({ lat: x.l.lat!, lon: x.l.lon! })) }))
    .filter((d) => d.pontos.length);
  const [geral, setGeral] = useState(diasComLugar.length > 1);
  const [rota, setRota] = useState<Rota | null>(null);
  const diaAntes = useRef(dia);
  useEffect(() => { if (diaAntes.current !== dia) { diaAntes.current = dia; setGeral(false); } }, [dia]);
  const hotelGeral = v.hospedagem?.lat != null && v.hospedagem?.lon != null ? { lat: v.hospedagem.lat, lon: v.hospedagem.lon } : null;
  if (geral && diasComLugar.length > 1 && !todos) {
    return (
      <section style={{ marginTop: '12px' }}>
        <div className="mapa-visao">
          <button type="button" className="r-btn raio-proprio" aria-pressed="true">Todos os dias</button>
          <button type="button" className="r-btn raio-proprio" aria-pressed="false" onClick={() => setGeral(false)}>Dia {dia}</button>
        </div>
        <MapaPorDia dias={diasComLugar} hotel={hotelGeral} altura="min(64vh, 520px)" aoDia={(n) => { diaAntes.current = n; setDia(n); setGeral(false); }} />
        <div className="mapa-legenda">
          {diasComLugar.map((d) => (
            <button key={d.dia} type="button" className="r-btn" onClick={() => { diaAntes.current = d.dia; setDia(d.dia); setGeral(false); }}>
              <i style={{ background: corDoDia(d.dia) }} />Dia {d.dia} · {d.pontos.length} {d.pontos.length === 1 ? 'lugar' : 'lugares'}
            </button>
          ))}
        </div>
      </section>
    );
  }
  const doDia = itens.filter((x) => x.it.dia === dia).sort((a, b) => a.it.ordem - b.it.ordem);
  const pontos: Ponto[] = [
    ...(todos
      ? lugaresDoDestino(destinoDe(v)).filter(temCoord).map((l) => ({ id: l.id, lat: l.lat!, lon: l.lon!, rotulo: itens.some((x) => x.l.id === l.id) ? '●' : '·', titulo: l.nome, tipo: 'lugar' as const }))
      : doDia.filter((x) => temCoord(x.l)).map((x, i) => ({ id: x.l.id, lat: x.l.lat!, lon: x.l.lon!, rotulo: String(i + 1), titulo: x.l.nome, tipo: x.it.situacao === 'sugerido' ? ('sugerido' as const) : ('parada' as const) }))),
    ...(v.hospedagem?.lat && v.hospedagem.lon ? [{ id: 'hotel', lat: v.hospedagem.lat, lon: v.hospedagem.lon, rotulo: 'H', titulo: v.hospedagem.nome, tipo: 'hotel' as const }] : []),
  ];
  const escolhido = sel && sel !== 'hotel' ? lugarPorId(sel) : null;
  const naViagem = escolhido ? itens.some((x) => x.l.id === escolhido.id) : false;
  let somaKm = 0;
  for (let i = 0; i < doDia.length - 1; i++) if (temCoord(doDia[i]!.l) && temCoord(doDia[i + 1]!.l)) somaKm += distanciaKm(doDia[i]!.l as never, doDia[i + 1]!.l as never);
  const comCoord = doDia.filter((x) => temCoord(x.l)).map((x) => ({ lat: x.l.lat!, lon: x.l.lon! }));
  const google = !todos ? linkGoogleMaps(comCoord, rota?.modo ?? modoDaRota(comCoord.map((c) => [c.lon, c.lat]))) : null;
  return (
    <section style={{ marginTop: '12px' }}>
      {diasComLugar.length > 1 && !todos ? (
        <div className="mapa-visao">
          <button type="button" className="r-btn raio-proprio" aria-pressed="false" onClick={() => setGeral(true)}>Todos os dias</button>
          <button type="button" className="r-btn raio-proprio" aria-pressed="true">Dia {dia}</button>
        </div>
      ) : null}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <span style={{ fontSize: '14px', color: 'var(--texto-sec)' }}>{todos ? 'Todos os lugares conferidos da cidade' : rota ? `Dia ${dia}: ${doDia.length} paradas · ${textoDistancia(rota.km)} ${rota.modo === 'a-pe' ? 'a pé' : 'de carro'}, cerca de ${rota.minutos < 60 ? `${rota.minutos} min` : `${Math.floor(rota.minutos / 60)} h ${rota.minutos % 60} min`}` : `Dia ${dia}: ${doDia.length} paradas · ${textoDistancia(somaKm)} no total`}</span>
        <button type="button" className="r-btn" onClick={() => (setTodos(!todos), setSel(null))} style={botaoTexto}>{todos ? 'Só o dia' : 'Explorar a cidade'}</button>
      </div>
      {/* 27/12: o dia no mapa do Google (rota a pé na ordem); "Explorar a cidade" e a reserva usam o nosso mapa. */}
      {!todos && comCoord.length ? (
        <MapaGoogle rota={comCoord} titulo={`Mapa do dia ${dia}`} altura="min(56vh, 420px)" reserva={<Mapa pontos={pontos} linha altura="min(56vh, 420px)" aoEscolher={setSel} selecionado={sel} aoRota={setRota} />} />
      ) : (
        <>
          <Mapa pontos={pontos} linha={!todos} altura="min(56vh, 420px)" aoEscolher={setSel} selecionado={sel} aoRota={setRota} />
          <div style={{ fontSize: '12px', color: 'var(--texto-sec)', marginTop: '4px' }}>Mapa © OpenStreetMap · OpenFreeMap. Números = ordem da visita; H = hospedagem.</div>
        </>
      )}
      {google ? (
        <a href={google} target="_blank" rel="noreferrer" className="botao-ir">Ir com o Google Maps</a>
      ) : null}
      {escolhido ? (
        <div style={{ display: 'flex', gap: '10px', marginTop: '10px', padding: '10px', border: '1px solid var(--linha)' }}>
          <span style={{ width: '64px', flex: 'none' }}><FotoLugar id={escolhido.id} proporcao="1 / 1" credito={false} /></span>
          <span style={{ flex: 1 }}>
            <span style={{ display: 'block', font: "600 13px/17px 'Inter'", color: 'var(--azul)' }}>{NOME_CATEGORIA[escolhido.categoria]}</span>
            <b style={{ font: "600 16px 'Inter'" }}>{escolhido.nome}</b>
            <span style={{ display: 'block', fontSize: '13px', color: 'var(--texto-sec)' }}>{precoTexto(escolhido).texto}{naViagem ? ' · já está na viagem' : ''}</span>
            <button type="button" className="r-btn" onClick={() => navegar(`/lugar/${escolhido.id}?viagem=${v.viagem.id}&dia=${dia}`)} style={botaoTexto}>{naViagem ? 'Ver detalhes' : 'Ver e adicionar à viagem'}</button>
          </span>
        </div>
      ) : sel === 'hotel' && v.hospedagem ? <p style={{ fontSize: '14px' }}><b>{v.hospedagem.nome}</b> · sua hospedagem</p> : null}
    </section>
  );
}

// ---------------------------------------------------------------- Hospedagem
/** Sem hospedagem escolhida: as da base da cidade mais perto do meio do roteiro (dado real, sem preço inventado). */
function PertoDoRoteiro({ v, centro, doRoteiro, pode, recarregar }: { v: ViagemCompleta; centro: { lat: number; lon: number }; doRoteiro: boolean; pode: boolean; recarregar: () => void }) {
  const [lista, setLista] = useState<HospedagemPerto[] | null>(null);
  const [escolhendo, setEscolhendo] = useState<string | null>(null);
  const [semFoto, setSemFoto] = useState<string[]>([]);
  useEffect(() => {
    let vivo = true;
    void hospedagensPerto(v.viagem.destino_id!, centro).then((r) => { if (vivo) setLista(r); });
    return () => { vivo = false; };
  }, [v.viagem.destino_id, centro.lat, centro.lon]);
  if (!lista?.length) return null;
  const escolher = async (h: HospedagemPerto) => {
    setEscolhendo(h.id);
    await informarHospedagem(v.viagem.id, h, v.viagem.data_ida, dataMais(v.viagem.data_ida, v.viagem.noites), null);
    setEscolhendo(null); recarregar();
  };
  return (
    <section aria-label="Hospedagens perto" className="perto-roteiro" style={{ marginTop: '18px' }}>
      <h3 style={{ margin: 0, font: "600 18px/23px 'Inter'", letterSpacing: '-0.02em' }}>Fique perto {doRoteiro ? 'do seu roteiro' : 'do centro'}</h3>
      <Info rotulo="Como escolhemos">Distância em linha reta até o meio {doRoteiro ? 'dos lugares do seu roteiro' : 'da cidade'}. Dados: OpenStreetMap (© colaboradores, ODbL). Preço e vaga, só na reserva.</Info>
      <ul className="perto-lista" style={{ listStyle: 'none', margin: '10px 0 0', padding: 0, display: 'grid', gap: '10px' }}>
        {lista.map((h) => (
          <li key={h.id} style={{ display: 'flex', gap: '12px', alignItems: 'center', padding: '10px', borderRadius: '16px', background: 'var(--cartao-1)' }}>
            {/* 27/12: sem foto, sem quadrado com letra (parecia inacabado). */}
            {h.foto && !semFoto.includes(h.id) ? (
              <span className="perto-foto" aria-hidden="true" style={{ flex: 'none', width: '72px', height: '72px', borderRadius: '12px', overflow: 'hidden', background: 'var(--cartao-2)' }}>
                <img {...fotoNaMedida(h.foto)} alt="" loading="lazy" onError={() => setSemFoto((l) => [...l, h.id])} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </span>
            ) : null}
            <span style={{ flex: 1, minWidth: 0 }}>
              <b style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', fontSize: '15px', lineHeight: '20px', overflow: 'hidden', overflowWrap: 'anywhere' }}>{h.nome}</b>
              <span style={{ display: 'block', fontSize: '13px', color: 'var(--texto-sec)' }}>{[NOME_TIPO[h.tipo ?? ''] ?? 'Hospedagem', h.estrelas ? `${h.estrelas} estrelas` : null, `a ${textoKm(h.km)}`].filter(Boolean).join(' · ')}</span>
            </span>
            {pode ? <button type="button" className="r-btn" disabled={escolhendo !== null} onClick={() => void escolher(h)} aria-label={`Vou ficar em ${h.nome}`}
              style={{ flex: 'none', minHeight: '40px', padding: '0 14px', borderRadius: '8px', background: 'var(--fundo)', color: 'var(--azul)', fontWeight: 600, fontSize: '14px' }}>{escolhendo === h.id ? 'Salvando…' : 'Vou ficar aqui'}</button> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
const NOME_TIPO: Record<string, string> = { hotel: 'Hotel', guest_house: 'Pousada', hostel: 'Hostel', apartment: 'Apartamento', chalet: 'Chalé' };

const TIPO_HOSP: Record<string, string> = { hotel: 'Hotel', pousada: 'Pousada', airbnb: 'Airbnb', hostel: 'Hostel', outro: 'Hospedagem' };
/** 28/12 (fundadora): onde quem usa o Voalar ficou na cidade, com link do Google Maps e preço do meio. */
function QuemFoiFicou({ destinoId }: { destinoId: string }) {
  const [lista, setLista] = useState<HospedagemRecomendada[]>([]);
  useEffect(() => { let vivo = true; void hospedagensDeQuemFoi(destinoId).then((l) => vivo && setLista(l)); return () => { vivo = false; }; }, [destinoId]);
  if (!lista.length) return null;
  return (
    <section aria-label="Onde quem foi ficou" style={{ marginTop: '18px' }}>
      <h3 style={{ margin: 0, font: "600 18px/23px 'Inter'", letterSpacing: '-0.02em' }}>Onde quem foi ficou</h3>
      <Info rotulo="De onde vem">Informado por quem usa o Voalar, sem dizer quem nem quando. Preço do meio só com 2 pessoas ou mais.</Info>
      <ul style={{ listStyle: 'none', margin: '10px 0 0', padding: 0, display: 'grid', gap: '10px' }}>
        {lista.map((h) => (
          <li key={`${h.nome}${h.link ?? ''}`} style={{ display: 'flex', gap: '12px', alignItems: 'center', padding: '12px 14px', borderRadius: '16px', background: 'var(--cartao-1)' }}>
            <span style={{ flex: 1, minWidth: 0 }}>
              <b style={{ display: 'block', fontSize: '15px', lineHeight: '20px', overflowWrap: 'anywhere' }}>{h.nome}</b>
              <span style={{ display: 'block', fontSize: '13px', color: 'var(--texto-sec)' }}>{[TIPO_HOSP[h.tipo ?? 'outro'], h.diaria ? `${reais(h.diaria)} a noite` : null, h.pessoas > 1 ? `${h.pessoas} pessoas ficaram` : '1 pessoa ficou'].filter(Boolean).join(' · ')}</span>
            </span>
            {h.link ? <a className="r-btn" href={h.link} target="_blank" rel="noopener noreferrer" style={{ flex: 'none', minHeight: '40px', padding: '0 14px', borderRadius: '20px', background: 'var(--fundo)', color: 'var(--azul)', fontWeight: 600, fontSize: '14px', display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>Ver no mapa</a> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** "Já sei onde vou ficar" (D-054; 28/12: tipo, link do Google Maps, endereço e diária). O roteiro se ajusta ao lugar. */
function JaSeiOnde({ v, recarregar, perto }: { v: ViagemCompleta; recarregar: () => void; perto: { lat: number; lon: number } | null }) {
  const [aberto, setAberto] = useState(false);
  if (!aberto || !perto) return <button type="button" className="r-btn" onClick={() => setAberto(true)} style={{ ...botaoTexto, display: 'block', marginTop: '6px' }}>{v.hospedagem ? 'Trocar hospedagem' : 'Já sei onde vou ficar'}</button>;
  return (
    <OndeVouFicar titulo="Onde você vai ficar?" destino={{ id: v.viagem.destino_id!, lat: perto.lat, lon: perto.lon }}
      aoSalvar={async (h) => { await salvarHospedagem(v.viagem.id, h, v.viagem.data_ida, dataMais(v.viagem.data_ida, v.viagem.noites), v.viagem.noites); setAberto(false); recarregar(); }} />
  );
}

function AbaHospedagem({ v, itens, pode, recarregar, destino }: { v: ViagemCompleta; itens: { it: Item; l: Lugar }[]; pode: boolean; recarregar: () => void; destino: Destino | null }) {
  const [checkin, setCheckin] = useState(v.viagem.data_ida);
  const [checkout, setCheckout] = useState(dataMais(v.viagem.data_ida, v.viagem.noites));
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const [ordem, setOrdem] = useState<'preco' | 'nota' | 'distancia'>('preco');
  const [busca, setBusca] = useState<Busca | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [comparar, setComparar] = useState<string[]>([]);
  // Pergunta à função se a busca está ligada antes de oferecer o botão (sem chave → 503 na hora).
  const [ligada, setLigada] = useState<boolean | null>(null);
  useEffect(() => {
    void hoteisLigados().then(setLigada);
  }, []);
  const comCoord = itens.map((x) => x.l).filter(temCoord);
  const centro = comCoord.length ? { lat: comCoord.reduce((s, l) => s + l.lat, 0) / comCoord.length, lon: comCoord.reduce((s, l) => s + l.lon, 0) / comCoord.length } : destino ? { lat: destino.lat, lon: destino.lon } : { lat: 48.8566, lon: 2.3522 };
  const euro = EURO?.venda ?? null;

  const procurar = async () => {
    setErro(null);
    setCarregando(true);
    const r = await buscarHoteis({ ...centro, checkin, checkout, adultos: v.viagem.viajantes });
    setCarregando(false);
    if (r.ok) setBusca(r.dados);
    else setErro(r.mensagem);
  };
  const lista = (busca?.hoteis ?? [])
    .map((h) => ({ h, km: distanciaKm(centro, h) }))
    .filter(({ h }) => (!min || h.porNoite >= centavosDoTexto(min)) && (!max || h.porNoite <= centavosDoTexto(max)))
    .sort((a, b) => (ordem === 'preco' ? a.h.porNoite - b.h.porNoite : ordem === 'nota' ? (b.h.nota ?? 0) - (a.h.nota ?? 0) : a.km - b.km));
  const emReais = (c: number) => (euro ? ` (≈ ${reais(Math.round(c * euro))})` : '');
  const sel = lista.filter((x) => comparar.includes(x.h.id));

  return (
    <section style={{ marginTop: '14px' }}>
      {v.hospedagem ? (
        <div style={{ border: '2px solid var(--texto)', padding: '10px 12px' }}>
          <div style={{ font: "600 13px/17px 'Inter'", color: 'var(--verde)' }}>Hospedagem escolhida</div>
          <b style={{ font: "600 17px 'Inter'" }}>{v.hospedagem.nome}</b>
          {v.hospedagem.fonte === 'informado por você'
            ? <div style={{ fontSize: '14px' }}>{v.hospedagem.endereco ?? ''}</div>
            : <>
              <div style={{ fontSize: '14px' }}>{euros(v.hospedagem.total_centavos)} no total{emReais(v.hospedagem.total_centavos)} · {v.hospedagem.checkin.split('-').reverse().join('/')} a {v.hospedagem.checkout.split('-').reverse().join('/')}</div>
              <Info>{v.hospedagem.fonte}, cotado em {new Date(v.hospedagem.cotado_em).toLocaleDateString('pt-BR')}. Preços mudam até a reserva.</Info>
            </>}
          {v.hospedagem.hotel_id?.startsWith('lugar:') ? (
            // Avaliar o hotel com estrelas, comentário e foto (25/12): leva à página do lugar já com a avaliação aberta.
            <a href={`#/lugar/${v.hospedagem.hotel_id.slice(6)}?avaliar=1`} className="r-btn" style={{ display: 'inline-flex', alignItems: 'center', minHeight: '40px', marginTop: '8px', padding: '0 14px', borderRadius: '20px', background: 'var(--cartao-2)', color: 'var(--texto)', font: "600 14px 'Inter'", textDecoration: 'none' }}>Avaliar e mandar foto do hotel</a>
          ) : null}
          {pode ? (
            <div role="radiogroup" aria-label="Café da manhã incluso" style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '8px', fontSize: '14px' }}>
              Café da manhã incluso?
              {([[true, 'Sim'], [false, 'Não']] as const).map(([val, nome]) => (
                <button key={nome} type="button" role="radio" aria-checked={v.hospedagem!.cafe_incluso === val} className="r-btn" onClick={() => void marcarCafeIncluso(v.viagem.id, val).then(recarregar)}
                  style={{ minHeight: '36px', padding: '0 12px', borderRadius: '18px', fontWeight: 600, ...(v.hospedagem!.cafe_incluso === val ? { background: 'var(--fundo-escuro)', color: '#fff' } : { background: 'var(--cartao-2)' }) }}>{nome}</button>
              ))}
            </div>
          ) : null}
        </div>
      ) : <p style={{ fontSize: '15px', lineHeight: '22px', margin: 0 }}>Onde você vai ficar?</p>}
      {pode && v.viagem.destino_id ? <JaSeiOnde v={v} recarregar={recarregar} perto={destino} /> : null}
      {v.viagem.destino_id ? <QuemFoiFicou destinoId={v.viagem.destino_id} /> : null}
      {!v.hospedagem && v.viagem.destino_id && (comCoord.length || destino) ? <PertoDoRoteiro v={v} centro={centro} doRoteiro={comCoord.length > 0} pode={pode} recarregar={recarregar} /> : null}
      {ligada === false ? (
        <div style={{ marginTop: '10px', padding: '12px 14px', background: 'var(--cartao-2)', fontSize: '14px', lineHeight: '20px' }}>
          Já reservou? Anote em <b>Dinheiro</b>. Opções: Hospedagem, no <b>Descobrir</b>.
        </div>
      ) : null}
      {pode && ligada !== false ? (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '10px' }}>
            <label style={{ fontSize: '13px', color: 'var(--texto-sec)' }}>Entrada<input type="date" className="r-input" value={checkin} onChange={(e) => setCheckin(e.target.value)} style={campo} /></label>
            <label style={{ fontSize: '13px', color: 'var(--texto-sec)' }}>Saída<input type="date" className="r-input" value={checkout} onChange={(e) => setCheckout(e.target.value)} style={campo} /></label>
          </div>
          <div style={{ marginTop: '10px' }}><BotaoPrincipal onClick={() => void procurar()} disabled={carregando}>{carregando ? 'Buscando preços…' : `Buscar para ${v.viagem.viajantes} ${v.viagem.viajantes === 1 ? 'pessoa' : 'pessoas'}`}</BotaoPrincipal></div>
        </>
      ) : null}
      {erro ? <Aviso>{erro}</Aviso> : null}
      {busca ? (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '12px' }}>
            <label style={{ fontSize: '13px', color: 'var(--texto-sec)' }}>Diária mínima<CampoDinheiro valor={min} aoMudar={setMin} moeda="EUR" /></label>
            <label style={{ fontSize: '13px', color: 'var(--texto-sec)' }}>Diária máxima<CampoDinheiro valor={max} aoMudar={setMax} moeda="EUR" /></label>
          </div>
          <div style={{ marginTop: '10px' }}>
            <Segmentos rotulo="Ordenar" valor={ordem} aoMudar={setOrdem} opcoes={[{ id: 'preco', nome: 'Menor preço' }, { id: 'nota', nome: 'Melhor nota' }, { id: 'distancia', nome: 'Perto do roteiro' }]} />
          </div>
          <div style={{ fontSize: '12px', color: 'var(--texto-sec)', marginTop: '6px' }}>{lista.length} opções com preço para as datas · {busca.fonte}, {new Date(busca.cotadoEm).toLocaleString('pt-BR')}{busca.fonte.includes('teste') ? ' · ambiente de teste: confira o preço final antes de reservar' : ''}</div>
          {sel.length >= 2 ? (
            <div style={{ overflowX: 'auto', marginTop: '10px' }}>
              <table style={{ borderCollapse: 'collapse', fontSize: '13px', minWidth: '100%' }}>
                <thead><tr><th style={th}>Comparar</th>{sel.map(({ h }) => <th key={h.id} style={th}>{h.nome}</th>)}</tr></thead>
                <tbody>
                  <tr><td style={td}>Diária</td>{sel.map(({ h }) => <td key={h.id} style={td}>{euros(h.porNoite)}</td>)}</tr>
                  <tr><td style={td}>Total</td>{sel.map(({ h }) => <td key={h.id} style={td}>{euros(h.total)}{emReais(h.total)}</td>)}</tr>
                  <tr><td style={td}>Nota</td>{sel.map(({ h }) => <td key={h.id} style={td}>{h.nota ?? '—'} ({h.avaliacoes ?? 0})</td>)}</tr>
                  <tr><td style={td}>Estrelas</td>{sel.map(({ h }) => <td key={h.id} style={td}>{h.estrelas ?? '—'}</td>)}</tr>
                  <tr><td style={td}>Até o roteiro</td>{sel.map(({ h, km }) => <td key={h.id} style={td}>{textoDistancia(km)}</td>)}</tr>
                </tbody>
              </table>
            </div>
          ) : null}
          <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0 0' }}>
            {lista.map(({ h, km }) => (
              <li key={h.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--linha)' }}>
                {h.foto ? <img {...fotoNaMedida(h.foto)} alt={`Foto do ${h.nome}`} loading="lazy" style={{ width: '100%', aspectRatio: '16 / 9', objectFit: 'cover', display: 'block' }} /> : null}
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', marginTop: '6px' }}>
                  <div style={{ minWidth: 0 }}>
                    <b style={{ font: "600 16px/21px 'Inter'" }}>{h.nome}</b>
                    <div style={{ fontSize: '13px', color: 'var(--texto-sec)' }}>{h.estrelas ? `${Math.round(h.estrelas)} estrelas · ` : ''}{h.nota ? `nota ${h.nota} (${h.avaliacoes} avaliações)` : 'sem nota'}</div>
                    <div style={{ fontSize: '13px', color: 'var(--texto-sec)' }}>{textoDistancia(km)} do centro do roteiro</div>
                  </div>
                  <div style={{ textAlign: 'right', flex: 'none' }}>
                    <b style={{ font: "600 17px 'Inter'" }}>{euros(h.porNoite)}</b>
                    <div style={{ fontSize: '13px', color: 'var(--texto-sec)' }}>por noite</div>
                    <div style={{ fontSize: '13px' }}>{euros(h.total)} total</div>
                  </div>
                </div>
                {h.comodidades.length ? <div style={{ fontSize: '13px', color: 'var(--texto-sec)', marginTop: '4px' }}>{h.comodidades.slice(0, 5).join(' · ')}</div> : null}
                <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                  <label style={{ ...acao, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <input type="checkbox" checked={comparar.includes(h.id)} onChange={() => setComparar((c) => (c.includes(h.id) ? c.filter((x) => x !== h.id) : [...c, h.id].slice(-3)))} /> Comparar
                  </label>
                  {pode ? <button type="button" className="r-btn" onClick={() => void escolherHotel(v.viagem.id, h, busca, checkin, checkout).then(recarregar)} style={{ ...acao, background: 'var(--amarelo)', border: 0 }}>Escolher esta</button> : null}
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
const th = { textAlign: 'left' as const, padding: '6px', borderBottom: '2px solid var(--texto)', font: "600 13px 'Inter'", minWidth: '110px' };
const td = { padding: '6px', borderBottom: '1px solid var(--linha)', verticalAlign: 'top' as const };

// ---------------------------------------------------------------- Orçamento
const CATS_GASTO = [['passagem', 'Passagem'], ['hospedagem', 'Hospedagem'], ['alimentacao', 'Comida'], ['lazer', 'Passeios'], ['transporte', 'Transporte'], ['outros', 'Outros']] as const;
const meioDe = (a: number, b: number) => Math.round((a + b) / 2);

/** Custos (D-125, "cara de app"): um cartão com o total e o orçamento, uma lista por categoria (valor em reais e na
 *  moeda de lá), anotar gasto só quando a pessoa pede e quanto cada um paga. Faixa, câmbio e fonte ficam no Info. */
function AbaOrcamento({ v, orc, itens, pode, recarregar, moeda, cotacao }: { v: ViagemCompleta; orc: { o: ReturnType<typeof calcular>; limiteBRL: number | null; sugestoes: ReturnType<typeof sugerirAjustes> }; itens: { it: Item; l: Lugar }[]; pode: boolean; recarregar: () => void; moeda: string; cotacao: string | null }) {
  const [limite, setLimite] = useState(textoDeCentavos(v.viagem.orcamento_centavos));
  const [mudarOrc, setMudarOrc] = useState(false);
  const [anotar, setAnotar] = useState(false);
  const enviandoGasto = useRef(false);
  const [aberta, setAberta] = useState<string | null>(null);
  const [desc, setDesc] = useState('');
  const [valor, setValor] = useState('');
  const [cat, setCat] = useState('passagem');
  const { o, sugestoes } = orc;
  const ativos = v.membros.filter((m) => m.status === 'ativo');
  const limiteC = orc.limiteBRL;
  // 02/01 (fundadora): passeio sem preço não aparece nem conta como "falta"; só o que tem valor.
  const faltaAqui = textoFalta({ ...faltaNoCusto(o, v.gastos), passeiosSemPreco: 0 });
  const total = o.provavelBRL;
  const passa = Boolean(limiteC && total > limiteC);
  const maior = Math.max(1, ...o.categorias.map((c) => meioDe(c.minBRL, c.maxBRL)));
  const aplicar = async (de: string, para: string, dia: number) => {
    const it = itens.find((x) => x.l.id === de && x.it.dia === dia)?.it;
    if (it) await trocarItem(it, para);
    recarregar();
  };
  const salvarOrc = () => void atualizarViagem(v.viagem.id, { orcamento_centavos: limite ? centavosDoTexto(limite) : null }).then(() => (setMudarOrc(false), recarregar()));
  return (
    <section style={{ marginTop: '14px' }}>
      <div className="cartao-app custo-topo">
        <div className="custo-rotulo">{total ? `Custo provável${faltaAqui ? ' até agora' : ''}` : 'Nada somado ainda'}</div>
        <div className="custo-total">{reais(total)}</div>
        {total && v.viagem.viajantes > 1 ? <div className="custo-sub">{reais(o.porPessoaBRL)} por pessoa</div> : null}
        {limiteC && total ? (
          <>
            <div aria-hidden="true" className="barra-app"><span style={{ width: `${Math.min(100, Math.round((total / limiteC) * 100))}%`, background: passa ? 'var(--vermelho)' : 'var(--verde)' }} /></div>
            <div className="custo-status" style={{ color: passa ? 'var(--vermelho)' : 'var(--verde)' }}>
              {passa ? `Passa ${reais(total - limiteC)} do orçamento` : `Sobram ${reais(limiteC - total)} do orçamento`}
            </div>
          </>
        ) : null}
        {faltaAqui ? <div className="custo-falta">Falta somar: {faltaAqui}.</div> : !total ? <div className="custo-falta">Anote a passagem e a hospedagem.</div> : null}
        <div className="custo-pe">
          {pode ? <button type="button" className="r-btn custo-link" aria-expanded={mudarOrc} onClick={() => setMudarOrc(!mudarOrc)}>{limiteC ? `Orçamento ${reais(limiteC)}` : 'Definir orçamento'}</button> : limiteC ? <span>Orçamento {reais(limiteC)}</span> : <span />}
          <Info rotulo="Como calculamos">
            {total ? `Faixa de ${reais(o.minBRL)} a ${reais(o.maxBRL)}; mostramos o meio. ` : ''}
            {cotacao ? `${cotacao} ` : EURO && o.categorias.some((c) => c.linhas.some((l) => l.moeda === 'EUR' && !l.semPreco && l.max > 0)) ? `Euro a R$ ${EURO.venda.toFixed(4).replace('.', ',')} (Banco Central, PTAX de ${EURO.data.split('-').reverse().join('/')}). ` : ''}
            Só entra o que tem preço conhecido. Sem IOF nem taxas do banco (veja Como levar).
            {ativos.length > 1 ? ` Divisão igual pelos ${v.viagem.viajantes} viajantes.` : ''}
          </Info>
        </div>
        {mudarOrc ? (
          <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end', marginTop: '12px' }}>
            <CampoDinheiro rotulo="Orçamento total" valor={limite} aoMudar={setLimite} moeda={moeda} autoFocus style={{ flex: 1 }} />
            <button type="button" className="r-btn tarefa-acao" onClick={salvarOrc} style={{ height: '48px' }}>Salvar</button>
          </div>
        ) : null}
      </div>
      {!o.categorias.some((c) => c.linhas.some((l) => l.moeda === 'EUR' && !l.semPreco && l.max > 0)) || EURO ? null : <Aviso cor="var(--ambar)">Câmbio do Banco Central ainda não carregado: os valores em euro não entram no total em reais.</Aviso>}

      {passa ? (
        <div className="cartao-app" style={{ padding: '14px 16px', marginTop: '12px' }}>
          <b style={{ fontSize: '15px' }}>Para caber</b>
          {sugestoes.length ? (
            <ul className="custo-sugestoes">
              {sugestoes.map((s) => (
                <li key={s.texto}><span>{s.texto} <span style={{ color: 'var(--verde)', fontWeight: 600 }}>−{reais(s.economiaBRL)}</span></span>{pode && s.troca ? <button type="button" className="r-btn tarefa-acao" onClick={() => void aplicar(s.troca!.de, s.troca!.para, s.troca!.dia)}>Aplicar</button> : null}</li>
              ))}
            </ul>
          ) : <div style={{ fontSize: '14px', color: 'var(--texto-sec)', marginTop: '4px' }}>Menos noites, outra hospedagem ou menos passeios pagos.</div>}
        </div>
      ) : null}

      <Rotulo>Para onde vai o dinheiro</Rotulo>
      <Rosca rotuloTotal="Total" total={reais(o.categorias.reduce((x, c) => x + meioDe(c.minBRL, c.maxBRL), 0))}
        partes={o.categorias.map((c) => ({ nome: c.nome, valor: meioDe(c.minBRL, c.maxBRL), texto: reais(meioDe(c.minBRL, c.maxBRL)) }))} />
      <div className="cartao-app" style={{ padding: '0 16px', marginTop: '12px' }}>
        {o.categorias.map((c, ci) => {
          const provavel = meioDe(c.minBRL, c.maxBRL);
          const porMoeda = new Map<string, number>();
          for (const l of c.linhas) if (!l.semPreco && l.moeda !== 'BRL') porMoeda.set(l.moeda, (porMoeda.get(l.moeda) ?? 0) + meioDe(l.min, l.max));
          const original = [...porMoeda.entries()].filter(([, x]) => x > 0).map(([m, x]) => dinheiro(x, m)).join(' + ');
          const visiveis = c.linhas.map((l, i) => ({ l, i })).filter((x) => !x.l.semPreco);
          return (
            <div key={c.id} style={{ borderTop: ci ? '1px solid var(--linha)' : 0 }}>
              <button type="button" className="r-btn custo-cat" aria-expanded={aberta === c.id} onClick={() => setAberta(aberta === c.id ? null : c.id)}>
                <IconeCusto id={c.id} />
                <span className="custo-cat-nome">
                  <b>{c.nome}</b>
                  {original ? <small>{original}</small> : null}
                </span>
                <span className="custo-cat-valor">{provavel ? reais(provavel) : '—'}</span>
                <Seta aberta={aberta === c.id} />
              </button>
              {provavel ? <span aria-hidden="true" className="custo-cat-barra"><span style={{ width: `${Math.round((provavel / maior) * 100)}%` }} /></span> : null}
              {aberta === c.id ? (
                <div style={{ paddingBottom: '12px' }}>
                  {c.aviso ? <div style={{ fontSize: '13px', color: 'var(--texto-sec)', marginBottom: '6px' }}>{c.aviso}</div> : null}
                  {visiveis.map(({ l, i }, k) => (
                    <div key={i} style={{ padding: '8px 0', borderTop: k ? '1px solid var(--linha)' : 0, fontSize: '14px', lineHeight: '20px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                        <span>{l.texto}</span>
                        <b style={{ whiteSpace: 'nowrap' }}>{l.moeda === 'EUR' ? (l.min === l.max ? euros(l.min) : `${euros(l.min)}–${euros(l.max)}`) : l.min === l.max ? reais(l.min) : `${reais(l.min)}–${reais(l.max)}`}</b>
                      </div>
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center', fontSize: '13px', color: 'var(--texto-sec)' }}>
                        <Selo tipo={l.selo} /> {linkSeguro(l.url) ? <a href={linkSeguro(l.url)!} target="_blank" rel="noreferrer" style={{ color: 'var(--texto-sec)' }}>{l.fonte}</a> : l.fonte}
                      </div>
                      {c.id === 'outros' && pode ? <button type="button" className="r-btn" onClick={() => void removerGasto(v.viagem.id, v.gastos[i]!.id).then(recarregar)} style={{ color: 'var(--vermelho)', fontSize: '13px', minHeight: '36px' }}>Remover</button> : null}
                    </div>
                  ))}
                  {!visiveis.length ? <div style={{ fontSize: '14px', color: 'var(--texto-sec)' }}>Nada ainda.</div> : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {pode ? (
        anotar ? (
          <div className="cartao-app" style={{ padding: '16px', marginTop: '12px', display: 'grid', gap: '10px' }}>
            <b style={{ fontSize: '15px' }}>Anotar um gasto</b>
            <div role="group" aria-label="Categoria do gasto" className="custo-chips">
              {CATS_GASTO.map(([id, nome]) => <button key={id} type="button" className="r-btn" aria-pressed={cat === id} onClick={() => setCat(id)}>{nome}</button>)}
            </div>
            <input className="r-input" placeholder="O que foi (ex.: passagem ida e volta)" value={desc} onChange={(e) => setDesc(e.target.value.slice(0, 80))} style={campo} aria-label="Descrição" />
            <CampoDinheiro rotulo="Valor em reais" valor={valor} aoMudar={setValor} />
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" className="r-btn tarefa-acao" style={{ flex: 1, height: '48px' }} onClick={() => setAnotar(false)}>Cancelar</button>
              <span style={{ flex: 2 }}><BotaoPrincipal onClick={() => { if (!desc || !valor || enviandoGasto.current) return; enviandoGasto.current = true; void adicionarGasto(v.viagem.id, { categoria: cat, descricao: desc, valor: centavosDoTexto(valor) }).then(() => (setDesc(''), setValor(''), setAnotar(false), recarregar())).finally(() => { enviandoGasto.current = false; }); }}>Adicionar gasto</BotaoPrincipal></span>
            </div>
          </div>
        ) : (
          <div className="cartao-app lista-acoes" style={{ marginTop: '12px' }}>
            <button type="button" className="r-btn lista-acao" onClick={() => setAnotar(true)}><span>Anotar um gasto</span><Seta /></button>
          </div>
        )
      ) : null}

      {ativos.length > 1 && total ? (
        <>
          <Rotulo>Cada um paga</Rotulo>
          <div className="cartao-app" style={{ padding: '2px 16px' }}>
            {ativos.map((m, i) => (
              <div key={m.user_id} style={{ display: 'flex', alignItems: 'center', gap: '12px', minHeight: '56px', borderTop: i ? '1px solid var(--linha)' : 0 }}>
                <span aria-hidden="true" className="avatar-app">{(m.nome ?? '?').trim().charAt(0).toUpperCase()}</span>
                <span style={{ flex: 1, fontSize: '15px' }}>{m.nome}</span>
                <b style={{ font: "600 15px 'Inter'" }}>{reais(Math.round(total / v.viagem.viajantes))}</b>
              </div>
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}

// ---------------------------------------------------------------- Grupo
/** Grupo (D-161): conversa, mural e lista ao vivo, mais quem participa. Quem viaja só abre em "Pessoas". */
function GrupoDaViagem({ v, pode, recarregar }: { v: ViagemCompleta; pode: boolean; recarregar: () => void }) {
  const ativos = v.membros.filter((m) => m.status === 'ativo').length;
  const [sub, setSub] = useState<'conversa' | 'mural' | 'lista' | 'pessoas'>(ativos > 1 ? 'conversa' : 'pessoas');
  const [itens, setItens] = useConversa(v.viagem.id);
  const n = (t: string) => (itens ?? []).filter((x) => (t === 'mural' ? x.tipo === 'nota' || x.tipo === 'link' : x.tipo === 'tarefa' && !x.feita)).length;
  return (
    <section style={{ marginTop: '14px' }}>
      <Segmentos rotulo="Partes do grupo" valor={sub} aoMudar={setSub}
        opcoes={[{ id: 'conversa', nome: 'Conversa' }, { id: 'mural', nome: n('mural') ? `Mural (${n('mural')})` : 'Mural' }, { id: 'lista', nome: n('lista') ? `A fazer (${n('lista')})` : 'A fazer' }, { id: 'pessoas', nome: `Pessoas (${ativos})` }]} />
      {sub === 'conversa' ? <Conversa v={v} itens={itens} setItens={setItens} /> : null}
      {sub === 'mural' ? <Mural v={v} itens={itens} setItens={setItens} /> : null}
      {sub === 'lista' ? <ListaDoGrupo v={v} itens={itens} setItens={setItens} /> : null}
      {sub === 'pessoas' ? <AbaGrupo v={v} pode={pode} recarregar={recarregar} /> : null}
    </section>
  );
}

function AbaGrupo({ v, pode, recarregar }: { v: ViagemCompleta; pode: boolean; recarregar: () => void }) {
  const [gerandoLink, setGerandoLink] = useState(false);
  const [avisoLink, setAvisoLink] = useState<string | null>(null);
  const chamarPorLink = async () => {
    setGerandoLink(true); setAvisoLink(null);
    const link = await linkDeConvite(v.viagem.id);
    setGerandoLink(false);
    if (!link) return setAvisoLink('Não deu para gerar o link. Tente de novo.');
    const r = await compartilharConvite(v.viagem.destino, link);
    setAvisoLink(r === 'copiado' ? 'Link copiado. Cole no WhatsApp.' : r === 'ok' ? 'Link enviado. Vale 30 dias.' : null);
  };
  const navegar = useNavigate();
  const [amigos, setAmigos] = useState<Amizade[]>([]);
  const [refazendo, setRefazendo] = useState(false);
  const { preferencias } = useViajante();
  const dono = v.papel === 'dono';
  useEffect(() => {
    if (dono) void minhasAmizades().then((a) => setAmigos(a.filter((x) => x.status === 'aceita')));
  }, [dono]);
  const naViagem = new Set(v.membros.map((m) => m.user_id));
  const PAPEL = { dono: 'Organiza', editor: 'Planeja junto', leitor: 'Só acompanha' } as const;
  return (
    <section style={{ marginTop: '14px' }}>
      <Rotulo style={{ marginTop: 0 }}>Quem participa</Rotulo>
      <div className="cartao-app" style={{ padding: '2px 16px' }}>
      {v.membros.map((m, i) => {
        const respondeu = v.pessoas.find((p) => p.nome === m.nome)?.preferencias;
        return (
          <div key={m.user_id} style={{ display: 'flex', alignItems: 'center', gap: '12px', minHeight: '60px', borderTop: i ? '1px solid var(--linha)' : 0 }}>
            <span aria-hidden="true" className="avatar-app">{(m.nome ?? '?').trim().charAt(0).toUpperCase()}</span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <b>{m.nome}</b>
              <span style={{ display: 'block', fontSize: '13px', color: 'var(--texto-sec)' }}>{m.status === 'convidado' ? 'Convite enviado' : PAPEL[m.papel]}{m.status === 'ativo' ? (respondeu ? ' · jeito de viajar respondido' : ' · ainda sem jeito de viajar') : ''}</span>
            </span>
          </div>
        );
      })}
      </div>
      {dono ? (
        <>
          <Rotulo>Convidar amigos</Rotulo>
          {/* 26/12: convite por link para quem ainda não está no app (WhatsApp etc.). */}
          <BotaoPrincipal onClick={() => void chamarPorLink()} disabled={gerandoLink}>{gerandoLink ? 'Gerando link…' : 'Chamar por link'}</BotaoPrincipal>
          {avisoLink ? <p role="status" style={{ fontSize: '14px', color: avisoLink.startsWith('Não') ? 'var(--vermelho)' : 'var(--verde)', margin: '6px 0 0' }}>{avisoLink}</p> : null}
          {amigos.some((a) => !naViagem.has(a.outro.user_id)) ? <div style={{ fontSize: '14px', color: 'var(--texto-sec)', margin: '12px 0 2px' }}>Ou chame um amigo do app:</div> : null}
          {amigos.filter((a) => !naViagem.has(a.outro.user_id)).map((a) => (
            <div key={a.outro.user_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: '52px', borderBottom: '1px solid var(--linha)', gap: '6px' }}>
              <b style={{ flex: 1 }}>{a.outro.display_name}</b>
              <button type="button" className="r-btn" onClick={() => void convidar(v.viagem.id, a.outro.user_id, 'editor').then(recarregar)} style={acao}>Planejar junto</button>
              <button type="button" className="r-btn" onClick={() => void convidar(v.viagem.id, a.outro.user_id, 'leitor').then(recarregar)} style={acao}>Só ver</button>
            </div>
          ))}
          {!amigos.length ? <button type="button" className="r-btn" onClick={() => navegar('/perfil/amigos')} style={{ ...botaoTexto, display: 'block', marginTop: '8px' }}>Encontrar amigos no app</button> : null}
          <Rotulo>Quem pode ver</Rotulo>
          <Segmentos rotulo="Visibilidade" valor={v.viagem.visibilidade} aoMudar={(vis) => void atualizarViagem(v.viagem.id, { visibilidade: vis }).then(recarregar)}
            opcoes={[{ id: 'privada', nome: 'Só o grupo' }, { id: 'amigos', nome: 'Amigos' }, { id: 'publica', nome: 'Todos' }]} />
        </>
      ) : null}
      {pode ? (
        <>
          <Rotulo>Roteiro do grupo</Rotulo>
          <p style={{ fontSize: '14px', lineHeight: '20px', margin: 0 }}>Um roteiro que agrada todo mundo.</p>
          <Info rotulo="Como funciona">Gostos somam, o que alguém quer evitar fica de fora e o orçamento segue o mais apertado.</Info>
          <div style={{ marginTop: '8px' }}>
            <BotaoContorno onClick={() => { if (window.confirm('Refazer o roteiro com as preferências de todos? As mudanças manuais serão substituídas.')) { setRefazendo(true); void montarRoteiro(v.viagem, v.pessoas, preferencias).then(() => (setRefazendo(false), recarregar())); } }}>{refazendo ? 'Refazendo…' : 'Refazer roteiro para o grupo'}</BotaoContorno>
          </div>
        </>
      ) : null}
    </section>
  );
}


/** Atalhos do roteiro (28/12): o que antes eram as abas Etapas e Hospedagem, num cartão só. */
function Preparar({ j, temHospedagem, irPara }: { j: NonNullable<ReturnType<typeof montarJornada>>; temHospedagem: boolean; irPara: (aba: string) => void }) {
  const acionaveis = j.tarefas.filter((t) => !t.informativa);
  const falta = acionaveis.filter((t) => !t.feita).length;
  const quando = j.ctx.encerrada ? 'Viagem encerrada' : j.etapa === 'volta' ? 'A viagem terminou' : j.etapa === 'durante' ? 'Você está viajando' : j.diasParaIda === 1 ? 'Falta 1 dia' : `Faltam ${j.diasParaIda} dias`;
  return (
    <div className="viagem-preparar">
      <button type="button" className="r-btn" onClick={() => irPara('etapas')}>
        <span><b>{quando}</b><small>{falta ? `${falta} ${falta === 1 ? 'coisa' : 'coisas'} para preparar` : 'Tudo pronto'}</small></span>
        <span aria-hidden="true">›</span>
      </button>
      <button type="button" className="r-btn" onClick={() => irPara('hospedagem')}>
        <span><b>Onde ficar</b><small>{temHospedagem ? 'Hospedagem escolhida' : 'Hotéis perto do seu roteiro'}</small></span>
        <span aria-hidden="true">›</span>
      </button>
    </div>
  );
}

/**
 * Horário no roteiro (D-186, redesenhado em D-187 a pedido da fundadora: "não quero textos soltos").
 * - O estado fica no próprio horário da parada (coluna da esquerda): "fechado", "fecha 17h", "feriado".
 * - Só "fechado" ganha um bloco no cartão: o motivo curto (toque abre horário, fonte e nota) e a saída em um toque
 *   ("Ir no domingo, 14h": dia e hora em que abre, dentro da viagem). "Manter" é escolha consciente, gravada para
 *   todos da viagem; o aviso só volta se a parada mudar de dia ou de hora. Trocar já é o ícone do cartão.
 * - Três graus: fechado confirmado (fonte oficial), provavelmente fechado (OpenStreetMap) e não confirmado (sem dado:
 *   nunca vira fechado).
 */
const DIA_CURTO = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const artigo = (d: string) => (d === 'sábado' || d === 'domingo' ? 'no' : 'na');
const horaCurta = (m: number) => (m % 60 ? `${Math.floor(m / 60) % 24}h${String(m % 60).padStart(2, '0')}` : `${Math.floor(m / 60) % 24}h`);

/** Rótulo curto sob a hora da parada (o indicador). null = nada a dizer. */
export function marcaDoHorario(ag: ParadaAgenda, l: Lugar, ciente: boolean): { texto: string; cor: 'vermelho' | 'ambar' | 'cinza' } | null {
  const h = ag.horario;
  if (h.estado === 'fechado') return ciente ? { texto: 'fora do horário', cor: 'cinza' } : { texto: l.horarioOrigem?.tipo === 'visitacao' ? 'sem visita' : 'fechado', cor: 'vermelho' };
  if (h.estado === 'fecha_antes' && h.fecha !== undefined) return { texto: `fecha ${horaCurta(h.fecha)}`, cor: 'ambar' };
  if (h.feriadoSemRegra) return { texto: 'feriado', cor: 'ambar' };
  const hd = ag.inicio % 1440;
  if (h.estado === 'sem_dado' && (hd < 7 * 60 || hd >= 22 * 60) && l.categoria !== 'bares' && l.categoria !== 'entretenimento') return { texto: 'a confirmar', cor: 'cinza' };
  return null;
}

/** Motivo curto do conflito, com o grau de certeza. */
function motivoFechado(l: Lugar, diaSemana: number, data: string, inicio: number): string {
  const o = l.horarioOrigem;
  const nada = (faixasDoDia(l.horario, diaSemana, { data }) ?? []).length === 0;
  const dia = DIA_CURTO[diaSemana]!;
  const quando = nada ? `${artigo(dia)} ${dia}` : `às ${horaCurta(inicio)}`;
  if (o?.tipo === 'visitacao') return `Sem visita ${quando}`;
  return o?.oficial ? `Fechado ${quando}` : `Provavelmente fechado ${quando}`;
}

function AvisoHorario({ l, ag, diaSemana, data, alternativa, pode, mover, mudar, manter }: {
  l: Lugar; ag: ParadaAgenda; diaSemana: number; data: string; alternativa: { rotulo: string } | null; pode: boolean;
  mover: () => void; mudar: () => void; manter: () => void;
}) {
  const [detalhe, setDetalhe] = useState(false);
  const id = useId();
  const o = l.horarioOrigem;
  return (
    <div className="horario-conflito" role="group" aria-label="Horário">
      <button type="button" className="r-btn horario-conflito-motivo" aria-expanded={detalhe} aria-controls={id} onClick={() => setDetalhe(!detalhe)}>
        <IconeRelogio />{motivoFechado(l, diaSemana, data, ag.inicio)}
      </button>
      {detalhe ? (
        <div id={id} className="horario-conflito-detalhe">
          {l.horario ? <>{horarioLegivel(l.horario)}.</> : null}{o?.nota ? <> {o.nota}</> : null}
          <span className="horario-conflito-fonte">{o?.url ? <a href={o.url} target="_blank" rel="noreferrer">{o.fonte}</a> : o?.fonte}{o?.em ? `, ${o.em.split('-').reverse().join('/')}` : ''}</span>
        </div>
      ) : null}
      {pode ? (
        <div className="horario-conflito-acoes">
          {alternativa ? <button type="button" className="r-btn horario-conflito-ir" onClick={mover}>{alternativa.rotulo}</button>
            : <button type="button" className="r-btn horario-conflito-ir" onClick={mudar}>Mudar horário</button>}
          <button type="button" className="r-btn horario-conflito-manter" onClick={manter}>Manter</button>
        </div>
      ) : null}
    </div>
  );
}

const IconeRelogio = () => <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M12 7v5l3 2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>;
