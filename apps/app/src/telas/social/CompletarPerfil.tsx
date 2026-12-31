import type { ReactNode } from 'react';

import { Check } from '../../ui/check';

/**
 * "Complete seu perfil" (31/12, fundadora: "pense como no Instagram"). Cartões que deslizam, um passo por
 * cartão, cada um leva direto à tela que resolve. Os feitos ficam no fim, marcados. Some quando tudo está feito.
 */
export type ItemPerfil = { id: string; titulo: string; texto: string; botao: string; feito: boolean; icone: ReactNode; ir: () => void };

const tr = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
export const ICONES = {
  foto: <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" {...tr}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>,
  bio: <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" {...tr}><path d="M5 7h14M5 12h14M5 17h9" /></svg>,
  cidade: <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" {...tr}><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>,
  avaliar: <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" {...tr}><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" /></svg>,
  jeito: <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" {...tr}><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></svg>,
  amigo: <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" {...tr}><circle cx="9" cy="8.5" r="3.5" /><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5" /><path d="M17 7v6M14 10h6" /></svg>,
};

export function CompletarPerfil({ itens }: { itens: ItemPerfil[] }) {
  const feitos = itens.filter((i) => i.feito).length;
  if (feitos === itens.length) return null;
  const ordem = [...itens.filter((i) => !i.feito), ...itens.filter((i) => i.feito)];
  return (
    <section className="completar" aria-label="Complete seu perfil">
      <div className="completar-topo">
        <h2>Complete seu perfil</h2>
        <span><b>{feitos}</b> de {itens.length}</span>
      </div>
      <div className="completar-barra" aria-hidden="true"><span style={{ width: `${(feitos / itens.length) * 100}%` }} /></div>
      <ul className="completar-cartoes">
        {ordem.map((i) => (
          <li key={i.id} className={i.feito ? 'feito' : ''}>
            <span className="completar-icone">{i.feito ? <Check /> : i.icone}</span>
            <b>{i.titulo}</b>
            <small>{i.texto}</small>
            {i.feito ? <span className="completar-ok">Feito</span> : <button type="button" className="r-btn" onClick={i.ir}>{i.botao}</button>}
          </li>
        ))}
      </ul>
    </section>
  );
}
