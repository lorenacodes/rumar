import type { CSSProperties } from 'react';

/**
 * Campo de dinheiro com cara de app de banco (pedido da fundadora, 26/12/2026): símbolo da moeda fixo à
 * esquerda e centavos sempre visíveis ("4.000,00"). Digitando, os números entram pelos centavos
 * (5 → 0,05 → 0,50 → 5,00). Colar ou preencher um número sem vírgula ("4000") vale como reais inteiros.
 * O valor guardado é o texto já formatado; quem lê usa `centavosDoTexto`.
 */
const SIMBOLO: Record<string, string> = { BRL: 'R$', EUR: '€', USD: 'US$', GBP: '£', ARS: '$', CLP: '$', UYU: '$', MXN: '$', COP: '$', PEN: 'S/', JPY: '¥', CHF: 'CHF', CAD: 'C$', AUD: 'A$' };
export const simboloMoeda = (m = 'BRL') => SIMBOLO[m] ?? m;

const MAX_DIGITOS = 11;
export const textoDeCentavos = (c: number | null | undefined): string =>
  c ? (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '';

/** Lê "4.000,00", "4000", "4.000" ou "1500,5" em centavos. */
export function centavosDoTexto(t: string | null | undefined): number {
  if (!t) return 0;
  const n = t.includes(',') ? Number(t.replace(/\./g, '').replace(',', '.')) : Number(t.replace(/\./g, ''));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

/** O que a pessoa digitou ou colou → texto formatado. */
export function formatarDigitado(bruto: string): string {
  const digitos = bruto.replace(/\D/g, '').replace(/^0+/, '').slice(0, MAX_DIGITOS);
  if (!digitos) return '';
  // Sem vírgula e com mais de um número: foi colado/preenchido inteiro ("4000" = R$ 4.000,00).
  const c = !bruto.includes(',') && bruto.replace(/\D/g, '').length > 1 ? Number(digitos) * 100 : Number(digitos);
  return textoDeCentavos(c);
}

export function CampoDinheiro({ id, valor, aoMudar, moeda = 'BRL', rotulo, placeholder = '0,00', style, disabled, autoFocus }: {
  id?: string; valor: string; aoMudar: (v: string) => void; moeda?: string; rotulo?: string; placeholder?: string; style?: CSSProperties; disabled?: boolean; autoFocus?: boolean;
}) {
  const simbolo = simboloMoeda(moeda);
  // Valor antigo sem centavos (rascunho salvo antes) aparece já formatado.
  const mostrado = !valor ? '' : /,\d{2}$/.test(valor) ? valor : textoDeCentavos(centavosDoTexto(valor));
  return (
    <span className="campo-dinheiro" style={{ ['--simbolo' as string]: `${simbolo.length}ch`, ...style }}>
      <span className="campo-dinheiro-simbolo" aria-hidden="true">{simbolo}</span>
      <input id={id} className="r-input" type="text" inputMode="numeric" autoComplete="off" aria-label={rotulo} placeholder={placeholder} value={mostrado}
        disabled={disabled} autoFocus={autoFocus} onChange={(e) => aoMudar(formatarDigitado(e.target.value))} />
    </span>
  );
}

/** Valor no endereço (link entre telas): número simples em reais ("1500" ou "1500.5"). */
export const paraUrl = (t: string) => String(centavosDoTexto(t) / 100);
export const deUrl = (p: string | null): string => {
  if (!p) return '';
  const c = p.includes(',') ? centavosDoTexto(p) : Math.round(Number(p) * 100);
  return Number.isFinite(c) && c > 0 ? textoDeCentavos(c) : '';
};
