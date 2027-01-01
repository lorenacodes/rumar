import { faixasDoDia, situacaoNaVisita, type SituacaoHorario } from './horario';
import type { Lugar } from './planejador';

/**
 * Horários reais do dia (29/12, fundadora: "agregar mais valor"): cada parada começa quando a anterior termina,
 * mais o deslocamento. Tempo de visita é estimativa por tipo de lugar; respeita a hora que a pessoa marcou,
 * a janela de almoço e jantar e a hora em que o lugar abre (OpenStreetMap). Avisa se o lugar fecha antes.
 */
/** `horario` (01/01/2027): aberto, fechado, fecha no meio da visita ou não confirmado (visita inteira, data e feriado). */
export interface ParadaAgenda { inicio: number; fim: number; fechaAntes: boolean; esperaAbrir: boolean; horario: SituacaoHorario }
type Entrada = { l: Lugar; periodo: string; hora?: string | null; /** Tempo real (mediana das avaliações), se houver. */ minutos?: number | null };

const BASE: Record<string, number> = { morning: 9 * 60, afternoon: 14 * 60, evening: 18 * 60, night: 21 * 60 };
const min = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
export const textoHora = (m: number) => { const h = Math.floor(m / 60) % 24; const r = Math.round(m % 60); return `${h}h${r ? String(r).padStart(2, '0') : ''}`; };

export function duracaoVisita(l: Lugar, refeicaoNoite: boolean): number {
  if (l.tags.includes('beach')) return 150;
  if (l.categoria === 'gastronomia') return refeicaoNoite ? 90 : 75;
  if (l.categoria === 'cafes') return 40;
  if (l.categoria === 'bares' || l.categoria === 'entretenimento') return 120;
  if (l.tags.includes('museums_art')) return 90;
  if (l.categoria === 'natureza') return 90;
  if (l.categoria === 'cultura') return 75;
  return 60;
}

export function agendaDoDia(paradas: Entrada[], deslocamentos: (number | null)[], diaSemana: number, opc: { data?: string; ehFeriado?: (data: string) => boolean } = {}): ParadaAgenda[] {
  const out: ParadaAgenda[] = [];
  let fimAnterior: number | null = null;
  paradas.forEach((p, i) => {
    const noite = p.periodo === 'evening' || p.periodo === 'night';
    const fixa = p.hora ? min(p.hora) : null;
    // Hora marcada vale como "não antes de": ninguém está em dois lugares ao mesmo tempo.
    const chegada = fimAnterior === null ? null : fimAnterior + (deslocamentos[i - 1] ?? 15);
    let inicio = Math.max(fixa ?? chegada ?? BASE[p.periodo] ?? 9 * 60, chegada ?? 0);
    {
      // Programa da noite não começa no meio da tarde só porque a parada anterior acabou cedo.
      if (noite) inicio = Math.max(inicio, (BASE[p.periodo] ?? 0) - 30);
      if (p.l.categoria === 'gastronomia') inicio = Math.max(inicio, noite ? 19 * 60 : 12 * 60);
      if (p.l.categoria === 'bares' && noite) inicio = Math.max(inicio, 19 * 60);
    }
    const faixas = faixasDoDia(p.l.horario, diaSemana, { data: opc.data, feriado: opc.data ? opc.ehFeriado?.(opc.data) : false });
    let esperaAbrir = false;
    if (faixas && faixas.length) {
      const abre = faixas.map(([a]) => a).filter((a) => a > inicio).sort((a, b) => a - b)[0];
      const dentro = faixas.some(([a, e]) => inicio >= a && inicio + 30 <= e);
      if (!dentro && abre !== undefined && abre - inicio <= 120) { inicio = abre; esperaAbrir = true; }
    }
    inicio = Math.round(inicio / 5) * 5;
    const fim = inicio + (p.minutos ?? duracaoVisita(p.l, noite));
    const horario = situacaoNaVisita(p.l.horario, diaSemana, inicio, fim - inicio, opc);
    out.push({ inicio, fim, fechaAntes: horario.estado === 'fechado', esperaAbrir, horario });
    fimAnterior = fim;
  });
  return out;
}

/** Pôr do sol (algoritmo da NOAA, simplificado), em minutos na hora local do fuso informado. */
export function porDoSol(lat: number, lon: number, data: string, fusoHoras: number): number | null {
  const [a, m, d] = data.split('-').map(Number);
  const n = Math.floor((Date.UTC(a!, m! - 1, d!) - Date.UTC(a!, 0, 0)) / 86400000);
  const g = (2 * Math.PI / 365) * (n - 1 + 0.5);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const r = Math.PI / 180;
  const cosH = (Math.cos(90.833 * r) - Math.sin(lat * r) * Math.sin(dec)) / (Math.cos(lat * r) * Math.cos(dec));
  if (cosH < -1 || cosH > 1) return null;
  const ha = Math.acos(cosH) / r;
  const utc = 720 - 4 * (lon - ha) - eq;
  return Math.round(((utc + fusoHoras * 60) % 1440 + 1440) % 1440);
}
