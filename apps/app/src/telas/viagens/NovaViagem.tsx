import { useEffect, useRef, useState } from 'react';
import { Calendario, IdaVolta } from './Calendario';
import '../../styles/novaViagem.css';
import { hojeLocal } from '../../lib/datas';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { cobertura, destinoPorId, pedirCidade, rotuloDestino, type Destino } from '../../lib/lugares';
import { paisPorCodigo } from '../../lib/moedas';
import { EscolherDestino } from '../../ui/escolherDestino';
import { FotosQuePassam } from '../../ui/FotosQuePassam';
import { adicionarGasto, criarViagem, listarViagens, NOME_COMPANHIA, type Companhia, type HospedagemInformada } from '../../lib/viagens';
import { OndeVouFicar } from './OndeVouFicar';
import { apagarRascunho, guardarDepoisDaConta, guardarRascunho, lerRascunho } from '../../lib/rascunhoViagem';
import { carregarPerfil, salvarCidadeDeSaida, useSessao } from '../../conta/servico';
import { SugestoesCidade, useCampoCidade } from '../../ui/sugestoesCidade';
import type { Cidade } from '../../lib/cidades';
import { seguirRoteiro } from '../../lib/seguirRoteiro';
import { colocarNaViagem, queroIrNaCidade, tomarPendentes, verPendentes, type SalvoDaCidade } from '../../lib/mapinha';
import { SalvosNaCidade, semDiaNaViagem } from './SalvosNaCidade';
import { supabase } from '../../lib/supabase';
import { comoPeriodo, textoConflito, viagensNoMesmoPeriodo, type Periodo } from '../../lib/conflitoDatas';
import { nivelDoOrcamento, NOME_NIVEL, type Nivel } from '../../lib/nivel';
import { mesAno, preverPoupanca } from '../../lib/previsao';
import { GraficoPrevisao } from '../../ui/GraficoPrevisao';
import type { Diagnostico } from '../../lib/linhaDoTempo';
import { dinheiro, NOME_MOEDA } from '../../lib/moedas';
import { usePlano } from '../../state/plano';
import { CampoDinheiro, deUrl } from '../../ui/CampoDinheiro';
import { gastoDeQuemFoi, hospedagemDeQuemFoi, paraCampo, type HospedagemQuemFoi, type QuemFoi } from '../../lib/quemFoi';
import { buscarMeses, buscarVoos, distanciaDaUltimaBusca, linkGoogleVoos, linkOnibus, podeEscolherSozinho, sugerirMes, type MesVoo, type Voo, type Voos } from '../../lib/voos';
import { QuandoIr } from './QuandoIr';
import { ClimaDaData } from './ClimaDaData';
import { QuadroVoos } from './QuadroVoos';
import { OnibusQuemFoi } from './OnibusQuemFoi';
import { Info } from '../../ui/info';
import { lazy, Suspense } from 'react';
const Globo = lazy(() => import('../mapinha/Globo').then((m) => ({ default: m.Globo })));
import { useViajante } from '../../state/viajante';
import { Aviso, BotaoPrincipal, Rodape, Voltar } from '../../ui/pecas';
import { campo, Rotulo, Segmentos } from './comum';

const hoje = (dias = 0) => hojeLocal(dias);

/** Nova viagem: destino, datas, viajantes e orçamento. O roteiro nasce do perfil de viajante. */
export function NovaViagem() {
  const navegar = useNavigate();
  const { preferencias } = useViajante();
  useEffect(() => {
    if (faixaDaPessoa.current) return;
    const bolso = localStorage.getItem('voalar.bolso');
    const conhecida = preferencias?.orcamento ?? (bolso === 'economico' || bolso === 'intermediario' || bolso === 'conforto' ? bolso : null);
    if (conhecida) setFaixaBruta(conhecida);
  }, [preferencias]);
  const [dataIda, setDataIda] = useState(hoje(60));
  const [noites, setNoites] = useState(5);
  const [viajantes, setViajantes] = useState(1);
  const [orcamento, setOrcamento] = useState('');
  // 28/12 (fundadora): sem preço real de cada lugar, a pessoa diz só se o orçamento é baixo, médio ou alto.
  // Isso escolhe os lugares; os valores (voo, hotel, dia a dia) continuam para a conta exata no futuro.
  const [faixa, setFaixaBruta] = useState<Nivel | null>(null);
  // 01/01/2027 (integração): o orçamento já escolhido (perfil de viajante ou o "bolso" do Descobrir) vem marcado.
  // Só enquanto a pessoa não escolheu aqui nem há rascunho; ela muda com um toque.
  const faixaDaPessoa = useRef(false);
  const setFaixa = (f: Nivel | null) => { faixaDaPessoa.current = true; setFaixaBruta(f); };
  // 28/12 (fundadora): a que horas chega e sai; o 1º e o último dia do roteiro seguem esses horários.
  const [horaChegada, setHoraChegada] = useState('');
  const [horaSaida, setHoraSaida] = useState('');
  // 28/12 (fundadora): se o hotel já está definido, o endereço faz cada dia começar perto dele.
  const [hotel, setHotel] = useState<HospedagemInformada | null>(null);
  const [verValores, setVerValores] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [criando, setCriando] = useState(false);
  // Passo a passo (D-115): um assunto por tela.
  const [passo, setPasso] = useState(1);
  const [companhia, setCompanhia] = useState<Companhia | null>(null);
  const dataDaPessoa = useRef(false);
  const mesBaratoPosto = useRef(false);
  // D-118: ao trocar de passo, o conteúdo (tudo abaixo da barra) desliza para o lado em que a pessoa foi.
  const conteudoRef = useRef<HTMLDivElement>(null);
  const passoAntes = useRef(1);
  useEffect(() => {
    const dir = passo > passoAntes.current ? 'frente' : passo < passoAntes.current ? 'tras' : null;
    passoAntes.current = passo;
    if (!dir || !conteudoRef.current) return;
    for (const k of [...conteudoRef.current.children].slice(2)) {
      k.classList.remove('nv-passo', 'frente', 'tras');
      void (k as HTMLElement).offsetWidth; // reinicia a animação
      k.classList.add('nv-passo', dir);
    }
  }, [passo]); // a data veio da pessoa (digitou, link, rascunho): não trocar sozinho
  // D-112: sem a pergunta "data fechada?". Data escolhida pela sugestão = previsão; digitada pela pessoa = fechada.
  const [definida, setDefinida] = useState<'sim' | 'nao'>('nao');
  const [guardado, setGuardado] = useState('');
  const [mensal, setMensal] = useState('');
  const [diag, setDiag] = useState<Diagnostico>({});
  // Quanto custa (D-077): a pessoa pesquisa e anota as 3 partes; o app soma, põe a reserva e prevê.
  const [passagem, setPassagem] = useState('');
  const [diaria, setDiaria] = useState('');
  const [diaADia, setDiaADia] = useState('');
  const [sabeTotal, setSabeTotal] = useState(false);
  const { moedaReferencia, paisResidencia, origem } = usePlano();
  const [params] = useSearchParams();
  const [destino, setDestino] = useState<Destino | null>(null);
  const [lugaresNaBase, setLugaresNaBase] = useState<number | null>(null);
  // Datas que se cruzam com outra viagem minha: avisa (pode ser comparação de destinos), não bloqueia.
  const [minhas, setMinhas] = useState<Periodo[]>([]);
  useEffect(() => { void listarViagens().then((l) => setMinhas(l.minhas.map(comoPeriodo))); }, []);
  const conflitos = viagensNoMesmoPeriodo({ data_ida: dataIda, noites }, minhas.filter((v) => !v.registrada));
  // Rascunho (09/12): quem preencheu sem conta ou sem perfil volta e encontra tudo como deixou.
  const sessao = useSessao();
  const [recuperado, setRecuperado] = useState(false);
  useEffect(() => {
    const r = lerRascunho();
    if (!r) return;
    setDataIda(r.dataIda >= hoje() ? r.dataIda : hoje(60)); setNoites(r.noites); setViajantes(r.viajantes); setOrcamento(r.orcamento);
    setDefinida(r.definida); setGuardado(r.guardado); setMensal(r.mensal); setPassagem(r.passagem); setDiaria(r.diaria); setDiaADia(r.diaADia); setSabeTotal(r.sabeTotal); if (r.faixa) setFaixa(r.faixa); setHoraChegada(r.horaChegada ?? ''); setHoraSaida(r.horaSaida ?? ''); setCompanhia(r.companhia ?? null);
    if (r.destinoId && !params.get('d')) void destinoPorId(r.destinoId).then((d) => d && setDestino(d));
    dataDaPessoa.current = true; setRecuperado(true); setPasso(5); // D-115: volta ao resumo, onde parou
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const d = params.get('d');
    const n = Number(params.get('noites'));
    if (n >= 1 && n <= 60) setNoites(n);
    // Vindo de "Para onde dá" (D-113): a data do voo (previsão), as pessoas e o que a pessoa disse que tem.
    const ida = params.get('ida');
    if (ida && /^\d{4}-\d{2}-\d{2}$/.test(ida) && ida >= hoje()) { dataDaPessoa.current = true; setDataIda(ida); setDefinida('nao'); }
    const pess = Number(params.get('pessoas'));
    if (pess >= 1 && pess <= 10) setViajantes(pess);
    const g = params.get('g');
    if (g && /^[\d.,]+$/.test(g)) setGuardado(deUrl(g));
    // 28/12 (fundadora): a cidade só vem preenchida quando a pessoa escolheu (link de uma cidade ou rascunho dela).
    if (d) void destinoPorId(d).then(setDestino);
    // 01/01/2027: cidade e data já escolhidas (passagem vista no Descobrir, na cidade ou no "Para onde dá"): vai direto
    // ao resumo, onde cada item tem "Alterar". Antes eram 3 etapas repetindo o que a pessoa já tinha escolhido.
    if (d && ida && ida >= hoje() && !lerRascunho()) setPasso(5);
  }, [params]);
  useEffect(() => {
    setLugaresNaBase(null);
    if (destino) void cobertura(destino.id).then((c) => setLugaresNaBase(c.reduce((s, x) => s + x.quantidade, 0)));
  }, [destino]);
  // Quanto gasta quem foi (D-105): só aparece com 5+ pessoas; em reais, que é a moeda do agregado.
  const [quemFoi, setQuemFoi] = useState<QuemFoi | null>(null);
  useEffect(() => { setQuemFoi(null); if (destino) void gastoDeQuemFoi(destino.id).then(setQuemFoi); }, [destino]);
  const [hospQuemFoi, setHospQuemFoi] = useState<HospedagemQuemFoi | null>(null);
  useEffect(() => { setHospQuemFoi(null); if (destino) void hospedagemDeQuemFoi(destino.id).then(setHospQuemFoi); }, [destino]);
  // Passagem (D-106): menor ida e volta visto nos últimos dias, saindo do aeroporto de quem viaja.
  const [voo, setVoo] = useState<Voos | null>(null);
  // De onde sai: do aparelho; senão, do perfil; senão, pergunta aqui mesmo (só 1 campo).
  const [saida, setSaida] = useState<Cidade | null>(origem);
  const [perguntarSaida, setPerguntarSaida] = useState(false);
  useEffect(() => {
    if (saida) return;
    if (!sessao) { setPerguntarSaida(true); return; }
    void carregarPerfil().then((pf) => { if (pf?.origem) { setSaida(pf.origem); usePlano.setState({ origem: pf.origem }); } else setPerguntarSaida(true); });
  }, [sessao]); // eslint-disable-line react-hooks/exhaustive-deps
  const campoSaida = useCampoCidade('', null);
  const [trocarSaida, setTrocarSaida] = useState(false);
  useEffect(() => { if (campoSaida.escolhida) { setSaida(campoSaida.escolhida); setTrocarSaida(false); void salvarCidadeDeSaida(campoSaida.escolhida); } }, [campoSaida.escolhida]);
  // "sai" (D-113): quem escolheu um voo saindo do aeroporto grande mais perto (ex.: Aracaju → Salvador).
  const sai = params.get('sai');
  const aeroporto = sai && /^[A-Z]{3}$/.test(sai) ? sai : saida?.aeroportos?.[0]?.iata;
  // A pessoa vê na hora que estamos buscando (26/12: "não aparece de imediato as passagens").
  const [buscandoVoo, setBuscandoVoo] = useState(false);
  const [kmViagem, setKmViagem] = useState<number | null>(null);
  useEffect(() => {
    setVoo(null);
    if (!destino || !aeroporto || !dataIda) { setBuscandoVoo(false); return; }
    setBuscandoVoo(true);
    // Resposta de uma busca antiga (data trocada no meio) não pode sobrescrever a atual.
    let valida = true;
    const t = setTimeout(() => void buscarVoos(aeroporto, destino, dataIda, noites, viajantes).then((v) => { if (valida) { setVoo(v); setKmViagem(distanciaDaUltimaBusca()); setBuscandoVoo(false); } }), 250);
    return () => { valida = false; clearTimeout(t); };
  }, [destino, aeroporto, dataIda, noites, viajantes]);
  // Quando dá para ir (D-112): a passagem mais barata de cada mês, para cruzar com o dinheiro da pessoa.
  const [meses, setMeses] = useState<MesVoo[] | null>(null);
  useEffect(() => {
    setMeses(null);
    if (!destino || !aeroporto) return;
    let valida = true;
    const t = setTimeout(() => void buscarMeses(aeroporto, destino, hoje(), noites, viajantes).then((m) => { if (valida) setMeses(m); }), 400);
    return () => { valida = false; clearTimeout(t); };
  }, [destino, aeroporto, noites, viajantes]);
  // D-121: a data só é sugerida depois que a pessoa diz quanto tem: o primeiro mês em que a viagem cabe no bolso.
  // Sem dinheiro informado, o app não escolhe nada sozinho.
  // 26/12 (fundadora): sem dinheiro informado, a data começa no mês de passagem mais barata (antes ficava uma data
  // qualquer, às vezes no mês mais caro). Ela pode trocar tocando em outro mês.
  useEffect(() => {
    if (passo !== 3 || dataDaPessoa.current || !meses || sabeTotal) return;
    if (!num(guardado) && !num(mensal)) {
      // Só uma vez; não trava a sugestão por dinheiro, se ela informar depois.
      if (mesBaratoPosto.current) return;
      const barato = meses.flatMap((m) => (m.voo ? [m.voo] : [])).sort((x, y) => x.preco - y.preco)[0];
      mesBaratoPosto.current = true;
      // Voo com as noites da viagem (±1): usa o voo. Senão, só leva a data para esse dia e mantém as noites dela.
      if (barato && podeEscolherSozinho(barato, noites)) escolherVoo(barato);
      else if (barato) setDataIda(barato.ida);
      return;
    }
    const s = sugerirMes({ meses, hoje: hoje(), guardado: num(guardado), mensal: num(mensal), pessoas: viajantes, outros: custoHosp + custoDia });
    dataDaPessoa.current = true;
    // Só escolhe sozinho se o voo tem as noites da viagem (±1). Voo mais curto ou mais longo fica no botão "Ir em",
    // para a pessoa decidir: o app não encurta a viagem sem ela pedir.
    if (s?.voo && podeEscolherSozinho(s.voo, noites)) escolherVoo(s.voo);
  }, [meses, passo]); // eslint-disable-line react-hooks/exhaustive-deps
  const escolherVoo = (v: Voo) => {
    setDataIda(v.ida);
    setNoites(Math.round((Date.parse(v.volta) - Date.parse(v.ida)) / 86_400_000));
    setDefinida('nao');
  };
  // O voo do dia entra sozinho na conta (D-111): a pessoa não precisa pesquisar. Só se o campo estiver vazio ou
  // ainda com o valor que nós mesmos pusemos; o que ela digitou nunca é trocado.
  const passagemAuto = useRef('');
  useEffect(() => {
    if (passagem && passagem !== passagemAuto.current) return;
    const novo = voo?.exato && moedaReferencia === 'BRL' ? paraCampo(voo.exato.preco) : '';
    if (!novo && !voo && passagem) return; // ainda buscando: não apaga enquanto carrega
    passagemAuto.current = novo;
    if (novo !== passagem) setPassagem(novo);
  }, [voo]); // eslint-disable-line react-hooks/exhaustive-deps
  const paisDestino = destino ? paisPorCodigo(destino.pais) : null;
  const intl = (paisDestino?.codigo ?? paisResidencia) !== paisResidencia;
  
  const num = (t: string) => (t ? Math.round(Number(t.replace(/\./g, '').replace(',', '.')) * 100) : 0);
  const custoPassagem = num(passagem) * viajantes;
  const custoHosp = num(diaria) * noites;
  const custoDia = num(diaADia) * viajantes * (noites + 1);
  const custo = sabeTotal ? num(orcamento) : custoPassagem + custoHosp + custoDia;
  const nivelOrc = nivelDoOrcamento(custo, viajantes, noites, moedaReferencia, intl);
  // 26/12: sem hospedagem ou dia a dia, o total é só parte da viagem. Não dá para chamar de "para viajar com
  // tranquilidade" nem dizer quanto guardar por mês: quem é novo leria como o preço da viagem inteira.
  const faltaSomar = sabeTotal ? [] : [!custoPassagem && 'passagem', !custoHosp && 'hospedagem', !custoDia && 'dia a dia'].filter(Boolean) as string[];
  // O orçamento que veio marcado sozinho (perfil ou bolso) cede ao valor que a pessoa digitou aqui (D-030: o nível segue
  // o valor). O que ela marcou nesta tela continua valendo acima do valor.
  const faixaEf = !faixaDaPessoa.current && nivelOrc && !faltaSomar.length ? null : faixa;
  const metaPrev = Math.round(custo * 1.1); // + 10% de reserva para imprevistos (igual à meta da viagem)
  const prev = custo && !faltaSomar.length ? preverPoupanca({ hoje: hoje(), dataIda, meta: metaPrev, guardado: num(guardado), mensal: num(mensal) }) : null;
  const f0 = (c: number) => dinheiro(c, moedaReferencia, 0);
  // Sai da mesma cidade do destino (26/12: a fundadora em Salvador criando viagem para Salvador): avisa e deixa trocar.
  const semAcento = (t?: string | null) => (t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const mesmaCidade = Boolean(destino && saida && !sai && !voo && semAcento(saida.nome) === semAcento(destino.nome));
  const voltaVoo = new Date(Date.parse(`${dataIda}T12:00:00Z`) + noites * 864e5).toISOString().slice(0, 10);
  const buscaVoo = destino ? linkGoogleVoos(saida?.nome ?? aeroporto, destino.nome, { ida: dataIda, volta: voltaVoo }) : '';
  // D-121: a busca de hotéis já abre com as datas e as pessoas da viagem (o Booking aceita isso no endereço).
  const saidaHotel = new Date(Date.parse(`${dataIda}T12:00:00Z`) + noites * 864e5).toISOString().slice(0, 10);
  const buscaHotel = destino ? `https://www.booking.com/searchresults.pt-br.html?${new URLSearchParams({ ss: destino.nome, checkin: dataIda, checkout: saidaHotel, group_adults: String(viajantes), no_rooms: '1', group_children: '0' })}` : '';

  const criar = async () => {
    if (!destino) return setErro('Escolha o destino.');
    if (dataIda < hoje()) return setErro('Escolha uma data a partir de hoje.');
    const fechada = conflitos.find((c) => c.data_definida !== false);
    if (definida === 'sim' && fechada && !window.confirm(`Você já tem ${textoConflito(fechada)} com data fechada nesses dias. Criar mesmo assim?`)) return;
    const rascunho = () => guardarRascunho({ destinoId: destino.id, dataIda, noites, viajantes, orcamento, definida, guardado, mensal, passagem, diaria, diaADia, sabeTotal, faixa: faixaDaPessoa.current ? faixa : null, horaChegada, horaSaida, companhia });
    // Sem conta: guarda o que foi preenchido e volta aqui depois de criar a conta (antes dava erro de internet e perdia tudo).
    if (!sessao) { rascunho(); guardarDepoisDaConta(`/viagens/nova?d=${destino.id}`); return navegar('/conta/criar'); }
    if (!preferencias) { rascunho(); return navegar('/perfil-viajante'); }
    setCriando(true);
    const valor = custo || num(orcamento);
    const id = await criarViagem({
      destino: destino.nome, destinoId: destino.id, dataIda, noites, viajantes, orcamento: valor || null, dataDefinida: definida === 'sim', moedaDestino: paisDestino?.moeda ?? null,
      guardado: num(guardado), capacidadeMensal: mensal ? num(mensal) : null, diagnostico: diag, moedaPlanejamento: moedaReferencia, nivel: faixaEf, horaChegada, horaSaida, hotel, companhia,
    }, preferencias);
    setCriando(false);
    if (!id) return setErro('Não conseguimos criar a viagem. Confira a internet e tente de novo.');
    apagarRascunho();
    // Os salvos desta cidade já foram buscados para o resumo; entram só os que a pessoa deixou marcados.
    const salvosDaLista = buscaSalvos.current ?? Promise.resolve([] as SalvoDaCidade[]);
    // As partes informadas entram no custo da viagem (selo "informado por você").
    if (!sabeTotal) {
      // 31/12: os três ao mesmo tempo (em fila somavam ~1,6 s em "Criar viagem").
      await Promise.all([
        custoPassagem ? adicionarGasto(id, { categoria: 'passagem', descricao: `Passagem ida e volta (${viajantes} ${viajantes === 1 ? 'pessoa' : 'pessoas'})`, valor: custoPassagem }) : null,
        custoHosp ? adicionarGasto(id, { categoria: 'hospedagem', descricao: `Hospedagem (${noites} ${noites === 1 ? 'noite' : 'noites'})`, valor: custoHosp }) : null,
        custoDia ? adicionarGasto(id, { categoria: 'alimentacao', descricao: `Comida, passeios e transporte (${noites + 1} dias)`, valor: custoDia }) : null,
      ]);
    }
    if (!lugaresNaBase) void pedirCidade(destino.id);
    // "Seguir este roteiro": troca o roteiro automático pelos lugares do roteiro que a pessoa viu.
    const origem = params.get('roteiro');
    if (origem && await seguirRoteiro(origem, id)) return navegar(`/viagem/${id}?aba=roteiro`, { replace: true });
    // D-155: o que a pessoa tocou no mapinha entra no roteiro; 31/12: os "Quero ir" desta cidade também.
    // 01/01/2027: os dois aparecem no resumo ("Salvos em ...") e entram só os marcados. Passeio sem lugar na base
    // (place_id vazio) entra sempre; lugar repetido entra uma vez só (e colocarNaViagem não repete o que já está lá).
    const pendentes = tomarPendentes(destino.id);
    const vistos = new Set<string>();
    const paraLevar = [...pendentes.filter((l) => !l.place_id), ...(await salvosDaLista)]
      .filter((l) => (!l.place_id ? true : !levaSalvo(l.place_id) || vistos.has(l.place_id) ? false : (vistos.add(l.place_id), true)));
    // D-187: o que não abre em nenhum dia da viagem não entra; fica em "Seus salvos" na aba Roteiro, com o motivo.
    if (paraLevar.length) { const r = await colocarNaViagem(id, noites, paraLevar, { mesmoAssim }).catch(() => null); if (r && (r.postos || r.semEncaixe.length)) return navegar(`/viagem/${id}?aba=roteiro`, { replace: true }); }
    navegar(`/viagem/${id}`, { replace: true });
  };

  const Passo = ({ valor, menor, maior, aoMudar, rotulo }: { valor: number; menor: number; maior: number; aoMudar: (n: number) => void; rotulo: string }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginTop: '6px' }}>
      <button type="button" className="r-btn" aria-label={`Menos ${rotulo}`} onClick={() => aoMudar(Math.max(menor, valor - 1))} style={passoBtn}>−</button>
      <output aria-live="polite" style={{ font: "600 24px 'Inter'", minWidth: '36px', textAlign: 'center' }}>{valor}</output>
      <button type="button" className="r-btn" aria-label={`Mais ${rotulo}`} onClick={() => aoMudar(Math.min(maior, valor + 1))} style={passoBtn}>+</button>
    </div>
  );

  const PASSOS = ['Para onde', 'Orçamento', 'Quando', 'Hotel e dia a dia', 'Sua viagem'] as const;
  // 28/12 (fundadora: lançar logo, menos telas): hotel e dia a dia saem do caminho; abrem pelo resumo ("Anotar").
  const VISIVEIS = ['Para onde', 'Orçamento', 'Quando', 'Sua viagem'] as const;
  const naBarra = passo <= 3 ? passo : 4;
  // 01/01/2027: "Alterar" no resumo leva à etapa e o "Continuar" volta ao resumo (antes passava pelas etapas seguintes).
  // Noites e pessoas (etapa 1) mudam a passagem: passa pela data (etapa 3) antes de voltar.
  const doResumo = useRef(false);
  // 01/01/2027: lugares salvos nesta cidade ("Quero ir" e o "+" da cidade) aparecem no resumo; a pessoa tira o que
  // não quer e só os marcados entram no roteiro ao criar (antes entravam todos, sem ela ver).
  const [salvosCidade, setSalvosCidade] = useState<SalvoDaCidade[]>([]);
  const [foraDosSalvos, setForaDosSalvos] = useState<Set<string>>(new Set());
  // D-187: quem não abre nos dias escolhidos começa desmarcado; marcar é escolha consciente (entra mesmo assim).
  const [mesmoAssim, setMesmoAssim] = useState<Set<string>>(new Set());
  const semDia = semDiaNaViagem(salvosCidade, dataIda, noites, destino?.id);
  const levaSalvo = (pid: string) => (semDia.has(pid) ? mesmoAssim.has(pid) : !foraDosSalvos.has(pid));
  const buscaSalvos = useRef<Promise<SalvoDaCidade[]> | null>(null);
  useEffect(() => {
    if (!destino) { setSalvosCidade([]); buscaSalvos.current = null; return; }
    let vivo = true;
    const id = destino.id;
    const p = queroIrNaCidade(id).catch(() => [] as SalvoDaCidade[]).then(async (salvos): Promise<SalvoDaCidade[]> => {
      const vistos = new Set<string>();
      const junto: SalvoDaCidade[] = [...verPendentes(id).flatMap((l) => (l.place_id ? [{ place_id: l.place_id, nome: l.nome, foto: null }] : [])), ...salvos]
        .filter((l) => !vistos.has(l.place_id) && (vistos.add(l.place_id), true));
      // Do "+" sem foto: usa a foto do salvo quando é o mesmo lugar.
      const comFoto = junto.map((l) => (l.foto ? l : { ...l, foto: salvos.find((x) => x.place_id === l.place_id)?.foto ?? null }));
      // D-187: o horário de todos (os do "+" não vêm com ele), para avisar quem não abre nos dias escolhidos.
      const faltaHorario = comFoto.filter((l) => l.horario === undefined).map((l) => l.place_id);
      if (!faltaHorario.length) return comFoto;
      const { data } = await supabase.from('lugares').select('id, horario').in('id', faltaHorario);
      const h = new Map(((data ?? []) as { id: string; horario: string | null }[]).map((x) => [x.id, x.horario]));
      return comFoto.map((l) => (l.horario === undefined ? { ...l, horario: h.get(l.place_id) ?? null } : l));
    });
    buscaSalvos.current = p;
    void p.then((l) => { if (vivo) setSalvosCidade(l); });
    return () => { vivo = false; };
  }, [destino]);
  const alternarSalvoDaViagem = (pid: string) => (semDia.has(pid) ? setMesmoAssim : setForaDosSalvos)((x) => { const n = new Set(x); if (n.has(pid)) n.delete(pid); else n.add(pid); return n; });
  const alterarDoResumo = (n: number) => { doResumo.current = true; setErro(null); setPasso(n); window.scrollTo({ top: 0 }); };
  const continuar = () => {
    if (passo === 1 && !destino) return setErro('Escolha o destino.');
    setErro(null);
    if (doResumo.current) { const prox = passo === 1 ? 3 : 5; if (prox === 5) doResumo.current = false; setPasso(prox); window.scrollTo({ top: 0 }); return; }
    setPasso(passo >= 3 ? 5 : passo + 1); window.scrollTo({ top: 0 });
  };
  const voltarPasso = () => {
    setErro(null);
    if (doResumo.current && passo !== 5) { doResumo.current = false; setPasso(5); window.scrollTo({ top: 0 }); return; }
    setPasso(passo === 5 ? 3 : passo === 4 ? 5 : passo - 1); window.scrollTo({ top: 0 });
  };
  return (
    <main className="tela" data-tela="nova-viagem" data-real="nova-viagem">
      <div ref={conteudoRef} style={{ padding: 'calc(20px + env(safe-area-inset-top)) 20px 0' }}>
        {passo > 1 ? <Voltar rotulo={passo === 4 ? 'Sua viagem' : VISIVEIS[naBarra - 2]} aoTocar={voltarPasso} /> : <Voltar para="/viagens" />}
        <div className="nv-passos" role="progressbar" aria-label="Passos da viagem" aria-valuemin={1} aria-valuemax={PASSOS.length} aria-valuenow={passo} aria-valuetext={`Passo ${naBarra} de ${VISIVEIS.length}: ${PASSOS[passo - 1]}`}>
          {VISIVEIS.map((n, i) => <span key={n} className={i < naBarra ? 'feito' : ''} />)}
        </div>
        <h1 style={{ margin: '14px 0 0', font: "600 26px/31px 'Inter'", letterSpacing: '-0.02em' }}>
          {passo === 1 ? 'Para onde você vai?' : passo === 2 ? 'Qual o seu orçamento?' : passo === 3 ? 'Quando e qual passagem?' : passo === 4 ? 'Hotel e dia a dia' : 'Sua viagem'}
        </h1>
        {passo === 1 && params.get('roteiro') ? <p style={{ margin: '6px 0 0', fontSize: '15px', lineHeight: '21px' }}>Sua viagem já nasce com os mesmos lugares, dia a dia.</p> : null}
        {recuperado ? <p role="status" style={{ margin: '6px 0 0', fontSize: '15px', lineHeight: '21px', color: 'var(--texto-sec)' }}>Guardamos o que você tinha preenchido.</p> : null}

        {passo === 1 ? (
          <>
        <Rotulo>Destino</Rotulo>
        {destino ? null : <EscolherDestino aoEscolher={setDestino} placeholder="Busque uma cidade" />}
        {/* 28/12 (fundadora): o planeta girando; ao escolher a cidade, ele voa até ela. Tocar numa foto também escolhe. */}
        <Suspense fallback={null}>
          <Globo baixo foco={destino ? { lat: destino.lat, lon: destino.lon, nome: destino.nome, id: destino.id } : null}
            aoEscolher={(id) => void destinoPorId(id).then((d) => d && setDestino(d))}
            sobre={destino ? (
              <div className="nv-globo-cidade">
                <b>{rotuloDestino(destino)}</b>
                <button type="button" className="r-btn" onClick={() => setDestino(null)} aria-label="Trocar destino">Trocar</button>
              </div>
            ) : null} />
        </Suspense>
        {destino && lugaresNaBase !== null ? (
          <div style={{ fontSize: '14px', lineHeight: '20px', color: lugaresNaBase ? 'var(--texto-sec)' : 'var(--ambar)', marginTop: '6px' }}>
            {lugaresNaBase ? `${lugaresNaBase.toLocaleString('pt-BR')} lugares para o seu roteiro.` : 'Ainda sem lugares aqui: o roteiro começa vazio e pedimos a coleta.'}
          </div>
        ) : null}
        {paisDestino && intl ? <div style={{ fontSize: '14px', color: 'var(--texto-sec)' }}>Moeda de lá: {NOME_MOEDA[paisDestino.moeda] ?? paisDestino.moeda}</div> : null}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <div><Rotulo>Noites</Rotulo><Passo valor={noites} menor={1} maior={14} aoMudar={setNoites} rotulo="uma noite" /></div>
          <div><Rotulo>Pessoas</Rotulo><Passo valor={viajantes} menor={1} maior={10} aoMudar={setViajantes} rotulo="uma pessoa" /></div>
        </div>
        {/* 28/12 (como no Roameo): com quem vai muda o roteiro desta viagem. */}
        <div>
          <Rotulo>Com quem você vai?</Rotulo>
          <div className="nv-companhia" role="radiogroup" aria-label="Com quem você vai">
            {(Object.keys(NOME_COMPANHIA) as Companhia[]).map((c) => (
              <button key={c} type="button" role="radio" aria-checked={companhia === c} className={`r-btn nv-chip${companhia === c ? ' ativo' : ''}`}
                onClick={() => { const novo = companhia === c ? null : c; setCompanhia(novo); if (novo === 'sozinho') setViajantes(1); else if (novo === 'casal') setViajantes(2); else if (novo && viajantes < 2 && novo !== 'trabalho') setViajantes(3); }}>
                {NOME_COMPANHIA[c]}
              </button>
            ))}
          </div>
        </div>
        {destino && ((perguntarSaida && !saida) || trocarSaida) ? (
          <div>
            <Rotulo><label htmlFor="saida">De onde você sai?</label></Rotulo>
            <input id="saida" className="r-input" placeholder="Sua cidade" value={campoSaida.texto}
              onChange={(e) => campoSaida.digitar(e.target.value)} onFocus={campoSaida.focar} {...campoSaida.atributos} aria-expanded={campoSaida.sugestoes.length > 0} style={campo} />
            <SugestoesCidade campo={campoSaida} />
          </div>
        ) : destino && saida ? (
          <p className="nv-saida">Saindo de {sai && /^[A-Z]{3}$/.test(sai) ? sai : saida.nome}
            <button type="button" className="r-btn" onClick={() => { setTrocarSaida(true); campoSaida.digitar(''); }} aria-label="Trocar cidade de saída">Trocar</button>
          </p>
        ) : null}
          </>
        ) : null}

        {passo === 2 ? (
          <>
            <p style={ajuda}>Assim escolhemos os lugares certos para você.</p>
            <div role="radiogroup" aria-label="Orçamento" className="nv-faixas">
              {FAIXAS.map((f) => (
                <button key={f.id} type="button" role="radio" aria-checked={faixa === f.id} className={`r-btn nv-faixa${faixa === f.id ? ' ativo' : ''}`} onClick={() => setFaixa(faixa === f.id ? null : f.id)}>
                  <span className="nv-faixa-moedas" aria-hidden="true">{f.moedas}</span>
                  <span className="nv-faixa-t"><b>{f.nome}</b><small>{f.texto}</small></span>
                  {faixa === f.id ? <span className="nv-faixa-check" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg></span> : null}
                </button>
              ))}
            </div>
            {!verValores && !num(guardado) && !num(mensal) ? (
              <button type="button" className="r-btn" onClick={() => setVerValores(true)} style={linkBtn}>Quer ver quando dá para ir? Anote quanto tem</button>
            ) : (
              <>
            <p style={{ ...ajuda, marginTop: '16px' }}>Com isso, mostramos quando dá para ir. Pode pular.</p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <div>
            <Rotulo><label htmlFor="guardado">Já guardei{moedaReferencia !== 'BRL' ? ` (${moedaReferencia})` : ''}</label></Rotulo>
            <CampoDinheiro id="guardado" valor={guardado} aoMudar={setGuardado} moeda={moedaReferencia} />
          </div>
          <div>
            <Rotulo><label htmlFor="mensal">Guardo por mês{moedaReferencia !== 'BRL' ? ` (${moedaReferencia})` : ''}</label></Rotulo>
            <CampoDinheiro id="mensal" valor={mensal} aoMudar={setMensal} moeda={moedaReferencia} />
          </div>
        </div>
              </>
            )}
          </>
        ) : null}

        {passo === 3 ? (
          <>
            {destino ? <p style={ajuda}>{rotuloDestino(destino)} · {noites} {noites === 1 ? 'noite' : 'noites'} · {viajantes} {viajantes === 1 ? 'pessoa' : 'pessoas'}</p> : null}
        {destino ? (
          <div className="cal-capa">
            <FotosQuePassam destinoId={destino.id} nome={destino.nome} />
            <span aria-hidden="true" className="cal-capa-sombra" />
            <b>{destino.nome}</b>
          </div>
        ) : null}
        <IdaVolta ida={dataIda} noites={noites} />
        <Calendario ida={dataIda} noites={noites} min={hoje()} aoEscolher={(d) => { dataDaPessoa.current = true; setDataIda(d); setDefinida('sim'); }} />
        <div className="cal-digitar">
          <label htmlFor="ida">Data de ida</label>
          <input id="ida" type="date" className="r-input" value={dataIda} min={hoje()} onChange={(e) => { dataDaPessoa.current = true; setDataIda(e.target.value); setDefinida('sim'); }} />
        </div>
        <div className="nv-horas">
          <label>Chega às<input type="time" className="r-input" value={horaChegada} onChange={(e) => setHoraChegada(e.target.value)} aria-label="Hora que chega na cidade" /></label>
          <label>Vai embora às<input type="time" className="r-input" value={horaSaida} onChange={(e) => setHoraSaida(e.target.value)} aria-label="Hora que sai da cidade" /></label>
        </div>
        <p className="nv-horas-ajuda">O primeiro e o último dia seguem esses horários.</p>
        {destino ? <HotelDefinido destino={destino} hotel={hotel} aoMudar={setHotel} /> : null}
        {conflitos.length ? (
          <div role="status" style={{ marginTop: '10px', padding: '10px 12px', borderRadius: '12px', background: 'var(--cartao-2)' }}>
            <b style={{ display: 'block', fontSize: '14px' }}>{(() => { const nomes = [...new Set(conflitos.map(textoConflito))]; return nomes.length > 2 ? `Você já tem ${nomes.length} viagens nesses dias.` : `Você já tem ${nomes.join(' e ')} nesses dias.`; })()}</b>
            <span style={{ fontSize: '13px', color: 'var(--texto-sec)' }}>Se estiver comparando, pode criar.</span>
          </div>
        ) : null}
        {destino ? <ClimaDaData destino={destino} dataIda={dataIda} noites={noites} /> : null}
        {meses && moedaReferencia === 'BRL' ? (
          <QuandoIr noites={noites} meses={meses} hoje={hoje()} guardado={num(guardado)} mensal={num(mensal)} pessoas={viajantes} outros={custoHosp + custoDia} dataIda={dataIda} escolher={escolherVoo} soMeses={!num(guardado) && !num(mensal)} />
        ) : null}
            {!sabeTotal ? (
              <>
            {voo && moedaReferencia === 'BRL' ? <Rotulo>Passagem ida e volta</Rotulo> : null}
            {!voo && buscandoVoo && !mesmaCidade && moedaReferencia === 'BRL' ? <div className="voos voos-buscando" role="status">Buscando passagens…</div> : null}
            {mesmaCidade ? (
              <div className="voos voos-mesma" role="status">
                <b>Você sai de {saida?.nome}, o mesmo destino.</b>
                <span>Sem passagem para mostrar.</span>
                <button type="button" className="r-btn tarefa-acao" onClick={() => { setTrocarSaida(true); setPasso(1); window.scrollTo({ top: 0 }); }}>Trocar cidade de saída</button>
              </div>
            ) : !voo && !buscandoVoo && aeroporto && dataIda && kmViagem !== null && kmViagem <= 700 && saida && destino ? (
              <div className="voos voos-mesma" role="status">
                <b>{saida.nome} a {destino.nome}: {kmViagem} km em linha reta.</b>
                <span>Não vimos voo nesse trecho. Por terra costuma sair mais barato.</span>
                <a className="r-btn tarefa-acao" href={linkOnibus(saida.nome, destino.nome, dataIda)} target="_blank" rel="noopener noreferrer">Ver ônibus</a>
                <OnibusQuemFoi de={saida.nome} para={destino.nome} logado={Boolean(sessao)} usar={(c) => setPassagem(paraCampo(c))} />
              </div>
            ) : !voo && !buscandoVoo && aeroporto && dataIda && moedaReferencia === 'BRL' ? <p className="voos-vazio" role="status">Sem passagem vista para esse dia. Veja o preço de hoje no botão.</p> : null}
            {voo && moedaReferencia === 'BRL' ? <QuadroVoos noites={noites} semDoMes={!!meses?.some((m) => m.voo)} doMes={meses?.find((m) => m.voo && m.voo.ida.slice(0, 7) === dataIda.slice(0, 7))?.voo ?? null} voos={voo} passagem={num(passagem)} usar={(v) => { setPassagem(paraCampo(v.preco)); if (v.ida !== dataIda || Math.round((Date.parse(v.volta) - Date.parse(v.ida)) / 86_400_000) !== noites) escolherVoo(v); }} pessoas={viajantes} /> : null}
            {/* Com voos vistos, o campo é só para quem já achou outro preço; sem eles, o botão abre a busca do Google. */}
            <Parte id="passagem" rotulo={voo && (voo.exato || voo.opcoes.length) ? 'Achou mais barato? Digite o valor por pessoa' : voo ? 'Ou digite o valor por pessoa' : kmViagem !== null && kmViagem <= 700 ? 'Ida e volta por terra ou avião, por pessoa' : 'Passagem ida e volta, por pessoa'} valor={passagem} aoMudar={setPassagem}
              link={voo && (voo.exato || voo.opcoes.length) ? undefined : buscaVoo} textoLink="Preço de hoje" moeda={moedaReferencia} dica="Valor da passagem" />
                <button type="button" className="r-btn" onClick={() => { setSabeTotal(true); setPasso(5); }} style={linkBtn}>Já sei o valor total da viagem</button>
              </>
            ) : null}
          </>
        ) : null}

        {passo === 4 ? (
          <>
            <p style={ajuda}>Pode pular e anotar depois.</p>
            <Parte id="diaria" rotulo="Valor da noite, o quarto todo" valor={diaria} aoMudar={setDiaria} link={buscaHotel} textoLink="Pesquisar hotéis" moeda={moedaReferencia} dica="Valor da noite" />
            {hospQuemFoi && destino && moedaReferencia === 'BRL' ? (
              <div className="quem-foi">
                <span>Quem foi a {destino.nome} pagou de <b>{dinheiro(hospQuemFoi.faixaMin, 'BRL', 0)} a {dinheiro(hospQuemFoi.faixaMax, 'BRL', 0)}</b> por noite.</span>
                {num(diaria) !== hospQuemFoi.porNoite ? <button type="button" className="r-btn" onClick={() => setDiaria(paraCampo(hospQuemFoi.porNoite))}>Usar</button> : null}
                <Info rotulo="Como calculamos">
                  {hospQuemFoi.pessoas} viajantes do Voalar, últimos 12 meses, o quarto todo. Sem nomes. "Usar" põe o valor do meio: {dinheiro(hospQuemFoi.porNoite, 'BRL', 0)}.
                </Info>
              </div>
            ) : null}
            <div style={{ height: '8px' }} />
            <Parte id="diaadia" rotulo="Comida, passeios e transporte por dia, por pessoa" valor={diaADia} aoMudar={setDiaADia} moeda={moedaReferencia} dica="Valor por dia" />
            {quemFoi && destino && moedaReferencia === 'BRL' ? (
              <div className="quem-foi">
                <span>Quem foi a {destino.nome} gastou de <b>{dinheiro(quemFoi.faixaMin, 'BRL', 0)} a {dinheiro(quemFoi.faixaMax, 'BRL', 0)}</b> por dia.</span>
                {num(diaADia) !== quemFoi.porDia ? <button type="button" className="r-btn" onClick={() => setDiaADia(paraCampo(quemFoi.porDia))}>Usar</button> : null}
                <Info rotulo="Como calculamos">
                  {quemFoi.pessoas} viajantes do Voalar, últimos 12 meses. Sem nomes. "Usar" põe o valor do meio: {dinheiro(quemFoi.porDia, 'BRL', 0)}.
                </Info>
              </div>
            ) : null}
          </>
        ) : null}

        {passo === 5 ? (
          <>
            {destino ? (
              <div className="nv-resumo">
                {/* 28/12 (navegação): a foto da cidade no topo; só o que já foi escolhido; valores num link opcional. */}
                <div className="cal-capa nv-resumo-capa">
                  <FotosQuePassam destinoId={destino.id} nome={destino.nome} />
                  <span aria-hidden="true" className="cal-capa-sombra" />
                  <b>{destino.nome}</b>
                </div>
                <div className="nv-resumo-topo">
                  <b>{rotuloDestino(destino)}</b>
                </div>
                <div className="nv-resumo-linha">
                  <span>Quando</span>
                  <b>{dataIda.split('-').reverse().slice(0, 2).join('/')} · {noites} {noites === 1 ? 'noite' : 'noites'}</b>
                  <button type="button" className="r-btn" onClick={() => alterarDoResumo(3)} aria-label="Alterar a data">Alterar</button>
                </div>
                <div className="nv-resumo-linha">
                  <span>Quem vai</span>
                  <b>{companhia ? `${NOME_COMPANHIA[companhia]} · ` : ''}{viajantes} {viajantes === 1 ? 'pessoa' : 'pessoas'}</b>
                  <button type="button" className="r-btn" onClick={() => alterarDoResumo(1)} aria-label="Alterar noites, pessoas e com quem">Alterar</button>
                </div>
                {horaChegada || horaSaida ? (
                  <div className="nv-resumo-linha">
                    <span>Horários</span>
                    <b>{[horaChegada ? `chega ${horaChegada}` : null, horaSaida ? `sai ${horaSaida}` : null].filter(Boolean).join(' · ')}</b>
                    <button type="button" className="r-btn" onClick={() => alterarDoResumo(3)} aria-label="Alterar horários">Alterar</button>
                  </div>
                ) : null}
                {hotel ? (
                  <div className="nv-resumo-linha">
                    <span>Onde fica</span>
                    <b>{hotel.nome}</b>
                    <button type="button" className="r-btn" onClick={() => alterarDoResumo(3)} aria-label="Alterar hospedagem">Alterar</button>
                  </div>
                ) : null}
                <div className="nv-resumo-linha">
                  <span>Orçamento</span>
                  <b className={faixaEf ? '' : 'falta'}>{faixaEf ? FAIXAS.find((f) => f.id === faixaEf)!.nome : 'Pelo valor'}</b>
                  <button type="button" className="r-btn" onClick={() => alterarDoResumo(2)} aria-label="Alterar orçamento">Alterar</button>
                </div>
                {verValores || num(guardado) || num(mensal) ? <div className="nv-resumo-linha">
                  <span>Seu dinheiro</span>
                  <b className={num(guardado) || num(mensal) ? '' : 'falta'}>{num(guardado) || num(mensal) ? [num(guardado) ? f0(num(guardado)) : null, num(mensal) ? `${f0(num(mensal))}/mês` : null].filter(Boolean).join(' + ') : 'Depois'}</b>
                  <button type="button" className="r-btn" onClick={() => alterarDoResumo(2)} aria-label={num(guardado) || num(mensal) ? 'Alterar seu dinheiro' : 'Anotar seu dinheiro'}>{num(guardado) || num(mensal) ? 'Alterar' : 'Anotar'}</button>
                </div> : null}
                {!sabeTotal ? ([
                  ['Passagem', custoPassagem, 3],
                  ['Hospedagem', custoHosp, 4],
                  ['Dia a dia', custoDia, 4],
                ] as const).filter(([, valor]) => verValores || valor).map(([nome, valor, ir]) => (
                  <div key={nome} className="nv-resumo-linha">
                    <span>{nome}</span>
                    <b className={valor ? '' : 'falta'}>{valor ? f0(valor) : 'Depois'}</b>
                    <button type="button" className="r-btn" onClick={() => alterarDoResumo(ir)} aria-label={`${valor ? 'Alterar' : 'Anotar'} ${nome.toLowerCase()}`}>{valor ? 'Alterar' : 'Anotar'}</button>
                  </div>
                )) : null}
                {!verValores && !sabeTotal ? <button type="button" className="r-btn nv-resumo-mais" onClick={() => setVerValores(true)}>Anotar valores (opcional)</button> : null}
              </div>
            ) : null}
            {passo === 5 && destino ? (
              <SalvosNaCidade lugares={salvosCidade} titulo={`Seus salvos em ${destino.nome}`} sub="Os marcados entram no roteiro."
                escolhidos={new Set(salvosCidade.map((l) => l.place_id).filter(levaSalvo))} aoAlternar={alternarSalvoDaViagem} semDia={semDia} />
            ) : null}
            {sabeTotal ? (
              <>
                <Rotulo><label htmlFor="orc">Valor total da viagem{moedaReferencia !== 'BRL' ? ` (${moedaReferencia})` : ''}</label></Rotulo>
                <CampoDinheiro id="orc" valor={orcamento} aoMudar={setOrcamento} moeda={moedaReferencia} />
                <button type="button" className="r-btn" onClick={() => { setSabeTotal(false); setPasso(3); }} style={linkBtn}>Calcular por partes</button>
              </>
            ) : null}
        {custo ? (
          <div role="status" style={{ marginTop: '12px', padding: '14px 16px', background: 'var(--fundo-escuro)', color: '#fff' }}>
            <div style={{ fontSize: '13px', color: 'var(--sobre-escuro-sec)' }}>{faltaSomar.length ? 'Somado até agora' : 'Para viajar com tranquilidade'}</div>
            <div style={{ font: "600 28px 'Inter'", marginTop: '2px' }}>{f0(faltaSomar.length ? custo : metaPrev)}</div>
            <div style={{ fontSize: '13px', color: 'var(--sobre-escuro-sec)', marginTop: '4px' }}>
              {faltaSomar.length ? `Falta somar ${faltaSomar.join(' e ')}.` : 'Com 10% para imprevistos'}
            </div>
            {nivelOrc && !faltaSomar.length ? <div style={{ fontSize: '13px', color: 'var(--sobre-escuro-sec)', marginTop: '6px' }}>≈ {dinheiro(nivelOrc.porPessoaDia, moedaReferencia, 0)} por pessoa por dia: {faixaEf ? <>o roteiro segue o orçamento <b style={{ color: '#fff' }}>{FAIXAS.find((f) => f.id === faixaEf)!.nome.toLowerCase()}</b> que você escolheu.</> : <>o roteiro será de nível <b style={{ color: '#fff' }}>{NOME_NIVEL[nivelOrc.nivel]}</b>.</>}</div> : null}
            {/* O que falta anotar aparece no resumo acima (um aviso por item). */}
          </div>
        ) : null}

        {prev ? (
          <div style={{ marginTop: '12px', padding: '14px 16px 10px', background: 'var(--cartao-2)' }}>
            <b style={{ display: 'block', font: "600 17px/23px 'Inter'" }}>
              {prev.mesesAteMeta === 0 ? 'Você já tem o dinheiro da viagem.'
                : !num(mensal) ? 'Quanto você guarda por mês?'
                : prev.cabe ? `Você junta tudo em ${mesAno(prev.dataMeta!)}.`
                : prev.dataMeta ? `Na data, faltariam ${f0(metaPrev - prev.naViagem)}.` : 'Nesse ritmo, passa de 5 anos.'}
            </b>
            <div style={{ fontSize: '14px', lineHeight: '20px', color: 'var(--texto-sec)', marginTop: '2px' }}>
              {prev.mesesAteMeta === 0 ? 'Pode viajar quando quiser.'
                : !num(mensal) ? `Para ir na data, guarde ${f0(prev.mensalNecessario)} por mês.`
                : prev.cabe ? (prev.mesesAteViagem - (prev.mesesAteMeta ?? 0) > 0 ? `${prev.mesesAteViagem - prev.mesesAteMeta!} ${prev.mesesAteViagem - prev.mesesAteMeta! === 1 ? 'mês' : 'meses'} antes da viagem.` : 'Bem na data da viagem.')
                : `Guarde ${f0(prev.mensalNecessario)} por mês${prev.dataMeta ? ` ou viaje ${prev.dataMeta.slice(0, 7) === dataIda.slice(0, 7) ? `a partir de ${prev.dataMeta.split('-').reverse().slice(0, 2).join('/')}` : `em ${mesAno(prev.dataMeta)}`}` : ''}.`}
            </div>
            {num(mensal) || num(guardado) ? <GraficoPrevisao p={prev} meta={metaPrev} moeda={moedaReferencia} dataViagem={dataIda} /> : null}
            {!prev.cabe && prev.dataMeta && num(mensal) ? (
              <button type="button" className="r-btn" onClick={() => { setDataIda(prev.dataMeta!); setDefinida('nao'); }} style={{ ...linkBtn, marginTop: '4px' }}>Viajar em {mesAno(prev.dataMeta)}</button>
            ) : null}
            <div style={{ fontSize: '13px', color: 'var(--texto-sec)', marginTop: '4px' }}>Sem juros e sem inflação. Preços mudam.</div>
          </div>
        ) : null}
        <details style={{ marginTop: '18px', borderTop: '1px solid var(--linha)', borderBottom: '1px solid var(--linha)' }}>
          <summary style={{ minHeight: '52px', display: 'flex', alignItems: 'center', cursor: 'pointer', font: "600 15px 'Inter'", color: 'var(--azul)' }}>Mais detalhes (opcional): documentos e passagem</summary>
          <div style={{ paddingBottom: '12px' }}>
        {intl ? (
          <>
            <Rotulo>Você tem passaporte?</Rotulo>
            <Segmentos rotulo="Você tem passaporte?" valor={(diag.passaporte ?? '') as 'sim'} aoMudar={(x) => setDiag({ ...diag, passaporte: x as Diagnostico['passaporte'] })} opcoes={[{ id: 'sim', nome: 'Tenho' }, { id: 'vencido', nome: 'Vencido' }, { id: 'nao', nome: 'Não tenho' }]} />
            {diag.passaporte === 'sim' ? (
              <>
                <Rotulo><label htmlFor="validade">Válido até (se não souber agora, responda depois em Etapas)</label></Rotulo>
                <input id="validade" type="date" className="r-input" value={diag.validadePassaporte ?? ''} onChange={(e) => setDiag({ ...diag, validadePassaporte: e.target.value || undefined })} style={campo} />
              </>
            ) : null}
            <Rotulo>Já tem seguro-viagem?</Rotulo>
            <Segmentos rotulo="Já tem seguro-viagem?" valor={(diag.seguro ?? '') as 'sim'} aoMudar={(x) => setDiag({ ...diag, seguro: x as 'sim' | 'nao' })} opcoes={[{ id: 'sim', nome: 'Já tenho' }, { id: 'nao', nome: 'Ainda não' }]} />
          </>
        ) : null}
        <Rotulo>Já comprou a passagem?</Rotulo>
        <Segmentos rotulo="Já comprou a passagem?" valor={(diag.passagem ?? '') as 'sim'} aoMudar={(x) => setDiag({ ...diag, passagem: x as 'sim' | 'nao' })} opcoes={[{ id: 'sim', nome: 'Já comprei' }, { id: 'nao', nome: 'Ainda não' }]} />
        <div style={{ fontSize: '14px', lineHeight: '20px', color: 'var(--texto-sec)', marginTop: '6px' }}>Tudo aqui pode ficar para depois: as mesmas perguntas estão em Etapas, e as tarefas mostram só o que vale para o seu caso.</div>
          </div>
        </details>
        {!preferencias ? <p style={{ fontSize: '14px', color: 'var(--azul)', fontWeight: 600 }}>Antes, conte seu jeito de viajar (1 minuto).</p> : null}
          </>
        ) : null}
        {erro ? <Aviso>{erro}</Aviso> : null}
        <div style={{ height: '16px' }} />
      </div>
      <Rodape>
        {passo < PASSOS.length ? (
          <BotaoPrincipal onClick={continuar}>{passo === 1 ? 'Continuar' : passo === 4 ? 'Pronto' : (passo === 2 && !faixa && !num(guardado) && !num(mensal)) ? 'Pular' : 'Continuar'}</BotaoPrincipal>
        ) : (
          <BotaoPrincipal onClick={() => void criar()} disabled={criando}>{criando ? 'Montando o roteiro…' : sessao === null ? 'Criar conta grátis e salvar' : preferencias ? 'Criar viagem' : 'Responder meu jeito de viajar'}</BotaoPrincipal>
        )}
      </Rodape>
    </main>
  );
}

/** 28/12: faixas de orçamento em palavras simples (o nível do roteiro: econômico, intermediário, conforto). */
const FAIXAS: { id: Nivel; nome: string; texto: string; moedas: string }[] = [
  { id: 'economico', nome: 'Baixo', texto: 'Mais lugares grátis e comida simples.', moedas: '$' },
  { id: 'intermediario', nome: 'Médio', texto: 'Grátis e alguns pagos que valem a pena.', moedas: '$$' },
  { id: 'conforto', nome: 'Alto', texto: 'Restaurantes de destaque e passeios pagos.', moedas: '$$$' },
];
const ajuda = { fontSize: '14px', lineHeight: '20px', color: 'var(--texto-sec)', margin: '2px 0 0' } as const;
const linkBtn = { minHeight: '44px', marginTop: '6px', color: 'var(--azul)', font: "600 15px 'Inter'" } as const;

/** Uma parte do custo: campo + atalho para pesquisar o preço. */
function Parte({ id, rotulo, valor, aoMudar, link, textoLink, moeda, dica }: { id: string; rotulo: string; valor: string; aoMudar: (v: string) => void; link?: string; textoLink?: string; moeda: string; dica?: string }) {
  return (
    <div>
      <Rotulo><label htmlFor={id}>{rotulo}{moeda !== 'BRL' ? ` (${moeda})` : ''}</label></Rotulo>
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        <CampoDinheiro id={id} valor={valor} aoMudar={aoMudar} moeda={moeda} style={{ flex: 1 }} />
        {link ? <a href={link} target="_blank" rel="noopener noreferrer" style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', minHeight: '44px', padding: '0 14px', borderRadius: '22px', background: 'var(--cartao-1)', color: 'var(--texto)', font: "600 14px 'Inter'", textDecoration: 'none' }}>{textoLink}</a> : null}
      </div>
    </div>
  );
}

const passoBtn = { width: '48px', height: '48px', border: '2px solid var(--texto)', font: "600 22px 'Inter'", display: 'flex', alignItems: 'center', justifyContent: 'center' } as const;

/** 28/12: hotel já definido (resumo com Trocar) ou o formulário de onde vai ficar. */
function HotelDefinido({ destino, hotel, aoMudar }: { destino: Destino; hotel: HospedagemInformada | null; aoMudar: (h: HospedagemInformada | null) => void }) {
  if (hotel) return (
    <p className="nv-saida nv-hotel">{hotel.tipo === 'airbnb' ? 'Airbnb' : 'Hotel'}: {hotel.nome}
      <button type="button" className="r-btn" onClick={() => aoMudar(null)} aria-label="Trocar hospedagem">Trocar</button>
    </p>
  );
  return <OndeVouFicar destino={destino} aoSalvar={aoMudar} />;
}
