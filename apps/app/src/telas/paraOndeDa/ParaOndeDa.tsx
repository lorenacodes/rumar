import { LogoCia } from '../../ui/LogoCia';
import { useEffect, useState } from 'react';
import { CampoDinheiro, deUrl, paraUrl } from '../../ui/CampoDinheiro';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { carregarPerfil, salvarCidadeDeSaida } from '../../conta/servico';
import type { Cidade } from '../../lib/cidades';
import { dinheiro } from '../../lib/moedas';
import { buscarParaOndeDa, cabeNoBolso, comFoto, type DestinoVoo, type ParaOndeDaResposta } from '../../lib/paraOndeDa';
import { NOME_PAIS } from '../../lib/lugares';
import { diaMes } from '../../lib/voos';
import { usePlano } from '../../state/plano';
import { Abas } from '../../ui/abas';
import { FotosQuePassam } from '../../ui/FotosQuePassam';
import { DESTINOS_COM_FOTO } from '../../ui/foto';
import { Info } from '../../ui/info';
import { Voltar } from '../../ui/pecas';
import { SugestoesCidade, useCampoCidade } from '../../ui/sugestoesCidade';
import { campo, Rotulo } from '../viagens/comum';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const num = (t: string) => (t ? Math.round(Number(t.replace(/\./g, '').replace(',', '.')) * 100) || 0 : 0);
const POR_VEZ = 12;

/** Para onde dá (D-113): a pessoa diz quanto tem; o app mostra os destinos com passagem que cabe, com foto. */
export function ParaOndeDa() {
  const navegar = useNavigate();
  const [params, setParams] = useSearchParams();
  const [valor, setValor] = useState(deUrl(params.get('v')));
  const [noites, setNoites] = useState(5);
  const [pessoas, setPessoas] = useState(1);
  const { origem } = usePlano();
  const [saida, setSaida] = useState<Cidade | null>(origem);
  const [trocar, setTrocar] = useState(false);
  const campoSaida = useCampoCidade('', null);
  const [resposta, setResposta] = useState<ParaOndeDaResposta | null | undefined>(undefined);
  const [daOutra, setDaOutra] = useState(false);
  const [quantos, setQuantos] = useState(POR_VEZ);

  useEffect(() => {
    if (saida) return;
    void carregarPerfil().then((pf) => { if (pf?.origem) { setSaida(pf.origem); usePlano.setState({ origem: pf.origem }); } });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!campoSaida.escolhida) return;
    setSaida(campoSaida.escolhida); setTrocar(false); void salvarCidadeDeSaida(campoSaida.escolhida);
  }, [campoSaida.escolhida]);
  const aeroporto = saida?.aeroportos?.[0]?.iata;
  useEffect(() => {
    setResposta(undefined);
    if (!aeroporto) return;
    let valida = true;
    void buscarParaOndeDa(aeroporto, noites, pessoas).then((l) => { if (valida) setResposta(l); });
    return () => { valida = false; };
  }, [aeroporto, noites, pessoas]);
  // O valor vai para o endereço: voltar da viagem aberta mantém a resposta.
  useEffect(() => { const t = setTimeout(() => setParams(valor ? { v: paraUrl(valor) } : {}, { replace: true }), 400); return () => clearTimeout(t); }, [valor]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setQuantos(POR_VEZ), [valor, noites, pessoas, daOutra]);
  useEffect(() => setDaOutra(false), [aeroporto]);

  const alt = resposta?.alternativa ?? null;
  const usandoOutra = daOutra && !!alt;
  const lista = resposta === undefined ? undefined : resposta === null ? null : usandoOutra ? alt!.lista : resposta.lista;
  const deOnde = usandoOutra ? alt!.nome : saida?.nome;
  const centavos = num(valor);
  const [fotos, setFotos] = useState<Set<string>>(new Set());
  useEffect(() => {
    const ids = [...(resposta?.lista ?? []), ...(resposta?.alternativa?.lista ?? [])].map((d) => d.destino.id);
    void comFoto(ids).then(setFotos);
  }, [resposta]);
  const temFoto = (d: DestinoVoo) => fotos.has(d.destino.id) || DESTINOS_COM_FOTO.includes(d.destino.nome);
  const cabem = lista && centavos ? cabeNoBolso(lista, { valor: centavos, pessoas }) : [];
  const maisBarato = lista?.[0] ?? null;
  const r = (c: number) => dinheiro(c, 'BRL', 0);
  const abrir = (d: DestinoVoo) => {
    const n = Math.round((Date.parse(d.voo.volta) - Date.parse(d.voo.ida)) / 86_400_000);
    navegar(`/viagens/nova?d=${d.destino.id}&ida=${d.voo.ida}&noites=${n}&pessoas=${pessoas}${usandoOutra ? `&sai=${alt!.iata}` : ''}${valor ? `&g=${paraUrl(valor)}` : ''}`);
  };
  const perguntarSaida = !saida || trocar;

  return (
    <main className="tela" data-tela="para-onde-da" data-real="para-onde-da">
      <div style={{ padding: 'calc(20px + env(safe-area-inset-top)) 20px 0' }}>
        <Voltar para="/inicio" />
        <h1 style={{ margin: '6px 0 0', font: "600 26px/31px 'Lexend Exa'", letterSpacing: '-0.02em' }}>Para onde dá?</h1>
        <Rotulo><label htmlFor="valor">Quanto você tem para a viagem</label></Rotulo>
        <CampoDinheiro id="valor" placeholder="2.000,00" valor={valor} autoFocus={!valor} aoMudar={setValor} />
        <div className="pod-ajustes">
          <Contador rotulo="Noites" valor={noites} menor={2} maior={14} aoMudar={setNoites} nome="noite" />
          <Contador rotulo="Pessoas" valor={pessoas} menor={1} maior={9} aoMudar={setPessoas} nome="pessoa" />
        </div>
        {perguntarSaida ? (
          <div style={{ marginTop: '12px' }}>
            <input id="saida" className="r-input" placeholder="De qual cidade você sai?" aria-label="Cidade de onde você sai" autoFocus={!saida} value={campoSaida.texto}
              onChange={(e) => campoSaida.digitar(e.target.value)} onFocus={campoSaida.focar} {...campoSaida.atributos} aria-expanded={campoSaida.sugestoes.length > 0} style={campo} />
            <SugestoesCidade campo={campoSaida} />
          </div>
        ) : (
          <p className="pod-saida">Saindo de {deOnde}{' '}
            {usandoOutra ? <button type="button" className="r-btn" onClick={() => setDaOutra(false)}>Voltar para {saida.nome}</button>
              : <button type="button" className="r-btn" onClick={() => setTrocar(true)}>Trocar</button>}
          </p>
        )}

        {alt && !usandoOutra && lista ? (
          <div className="pod-outra">
            <b>Saindo de {alt.nome} há mais opções.</b>
            <span>{alt.lista.length} destinos, a {alt.km} km daqui.</span>
            <button type="button" className="r-btn" onClick={() => { setDaOutra(true); window.scrollTo({ top: 0 }); }}>Ver saindo de {alt.nome}</button>
          </div>
        ) : null}
        {!saida ? <p className="pod-status" role="status">Diga de onde sai e mostramos para onde dá.</p>
          : !aeroporto ? null
          : lista === undefined ? <p className="pod-status" role="status">Procurando passagens…</p>
          : !lista?.length ? <p className="pod-status" role="status">Sem passagens vistas saindo de {deOnde} agora.</p>
          : !centavos ? (
            <p className="pod-status" role="status">Diga quanto tem. Passagens a partir de {r(maisBarato!.voo.preco * pessoas)}.</p>
          ) : !cabem.length ? (
            <div className="pod-status" role="status">
              <b>Com {r(centavos)} ainda não dá.</b>
              <span>A mais barata: {maisBarato!.destino.nome}, {r(maisBarato!.voo.preco * pessoas)}{pessoas > 1 ? ` para ${pessoas}` : ''}.</span>
            </div>
          ) : (
            <>
              <p className="pod-titulo" role="status">{cabem.length === 1 ? '1 lugar cabe no seu bolso' : `${cabem.length} lugares cabem no seu bolso`}</p>
              <div className="pod-lista" role="list">
                {cabem.slice(0, quantos).map((d) => (
                  <button key={d.destino.id} type="button" role="listitem" className={temFoto(d) ? 'r-btn pod-cartao' : 'r-btn pod-cartao sem-foto'} onClick={() => abrir(d)}
                    aria-label={`${d.destino.nome}: passagem ${r(d.passagem)}, sobram ${r(d.sobra)}`}>
                    {temFoto(d) ? <><FotosQuePassam destinoId={d.destino.id} nome={d.destino.nome} /><span className="pod-cartao-sombra" aria-hidden="true" /></> : null}
                    <span className="pod-cartao-texto">
                      <b>{d.destino.nome}</b>
                      <span>{d.destino.pais === 'BR' ? d.destino.regiao : NOME_PAIS[d.destino.pais] ?? d.destino.pais} · {diaMes(d.voo.ida)} a {diaMes(d.voo.volta)} · {d.noites} {d.noites === 1 ? 'noite' : 'noites'}</span>
                      <span className="pod-passagem">Passagem {r(d.passagem)}{pessoas > 1 ? ` para ${pessoas}` : ''}{d.voo.cia || d.voo.companhia ? <LogoCia cia={d.voo.cia} nome={d.voo.companhia} /> : null}</span>
                      <span className="pod-sobra">Sobram {r(d.sobra)}{d.sobraPorDia > 0 ? ` (${r(d.sobraPorDia)} por noite${pessoas > 1 ? ` para ${pessoas}` : ''})` : ''}</span>
                    </span>
                  </button>
                ))}
              </div>
              {cabem.length > quantos ? (
                <button type="button" className="r-btn pod-mais" onClick={() => setQuantos(quantos + POR_VEZ)}>Ver mais ({cabem.length - quantos})</button>
              ) : null}
            </>
          )}
        <Info rotulo="Como calculamos" style={{ marginTop: '12px' }}>
          Passagem ida e volta mais barata vista no Aviasales nos últimos dias, saindo da sua cidade, nos próximos 4 meses.
          Pode ter mudado. O que sobra é para hotel, comida e passeios; eles ainda não estão na conta.{usandoOutra ? ` A ida até ${alt!.nome} também não está.` : ''}
        </Info>
        <div style={{ height: '96px' }} />
      </div>
      <Abas ativa="inicio" />
    </main>
  );
}

function Contador({ rotulo, valor, menor, maior, aoMudar, nome }: { rotulo: string; valor: number; menor: number; maior: number; aoMudar: (n: number) => void; nome: string }) {
  return (
    <div className="pod-contador">
      <span>{rotulo}</span>
      <div>
        <button type="button" className="r-btn" aria-label={`Menos uma ${nome}`} onClick={() => aoMudar(Math.max(menor, valor - 1))}>−</button>
        <output aria-live="polite">{valor}</output>
        <button type="button" className="r-btn" aria-label={`Mais uma ${nome}`} onClick={() => aoMudar(Math.min(maior, valor + 1))}>+</button>
      </div>
    </div>
  );
}
