import type { CSSProperties, ReactNode } from 'react';

export const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export function periodo(dataIda: string, noites: number): string {
  const [a, m, d] = dataIda.split('-').map(Number);
  const fim = new Date(Date.UTC(a!, m! - 1, d! + noites));
  return `${d} ${MES[m! - 1]} → ${fim.getUTCDate()} ${MES[fim.getUTCMonth()]}`;
}
export function dataMais(dataIda: string, dias: number): string {
  const [a, m, d] = dataIda.split('-').map(Number);
  return new Date(Date.UTC(a!, m! - 1, d! + dias)).toISOString().slice(0, 10);
}
export const reais = (centavos: number) => (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
export const euros = (centavos: number) => (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'EUR', maximumFractionDigits: centavos % 100 ? 2 : 0 });

export const SELO: Record<string, string> = { cotado: 'Cotado', referencia: 'Referência', estimativa: 'Estimativa', informado: 'Informado por você' };

export function Selo({ tipo }: { tipo: string }) {
  return <span style={{ font: "600 12px 'Open Sans'", border: '1px solid currentColor', padding: '0 5px', whiteSpace: 'nowrap', color: tipo === 'cotado' ? 'var(--verde)' : 'var(--texto-sec)' }}>{SELO[tipo] ?? tipo}</span>;
}

export const Rotulo = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => (
  <div className="rotulo-secao" style={{ font: "700 15px/20px 'Open Sans'", color: 'var(--texto)', margin: '18px 0 6px', ...style }}>{children}</div>
);

export function Segmentos<T extends string>({ opcoes, valor, aoMudar, rotulo }: { opcoes: { id: T; nome: string }[]; valor: T; aoMudar: (v: T) => void; rotulo: string }) {
  return (
    <div role="tablist" aria-label={rotulo} style={{ display: 'flex', gap: '6px', overflowX: 'auto', margin: '0 -20px', padding: '0 20px 4px', scrollbarWidth: 'none' }}>
      {opcoes.map((o) => {
        const ativo = o.id === valor;
        return (
          <button key={o.id} type="button" role="tab" aria-selected={ativo} className="r-btn" onClick={() => aoMudar(o.id)}
            style={{ flex: 'none', height: '44px', padding: '0 14px', boxSizing: 'border-box', whiteSpace: 'nowrap', font: `${ativo ? 600 : 500} 14px 'Open Sans'`, ...(ativo ? { background: 'var(--fundo-escuro)', color: '#fff' } : { border: '1px solid var(--linha)' }) }}>
            {o.nome}
          </button>
        );
      })}
    </div>
  );
}

/** 27/12 (fundadora): partes da viagem como abas de texto com traço azul embaixo (menos botões empilhados). */
export function AbasDeTexto<T extends string>({ opcoes, valor, aoMudar, rotulo, icones }: { opcoes: { id: T; nome: string }[]; valor: T; aoMudar: (v: T) => void; rotulo: string; icones?: boolean }) {
  return (
    <div role="tablist" aria-label={rotulo} className={icones ? 'abas-texto abas-icones' : 'abas-texto'}>
      {opcoes.map((o) => (
        <button key={o.id} type="button" role="tab" aria-selected={o.id === valor} className="r-btn aba-texto" onClick={() => aoMudar(o.id)}>
          {icones ? <IconeAba id={o.id} /> : null}{o.nome}
        </button>
      ))}
    </div>
  );
}

/** Ícones de linha das partes da viagem (D-158). */
const TRACOS: Record<string, string> = {
  etapas: 'M5 21V4M5 4h11l-2 4 2 4H5',
  roteiro: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14',
  mapa: 'M12 21s-7-6.2-7-11.5A7 7 0 0119 9.5C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  hospedagem: 'M3 18V8M3 14h18v4M21 14v-2a3 3 0 00-3-3h-7v5M7 12.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3z',
  dinheiro: 'M3 7h18v12H3zM3 11h18M7 15h3',
  grupo: 'M9 12a3.2 3.2 0 100-6.4A3.2 3.2 0 009 12zM3 20c.8-3 3.2-4.5 6-4.5s5.2 1.5 6 4.5M17 11a2.5 2.5 0 100-5M17 13.5c2.2.2 3.6 1.5 4 4',
};
function IconeAba({ id }: { id: string }) {
  return (
    <svg className="aba-icone" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={TRACOS[id] ?? TRACOS.mapa} />
    </svg>
  );
}

export const botaoTexto: CSSProperties = { minHeight: '44px', color: 'var(--azul)', fontWeight: 600, fontSize: '15px' };
export const campo: CSSProperties = { display: 'block', width: '100%', boxSizing: 'border-box', borderBottom: '2px solid var(--texto)', padding: '8px 0', font: "500 18px 'Open Sans'", color: 'var(--texto)', background: 'transparent' };
