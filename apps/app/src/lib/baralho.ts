/**
 * Escolher arrastando (28/12, fundadora: "cartões para arrastar, mas melhor que o deles").
 * O que muda em relação aos apps que só guardam o lugar: aqui ele já entra no roteiro, no dia em que fica mais
 * perto do que a pessoa vai fazer, e o app diz onde entrou. Funções puras, testadas em baralho.test.ts.
 */
import { distanciaKm, type Lugar, type Periodo } from './planejador';

type Coord = { lat?: number | null; lon?: number | null };
const temCoord = (c: Coord | null | undefined): c is { lat: number; lon: number } => typeof c?.lat === 'number' && typeof c?.lon === 'number';

/** Paradas por dia além das quais o dia é considerado cheio. */
export const MAX_POR_DIA = 6;

export interface Escolha {
  dia: number;
  /** Parada já planejada mais perto (índice em `paradas`), para dizer "perto de X". */
  perto: number | null;
  km: number | null;
}

/**
 * Melhor dia para um lugar novo: o dia cujas paradas ficam mais perto, sem lotar.
 * Cada parada já no dia pesa como 400 m a mais (espalha), e os dias de chegada e de volta pesam 1 km (são curtos).
 */
export function melhorDia(l: Coord, paradas: (Coord & { dia: number })[], totalDias: number, hospedagem: Coord | null = null): Escolha {
  const dias = Array.from({ length: Math.max(1, totalDias) }, (_, i) => i + 1);
  const cheio = (d: number) => paradas.filter((p) => p.dia === d).length >= MAX_POR_DIA;
  const livres = dias.filter((d) => !cheio(d));
  const candidatos = livres.length ? livres : dias;
  let melhor: Escolha & { pontos: number } = { dia: candidatos[0]!, perto: null, km: null, pontos: Infinity };
  for (const d of candidatos) {
    const doDia = paradas.map((p, i) => ({ p, i })).filter((x) => x.p.dia === d);
    let km: number | null = null; let perto: number | null = null;
    if (temCoord(l)) {
      for (const { p, i } of doDia) {
        if (!temCoord(p)) continue;
        const k = distanciaKm(l, p);
        if (km === null || k < km) { km = k; perto = i; }
      }
    }
    // Dia sem paradas com lugar: mede da hospedagem; sem hospedagem, vale como 2 km.
    const base = km ?? (temCoord(l) && temCoord(hospedagem) ? distanciaKm(l, hospedagem) : 2);
    const curto = totalDias > 2 && (d === 1 || d === totalDias) ? 1 : 0;
    const pontos = base + doDia.length * 0.4 + curto;
    if (pontos < melhor.pontos - 1e-9) melhor = { dia: d, perto, km, pontos };
  }
  return { dia: melhor.dia, perto: melhor.perto, km: melhor.km };
}

/** Período em que o lugar entra: o primeiro que ele aceita, na ordem do dia. */
export function periodoDo(l: Pick<Lugar, 'slots'>): Periodo {
  const ordem: Periodo[] = ['morning', 'afternoon', 'evening', 'night'];
  return ordem.find((p) => l.slots.includes(p)) ?? 'afternoon';
}

export interface Extra { selo?: string | null; popularidade?: string | null; foto: boolean; curado?: boolean }

/** Comida e noite quase nunca têm foto aberta: as escolhidas pela curadoria (selo ou destaque) entram mesmo assim. */
export const COMIDA_E_NOITE = new Set<string>(['gastronomia', 'bares', 'cafes']);

/**
 * Ordem do baralho: só lugares com foto (o cartão vende pela foto), fora o que já está no roteiro, o que a pessoa
 * tirou ou pulou. Pontos: combinar com a pessoa, selo de premiado, pouco conhecido e fama. Depois alterna as
 * categorias para não vir uma fila de restaurantes.
 */
export function ordenarBaralho(lugares: Lugar[], fora: Set<string>, extra: (id: string) => Extra, combina: (l: Lugar) => number): Lugar[] {
  const vistos = new Set<string>();
  const pontuados = lugares
    .filter((l) => !fora.has(l.id) && !l.menor && (extra(l.id).foto || (extra(l.id).curado === true && COMIDA_E_NOITE.has(l.categoria))) && (vistos.has(l.id) ? false : (vistos.add(l.id), true)))
    .map((l) => {
      const e = extra(l.id);
      const pontos = combina(l) + (e.selo ? 4 : 0) + (e.popularidade === 'pouco_divulgado' || e.popularidade === 'descoberta_local' ? 2 : 0) + Math.min(3, (l.fama ?? 0) / 5);
      return { l, pontos };
    })
    .sort((a, b) => b.pontos - a.pontos || a.l.id.localeCompare(b.l.id));
  const filas = new Map<string, Lugar[]>();
  for (const { l } of pontuados) filas.set(l.categoria, [...(filas.get(l.categoria) ?? []), l]);
  const saida: Lugar[] = [];
  let ultima: string | null = null;
  while (saida.length < pontuados.length) {
    // Próximo: o melhor ainda não usado cuja categoria não seja a do cartão anterior (se houver outra).
    const restantes = pontuados.filter((x) => !saida.includes(x.l));
    const prox = restantes.find((x) => x.l.categoria !== ultima) ?? restantes[0]!;
    saida.push(prox.l);
    ultima = prox.l.categoria;
  }
  return saida;
}
