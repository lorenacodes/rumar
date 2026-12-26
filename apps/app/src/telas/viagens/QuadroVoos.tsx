import { useState } from 'react';

import { dinheiro } from '../../lib/moedas';
import { detalheVoo, diaHora, diaMes, linkGoogleVoos, maisBarato, type Voo, type Voos } from '../../lib/voos';
import { Check } from '../../ui/check';
import { LogoCia } from '../../ui/LogoCia';
import { Info } from '../../ui/info';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** Passagens vistas para as datas da viagem (D-107): o voo do dia, o aviso do mais barato e outras opções. */
export function QuadroVoos({ voos, passagem, usar, pessoas, semDoMes = false, doMes = null, noites }: {
  voos: Voos; passagem: number; usar: (v: Voo) => void; pessoas: number;
  /** Noites da viagem: se o voo do mês tem outras, o título diz (26/12). */
  noites?: number;
  /** Voo mais barato do mês da data escolhida: quando o dia não tem voo, mostra esse para usar com um toque. */
  doMes?: Voo | null;
  /** A faixa de meses (D-115) já mostra o mais barato do mês: o cartão "a partir de" seria repetido. */
  semDoMes?: boolean;
}) {
  const [todas, setTodas] = useState(false);
  const barato = maisBarato(voos);
  const visiveis = todas ? voos.opcoes : voos.opcoes.slice(0, voos.exato ? 0 : 2);
  const escondidas = voos.opcoes.length - visiveis.length;

  const Linha = ({ v, destaque }: { v: Voo; destaque?: boolean }) => (
    <div className={destaque ? 'voo voo-destaque' : 'voo'}>
      <div className="voo-texto">
        {detalheVoo(v) ? <b className="voo-companhia"><LogoCia cia={v.cia} nome={v.companhia} resto={detalheVoo(v, true)} /></b> : null}
        <span>Ida {diaHora(v.ida, v.idaHora)}</span>
        <span>Volta {diaHora(v.volta, v.voltaHora)}</span>
      </div>
      <span className="voo-preco">
        <b>{dinheiro(v.preco, 'BRL', 0)}</b>
        <small>por pessoa</small>
        {v.vistoEm ? <small>visto {diaMes(v.vistoEm)}</small> : null}
        {pessoas > 1 ? <small>{dinheiro(v.preco * pessoas, 'BRL', 0)} para {pessoas}</small> : null}
      </span>
      <div className="voo-acoes">
        {passagem !== v.preco
          ? <button type="button" className="r-btn voo-usar" onClick={() => usar(v)}>Usar</button>
          : <span className="voo-na-conta"><Check />Na conta</span>}
        <a href={linkGoogleVoos(voos.de, voos.para, v)} target="_blank" rel="noopener noreferrer" aria-label={`Ver preço de hoje no Google Voos: ida ${diaMes(v.ida)}, volta ${diaMes(v.volta)}`}>Preço de hoje</a>
      </div>
    </div>
  );

  return (
    <section className="voos" aria-label="Passagens vistas">
      {voos.exato ? (
        <>
          <p className="voos-titulo">No seu dia</p>
          <Linha v={voos.exato} destaque />
        </>
      ) : voos.opcoes.length ? (
        <p className="voos-titulo">Perto do seu dia</p>
      ) : null}
      {barato ? (
        <p className="voos-barato">Saindo {diaMes(barato.voo.ida)} fica {dinheiro(barato.economia, 'BRL', 0)} mais barato.</p>
      ) : null}
      {visiveis.map((v) => <Linha key={`${v.ida}${v.volta}`} v={v} />)}
      {escondidas > 0 ? (
        <button type="button" className="r-btn voos-mais" onClick={() => setTodas(true)}>Ver outras opções ({escondidas})</button>
      ) : null}
      {!voos.exato && !voos.opcoes.length && voos.doMes && !semDoMes ? (
        <>
          <p className="voos-titulo">Em {MESES[Number(voos.doMes.ida.slice(5, 7)) - 1]}, a partir de</p>
          <Linha v={voos.doMes} />
        </>
      ) : null}
      {!voos.exato && !voos.opcoes.length && semDoMes ? (doMes ? (
        <>
          <p className="voos-titulo">{(() => {
            const n = Math.round((Date.parse(doMes.volta) - Date.parse(doMes.ida)) / 86_400_000);
            return noites && n !== noites ? `Sem voo de ${noites} noites nesse mês. O mais barato é de ${n} noites:` : 'Não vimos voo com essas datas. O mais barato do mês:';
          })()}</p>
          <Linha v={doMes} destaque />
        </>
      ) : <p className="voos-titulo">Sem voo visto no seu dia. Toque num mês acima.</p>) : null}
      <Info rotulo="De onde vem">
        Preços por pessoa vistos no Aviasales nos últimos dias. Podem ter mudado.{pessoas > 1 ? ` O total multiplica por ${pessoas}; com mais gente o preço pode subir.` : ''} Hora só aparece quando a fonte informa. "Preço de hoje" abre o Google Voos, que busca agora: se achar mais barato, digite o valor abaixo.
      </Info>
    </section>
  );
}
