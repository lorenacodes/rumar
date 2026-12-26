import { useEffect, useState } from 'react';
import { desligarAlertaPassagem, meusAvisosPassagem, type AvisoPassagem } from '../../lib/alertaPassagem';
import { dinheiro } from '../../lib/moedas';
import { Info } from '../../ui/info';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const dm = (d: string) => `${Number(d.slice(8, 10))} ${MESES[Number(d.slice(5, 7)) - 1]}`;
export const abaixo = (a: AvisoPassagem) => Math.round((1 - a.preco_centavos / a.comum_centavos) * 100);

/** O aviso de passagem barata desta viagem (D-129), se houver. */
export function useAvisoDaViagem(tripId: string | null | undefined): [AvisoPassagem | null, () => void] {
  const [aviso, setAviso] = useState<AvisoPassagem | null>(null);
  useEffect(() => {
    setAviso(null);
    if (tripId) void meusAvisosPassagem().then((l) => setAviso(l.find((a) => a.trip_id === tripId) ?? null));
  }, [tripId]);
  return [aviso, () => setAviso(null)];
}

/**
 * Dentro da viagem (D-129, 26/12): passagem pelo menos 20% abaixo do comum. Fica onde a pessoa cuida da viagem,
 * não no Início (pedido da fundadora: o Início não recebe tudo que é novo). No Início, só uma linha no cartão da viagem.
 */
export function AvisoPassagemDaViagem({ tripId }: { tripId: string }) {
  const [a, sumir] = useAvisoDaViagem(tripId);
  if (!a) return null;
  return (
    <section aria-label="Passagem barata" data-aviso-passagem style={{ marginTop: '14px', padding: '14px 16px', borderRadius: '12px', background: 'var(--fundo-escuro)', color: '#fff' }}>
      <span style={{ display: 'inline-block', padding: '3px 8px', borderRadius: '8px', background: 'var(--amarelo)', color: '#14171f', font: "700 13px 'Open Sans'" }}>{abaixo(a)}% abaixo do comum</span>
      <p style={{ margin: '8px 0 0', font: "500 15px/21px 'Open Sans'" }}>
        <b style={{ font: "700 20px 'Open Sans'" }}>{dinheiro(a.preco_centavos, 'BRL', 0)}</b> ida e volta
      </p>
      <p style={{ margin: '2px 0 0', font: "500 14px/20px 'Open Sans'", opacity: 0.9 }}>{dm(a.ida)} a {dm(a.volta)}{a.companhia ? ` · ${a.companhia}` : ''}</p>
      <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
        <a href={a.link} target="_blank" rel="noopener noreferrer" className="r-btn"
          style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', height: '46px', borderRadius: '12px', background: '#fff', color: '#14171f', font: "600 15px 'Open Sans'", textDecoration: 'none' }}>Ver passagem</a>
        <button type="button" className="r-btn" onClick={() => void desligarAlertaPassagem(a.trip_id).then((ok) => { if (ok) sumir(); })}
          style={{ flex: 'none', height: '46px', padding: '0 16px', borderRadius: '12px', background: 'rgba(255,255,255,.16)', color: '#fff', font: "600 15px 'Open Sans'" }}>Já comprei</button>
      </div>
      <Info rotulo="Como sabemos que está barata" escuro style={{ marginTop: '6px' }}>
        O comum em {MESES_LONGOS[Number(a.ida.slice(5, 7)) - 1]} é {dinheiro(a.comum_centavos, 'BRL', 0)} (meio de {a.amostras} preços ida e volta vistos no Aviasales).
        Preço por pessoa; pode mudar até a compra. Procuramos de hora em hora.
      </Info>
    </section>
  );
}
