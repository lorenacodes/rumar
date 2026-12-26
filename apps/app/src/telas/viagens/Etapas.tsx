import { Info } from '../../ui/info';
import { Check } from '../../ui/check';
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';

import { ETAPAS, dataBR, internacional, type Diagnostico, type Etapa, type TipoPrazo } from '../../lib/linhaDoTempo';
import { dinheiro } from '../../lib/moedas';
import { adicionarAporte, atualizarViagem, criarTarefa, marcarTarefaPessoal, marcarTarefaSistema, ordenarTarefas, removerTarefa, type ViagemCompleta, listarViagens } from '../../lib/viagens';
import { textoConflito, viagensNoMesmoPeriodo, type Periodo } from '../../lib/conflitoDatas';
import { Aviso, BotaoContorno, BotaoPrincipal } from '../../ui/pecas';
import { botaoTexto, campo, Rotulo, Segmentos } from './comum';
import type { Jornada, TarefaVista } from './jornada';
import { mesAno, preverPoupanca } from '../../lib/previsao';
import { GraficoPrevisao } from '../../ui/GraficoPrevisao';

/**
 * O bolso da viagem (D-077), no topo: quando a pessoa junta o dinheiro (gráfico), o botão "Guardei"
 * à vista e um lembrete quando faz um mês sem registrar.
 */
function BolsoDaViagem({ v, j, pode, recarregar, irPara }: { v: ViagemCompleta; j: Jornada; pode: boolean; recarregar: () => void; irPara: (aba: string) => void }) {
  const [aberto, setAberto] = useState(false);
  const [valor, setValor] = useState('');
  const [salvo, setSalvo] = useState<string | null>(null);
  const m = j.moedaPlano;
  const f0 = (c: number) => dinheiro(c, m, 0);
  const caixa = { marginTop: '14px', padding: '16px' } as const;
  if (j.ctx.encerrada || j.etapa === 'durante' || j.etapa === 'volta') return null;
  if (!j.plano) {
    return (
      <div className="cartao-app" style={caixa}>
        <b style={{ display: 'block', font: "600 17px/23px 'Lexend Exa'" }}>Quanto custa essa viagem?</b>
        <div style={{ fontSize: '14px', color: 'var(--texto-sec)', marginTop: '2px' }}>Anote passagem e hospedagem para ver quando você vai.</div>
        {pode ? <button type="button" className="r-btn" onClick={() => irPara('dinheiro')} style={{ marginTop: '10px', minHeight: '44px', padding: '0 18px', background: 'var(--amarelo)', color: 'var(--botao-principal-texto)', font: "600 15px 'Open Sans'" }}>Anotar custos</button> : null}
      </div>
    );
  }
  const mensal = v.viagem.capacidade_mensal_centavos ?? 0;
  const prev = preverPoupanca({ hoje: j.ctx.hoje, dataIda: v.viagem.data_ida, meta: j.plano.meta, guardado: j.guardado, mensal });
  const ultimo = v.aportes.map((a) => a.data).sort().at(-1) ?? null;
  const diasSem = ultimo ? Math.round((Date.parse(j.ctx.hoje) - Date.parse(ultimo)) / 86_400_000) : null;
  const lembrar = j.plano.falta > 0 && (diasSem === null || diasSem >= 30);
  const num = (t: string) => Math.round(Number(t.replace(/\./g, '').replace(',', '.')) * 100) || 0;
  const guardar = async () => {
    const c = num(valor); if (c <= 0) return;
    if (await adicionarAporte(v.viagem.id, c, null)) { setSalvo(`Boa! ${f0(c)} a mais para ${v.viagem.destino}.`); setValor(''); setAberto(false); recarregar(); }
  };
  return (
    <section aria-label="Dinheiro da viagem" className="cartao-app" style={caixa}>
      <b style={{ display: 'block', font: "600 17px/23px 'Lexend Exa'" }}>
        {j.plano.falta === 0 ? 'Dinheiro da viagem garantido.'
          : lembrar ? 'Guardou algo para a viagem este mês?'
          : !mensal ? `Faltam ${f0(j.plano.falta)}.`
          : prev.cabe ? `Você junta tudo em ${mesAno(prev.dataMeta!)}.`
          : `Na data, faltariam ${f0(j.plano.meta - prev.naViagem)}.`}
      </b>
      <div style={{ fontSize: '14px', lineHeight: '20px', color: 'var(--texto-sec)', marginTop: '2px' }}>
        {f0(j.guardado)} de {f0(j.plano.meta)}
        {j.plano.falta && !mensal ? ` · guarde ${f0(prev.mensalNecessario)} por mês` : ''}
        {j.plano.falta && mensal && !prev.cabe ? ` · guarde ${f0(prev.mensalNecessario)} por mês${prev.dataMeta ? ` ou viaje em ${mesAno(prev.dataMeta)}` : ''}` : ''}
      </div>
      {/* Sem quanto guarda por mês, o gráfico seria uma linha parada: no lugar, a barra do que já tem. */}
      {j.plano.falta && mensal ? <GraficoPrevisao p={prev} meta={j.plano.meta} moeda={m} dataViagem={v.viagem.data_ida} /> : null}
      {j.plano.falta && !mensal ? (
        <div aria-hidden="true" className="barra-app"><span style={{ width: `${Math.min(100, Math.round((j.guardado / Math.max(1, j.plano.meta)) * 100))}%` }} /></div>
      ) : null}
      {salvo ? <p role="status" style={{ fontSize: '14px', fontWeight: 600, color: 'var(--verde)', margin: '6px 0 0' }}>{salvo}</p> : null}
      {pode && j.plano.falta ? (aberto ? (
        <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
          <input className="r-input" inputMode="decimal" autoFocus placeholder={`Quanto guardou (${m})`} aria-label={`Quanto guardou em ${m}`} value={valor} onChange={(e) => setValor(e.target.value.replace(/[^\d.,]/g, ''))} style={{ ...campo, flex: 1 }} />
          <button type="button" className="r-btn" onClick={() => void guardar()} style={{ flex: 'none', minHeight: '48px', padding: '0 18px', background: 'var(--amarelo)', color: 'var(--botao-principal-texto)', font: "600 15px 'Open Sans'" }}>Salvar</button>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
          <button type="button" className="r-btn" onClick={() => setAberto(true)} style={{ minHeight: '44px', padding: '0 18px', background: 'var(--amarelo)', color: 'var(--botao-principal-texto)', font: "600 15px 'Open Sans'" }}>Guardei dinheiro</button>
          <button type="button" className="r-btn" onClick={() => irPara('dinheiro')} style={{ minHeight: '44px', padding: '0 18px', background: 'var(--cartao-1)', font: "600 15px 'Open Sans'" }}>{mensal ? 'Ver detalhes' : 'Quanto guardo por mês?'}</button>
        </div>
      )) : null}
    </section>
  );
}

const TIPO: Record<TipoPrazo, string> = { oficial: 'Regra oficial', viagem: 'Pela data da viagem', sugestao: 'Sugestão', a_confirmar: 'A confirmar' };
const PRIOR: Record<string, string> = { alta: 'Alta', media: 'Média', baixa: 'Baixa' };
const botao = { minHeight: '40px', padding: '0 12px', border: '1px solid var(--linha)', font: "600 14px 'Open Sans'" } as const;

type Painel = null | 'diagnostico' | 'editar' | 'encerrar';

export function AbaEtapas({ v, j, pode, recarregar, irPara, resumoFinal }: { v: ViagemCompleta; j: Jornada; pode: boolean; recarregar: () => void; irPara: (aba: string) => void; resumoFinal: ReactNode }) {
  const [vista, setVista] = useState<Etapa>(j.etapa);
  const [painel, setPainel] = useState<Painel>(null);
  const navegar = useNavigate();
  const tarefas = j.tarefas;
  const acionaveis = tarefas.filter((t) => !t.informativa);
  const feitas = acionaveis.filter((t) => t.feita).length;
  // Depois da ida, preparo atrasado não ajuda: mostra só o que vale para agora (durante/volta).
  const comecou = j.etapa === 'durante' || j.etapa === 'volta';
  const proximas = acionaveis.filter((t) => !t.feita && (comecou ? t.etapa === j.etapa : t.etapa !== 'durante' && t.etapa !== 'volta')).sort((a, b) => (a.prazo ?? '9999').localeCompare(b.prazo ?? '9999') || ordemPrior(a) - ordemPrior(b)).slice(0, 3);
  const vencidas = comecou ? [] : acionaveis.filter((t) => !t.feita && t.prazo && t.prazo < j.ctx.hoje);
  const idxAtual = ETAPAS.findIndex((e) => e.id === j.etapa);

  const abrir = (t: TarefaVista) => {
    if (t.ir === 'idioma') navegar(`/viagem/${v.viagem.id}/idioma`);
    else if (t.ir === 'diagnostico' || t.ir === 'editar' || t.ir === 'encerrar') setPainel(t.ir);
    else if (t.ir) irPara(t.ir);
  };
  const marcar = async (t: TarefaVista, feita: boolean) => {
    if (t.pessoal) await marcarTarefaPessoal(t.pessoal, v.viagem.id, feita);
    else await marcarTarefaSistema(v.viagem.id, t.chave, t.etapa, feita, t.titulo);
    recarregar();
  };

  const situacao = j.ctx.encerrada ? 'Viagem encerrada' : j.etapa === 'volta' ? 'A viagem terminou' : j.etapa === 'durante' ? `Você está viajando: dia ${Math.min(v.viagem.noites + 1, 1 - j.diasParaIda)} de ${v.viagem.noites + 1}` : j.diasParaIda === 1 ? 'Falta 1 dia' : `Faltam ${j.diasParaIda} dias`;

  return (
    <section style={{ marginTop: '14px' }}>
      {/* Cara de app (26/12): anel de progresso + contagem, em vez de linha de texto e barra fina. */}
      <div className="etapas-topo">
        <Anel feitas={feitas} total={acionaveis.length} />
        <div style={{ minWidth: 0 }}>
          <div className="etapas-situacao">{situacao}</div>
          <div className="etapas-agora">Agora: <b>{ETAPAS[idxAtual]?.nome}</b>{!j.ctx.dataDefinida ? ' · data prevista' : ''}</div>
        </div>
      </div>

      <BolsoDaViagem v={v} j={j} pode={pode} recarregar={recarregar} irPara={irPara} />

      {vencidas.length ? <Aviso cor="var(--ambar)">Passou do prazo: {vencidas.map((t) => t.titulo).join('; ')}.</Aviso> : null}
      {j.plano?.compativel === false ? <Aviso cor="var(--ambar)">O que você consegue guardar por mês não cobre a meta até a data. Veja as alternativas em Dinheiro → Economia.</Aviso> : null}

      {proximas.length && !j.ctx.encerrada ? (
        <>
          <h2 className="etapas-titulo">Próximo passo</h2>
          <div className="cartao-app tarefas-lista">
            {proximas.map((t, i) => <LinhaTarefa key={t.chave} t={t} pode={pode} hoje={j.ctx.hoje} aoMarcar={marcar} aoAbrir={abrir} destaque={i === 0} />)}
          </div>
        </>
      ) : null}

      <h2 className="etapas-titulo">Linha do tempo</h2>
      <ol aria-label="Etapas da viagem" className="trilha">
        {ETAPAS.map((e, i) => {
          const daEtapa = tarefas.filter((t) => t.etapa === e.id);
          if (!daEtapa.length && e.id !== vista) return null;
          const pend = daEtapa.filter((t) => !t.feita && !t.informativa).length;
          const estado = i < idxAtual && !pend ? 'feita' : e.id === j.etapa ? 'atual' : pend === 0 && daEtapa.length ? 'feita' : 'futura';
          const aberta = vista === e.id;
          return (
            <li key={e.id} className={`trilha-etapa trilha-etapa--${estado}`}>
              <button type="button" className="r-btn trilha-cab" aria-expanded={aberta} onClick={() => setVista(e.id)}>
                <span className="trilha-ponto" aria-hidden="true">{estado === 'feita' ? <Check cor="#fff" /> : null}</span>
                <span className="trilha-nome">
                  <b>{e.nome}</b>
                  <small>{pend ? `${pend} ${pend === 1 ? 'pendente' : 'pendentes'}` : daEtapa.length ? 'Tudo feito' : 'Sem tarefas'}{e.id === j.etapa ? ' · você está aqui' : ''}</small>
                </span>
                <Seta aberta={aberta} />
              </button>
              {aberta ? (
                <div className="cartao-app tarefas-lista trilha-tarefas">
                  {daEtapa.map((t) => <LinhaTarefa key={t.chave} t={t} pode={pode} hoje={j.ctx.hoje} aoMarcar={marcar} aoAbrir={abrir} />)}
                  {pode ? <TarefasPessoais v={v} etapa={e.id} tarefas={daEtapa.filter((t) => t.pessoal)} recarregar={recarregar} /> : null}
                  {e.id === 'volta' ? resumoFinal : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>

      {pode ? (
        <div className="cartao-app lista-acoes">
          <button type="button" className="r-btn lista-acao" onClick={() => setPainel('editar')}>Mudar datas e valores<Seta /></button>
          <button type="button" className="r-btn lista-acao" onClick={() => setPainel('diagnostico')}>{internacional(j.ctx) ? 'Documentos que já tenho' : 'O que já tenho'}<Seta /></button>
          {!j.ctx.encerrada ? <button type="button" className="r-btn lista-acao lista-acao--perigo" onClick={() => setPainel('encerrar')}>Encerrar a viagem<Seta /></button> : null}
        </div>
      ) : null}
      {painel === 'diagnostico' ? <PainelDiagnostico v={v} j={j} fechar={() => setPainel(null)} recarregar={recarregar} /> : null}
      {painel === 'editar' ? <PainelEditar v={v} j={j} fechar={() => setPainel(null)} recarregar={recarregar} /> : null}
      {painel === 'encerrar' ? <PainelEncerrar v={v} fechar={() => setPainel(null)} recarregar={recarregar} resumo={resumoFinal} /> : null}
      <Info rotulo="Sobre prazos e regras" style={{ marginTop: '16px' }}>Regras oficiais mudam: cada tarefa mostra a fonte e a data em que conferimos. "A confirmar" = o prazo depende de quem presta o serviço.</Info>
    </section>
  );
}

const ordemPrior = (t: TarefaVista) => (t.prioridade === 'alta' ? 0 : t.prioridade === 'media' ? 1 : 2);

/** Anel de progresso: tarefas feitas de todas. */
function Anel({ feitas, total }: { feitas: number; total: number }) {
  const r = 24, c = 2 * Math.PI * r, f = total ? feitas / total : 0;
  return (
    <span className="anel" role="img" aria-label={`${feitas} de ${total} tarefas feitas`}>
      <svg width="60" height="60" viewBox="0 0 60 60" aria-hidden="true">
        <circle cx="30" cy="30" r={r} fill="none" stroke="var(--linha)" strokeWidth="6" />
        <circle cx="30" cy="30" r={r} fill="none" stroke="var(--verde)" strokeWidth="6" strokeLinecap="round" strokeDasharray={`${c * f} ${c}`} transform="rotate(-90 30 30)" />
      </svg>
      <span aria-hidden="true"><b>{feitas}</b>/{total}</span>
    </span>
  );
}

/** Seta de "abrir": para a direita; para baixo/cima quando `aberta` é passado. */
export function Seta({ aberta }: { aberta?: boolean }) {
  const giro = aberta === undefined ? 0 : aberta ? -90 : 90;
  return (
    <svg className="seta-app" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style={{ transform: `rotate(${giro}deg)` }}>
      <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function LinhaTarefa({ t, pode, hoje, aoMarcar, aoAbrir, destaque }: { t: TarefaVista; pode: boolean; hoje: string; aoMarcar: (t: TarefaVista, f: boolean) => void; aoAbrir: (t: TarefaVista) => void; destaque?: boolean }) {
  // Cara de app (26/12): fechada mostra só título e prazo; detalhe e fonte ao tocar. O próximo passo já vem aberto.
  const [aberta, setAberta] = useState(Boolean(destaque));
  const marcavel = pode && !t.informativa && !t.automatica;
  const atrasada = !t.feita && t.prazo && t.prazo < hoje;
  const urgente = !t.informativa && !t.feita && t.prioridade === 'alta';
  return (
    <div className={`tarefa${destaque ? ' tarefa--destaque' : ''}${t.feita && !t.informativa ? ' tarefa--feita' : ''}`}>
      {t.informativa ? (
        <span className="tarefa-marca tarefa-marca--info" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24"><path d="M12 10.5v7M12 6.5v.1" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg></span>
      ) : (
        <span className="tarefa-marca">
          <input type="checkbox" checked={t.feita} disabled={!marcavel} onChange={(e) => aoMarcar(t, e.target.checked)} aria-label={`${t.feita ? 'Desmarcar' : 'Marcar como feita'}: ${t.titulo}`} />
          <span className="tarefa-bola" aria-hidden="true">{t.feita ? <Check cor="#fff" /> : null}</span>
        </span>
      )}
      <div className="tarefa-corpo">
        <button type="button" className="r-btn tarefa-abrir" aria-expanded={aberta} onClick={() => setAberta(!aberta)}>
          <span className="tarefa-titulo">{t.titulo}</span>
          {urgente || t.prazo ? (
            <span className="tarefa-meta">
              {urgente ? <span className="tarefa-urgente">Urgente</span> : null}
              {t.prazo ? <span style={atrasada ? { color: 'var(--vermelho)' } : undefined}>Até {dataBR(t.prazo)}</span> : null}
            </span>
          ) : null}
        </button>
        {aberta ? (
          <div className="tarefa-detalhe">
            {t.descricao ? <div>{t.descricao}</div> : null}
            {t.orientacao ? <div style={{ color: 'var(--texto-sec)', marginTop: '4px' }}>{t.orientacao}</div> : null}
            {t.prazoTexto ? <div style={{ fontSize: '13px', color: 'var(--texto-sec)', marginTop: '4px' }}>Prazo: {t.prazoTexto}.</div> : null}
            {t.ir && !t.feita ? <button type="button" className="r-btn tarefa-acao" onClick={() => aoAbrir(t)}>{t.ir === 'diagnostico' ? 'Responder' : t.ir === 'editar' ? 'Mudar a data' : t.ir === 'encerrar' ? 'Encerrar' : t.ir === 'idioma' ? 'Ver as aulas' : 'Abrir'}</button> : null}
            {t.fonte || t.tipoPrazo ? (
              <Info rotulo="Fonte" style={{ marginTop: '2px' }}>
                {t.tipoPrazo ? <>{TIPO[t.tipoPrazo]}. </> : null}
                {t.fonte ? <>Fonte: <a href={t.fonte.url} target="_blank" rel="noreferrer" style={{ color: 'var(--azul)' }}>{t.fonte.nome}</a> (conferido em {dataBR(t.fonte.consultadoEm)})</> : null}
              </Info>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function TarefasPessoais({ v, etapa, tarefas, recarregar }: { v: ViagemCompleta; etapa: Etapa; tarefas: TarefaVista[]; recarregar: () => void }) {
  const [titulo, setTitulo] = useState('');
  const [prazo, setPrazo] = useState('');
  const lista = tarefas.map((t) => t.pessoal!).sort((a, b) => a.ordem - b.ordem);
  const mover = async (i: number, d: -1 | 1) => {
    const outra = lista[i + d];
    const esta = lista[i];
    if (!outra || !esta) return;
    await ordenarTarefas([{ id: esta.id, ordem: outra.ordem === esta.ordem ? esta.ordem + d : outra.ordem }, { id: outra.id, ordem: esta.ordem }]);
    recarregar();
  };
  return (
    <div style={{ marginTop: '6px' }}>
      {lista.length ? (
        <div style={{ fontSize: '13px', color: 'var(--texto-sec)', margin: '4px 0' }}>
          Suas tarefas:
          {lista.map((t, i) => (
            <span key={t.id} style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--texto)' }}>
              <span style={{ flex: 1 }}>{t.titulo}</span>
              <button type="button" className="r-btn" aria-label={`Subir ${t.titulo}`} disabled={i === 0} onClick={() => void mover(i, -1)} style={{ width: '40px', height: '40px' }}>↑</button>
              <button type="button" className="r-btn" aria-label={`Descer ${t.titulo}`} disabled={i === lista.length - 1} onClick={() => void mover(i, 1)} style={{ width: '40px', height: '40px' }}>↓</button>
              <button type="button" className="r-btn" aria-label={`Apagar ${t.titulo}`} onClick={() => void removerTarefa(v.viagem.id, t.id).then(recarregar)} style={{ width: '40px', height: '40px', color: 'var(--vermelho)' }}>×</button>
            </span>
          ))}
        </div>
      ) : null}
      <div className="tarefa-nova">
        <input className="r-input" placeholder="Adicionar tarefa sua" value={titulo} onChange={(e) => setTitulo(e.target.value.slice(0, 120))} aria-label="Nova tarefa pessoal" style={{ ...campo, flex: 1, fontSize: '15px' }} />
        {titulo.trim() ? <>
        <input type="date" className="r-input" value={prazo} onChange={(e) => setPrazo(e.target.value)} aria-label="Prazo da tarefa (opcional)" style={{ ...campo, width: '132px', fontSize: '14px' }} />
        <button type="button" className="r-btn" style={botao} onClick={() => { if (titulo.trim()) void criarTarefa(v.viagem.id, { etapa, titulo: titulo.trim(), prazo: prazo || null, ordem: (lista.at(-1)?.ordem ?? -1) + 1 }).then(() => (setTitulo(''), setPrazo(''), recarregar())); }}>Criar</button>
        </> : null}
      </div>
    </div>
  );
}

function Moldura({ titulo, fechar, children }: { titulo: string; fechar: () => void; children: ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={titulo} style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'flex-end' }} onClick={fechar}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: 'var(--fundo)', color: 'var(--texto)', width: '100%', maxHeight: '88vh', overflowY: 'auto', padding: '18px 20px calc(18px + env(safe-area-inset-bottom))', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, font: "600 20px 'Lexend Exa'" }}>{titulo}</h2>
          <button type="button" className="r-btn" aria-label="Fechar" onClick={fechar} style={{ width: '44px', height: '44px', fontSize: '22px' }}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Opcoes<T extends string>({ rotulo, valor, opcoes, aoMudar }: { rotulo: string; valor: T | undefined; opcoes: { id: T; nome: string }[]; aoMudar: (v: T) => void }) {
  return (
    <>
      <Rotulo>{rotulo}</Rotulo>
      <Segmentos rotulo={rotulo} valor={(valor ?? '') as T} opcoes={opcoes} aoMudar={aoMudar} />
    </>
  );
}

function PainelDiagnostico({ v, j, fechar, recarregar }: { v: ViagemCompleta; j: Jornada; fechar: () => void; recarregar: () => void }) {
  const [d, setD] = useState<Diagnostico>(v.viagem.diagnostico ?? {});
  const intl = internacional(j.ctx);
  const salvar = async () => {
    const limpo: Diagnostico = { ...d };
    if (limpo.passaporte !== 'sim') delete limpo.validadePassaporte;
    await atualizarViagem(v.viagem.id, { diagnostico: limpo }, 'Atualizou o diagnóstico da viagem.');
    recarregar();
    fechar();
  };
  return (
    <Moldura titulo={intl ? 'Documentos que já tenho' : 'O que já tenho'} fechar={fechar}>
      <p style={{ fontSize: '14px', color: 'var(--texto-sec)' }}>Só perguntamos o que vale para {v.viagem.destino}. As tarefas mudam com as respostas.</p>
      {intl ? (
        <>
          <Opcoes rotulo="Tem passaporte?" valor={d.passaporte} aoMudar={(x) => setD({ ...d, passaporte: x })} opcoes={[{ id: 'sim', nome: 'Tenho' }, { id: 'vencido', nome: 'Está vencido' }, { id: 'nao', nome: 'Não tenho' }]} />
          {d.passaporte === 'sim' ? (
            <>
              <Rotulo><label htmlFor="validade">Válido até</label></Rotulo>
              <input id="validade" type="date" className="r-input" value={d.validadePassaporte ?? ''} onChange={(e) => setD({ ...d, validadePassaporte: e.target.value || undefined })} style={campo} />
            </>
          ) : null}
          <Opcoes rotulo="Já tem seguro-viagem?" valor={d.seguro} aoMudar={(x) => setD({ ...d, seguro: x })} opcoes={[{ id: 'sim', nome: 'Já tenho' }, { id: 'nao', nome: 'Ainda não' }]} />
          <Opcoes rotulo="O voo tem conexão em outro país?" valor={d.conexao} aoMudar={(x) => setD({ ...d, conexao: x })} opcoes={[{ id: 'nao', nome: 'Não' }, { id: 'sim', nome: 'Sim' }, { id: 'nao_sei', nome: 'Ainda não sei' }]} />
        </>
      ) : null}
      <Opcoes rotulo="Já comprou a passagem?" valor={d.passagem} aoMudar={(x) => setD({ ...d, passagem: x })} opcoes={[{ id: 'sim', nome: 'Já comprei' }, { id: 'nao', nome: 'Ainda não' }]} />
      <div style={{ height: '16px' }} />
      <BotaoPrincipal onClick={() => void salvar()}>Salvar respostas</BotaoPrincipal>
    </Moldura>
  );
}

function PainelEditar({ v, j, fechar, recarregar }: { v: ViagemCompleta; j: Jornada; fechar: () => void; recarregar: () => void }) {
  const vg = v.viagem;
  const [data, setData] = useState(vg.data_ida);
  const [definida, setDefinida] = useState<'sim' | 'nao'>(vg.data_definida === false ? 'nao' : 'sim');
  const [noites, setNoites] = useState(String(vg.noites));
  const [orc, setOrc] = useState(vg.orcamento_centavos ? String(vg.orcamento_centavos / 100) : '');
  const [inicial, setInicial] = useState(vg.guardado_centavos ? String(vg.guardado_centavos / 100) : '');
  const [mensal, setMensal] = useState(vg.capacidade_mensal_centavos ? String(vg.capacidade_mensal_centavos / 100) : '');
  const [reserva, setReserva] = useState(String(vg.reserva_pct ?? 10));
  const [erro, setErro] = useState<string | null>(null);
  const num = (s: string) => (s ? Math.round(Number(s.replace(',', '.')) * 100) : null);
  const salvar = async () => {
    const n = Number(noites);
    if (!data || !(n >= 1 && n <= 60)) return setErro('Confira a data e o número de noites (1 a 60).');
    const mudouData = data !== vg.data_ida || n !== vg.noites;
    if (mudouData && definida === 'sim') {
      const c = viagensNoMesmoPeriodo({ data_ida: data, noites: n }, ((await listarViagens()).minhas as unknown as Periodo[]).filter((x) => !x.registrada), vg.id);
      if (c.length && !window.confirm(`Você já tem ${c.map(textoConflito).join(' e ')} nesses dias. Salvar mesmo assim?`)) return;
    }
    await atualizarViagem(vg.id, {
      data_ida: data, data_definida: definida === 'sim', noites: n, orcamento_centavos: num(orc), guardado_centavos: num(inicial) ?? 0,
      capacidade_mensal_centavos: num(mensal), reserva_pct: Math.min(50, Math.max(0, Number(reserva) || 0)),
    }, mudouData ? `Mudou a data da viagem para ${dataBR(data)} (${n} noites).` : 'Atualizou valores da viagem.');
    recarregar();
    fechar();
  };
  const m = j.moedaPlano;
  return (
    <Moldura titulo="Mudar datas e valores" fechar={fechar}>
      <p style={{ fontSize: '14px', color: 'var(--texto-sec)' }}>Ao salvar, prazos, meta de economia e o valor por mês são recalculados.</p>
      <Rotulo><label htmlFor="e-data">Data de ida</label></Rotulo>
      <input id="e-data" type="date" className="r-input" value={data} onChange={(e) => setData(e.target.value)} style={campo} />
      <Opcoes rotulo="Essa data é" valor={definida} aoMudar={setDefinida} opcoes={[{ id: 'sim', nome: 'Fechada' }, { id: 'nao', nome: 'Uma previsão' }]} />
      <Rotulo><label htmlFor="e-noites">Noites</label></Rotulo>
      <input id="e-noites" inputMode="numeric" className="r-input" value={noites} onChange={(e) => setNoites(e.target.value.replace(/\D/g, ''))} style={campo} />
      <p style={{ fontSize: '13px', color: 'var(--texto-sec)' }}>Mudar as noites não refaz o roteiro sozinho: os dias novos ficam vazios para você preencher.</p>
      <Rotulo><label htmlFor="e-orc">Orçamento total ({m})</label></Rotulo>
      <input id="e-orc" inputMode="decimal" className="r-input" value={orc} onChange={(e) => setOrc(e.target.value.replace(/[^\d,]/g, ''))} style={campo} />
      <Rotulo><label htmlFor="e-ini">Já tinha guardado ({m})</label></Rotulo>
      <input id="e-ini" inputMode="decimal" className="r-input" value={inicial} onChange={(e) => setInicial(e.target.value.replace(/[^\d,]/g, ''))} style={campo} />
      <Rotulo><label htmlFor="e-mes">Consigo guardar por mês ({m})</label></Rotulo>
      <input id="e-mes" inputMode="decimal" className="r-input" value={mensal} onChange={(e) => setMensal(e.target.value.replace(/[^\d,]/g, ''))} style={campo} />
      <Rotulo><label htmlFor="e-res">Reserva de emergência (% sobre o total)</label></Rotulo>
      <input id="e-res" inputMode="numeric" className="r-input" value={reserva} onChange={(e) => setReserva(e.target.value.replace(/\D/g, '').slice(0, 2))} style={campo} />
      <p style={{ fontSize: '13px', color: 'var(--texto-sec)' }}>Uma folga para imprevistos. Você escolhe o tamanho; o app não define um valor "certo".</p>
      {erro ? <Aviso>{erro}</Aviso> : null}
      <div style={{ height: '12px' }} />
      <BotaoPrincipal onClick={() => void salvar()}>Salvar e recalcular</BotaoPrincipal>
    </Moldura>
  );
}

function PainelEncerrar({ v, fechar, recarregar, resumo }: { v: ViagemCompleta; fechar: () => void; recarregar: () => void; resumo: ReactNode }) {
  const [nota, setNota] = useState(0);
  const [comentario, setComentario] = useState('');
  const encerrar = async () => {
    await atualizarViagem(v.viagem.id, { encerrada_em: new Date().toISOString(), avaliacao: nota || null, comentario: comentario.trim() || null }, 'Encerrou a viagem.');
    recarregar();
    fechar();
  };
  return (
    <Moldura titulo="Encerrar a viagem" fechar={fechar}>
      <p style={{ fontSize: '14px', color: 'var(--texto-sec)' }}>Antes, lance os últimos gastos em Dinheiro → Na viagem. Depois de encerrar, a viagem continua guardada para consulta.</p>
      {resumo}
      <Rotulo>Como foi o planejamento?</Rotulo>
      <div role="radiogroup" aria-label="Nota do planejamento" style={{ display: 'flex', gap: '4px' }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={nota === n} aria-label={`${n} de 5`} className="r-btn" onClick={() => setNota(n)} style={{ width: '48px', height: '48px', font: "600 18px 'Lexend Exa'", border: '1px solid var(--linha)', background: n <= nota ? 'var(--amarelo)' : 'transparent', color: 'var(--texto)' }}>{n}</button>
        ))}
      </div>
      <Rotulo><label htmlFor="coment">O que faria diferente? (opcional)</label></Rotulo>
      <textarea id="coment" className="r-input" value={comentario} onChange={(e) => setComentario(e.target.value.slice(0, 500))} rows={3} style={{ ...campo, resize: 'vertical' }} />
      <div style={{ height: '12px' }} />
      <BotaoPrincipal onClick={() => void encerrar()}>Encerrar a viagem</BotaoPrincipal>
      <BotaoContorno onClick={fechar} style={{ marginTop: '8px' }}>Ainda não</BotaoContorno>
    </Moldura>
  );
}

/** Texto para compartilhar a viagem encerrada. */
export function compartilhar(texto: string) {
  const nav = navigator as Navigator & { share?: (d: { title: string; text: string }) => Promise<void> };
  if (nav.share) return void nav.share({ title: 'Minha viagem no Bo Vair', text: texto }).catch(() => undefined);
  void navigator.clipboard?.writeText(texto);
  alert('Resumo copiado. Cole onde quiser compartilhar.');
}
