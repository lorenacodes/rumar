/**
 * Rota pelas ruas entre as paradas do dia (D-090). Usa o serviço gratuito de rotas do OpenStreetMap
 * (FOSSGIS, sem chave). Até ~4 km em linha reta: a pé; acima disso: de carro. Se o serviço falhar,
 * o mapa volta à linha tracejada entre as paradas.
 */
export type Modo = 'a-pe' | 'carro';
export interface Rota { coords: [number, number][]; km: number; minutos: number; modo: Modo }

const cache = new Map<string, Rota | null>();

function linhaRetaKm(c: [number, number][]): number {
  let t = 0;
  for (let i = 0; i < c.length - 1; i++) {
    const [lo1, la1] = c[i]!; const [lo2, la2] = c[i + 1]!;
    const r = Math.PI / 180; const x = (lo2 - lo1) * r * Math.cos(((la1 + la2) / 2) * r); const y = (la2 - la1) * r;
    t += Math.sqrt(x * x + y * y) * 6371;
  }
  return t;
}

export const modoDaRota = (c: [number, number][]): Modo => (linhaRetaKm(c) <= 4 ? 'a-pe' : 'carro');

/** Pontos em [lon, lat], na ordem da visita (até 25). */
export async function rotaPelasRuas(c: [number, number][]): Promise<Rota | null> {
  if (c.length < 2) return null;
  const pts = c.slice(0, 25);
  const modo = modoDaRota(pts);
  const chave = `${modo}:${pts.map(([a, b]) => `${a.toFixed(5)},${b.toFixed(5)}`).join(';')}`;
  if (cache.has(chave)) return cache.get(chave)!;
  const perfil = modo === 'a-pe' ? 'routed-foot' : 'routed-car';
  try {
    const r = await fetch(`https://routing.openstreetmap.de/${perfil}/route/v1/driving/${pts.map(([a, b]) => `${a},${b}`).join(';')}?overview=full&geometries=geojson`, { signal: AbortSignal.timeout(10_000) });
    if (!r.ok) throw new Error(String(r.status));
    const j = (await r.json()) as { code?: string; routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[] };
    const rota = j.code === 'Ok' && j.routes?.[0] ? { coords: j.routes[0].geometry.coordinates, km: j.routes[0].distance / 1000, minutos: Math.round(j.routes[0].duration / 60), modo } : null;
    cache.set(chave, rota);
    return rota;
  } catch {
    return null; // sem guardar: tenta de novo na próxima vez
  }
}

/** Link que abre a rota do dia no Google Maps (navegação de verdade). Pontos em { lat, lon }, na ordem. */
export function linkGoogleMaps(pontos: { lat: number; lon: number }[], modo: Modo): string | null {
  if (pontos.length < 2) return null;
  const p = (x: { lat: number; lon: number }) => `${x.lat.toFixed(6)},${x.lon.toFixed(6)}`;
  const meio = pontos.slice(1, -1).slice(0, 8); // o Google aceita poucas paradas no link
  const q = new URLSearchParams({ api: '1', origin: p(pontos[0]!), destination: p(pontos.at(-1)!), travelmode: modo === 'a-pe' ? 'walking' : 'driving' });
  if (meio.length) q.set('waypoints', meio.map(p).join('|'));
  return `https://www.google.com/maps/dir/?${q.toString()}`;
}

/** Tempo de cada trecho, a pé e de carro, pelas ruas (29/12, fundadora: "quanto tempo andando e de carro"). */
export interface Trecho { km: number; aPe: number; carro: number; estimado: boolean }
const cacheTrechos = new Map<string, Trecho[]>();

/** Sem o serviço: estimativa pela distância (ruas ~30% mais longas que a linha reta; 4,8 km/h a pé; 25 km/h de carro na cidade). */
export function trechoEstimado(a: { lat: number; lon: number }, b: { lat: number; lon: number }): Trecho {
  const km = linhaRetaKm([[a.lon, a.lat], [b.lon, b.lat]]) * 1.3;
  return { km, aPe: Math.max(1, Math.round((km / 4.8) * 60)), carro: Math.max(2, Math.round((km / 25) * 60) + 2), estimado: true };
}

/** Pontos na ordem (até 25). Duas consultas (a pé e de carro) devolvem todos os trechos do dia. */
export async function temposDosTrechos(pontos: { lat: number; lon: number }[]): Promise<Trecho[]> {
  if (pontos.length < 2) return [];
  const pts = pontos.slice(0, 25);
  const chave = pts.map((p) => `${p.lon.toFixed(5)},${p.lat.toFixed(5)}`).join(';');
  if (cacheTrechos.has(chave)) return cacheTrechos.get(chave)!;
  const pernas = async (perfil: string) => {
    try {
      const r = await fetch(`https://routing.openstreetmap.de/${perfil}/route/v1/driving/${chave}?overview=false`, { signal: AbortSignal.timeout(10_000) });
      if (!r.ok) return null;
      const j = (await r.json()) as { code?: string; routes?: { legs: { distance: number; duration: number }[] }[] };
      return j.code === 'Ok' ? j.routes?.[0]?.legs ?? null : null;
    } catch { return null; }
  };
  const [pe, carro] = await Promise.all([pernas('routed-foot'), pernas('routed-car')]);
  const lista = pts.slice(0, -1).map((a, i) => {
    const est = trechoEstimado(a, pts[i + 1]!);
    const p = pe?.[i]; const c = carro?.[i];
    if (!p && !c) return est;
    return { km: (c ?? p)!.distance / 1000, aPe: p ? Math.max(1, Math.round(p.duration / 60)) : est.aPe, carro: c ? Math.max(1, Math.round(c.duration / 60)) : est.carro, estimado: !p || !c };
  });
  if (pe && carro) cacheTrechos.set(chave, lista);
  return lista;
}

/** Quando andar compensa (até ~20 min a pé). */
export const melhorAPe = (t: Trecho) => t.aPe <= 20;

/** "1h 10" ou "25 min". */
export const textoMinutos = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}` : `${m} min`);
