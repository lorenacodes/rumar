import { supabase } from './supabase';
import { distanciaKm } from './planejador';
import { CATEGORIAS_LUGAR, type CategoriaLugar } from './lugares';

/** "Perto de você" (27/12): lugares com foto em volta de um ponto, do mais perto ao mais longe. Só o que temos na base. */
export interface LugarPerto { id: string; nome: string; categoria: CategoriaLugar; foto: string; km: number }

const FORA: CategoriaLugar[] = ['hospedagem'];

export async function lugaresPerto(destinoId: string, centro: { lat: number; lon: number }, tirar: string[] = [], n = 10): Promise<LugarPerto[]> {
  const d = 0.025; // ~2,5 km
  const { data, error } = await supabase.from('lugares').select('id, nome, categoria, foto, lat, lon, fama')
    .eq('destino_id', destinoId).eq('ativo', true).not('foto', 'is', null)
    .gte('lat', centro.lat - d).lte('lat', centro.lat + d).gte('lon', centro.lon - d).lte('lon', centro.lon + d).limit(300);
  if (error || !data) return [];
  const fora = new Set(tirar);
  // O mais interessante perto, não só o mais perto: fama (Wikipédias) pesa, a distância desconta; no máximo 2 por tipo.
  const lista = (data as { id: string; nome: string; categoria: CategoriaLugar; foto: string; lat: number; lon: number; fama: number | null }[])
    .filter((l) => !fora.has(l.id) && !FORA.includes(l.categoria) && l.categoria in CATEGORIAS_LUGAR && CATEGORIAS_LUGAR[l.categoria].roteiro)
    .map((l) => { const km = distanciaKm(centro, l); return { id: l.id, nome: l.nome, categoria: l.categoria, foto: l.foto, km, nota: Math.log2(2 + (l.fama ?? 0)) / (0.4 + km) }; })
    .sort((a, b) => b.nota - a.nota);
  const porTipo = new Map<string, number>();
  const saida: LugarPerto[] = [];
  for (const l of lista) {
    const c = porTipo.get(l.categoria) ?? 0;
    if (c >= 2) continue;
    porTipo.set(l.categoria, c + 1);
    saida.push({ id: l.id, nome: l.nome, categoria: l.categoria, foto: l.foto, km: l.km });
    if (saida.length >= n) break;
  }
  return saida;
}

/** "350 m · 5 min a pé" ou "1,8 km". A pé a 4,5 km/h, só até 2 km. */
export function textoDistancia(km: number): string {
  const dist = km < 1 ? `${Math.max(50, Math.round(km * 1000 / 50) * 50)} m` : `${km.toFixed(1).replace('.', ',')} km`;
  return km <= 2 ? `${dist} · ${Math.max(1, Math.round(km / 4.5 * 60))} min a pé` : dist;
}
