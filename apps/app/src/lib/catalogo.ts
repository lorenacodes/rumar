import CATALOGO from '../dados/catalogo.json';
import OSM from '../dados/lugares-osm.json';
import type { Categoria, Lugar } from './planejador';

/**
 * Catálogo de lugares reais (curadoria) + localização, endereço e horário do OpenStreetMap
 * (dados/lugares-osm.json, gerado pela automação "Fotos dos lugares").
 */
interface Osm {
  lat: number;
  lon: number;
  endereco: string | null;
  horario: string | null;
  site: string | null;
  osm: string;
}

const osm = (OSM as { lugares: Record<string, Osm>; atualizadoEm: string | null }).lugares;
export const OSM_ATUALIZADO_EM = (OSM as { atualizadoEm: string | null }).atualizadoEm;
export const CIDADE = CATALOGO.cidade;
export const CATEGORIAS = CATALOGO.categorias as Record<Categoria, string>;

/** "Place d'Aligre · Paris 12e Arrondissement · 75012" → "Place d'Aligre · Paris 12e". */
export function enderecoCurto(e: string | null | undefined): string | null {
  if (!e) return null;
  return e.replace(/\s*·\s*\d{5}\s*$/, '').replace(/ Arrondissement/g, '').replace(/^Quartier de /, '');
}

/** Horário do OpenStreetMap só vale se estiver no formato padrão (às vezes vem um aviso em texto). */
const horarioValido = (h: string | null | undefined) => (h && !/["]|check|website/i.test(h) ? h : null);

/** Curadoria de Paris (preços conferidos, descrições escritas). */
export const LUGARES: Lugar[] = (CATALOGO.lugares as unknown as Lugar[]).map((l) => {
  const o = osm[l.id];
  return { ...(o ? { ...l, ...o, horario: horarioValido(o.horario) } : l), destino: 'fr-paris' } as Lugar;
});
/** Id do destino da curadoria e endereços OSM já cobertos por ela (para não repetir lugares). */
export const DESTINO_CURADORIA = 'fr-paris';
export const OSM_DA_CURADORIA = new Set(LUGARES.map((l) => l.osm).filter(Boolean) as string[]);

/** Lugares de outras cidades, trazidos do banco conforme o app precisa (lib/lugares.ts). */
const extras = new Map<string, Lugar>();
export function registrarLugares(lista: Lugar[]) {
  for (const l of lista) extras.set(l.id, l);
}

export function lugarPorId(id: string): Lugar | undefined {
  return LUGARES.find((l) => l.id === id) ?? extras.get(id);
}

/** Todos os lugares conhecidos de um destino (curadoria + os já carregados do banco). */
export function lugaresDoDestino(destino: string | null | undefined): Lugar[] {
  if (!destino) return LUGARES;
  const daBase = [...extras.values()].filter((l) => (l as Lugar & { destino?: string }).destino === destino && !OSM_DA_CURADORIA.has(l.osm ?? ''));
  return destino === DESTINO_CURADORIA ? [...LUGARES, ...daBase] : daBase;
}

const DIAS: Record<string, string> = { Mo: 'seg', Tu: 'ter', We: 'qua', Th: 'qui', Fr: 'sex', Sa: 'sáb', Su: 'dom', PH: 'feriados' };
const MESES: Record<string, string> = { Jan: 'jan', Feb: 'fev', Mar: 'mar', Apr: 'abr', May: 'mai', Jun: 'jun', Jul: 'jul', Aug: 'ago', Sep: 'set', Oct: 'out', Nov: 'nov', Dec: 'dez' };
/** "Tu-Su 10:00-18:00; Mo off" → "ter–dom 10:00–18:00 · seg fechado" (texto do OpenStreetMap). */
export function horarioLegivel(h: string): string {
  return h
    .replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g, (m) => MESES[m] ?? m)
    .replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH)\b/g, (d) => DIAS[d] ?? d)
    .replace(/(\d)\s*-\s*(\d)/g, '$1–$2')
    .replace(/([a-zá]{3})-([a-zá]{3})/g, '$1–$2')
    .replace(/\b(off|closed)\b/g, 'fechado')
    .replace(/24\/7/, 'aberto 24 horas')
    .replace(/;\s*/g, ' · ');
}
