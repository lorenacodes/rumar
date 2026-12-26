import { useEffect, useRef } from 'react';

import { dinheiro } from '../../lib/moedas';
import { diaMes, noitesDoVoo, sugerirMes, type MesVoo, type Voo } from '../../lib/voos';
import { Info } from '../../ui/info';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const nomeMes = (iso: string) => MESES[Number(iso.slice(5, 7)) - 1] ?? '';

/**
 * Quando dá para ir (D-112): com o que a pessoa tem e guarda por mês, o primeiro mês em que a viagem cabe,
 * usando a passagem mais barata vista em cada mês. Tocar num mês escolhe aquele voo (data e noites).
 */
export function QuandoIr({ meses, hoje, guardado, mensal, pessoas, outros, dataIda, escolher, soMeses = false, noites }: {
  meses: MesVoo[]; hoje: string; guardado: number; mensal: number; pessoas: number; outros: number; dataIda: string; escolher: (v: Voo) => void;
  /** Noites da viagem: se o voo tem outras, o botão diz quantas (escolher muda a viagem). */
  noites?: number;
  /** Passo da passagem (D-115): só a faixa de meses, para trocar a data; o voo aparece logo abaixo. */
  soMeses?: boolean;
}) {
  const faixa = useRef<HTMLDivElement>(null);
  // O mês escolhido fica à vista na faixa (pode estar além da borda da tela).
  useEffect(() => {
    const el = faixa.current?.querySelector<HTMLElement>('.escolhido');
    if (el && faixa.current) faixa.current.scrollLeft = el.offsetLeft - faixa.current.offsetLeft - 16;
  }, [dataIda, meses]);
  const s = sugerirMes({ meses, hoje, guardado, mensal, pessoas, outros });
  if (!s) return null;
  const temDinheiro = guardado > 0 || mensal > 0;
  const alvo = temDinheiro ? s.voo ?? s.barato : s.barato;
  const r = (c: number) => dinheiro(c, 'BRL', 0);
  const noitesDe = noitesDoVoo;

  return (
    <section className={soMeses ? 'quando-ir so-meses' : 'quando-ir'} aria-label="Quando dá para ir">
      {soMeses ? <span className="quando-ir-sub">Passagem mais barata de cada mês. Toque para trocar a data.</span> : null}
      {soMeses ? null : <>
      <b className="quando-ir-titulo">
        {!temDinheiro ? `Mais barato em ${nomeMes(alvo.ida)}.`
          : s.voo ? `Dá para ir em ${nomeMes(s.voo.ida)}.`
          : 'Ainda não dá nos próximos meses.'}
      </b>
      <span className="quando-ir-sub">
        {temDinheiro && !s.voo
          ? `Guardando ${r(s.mensalParaBarato)} por mês, dá em ${nomeMes(s.barato.ida)}.`
          : `Passagem ${r(alvo.preco)} por pessoa, saindo ${diaMes(alvo.ida)}.`}
      </span>
      {temDinheiro && !outros ? <span className="quando-ir-sub">Só com a passagem.</span> : null}
      {alvo.ida !== dataIda ? (
        <button type="button" className="r-btn quando-ir-botao" onClick={() => escolher(alvo)}>Ir em {diaMes(alvo.ida)}{noitesDe(alvo) !== noites && noites ? ` · ${noitesDe(alvo)} noites` : ''}</button>
      ) : null}
      </>}
      <div className="quando-ir-meses" role="list" ref={faixa}>
        {meses.filter((m) => m.voo).map((m) => (
          <button key={m.mes} type="button" role="listitem" className={m.voo!.ida === dataIda ? 'r-btn quando-ir-mes escolhido' : 'r-btn quando-ir-mes'}
            onClick={() => escolher(m.voo!)} aria-label={`${nomeMes(m.mes)}: passagem ${r(m.voo!.preco)}, saindo ${diaMes(m.voo!.ida)}`}>
            <span>{nomeMes(m.mes).slice(0, 3)}</span>
            <b>{r(m.voo!.preco)}</b>
          </button>
        ))}
      </div>
      <Info rotulo="Como calculamos">
        A passagem mais barata vista no Aviasales em cada mês, nos últimos dias. Pode ter mudado. Somamos o que você
        anotou de hospedagem e dia a dia e 10% para imprevistos. Sem juros.
      </Info>
    </section>
  );
}
