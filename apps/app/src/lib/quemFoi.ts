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

/** D-126: ônibus contado por quem fez o trecho. "onde" vem de lista fechada; o banco agrupa e não diz quem foi. */
export const ONDE_ONIBUS = { rodoviaria: 'Rodoviária', clickbus: 'ClickBus', buser: 'Buser', quero_passagem: 'Quero Passagem', site_empresa: 'Site da empresa', outro: 'Outro lugar' } as const;
export type OndeOnibus = keyof typeof ONDE_ONIBUS;
export interface OnibusQuemFoi { onde: OndeOnibus; menorIda: number; pessoas: number; mes: string }
const chaveCidade = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export async function onibusDeQuemFoi(a: string, b: string): Promise<OnibusQuemFoi[]> {
  const { data, error } = await supabase.rpc('onibus_de_quem_foi', { p_a: chaveCidade(a), p_b: chaveCidade(b) });
  if (error || !Array.isArray(data)) return [];
  return data.map((r: { onde: OndeOnibus; menor_ida_centavos: number; pessoas: number; ultimo_mes: string }) => ({ onde: r.onde, menorIda: Number(r.menor_ida_centavos), pessoas: Number(r.pessoas), mes: r.ultimo_mes }));
}

export async function contarOnibus(origem: string, destino: string, idaCentavos: number, onde: OndeOnibus): Promise<boolean> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return false;
  const { error } = await supabase.from('preco_onibus').upsert(
    { user_id: u.user.id, origem: chaveCidade(origem), destino: chaveCidade(destino), ida_centavos: idaCentavos, onde },
    { onConflict: 'user_id,origem,destino' },
  );
  return !error;
}

/** 28/12 (fundadora): onde quem usa o app ficou na cidade. Sem dizer quem nem quando; preço do meio só com 2+ pessoas. */
export interface HospedagemRecomendada { nome: string; tipo: string | null; link: string | null; lat: number; lon: number; pessoas: number; diaria: number | null }
export async function hospedagensDeQuemFoi(destinoId: string): Promise<HospedagemRecomendada[]> {
  const { data, error } = await supabase.rpc('hospedagens_de_quem_foi', { p_destino: destinoId });
  if (error || !Array.isArray(data)) return [];
  return data.map((r) => ({ nome: r.nome, tipo: r.tipo, link: r.link_mapa, lat: r.lat, lon: r.lon, pessoas: r.pessoas, diaria: r.diaria_centavos ? Number(r.diaria_centavos) : null }));
}
