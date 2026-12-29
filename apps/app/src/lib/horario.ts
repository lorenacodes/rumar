/**
 * Horário de funcionamento no formato do OpenStreetMap (29/12, fundadora: "muito importante conferir o horário").
 * "Tu-Su 10:00-18:00; Mo off". Devolve true (aberto), false (fechado) ou null (sem dado ou formato que não lemos).
 */
const DIAS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const min = (h: string) => { const [a, b] = h.split(':').map(Number); return (a ?? 0) * 60 + (b ?? 0); };

function diasDa(parte: string): Set<number> | null {
  const out = new Set<number>();
  for (const pedaco of parte.split(',')) {
    const p = pedaco.trim();
    if (p === 'PH' || p === 'SH') continue;
    const m = p.match(/^(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))?$/);
    if (!m) return null;
    const a = DIAS.indexOf(m[1]!); const b = m[2] ? DIAS.indexOf(m[2]) : a;
    for (let d = a; ; d = (d + 1) % 7) { out.add(d); if (d === b) break; }
  }
  return out;
}

/** Faixas [abre, fecha] em minutos para o dia da semana (0 = domingo). [] = fechado; null = não sabemos. */
export function faixasDoDia(horario: string | null | undefined, diaSemana: number): [number, number][] | null {
  if (!horario) return null;
  const h = horario.trim();
  if (h === '24/7') return [[0, 1440]];
  let achou: [number, number][] | null = null;
  for (const regra0 of h.split(';')) {
    const regra = regra0.trim();
    if (!regra) continue;
    const m = regra.match(/^([A-Za-z,\s-]+?)\s+(off|closed|[\d:,\s-]+)$/) ?? (/^[\d:,\s-]+$/.test(regra) ? [regra, 'Mo-Su', regra] : null);
    if (!m) return null; // formato que não lemos (meses, "sunrise"...): melhor não supor
    const dias = diasDa(m[1]!.replace(/\s+/g, ''));
    if (!dias) return null;
    if (!dias.has(diaSemana)) continue;
    if (/off|closed/.test(m[2]!)) { achou = []; continue; }
    const faixas: [number, number][] = [];
    for (const f of m[2]!.split(',')) {
      const t = f.trim().match(/^(\d{1,2}:\d{2})-(\d{1,2}:\d{2})$/);
      if (!t) return null;
      let fim = min(t[2]!); const ini = min(t[1]!);
      if (fim <= ini) fim += 1440; // passa da meia-noite
      faixas.push([ini, fim]);
    }
    achou = faixas; // regra mais à direita vale (como no OSM)
  }
  return achou ?? (h.includes(';') || /[A-Z][a-z]/.test(h) ? [] : null);
}

/** Aberto das `hora` até `hora + duracao` minutos? */
export function abertoEm(horario: string | null | undefined, diaSemana: number, hora: string, duracao = 60): boolean | null {
  const f = faixasDoDia(horario, diaSemana);
  if (f === null) return null;
  const a = min(hora); const b = a + duracao;
  return f.some(([i, e]) => a >= i && Math.min(b, a + 30) <= e); // pelo menos meia hora dentro
}
