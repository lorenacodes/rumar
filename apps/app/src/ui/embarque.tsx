import type { ReactNode } from 'react';
import { FotosQuePassam } from './FotosQuePassam';

/**
 * Cartão de embarque (D-137): a viagem em destaque, com foto, rota De → Para, ida, noites e contagem.
 * Usado no Início (próxima viagem) e no topo de Viagens (a mais próxima ou a que está acontecendo).
 */
export function CartaoEmbarque({ destino, destinoId, origem, dataIda, noites, selo, topo, aviso, lembrete, aoTocar, rotulo }: {
  destino: string; destinoId: string | null; origem?: string | null; dataIda: string; noites: number;
  selo: string; topo?: string | null; aviso?: ReactNode; lembrete?: string | null; aoTocar: () => void; rotulo: string;
}) {
  const ida = new Date(`${dataIda}T12:00:00Z`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '').replace(' de ', ' ');
  return (
    <button type="button" onClick={aoTocar} aria-label={rotulo}
      className="r-btn embarque" style={{ display: 'block', width: '100%', marginTop: '14px', textAlign: 'left', color: '#fff' }}>
      <span className="embarque-foto">
        <FotosQuePassam destinoId={destinoId} nome={destino} />
        <span aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 1, background: 'linear-gradient(180deg, rgba(0,0,0,0) 45%, rgba(0,0,0,.6) 100%)' }} />
        <span style={{ position: 'absolute', left: 20, bottom: 16, right: 20, zIndex: 2 }}>
          {topo ? <span style={{ display: 'block', font: "500 14px/18px 'Open Sans'", opacity: 0.92 }}>{topo}</span> : null}
          {aviso}
        </span>
      </span>
      <span className="embarque-canhoto">
        <span className="embarque-rota">
          <span><small>De</small><b>{origem ?? 'Sua cidade'}</b></span>
          <svg className="embarque-aviao" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" transform="rotate(90 12 12)" /></svg>
          <span style={{ textAlign: 'right' }}><small>Para</small><b>{destino}</b></span>
        </span>
        <span className="embarque-rodape">
          <span><small>Ida</small><b>{ida}</b></span>
          <span><small>Noites</small><b>{noites}</b></span>
          <span className="embarque-faltam">{selo}</span>
        </span>
        {lembrete ? <span className="embarque-lembrete">{lembrete}</span> : null}
      </span>
    </button>
  );
}
