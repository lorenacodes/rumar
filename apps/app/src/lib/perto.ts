import { supabase } from './supabase';
import { distanciaKm } from './planejador';
import { CATEGORIAS_LUGAR, TIPOS_FORA, type CategoriaLugar } from './lugares';

/** "Perto de você" (27/12): lugares com foto em volta de um ponto, do mais perto ao mais longe. Só o que temos na base. */
export interface LugarPerto { id: string; nome: string; categoria: CategoriaLugar; foto: string; km: number; precoMin?: number | null; moeda?: string | null }
export interface OpcoesPerto { categorias?: CategoriaLugar[]; raioKm?: number; porTipo?: number; gratis?: boolean }

const FORA: CategoriaLugar[] = ['hospedagem'];

export async function lugaresPerto(destinoId: string, centro: { lat: number; lon: number }, tirar: string[] = [], n = 10, o: OpcoesPerto = {}): Promise<LugarPerto[]> {
  const d = (o.raioKm ?? 2.5) / 100; // graus, aproximado
  let q = supabase.from('lugares').select('id, nome, categoria, foto, lat, lon, fama, preco_min_centavos, preco_max_centavos, preco_moeda')
    .eq('destino_id', destinoId).eq('ativo', true).not('foto', 'is', null).not('tipo', 'in', `(${TIPOS_FORA.join(',')})`)
    .gte('lat', centro.lat - d).lte('lat', centro.lat + d).gte('lon', centro.lon - d).lte('lon', centro.lon + d);
  if (o.categorias) q = q.in('categoria', o.categorias);
  if (o.gratis) q = q.eq('preco_max_centavos', 0);
  const { data, error } = await q.limit(300);
  if (error || !data) return [];
  const fora = new Set(tirar);
  // O mais interessante perto, não só o mais perto: fama (Wikipédias) pesa, a distância desconta; no máximo 2 por tipo.
  const lista = (data as { id: string; nome: string; categoria: CategoriaLugar; foto: string; lat: number; lon: number; fama: number | null; preco_min_centavos: number | null; preco_moeda: string | null }[])
    .filter((l) => !fora.has(l.id) && !FORA.includes(l.categoria) && l.categoria in CATEGORIAS_LUGAR && CATEGORIAS_LUGAR[l.categoria].roteiro)
    .map((l) => { const km = distanciaKm(centro, l); return { id: l.id, nome: l.nome, categoria: l.categoria, foto: l.foto, km, precoMin: l.preco_min_centavos, moeda: l.preco_moeda, nota: Math.log2(2 + (l.fama ?? 0)) / (0.4 + km) }; })
    .sort((a, b) => b.nota - a.nota);
  const porTipo = new Map<string, number>();
  const saida: LugarPerto[] = [];
  for (const l of lista) {
    const c = porTipo.get(l.categoria) ?? 0;
    if (c >= (o.porTipo ?? 2)) continue;
    porTipo.set(l.categoria, c + 1);
    saida.push({ id: l.id, nome: l.nome, categoria: l.categoria, foto: l.foto, km: l.km, precoMin: l.precoMin, moeda: l.moeda });
    if (saida.length >= n) break;
  }
  return saida;
}

/** "350 m · 5 min a pé" ou "1,8 km". A pé a 4,5 km/h, só até 2 km. */
export function textoDistancia(km: number): string {
  const dist = km < 1 ? `${Math.max(50, Math.round(km * 1000 / 50) * 50)} m` : `${km.toFixed(1).replace('.', ',')} km`;
  return km <= 2 ? `${dist} · ${Math.max(1, Math.round(km / 4.5 * 60))} min a pé` : dist;
}

/** "Não pode perder": os mais conhecidos da cidade (artigos na Wikipédia), fora do roteiro, no máximo 2 por tipo. */
export async function naoPodePerder(destinoId: string, tirar: string[] = [], n = 10): Promise<Omit<LugarPerto, 'km'>[]> {
  const { data, error } = await supabase.from('lugares').select('id, nome, categoria, foto, fama, preco_min_centavos, preco_moeda')
    .eq('destino_id', destinoId).eq('ativo', true).not('foto', 'is', null).not('fama', 'is', null)
    .not('tipo', 'in', `(${TIPOS_FORA.join(',')})`).order('fama', { ascending: false }).limit(80);
  if (error || !data) return [];
  const fora = new Set(tirar);
  const porTipo = new Map<string, number>();
  const saida: Omit<LugarPerto, 'km'>[] = [];
  for (const l of data as { id: string; nome: string; categoria: CategoriaLugar; foto: string; preco_min_centavos: number | null; preco_moeda: string | null }[]) {
    if (fora.has(l.id) || FORA.includes(l.categoria) || !(l.categoria in CATEGORIAS_LUGAR) || !CATEGORIAS_LUGAR[l.categoria].roteiro) continue;
    const c = porTipo.get(l.categoria) ?? 0;
    if (c >= 2) continue;
    porTipo.set(l.categoria, c + 1);
    saida.push({ id: l.id, nome: l.nome, categoria: l.categoria, foto: l.foto, precoMin: l.preco_min_centavos, moeda: l.preco_moeda });
    if (saida.length >= n) break;
  }
  return saida;
}

/** Os premiados para comer e beber (D-151): só lugares com selo da curadoria, com fonte. Do mais perto ao mais longe. */
export interface Premiado { id: string; nome: string; categoria: CategoriaLugar; foto: string | null; selo: string; km: number | null }
export async function premiadosParaComer(destinoId: string, centro: { lat: number; lon: number } | null, tirar: string[] = [], n = 10): Promise<Premiado[]> {
  const { data, error } = await supabase.from('lugares').select('id, nome, categoria, foto, selo, lat, lon')
    .eq('destino_id', destinoId).eq('ativo', true).not('selo', 'is', null).in('categoria', ['restaurantes', 'cafes', 'mercados', 'bares', 'vida-noturna']).limit(60);
  if (error || !data) return [];
  const fora = new Set(tirar);
  const vistos = new Set<string>();
  return (data as { id: string; nome: string; categoria: CategoriaLugar; foto: string | null; selo: string; lat: number; lon: number }[])
    .filter((l) => !fora.has(l.id))
    .map((l) => ({ id: l.id, nome: l.nome, categoria: l.categoria, foto: l.foto, selo: l.selo, km: centro ? distanciaKm(centro, l) : null }))
    .sort((a, b) => (a.km ?? 0) - (b.km ?? 0))
    // Duas casas da mesma rede com o mesmo prêmio: só a mais perto.
    .filter((l) => { const k = `${l.nome}|${l.selo}`; if (vistos.has(k)) return false; vistos.add(k); return true; })
    .slice(0, n);
}
