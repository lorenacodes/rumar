/**
 * "Quanto gasta quem foi" (D-105): mediana por pessoa por dia de comida, transporte e passeios, a partir dos gastos
 * anotados durante viagens reais. O banco só devolve com 5 ou mais pessoas diferentes (últimos 12 meses).
 */
import { supabase } from './supabase';

export interface QuemFoi { porDia: number; faixaMin: number; faixaMax: number; comida: number; transporte: number; passeios: number; pessoas: number; desde: string; ate: string }

export async function gastoDeQuemFoi(destinoId: string): Promise<QuemFoi | null> {
  const { data, error } = await supabase.rpc('custo_de_quem_foi', { p_destino: destinoId });
  const r = !error && Array.isArray(data) ? data[0] : null;
  if (!r || !r.por_pessoa_dia_centavos) return null;
  return { porDia: Number(r.por_pessoa_dia_centavos), faixaMin: Number(r.faixa_min_centavos), faixaMax: Number(r.faixa_max_centavos), comida: Number(r.comida_centavos), transporte: Number(r.transporte_centavos), passeios: Number(r.passeios_centavos), pessoas: r.pessoas, desde: r.desde, ate: r.ate };
}

export interface HospedagemQuemFoi { porNoite: number; faixaMin: number; faixaMax: number; pessoas: number }

/** D-114: quanto quem foi pagou por noite (o quarto todo). Só com 5 ou mais pessoas diferentes. */
export async function hospedagemDeQuemFoi(destinoId: string): Promise<HospedagemQuemFoi | null> {
  const { data, error } = await supabase.rpc('hospedagem_de_quem_foi', { p_destino: destinoId });
  const r = !error && Array.isArray(data) ? data[0] : null;
  if (!r || !r.por_noite_centavos) return null;
  return { porNoite: Number(r.por_noite_centavos), faixaMin: Number(r.faixa_min_centavos), faixaMax: Number(r.faixa_max_centavos), pessoas: r.pessoas };
}

/** Valor para o campo (reais, sem centavos quebrados): "185" ou "185,50". */
/** Centavos → texto do campo de dinheiro ("1.261,00"). */
export const paraCampo = (c: number) => (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
