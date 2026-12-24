import { supabase } from './supabase';
import { distanciaKm } from './planejador';

/** Hospedagem da base da cidade (OpenStreetMap), com a distância em linha reta até um ponto. */
export interface HospedagemPerto { id: string; nome: string; endereco: string | null; lat: number; lon: number; tipo: string | null; foto: string | null; estrelas: number | null; km: number }

// Motel no Brasil não é hospedagem de viagem; camping não costuma ser o que a pessoa procura no centro.
const FORA = new Set(['motel', 'camp_site', 'caravan_site']);

/** As n mais perto do ponto, sem repetir nome (a mesma rede aparece duplicada no mapa). */
export function maisPerto<T extends { nome: string; lat: number; lon: number; tipo?: string | null }>(lista: T[], centro: { lat: number; lon: number }, n: number): (T & { km: number })[] {
  const vistos = new Set<string>();
  return lista
    .filter((h) => Number.isFinite(h.lat) && Number.isFinite(h.lon) && !FORA.has(h.tipo ?? ''))
    .map((h) => ({ ...h, km: distanciaKm(centro, h) }))
    .sort((a, b) => a.km - b.km)
    .filter((h) => { const k = h.nome.trim().toLowerCase(); if (vistos.has(k)) return false; vistos.add(k); return true; })
    .slice(0, n);
}

/** "600 m" ou "1,2 km". */
export function textoKm(km: number): string {
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`;
  return `${(Math.round(km * 10) / 10).toLocaleString('pt-BR')} km`;
}

export async function hospedagensPerto(destinoId: string, centro: { lat: number; lon: number }, n = 6): Promise<HospedagemPerto[]> {
  for (const graus of [0.045, 0.15]) {
    const dLon = graus / Math.max(0.2, Math.cos((centro.lat * Math.PI) / 180));
    const { data, error } = await supabase.from('lugares').select('id, nome, endereco, lat, lon, tipo, foto, estrelas')
      .eq('destino_id', destinoId).eq('categoria', 'hospedagem').eq('ativo', true)
      .gte('lat', centro.lat - graus).lte('lat', centro.lat + graus).gte('lon', centro.lon - dLon).lte('lon', centro.lon + dLon).limit(400);
    if (error) return [];
    const perto = maisPerto((data ?? []) as Omit<HospedagemPerto, 'km'>[], centro, n);
    if (perto.length >= Math.min(3, n) || graus === 0.15) return perto;
  }
  return [];
}
