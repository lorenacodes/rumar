/**
 * Preço de passagem (D-106): menor ida e volta visto nos últimos dias no Aviasales, pela função "voos"
 * (o token fica no servidor). Por pessoa, em reais. Sem preço visto, devolve null (nunca inventamos).
 */
import { supabase } from './supabase';

export interface PrecoVoo { preco: number; de: string; para: string; ida: string; volta: string | null; vistoEm: string | null; link: string }

export async function precoDoVoo(origem: string, destino: { lat: number; lon: number }, dataIda: string, noites: number): Promise<PrecoVoo | null> {
  const { data, error } = await supabase.functions.invoke('voos', { body: { origem, lat: destino.lat, lon: destino.lon, mes: dataIda.slice(0, 7), ida: dataIda, noites } });
  if (error || !data || typeof data.preco !== 'number') return null;
  return data as PrecoVoo;
}

/** "21/12" a partir de "2026-12-21". */
export const diaMes = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
