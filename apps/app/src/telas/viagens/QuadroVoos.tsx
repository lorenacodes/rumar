import { useState } from 'react';

import { dinheiro } from '../../lib/moedas';
import { paraCampo } from '../../lib/quemFoi';
import { detalheVoo, diaHora, diaMes, maisBarato, type Voo, type Voos } from '../../lib/voos';
import { Check } from '../../ui/check';
import { Info } from '../../ui/info';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** Passagens vistas para as datas da viagem (D-107): o voo do dia, o aviso do mais barato e outras opções. */
export function QuadroVoos({ voos, passagem, usar, pessoas }: { voos: Voos; passagem: number; usar: (valor: string) => void; pessoas: number }) {
  const [todas, setTodas] = useState(false);
  const barato = maisBarato(voos);
  const visiveis = todas ? voos.opcoes : voos.opcoes.slice(0, voos.exato ? 0 : 2);
  const escondidas = voos.opcoes.length - visiveis.length;

  const Linha = ({ v, destaque }: { v: Voo; destaque?: boolean }) => (
    <div className={destaque ? 'voo voo-destaque' : 'voo'}>
      <div className="voo-texto">
        <span>Ida {diaHora(v.ida, v.idaHora)}</span>
        <span>Volta {diaHora(v.volta, v.voltaHora)}</span>
        {detalheVoo(v) ? <small>{detalheVoo(v)}</small> : null}
      </div>
      <span className="voo-preco">
        <b>{dinheiro(v.preco, 'BRL', 0)}</b>
        <small>por pessoa</small>
        {pessoas > 1 ? <small>{dinheiro(v.preco * pessoas, 'BRL', 0)} para {pessoas}</small> : null}
      </span>
      <div className="voo-acoes">
        {passagem !== v.preco
          ? <button type="button" className="r-btn voo-usar" onClick={() => usar(paraCampo(v.preco))}>Usar</button>
          : <span className="voo-na-conta"><Check />Na conta</span>}
        <a href={v.link} target="_blank" rel="noopener noreferrer sponsored">Ver</a>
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
      {!voos.exato && !voos.opcoes.length && voos.doMes ? (
        <>
          <p className="voos-titulo">Em {MESES[Number(voos.doMes.ida.slice(5, 7)) - 1]}, a partir de</p>
          <Linha v={voos.doMes} />
        </>
      ) : null}
      <Info rotulo="De onde vem">
        Preços por pessoa vistos no Aviasales nos últimos dias. Podem ter mudado.{pessoas > 1 ? ` O total multiplica por ${pessoas}; com mais gente o preço pode subir.` : ''} Hora só aparece quando a fonte informa. Comprando pelo link, o Bo Vair ganha uma comissão.
      </Info>
    </section>
  );
}
