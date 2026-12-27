import { distanciaKm, type Categoria } from './planejador';

/** Nomes curtos para caber no story. */
const CURTO: Record<Categoria, string> = { cultura: 'Cultura', gastronomia: 'Comer bem', cafes: 'Cafés', bares: 'Vida noturna', natureza: 'Natureza', compras: 'Compras', entretenimento: 'Diversão', passeios: 'Passeios', locais: 'Coisas locais' };

type Parada = { dia: number; ordem: number; feito?: boolean; place_id: string; categoria: Categoria; lat?: number; lon?: number };

/**
 * Números do story de fim de viagem (D-144). Só dado real: o que a pessoa marcou como feito; sem nada marcado,
 * o que estava no roteiro (e o rótulo diz isso). Número zero não entra.
 */
export function numerosDaViagem(paradas: Parada[], noites: number): { valor: string; rotulo: string }[] {
  const feitas = paradas.filter((p) => p.feito);
  const base = feitas.length ? feitas : paradas;
  const out: { valor: string; rotulo: string }[] = [{ valor: String(noites + 1), rotulo: noites + 1 === 1 ? 'dia' : 'dias' }];
  const lugares = new Set(base.map((p) => p.place_id)).size;
  if (lugares) out.push({ valor: String(lugares), rotulo: feitas.length ? (lugares === 1 ? 'lugar visitado' : 'lugares visitados') : (lugares === 1 ? 'parada no roteiro' : 'paradas no roteiro') });
  let km = 0;
  const porDia = new Map<number, Parada[]>();
  base.forEach((p) => porDia.set(p.dia, [...(porDia.get(p.dia) ?? []), p]));
  porDia.forEach((ps) => {
    const o = [...ps].sort((a, b) => a.ordem - b.ordem).filter((p): p is Parada & { lat: number; lon: number } => p.lat != null && p.lon != null);
    for (let i = 1; i < o.length; i++) km += distanciaKm(o[i - 1]!, o[i]!);
  });
  if (km >= 1) out.push({ valor: `${Math.round(km)} km`, rotulo: 'entre as paradas' });
  const cont = new Map<Categoria, number>();
  base.forEach((p) => cont.set(p.categoria, (cont.get(p.categoria) ?? 0) + 1));
  const [cat, n] = [...cont.entries()].sort((a, b) => b[1] - a[1])[0] ?? [];
  if (cat && n && n >= 2) out.push({ valor: CURTO[cat], rotulo: 'o que mais fez' });
  return out.slice(0, 4);
}

export function textoCarimbo(dataIda: string): string {
  return new Date(`${dataIda}T12:00:00Z`).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric', timeZone: 'UTC' }).replace('.', '').replace(' de ', ' ');
}
