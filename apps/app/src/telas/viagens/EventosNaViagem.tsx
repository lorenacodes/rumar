import { useEffect, useState } from 'react';
import { eventosNasDatas, type EventoDestino } from '../../lib/eventos';
import { Info } from '../../ui/info';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const dm = (d: string) => `${Number(d.slice(8, 10))} ${MESES[Number(d.slice(5, 7)) - 1]}`;
const quando = (e: EventoDestino) => (e.precisao === 'mes'
  ? (e.inicio.slice(0, 7) === e.fim.slice(0, 7) ? `Em ${MESES[Number(e.inicio.slice(5, 7)) - 1]}, datas a confirmar` : `De ${MESES[Number(e.inicio.slice(5, 7)) - 1]} a ${MESES[Number(e.fim.slice(5, 7)) - 1]}, datas a confirmar`)
  : e.inicio === e.fim ? dm(e.inicio) : `${dm(e.inicio)} a ${dm(e.fim)}`);

/** Roteiro (D-130): grandes eventos que acontecem no destino nas datas da viagem. Só aparece quando há. */
export function EventosNaViagem({ destinoId, ida, volta }: { destinoId: string | null | undefined; ida: string; volta: string }) {
  const [eventos, setEventos] = useState<EventoDestino[]>([]);
  useEffect(() => { setEventos([]); if (destinoId) void eventosNasDatas(destinoId, ida, volta).then(setEventos); }, [destinoId, ida, volta]);
  if (!eventos.length) return null;
  return (
    <section aria-label="Na cidade nessas datas" data-eventos-viagem style={{ marginTop: '14px', padding: '14px 16px', borderRadius: '12px', background: 'var(--cartao-1)' }}>
      <b style={{ display: 'block', font: "600 17px/22px 'Lexend Exa'" }}>Na cidade nessas datas</b>
      <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0, display: 'grid', gap: '10px' }}>
        {eventos.map((e) => (
          <li key={e.id}>
            <span style={{ display: 'block', font: "600 15px/20px 'Open Sans'" }}>{e.nome}</span>
            <span style={{ display: 'block', fontSize: '14px', lineHeight: '19px' }}>{e.resumo}</span>
            <span style={{ display: 'block', fontSize: '13px', color: 'var(--texto-sec)', marginTop: '2px' }}>{quando(e)}</span>
          </li>
        ))}
      </ul>
      <Info rotulo="Fonte" style={{ marginTop: '6px' }}>
        Lista dos grandes eventos de cada cidade, conferida na Wikipédia.{' '}
        {eventos.map((e, i) => <a key={e.id} href={e.fonte_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--azul)' }}>{i ? ' · ' : ''}{e.nome}</a>)}.
        Confira a programação oficial antes de ir.
      </Info>
    </section>
  );
}
