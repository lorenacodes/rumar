/**
 * Passagem (D-106/D-107): preços ida e volta vistos nos últimos dias no Aviasales, pela função "voos"
 * (o token fica no servidor). Por pessoa, em reais. Não é busca ao vivo; sem preço visto, nada (nunca inventamos).
 */
import { mesesAte } from './poupanca';
import { supabase } from './supabase';

export interface Voo { preco: number; ida: string; volta: string; idaHora: string | null; voltaHora: string | null; escalas: number | null; companhia: string | null; /** Código IATA da companhia, para a logo. */ cia?: string | null; vistoEm: string | null; link: string }
export interface Voos { exato: Voo | null; opcoes: Voo[]; doMes: Voo | null; /** Códigos IATA usados na busca (cidade). */ de?: string; para?: string }

/**
 * Onde comprar (26/12/2026, decisão da fundadora): Google Voos, em português e em reais. O Aviasales (fonte dos
 * preços) abria em inglês e em dólar e ignorava idioma e moeda no link. O preço lá pode mudar: é outra busca.
 */
export function linkGoogleVoos(de: string | undefined, para: string | undefined, v: Pick<Voo, 'ida' | 'volta'>): string {
  const q = de && para ? `Flights to ${para} from ${de} on ${v.ida} through ${v.volta}` : `Flights on ${v.ida} through ${v.volta}`;
  return `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}&hl=pt-BR&gl=BR&curr=BRL`;
}

export async function buscarVoos(origem: string, destino: { lat: number; lon: number }, dataIda: string, noites: number, pessoas = 1): Promise<Voos | null> {
  const { data, error } = await supabase.functions.invoke('voos', { body: { origem, lat: destino.lat, lon: destino.lon, ida: dataIda, noites, pessoas } });
  if (error || !data || !Array.isArray(data.opcoes)) return null;
  const v = data as Voos;
  ultimaDistancia = typeof data.km === 'number' ? data.km : null;
  return v.exato || v.opcoes.length || v.doMes ? v : null;
}
/** Distância (km) entre a cidade de saída e o destino na última busca: sem voo e perto, sugerimos ir por terra. */
let ultimaDistancia: number | null = null;
export const distanciaDaUltimaBusca = () => ultimaDistancia;
/** Busca de ônibus no Google, em português: não temos preço de ônibus, então não mostramos valor. */
/** Busca de ônibus já com a data (26/12: não há API pública de preço de ônibus no Brasil; ver CHECKLIST). */
export const linkOnibus = (de: string, para: string, data?: string) => {
  const d = data && /^\d{4}-\d{2}-\d{2}$/.test(data) ? ` ${data.slice(8, 10)}/${data.slice(5, 7)}/${data.slice(0, 4)}` : '';
  return `https://www.google.com/search?${new URLSearchParams({ q: `passagem de ônibus ${de} para ${para}${d}`, hl: 'pt-BR' })}`;
};

/** "17/02 23:50" (ou só "17/02" quando a fonte não diz a hora). */
export const diaHora = (dia: string, h: string | null) => `${diaMes(dia)}${h ? ` ${h}` : ''}`;

/** "21/12" a partir de "2026-12-21". */
export const diaMes = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** "direto · Azul", "1 parada", "" */
export function detalheVoo(v: Voo, semNome = false): string {
  const e = v.escalas === null ? '' : v.escalas === 0 ? 'direto' : v.escalas === 1 ? '1 parada' : `${v.escalas} paradas`;
  return [semNome ? '' : v.companhia ?? '', e].filter(Boolean).join(' · ');
}

/** Mais barato que vale avisar: as opções vêm do mais barato; precisa economizar R$ 50 ou mais. */
export function maisBarato(v: Voos): { voo: Voo; economia: number } | null {
  const o = v.opcoes[0];
  if (!o || !v.exato) return null;
  const economia = v.exato.preco - o.preco;
  return economia >= 5000 ? { voo: o, economia } : null;
}

/** O mais barato de cada mês (D-112), para sugerir quando dá para ir com o dinheiro da pessoa. */
export interface MesVoo { mes: string; voo: Voo | null }

export async function buscarMeses(origem: string, destino: { lat: number; lon: number }, hoje: string, noites: number, pessoas = 1, meses = 8): Promise<MesVoo[] | null> {
  const { data, error } = await supabase.functions.invoke('voos', { body: { origem, lat: destino.lat, lon: destino.lon, ida: hoje, noites, pessoas, meses } });
  if (error || !data || !Array.isArray(data.meses)) return null;
  const lista = data.meses as MesVoo[];
  return lista.some((m) => m.voo) ? lista : null;
}

/** Noites de um voo de ida e volta. */
export const noitesDoVoo = (v: { ida: string; volta: string }): number => Math.round((Date.parse(v.volta) - Date.parse(v.ida)) / 86_400_000);

/** D-121: o app só escolhe a data sozinho se o voo tem as noites da viagem (±1); senão a pessoa decide no botão. */
export const podeEscolherSozinho = (v: { ida: string; volta: string } | null | undefined, noites: number): boolean =>
  Boolean(v) && Math.abs(noitesDoVoo(v!) - noites) <= 1;

export interface Sugestao {
  /** Voo do primeiro mês em que o dinheiro dá (ou null: nenhum dá nos meses vistos). */
  voo: Voo | null;
  /** Mês mais barato visto, para quando nada dá ou a pessoa ainda não disse quanto tem. */
  barato: Voo;
  /** Custo da viagem nesse voo (passagem de todos + o resto que a pessoa anotou + 10% de reserva). */
  custo: number;
  /** Quanto guardar por mês para ir no mês mais barato (0 se já dá). */
  mensalParaBarato: number;
}

/**
 * Primeiro mês em que o dinheiro guardado até a data do voo cobre a viagem. "outros" = hospedagem e dia a dia
 * que a pessoa anotou (0 se ainda não anotou: aí a conta é só da passagem, e a tela diz isso).
 */
export function sugerirMes(e: { meses: MesVoo[]; hoje: string; guardado: number; mensal: number; pessoas: number; outros: number }): Sugestao | null {
  const voos = e.meses.map((m) => m.voo).filter((v): v is Voo => !!v);
  if (!voos.length) return null;
  const custoDe = (v: Voo) => Math.round((v.preco * e.pessoas + e.outros) * 1.1);
  const teraEm = (v: Voo) => e.guardado + e.mensal * mesesAte(e.hoje, v.ida);
  const voo = voos.find((v) => teraEm(v) >= custoDe(v)) ?? null;
  const barato = voos.reduce((a, b) => (b.preco < a.preco ? b : a));
  const meses = Math.max(1, mesesAte(e.hoje, barato.ida));
  const falta = Math.max(0, custoDe(barato) - e.guardado);
  return { voo, barato, custo: custoDe(voo ?? barato), mensalParaBarato: teraEm(barato) >= custoDe(barato) ? 0 : Math.ceil(falta / meses / 100) * 100 };
}
