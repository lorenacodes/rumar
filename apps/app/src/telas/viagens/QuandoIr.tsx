import { useEffect, useRef } from 'react';

import { dinheiro } from '../../lib/moedas';
import { mesesAte } from '../../lib/poupanca';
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
  // D-122: sem hotel e dia a dia anotados, não dizemos "dá para ir". Mostramos o que sobra depois da passagem,
  // por dia, para a pessoa ver se o resto cabe. Só com números dela e da passagem vista; nada estimado.
  const soPassagem = temDinheiro && !outros && Boolean(s.voo);
  // O mês em foco é o da data escolhida (tocar num mês troca); sem nenhum, o sugerido.
  const voos = meses.map((m) => m.voo).filter((v): v is Voo => Boolean(v));
  const foco = voos.find((v) => v.ida === dataIda) ?? alvo;
  const teraEm = (v: Voo) => guardado + mensal * mesesAte(hoje, v.ida);
  const sobraEm = (v: Voo) => teraEm(v) - v.preco * pessoas;
  const dias = Math.max(1, (noites ?? noitesDe(foco)) + 1);
  const porDia = (v: Voo) => Math.floor(Math.max(0, sobraEm(v)) / dias / 100) * 100;
  const tera = teraEm(foco);
  const passagem = foco.preco * pessoas;
  const sobra = Math.max(0, tera - passagem);
  // Mês com mais folga por dia: é o que a pessoa compara (não só o preço da passagem).
  const maisFolga = soPassagem ? voos.reduce<Voo | null>((a, v) => (!a || sobraEm(v) > sobraEm(a) ? v : a), null) : null;

  return (
    <section className={soMeses ? 'quando-ir so-meses' : 'quando-ir'} aria-label="Quando dá para ir">
      {soMeses ? <span className="quando-ir-sub">Passagem mais barata de cada mês. Toque para trocar a data.</span> : null}
      {soMeses ? null : <>
      <b className="quando-ir-titulo">
        {!temDinheiro ? `Mais barato em ${nomeMes(alvo.ida)}.`
          : s.voo ? (soPassagem ? `Em ${nomeMes(foco.ida)}, sobram ${r(porDia(foco))} por dia.` : `Dá para ir em ${nomeMes(s.voo.ida)}.`)
          : 'Ainda não dá nos próximos meses.'}
      </b>
      {soPassagem ? null : <span className="quando-ir-sub">
        {temDinheiro && !s.voo
          ? `Guardando ${r(s.mensalParaBarato)} por mês, dá em ${nomeMes(s.barato.ida)}.`
          : `Passagem ${r(alvo.preco)} por pessoa, saindo ${diaMes(alvo.ida)}.`}
      </span>}
      {soPassagem ? (
        <div className="quando-ir-conta">
          <span className="quando-ir-sub">Para hotel, comida e passeios, depois da passagem.</span>
          <div className="quando-ir-barra" role="img" aria-label={`Você terá ${r(tera)}: passagem ${r(passagem)}, sobra ${r(sobra)}`}>
            <span className="quando-ir-barra-passagem" style={{ width: `${Math.min(100, Math.round((passagem / Math.max(tera, passagem)) * 100))}%` }} />
          </div>
          <div className="quando-ir-legenda">
            <span>Passagem <b>{r(passagem)}</b></span>
            <span>Sobra <b>{r(sobra)}</b></span>
          </div>
          <span className="quando-ir-total">Você terá {r(tera)} em {nomeMes(foco.ida)}.</span>
          {passagem * 2 > tera ? <span className="quando-ir-alerta">A passagem leva mais da metade.</span> : null}
        </div>
      ) : null}
      {/* Só com a passagem, os meses lado a lado são a escolha: um botão empurraria um mês sem saber do hotel. */}
      {foco.ida !== dataIda && !soPassagem ? (
        <button type="button" className="r-btn quando-ir-botao" onClick={() => escolher(foco)}>Ir em {diaMes(foco.ida)}{noitesDe(foco) !== noites && noites ? ` · ${noitesDe(foco)} noites` : ''}</button>
      ) : null}
      </>}
      <div className="quando-ir-meses" role="list" ref={faixa}>
        {meses.filter((m) => m.voo).map((m) => (
          <button key={m.mes} type="button" role="listitem" className={m.voo!.ida === dataIda ? 'r-btn quando-ir-mes escolhido' : 'r-btn quando-ir-mes'}
            onClick={() => escolher(m.voo!)} aria-label={`${nomeMes(m.mes)}: passagem ${r(m.voo!.preco)}, saindo ${diaMes(m.voo!.ida)}${soPassagem ? `, sobra ${r(porDia(m.voo!))} por dia` : ''}`}>
            <span>{nomeMes(m.mes).slice(0, 3)}</span>
            <b>{r(m.voo!.preco)}</b>
            {soPassagem ? (sobraEm(m.voo!) > 0
              ? <small className={m.voo === maisFolga ? 'folga' : undefined}>{r(porDia(m.voo!))}/dia</small>
              : <small className="falta">falta {r(-sobraEm(m.voo!))}</small>) : null}
          </button>
        ))}
      </div>
      <Info rotulo="Como calculamos">
        A passagem mais barata vista no Aviasales em cada mês, nos últimos dias. Pode ter mudado. Somamos o que você
        anotou de hospedagem e dia a dia e 10% para imprevistos. Sem juros. Sem hotel e dia a dia anotados, mostramos o
        que sobra depois da passagem (o que você terá guardado até a ida, menos a passagem de todos), dividido pelos dias
        da viagem.
      </Info>
    </section>
  );
}
