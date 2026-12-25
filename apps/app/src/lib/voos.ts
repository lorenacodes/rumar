/**
 * Passagem (D-106/D-107): preços ida e volta vistos nos últimos dias no Aviasales, pela função "voos"
 * (o token fica no servidor). Por pessoa, em reais. Não é busca ao vivo; sem preço visto, nada (nunca inventamos).
 */
import { supabase } from './supabase';

export interface Voo { preco: number; ida: string; volta: string; idaHora: string | null; voltaHora: string | null; escalas: number | null; companhia: string | null; vistoEm: string | null; link: string }
export interface Voos { exato: Voo | null; opcoes: Voo[]; doMes: Voo | null }

export async function buscarVoos(origem: string, destino: { lat: number; lon: number }, dataIda: string, noites: number, pessoas = 1): Promise<Voos | null> {
  const { data, error } = await supabase.functions.invoke('voos', { body: { origem, lat: destino.lat, lon: destino.lon, ida: dataIda, noites, pessoas } });
  if (error || !data || !Array.isArray(data.opcoes)) return null;
  const v = data as Voos;
  return v.exato || v.opcoes.length || v.doMes ? v : null;
}

/** "17/02 23:50" (ou só "17/02" quando a fonte não diz a hora). */
export const diaHora = (dia: string, h: string | null) => `${diaMes(dia)}${h ? ` ${h}` : ''}`;

/** "21/12" a partir de "2026-12-21". */
export const diaMes = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** "direto · Azul", "1 parada", "" */
export function detalheVoo(v: Voo): string {
  const e = v.escalas === null ? '' : v.escalas === 0 ? 'direto' : v.escalas === 1 ? '1 parada' : `${v.escalas} paradas`;
  return [e, v.companhia ?? ''].filter(Boolean).join(' · ');
}

/** Mais barato que vale avisar: as opções vêm do mais barato; precisa economizar R$ 50 ou mais. */
export function maisBarato(v: Voos): { voo: Voo; economia: number } | null {
  const o = v.opcoes[0];
  if (!o || !v.exato) return null;
  const economia = v.exato.preco - o.preco;
  return economia >= 5000 ? { voo: o, economia } : null;
}
