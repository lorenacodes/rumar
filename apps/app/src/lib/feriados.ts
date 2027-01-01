/**
 * Feriados nacionais do Brasil (01/01/2027, auditoria de horários): servem para ler "PH" no horário do
 * OpenStreetMap e para avisar "feriado: confirme o horário" quando o lugar não diz nada sobre feriado.
 * Fontes: Lei 662/1949 e Lei 10.607/2002 (datas fixas), Lei 6.802/1980 (12/10), Lei 14.759/2023 (20/11),
 * Sexta-feira da Paixão (data móvel, calculada pela Páscoa). Carnaval e Corpus Christi são ponto facultativo
 * nacional (dependem de cada cidade) e feriados estaduais e municipais não estão aqui: limitação registrada.
 * Só vale para destinos no Brasil (destino_id "br-…"); fora do Brasil não temos calendário de feriados.
 */
const FIXOS = ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'];

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher), em AAAA-MM-DD. */
export function pascoa(ano: number): string {
  const a = ano % 19; const b = Math.floor(ano / 100); const c = ano % 100;
  const d = Math.floor(b / 4); const e = b % 4; const f = Math.floor((b + 8) / 25); const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30; const i = Math.floor(c / 4); const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7; const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31); const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

const cache = new Map<number, Set<string>>();
function doAno(ano: number): Set<string> {
  let s = cache.get(ano);
  if (!s) {
    const p = new Date(`${pascoa(ano)}T12:00:00Z`); p.setUTCDate(p.getUTCDate() - 2);
    s = new Set([...FIXOS.map((md) => `${ano}-${md}`), p.toISOString().slice(0, 10)]);
    cache.set(ano, s);
  }
  return s;
}

/** A data é feriado nacional no Brasil? */
export const feriadoNacionalBR = (data: string) => doAno(Number(data.slice(0, 4))).has(data);

/** Função de feriado para o destino: no Brasil, os nacionais; fora, nenhum conhecido. */
export const feriadosDoDestino = (destinoId: string | null | undefined) => (destinoId?.startsWith('br-') ? feriadoNacionalBR : () => false);
