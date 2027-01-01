/**
 * Horário de funcionamento no formato do OpenStreetMap (29/12, fundadora: "muito importante conferir o horário").
 * "Tu-Su 10:00-18:00; Mo off". Devolve true (aberto), false (fechado) ou null (sem dado ou formato que não lemos).
 *
 * 01/01/2027 (auditoria de horários): entende também regras por data ("Jun 23 …", "Dec 24-Jan 02 …", "Jan-Mar …"),
 * feriados ("PH off", "Su,PH 10:00-14:00"), regras separadas por vírgula e a visita inteira (não só a chegada):
 * `situacaoNaVisita` diz se o lugar estará aberto, fechado, se fecha no meio da visita ou se não sabemos.
 * Nunca supõe "aberto" sem dado: formato que não lemos vira "não sabemos".
 */
const DIAS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const min = (h: string) => { const [a, b] = h.split(':').map(Number); return (a ?? 0) * 60 + (b ?? 0); };

export interface OpcoesHorario {
  /** Data da visita (AAAA-MM-DD): sem ela, regras por data ficam "não sabemos". */
  data?: string;
  /** A data é feriado no destino (regras "PH" passam a valer). */
  feriado?: boolean;
}

/** Dias da semana e se a regra cita feriado (PH). null = formato que não lemos. */
function diasDa(parte: string): { dias: Set<number>; ph: boolean } | null {
  const out = new Set<number>();
  let ph = false;
  for (const pedaco of parte.split(',')) {
    const p = pedaco.trim();
    if (p === 'PH') { ph = true; continue; }
    if (p === 'SH') continue; // férias escolares: não sabemos as datas
    const m = p.match(/^(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))?$/);
    if (!m) return null;
    const a = DIAS.indexOf(m[1]!); const b = m[2] ? DIAS.indexOf(m[2]) : a;
    for (let d = a; ; d = (d + 1) % 7) { out.add(d); if (d === b) break; }
  }
  return { dias: out, ph };
}

/** A data (MMDD) cai no seletor de meses/dias? null = formato que não lemos. */
function dataNoSeletor(seletor: string, data: string): boolean | null {
  const md = Number(data.slice(5, 7)) * 100 + Number(data.slice(8, 10));
  for (const item of seletor.split(',')) {
    const m = item.trim().match(/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:\s+(\d{1,2}))?(?:\s*-\s*(?:(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s*)?(\d{1,2})?)?$/);
    if (!m) return null;
    const m1 = MES.indexOf(m[1]!) + 1; const d1 = m[2] ? Number(m[2]) : null;
    const m2 = m[3] ? MES.indexOf(m[3]) + 1 : null; const d2 = m[4] ? Number(m[4]) : null;
    const temFaixa = /-/.test(item);
    const ini = m1 * 100 + (d1 ?? 1);
    const fim = !temFaixa ? m1 * 100 + (d1 ?? 31) : (m2 ?? m1) * 100 + (d2 ?? 31);
    if (ini <= fim ? md >= ini && md <= fim : md >= ini || md <= fim) return true;
  }
  return false;
}

const SEL_DIAS = /((?:Mo|Tu|We|Th|Fr|Sa|Su|PH|SH)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?(?:\s*,\s*(?:Mo|Tu|We|Th|Fr|Sa|Su|PH|SH)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?)*)$/;

/** A fonte diz que o lugar está fechado (de vez, em reforma ou sem data para abrir): "closed", "off", "fechado permanentemente". */
export function fechadoDeVez(horario: string | null | undefined): boolean {
  if (!horario) return false;
  const h = horario.trim().toLowerCase();
  return /^(closed|off|off;\s*ph off)$/.test(h) || /permanentemente|definitivamente|para reforma|^local fechado$|cerrado permanentemente/.test(h);
}

const sem = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const hhmm = (h: string, m?: string) => `${h.padStart(2, '0')}:${(m ?? '00').padStart(2, '0')}`;

/**
 * Horário escrito em português pela curadoria ("Terça a Sábado: 11h30–23h; Domingo: 11h30–17h", "Diariamente: 11h–0h30",
 * "segunda-feira Fechado terça-feira 10:00-17:00 …") vira o formato do OpenStreetMap. Só devolve quando entende a regra
 * inteira (todo grupo de dias com faixa de horário ou "fechado"); qualquer sobra vira null: melhor "não sabemos" que chutar.
 */
export function deTextoEmPortugues(horario: string): string | null {
  let t = ` ${sem(horario)} `;
  if (!/(segunda|terca|quarta|quinta|sexta|sabado|domingo|\bseg\b|\bter\b|\bqua\b|\bqui\b|\bsex\b|\bsab\b|\bdom\b|diariamente|todos os dias)/.test(t)) return null;
  t = t.replace(/(ultima entrada|vesperas?)[^/;)]*/g, ' ? ').replace(/[()]/g, ' ')
    .replace(/-?\s?feiras?/g, '').replace(/diariamente|todos os dias/g, ' Mo-Su ')
    .replace(/\b(segundas?|seg)\b/g, ' Mo ').replace(/\b(tercas?|ter)\b/g, ' Tu ').replace(/\b(quartas?|qua)\b/g, ' We ')
    .replace(/\b(quintas?|qui)\b/g, ' Th ').replace(/\b(sextas?|sex)\b/g, ' Fr ').replace(/\b(sabados?|sab)\b\.?/g, ' Sa ')
    .replace(/\b(domingos?|dom)\b/g, ' Su ').replace(/\bferiados?\b/g, ' PH ').replace(/\bfechad[oa]s?\b/g, ' off ')
    // Horas: "11h30", "11h", "0h", "12:00h", "17 horas", "9 às 14h".
    .replace(/(\d{1,2}):(\d{2})\s*(h|hs|horas)\b/g, '$1:$2').replace(/\b(\d{1,2})\s*h\s*(\d{2})\b/g, (_, h, m) => hhmm(h, m))
    .replace(/\b(\d{1,2})\s*(h|hs|horas)\b/g, (_, h) => hhmm(h)).replace(/\b(\d{1,2}):(\d{2})\b/g, (_, h, m) => hhmm(h, m))
    .replace(/(?<![:\d])(\d{1,2})(?![:\d])(?=\s*(?:as|a|-|–|—|ate)\s*\d{1,2}:\d{2})/g, (_, h) => hhmm(h))
    .replace(/(\d{2}:\d{2})\s*(?:-|–|—|\bas\b|\ba\b|\bate\b)\s*(\d{2}:\d{2})/g, '$1~$2');
  const tokens = t.match(/Mo-Su|Mo|Tu|We|Th|Fr|Sa|Su|PH|\d{2}:\d{2}~\d{2}:\d{2}|\d{2}:\d{2}|\?|off|-|–|\ba\b/g) ?? [];
  const regras: string[] = [];
  let dias: string[] = []; let faixas: string[] = []; let off = false; let faixa = false; let ok = true;
  const fechar = () => {
    if (!dias.length && !faixas.length && !off) return;
    if (!dias.length || (!faixas.length && !off)) { ok = false; return; }
    regras.push(`${dias.join(',')} ${off ? 'off' : faixas.join(',')}`);
    dias = []; faixas = []; off = false;
  };
  for (const k of tokens) {
    if (/^(Mo-Su|Mo|Tu|We|Th|Fr|Sa|Su|PH)$/.test(k)) {
      if (faixas.length || off) fechar();
      if (faixa && dias.length && k !== 'PH' && k !== 'Mo-Su' && !dias[dias.length - 1]!.includes('-')) dias[dias.length - 1] += `-${k}`;
      else dias.push(k);
      faixa = false;
    } else if (k === '-' || k === '–' || k === 'a') { faixa = dias.length > 0 && !faixas.length && !off; }
    else if (k.includes('~')) { faixas.push(k.replace('~', '-')); faixa = false; }
    else if (k === 'off') { off = true; faixa = false; }
    else { ok = false; faixa = false; } // hora solta ("a partir das 18h", "até 3h") ou trecho que não lemos
  }
  fechar();
  if (!ok || !regras.length) return null;
  const osm = regras.join('; ');
  // Confere: tem que dar para ler todos os dias da semana.
  for (let d = 0; d < 7; d++) if (faixasDoDia(osm, d) === null) return null;
  return osm;
}

/** Faixas [abre, fecha] em minutos para o dia da semana (0 = domingo). [] = fechado; null = não sabemos. */
export function faixasDoDia(horario: string | null | undefined, diaSemana: number, opc: OpcoesHorario = {}): [number, number][] | null {
  if (!horario) return null;
  if (fechadoDeVez(horario)) return [];
  let h = horario.trim();
  // Texto em português (curadoria): traduz para o formato do OSM ou desiste.
  if (/[a-zà-ú]{2,}/.test(h.replace(/\b(off|closed|open|sunrise|sunset|dawn|dusk|week|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g, '')) && !/sunrise|sunset/.test(h)) {
    const pt = deTextoEmPortugues(h);
    if (!pt) return null;
    h = pt;
  }
  if (h === '24/7') return [[0, 1440]];
  if (h.includes('||') || /sunrise|sunset|dawn|dusk|week|\+|"/.test(h)) return null;
  let achou: [number, number][] | null = null;
  // Regras separadas por ";" ou por ", " seguido de um dia ("Mo-Fr 08:00-18:00, Sa 08:00-12:00").
  for (const regra0 of h.split(/;|(?<=\d|off|closed),\s*(?=(?:Mo|Tu|We|Th|Fr|Sa|Su|PH|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b)/)) {
    // "Nov 23: off", "Oct-May: Tu-Su 10:00-16:00": os dois-pontos depois do seletor são opcionais no OSM.
    const regra = regra0.trim().replace(/^([A-Za-z][A-Za-z0-9 ,-]*?):\s+/, '$1 ');
    if (!regra) continue;
    const m = regra.match(/^(.*?)\s*(off|closed|\d{1,2}:\d{2}[\d:,\s-]*)$/);
    if (!m) return null; // formato que não lemos: melhor não supor
    let seletor = m[1]!.trim();
    let diasOk = true;
    const sd = seletor.match(SEL_DIAS);
    if (sd) {
      const d = diasDa(sd[1]!.replace(/\s+/g, ''));
      if (!d) return null;
      diasOk = d.dias.has(diaSemana) || (d.ph && Boolean(opc.feriado));
      // "PH off" sozinho: só vale no feriado.
      if (!d.dias.size && d.ph) diasOk = Boolean(opc.feriado);
      seletor = seletor.slice(0, seletor.length - sd[1]!.length).trim();
    }
    if (seletor) {
      if (!opc.data) return null; // regra por data sem saber a data: não sabemos
      const naData = dataNoSeletor(seletor, opc.data);
      if (naData === null) return null;
      if (!naData) continue;
    }
    if (!diasOk) continue;
    if (/off|closed/.test(m[2]!)) { achou = []; continue; }
    const faixas: [number, number][] = [];
    for (const f of m[2]!.split(',')) {
      const t = f.trim().match(/^(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})$/);
      if (!t) return null;
      let fim = min(t[2]!); const ini = min(t[1]!);
      if (fim <= ini) fim += 1440; // passa da meia-noite
      faixas.push([ini, fim]);
    }
    achou = faixas; // regra mais à direita vale (como no OSM)
  }
  return achou ?? (h.includes(';') || /[A-Z][a-z]/.test(h) ? [] : null);
}

/** Aberto das `hora` até `hora + duracao` minutos? (pelo menos meia hora dentro; usado para escolher lugares) */
export function abertoEm(horario: string | null | undefined, diaSemana: number, hora: string, duracao = 60, opc: OpcoesHorario = {}): boolean | null {
  const f = faixasDoDia(horario, diaSemana, opc);
  if (f === null) return null;
  const a = min(hora); const b = a + duracao;
  return f.some(([i, e]) => a >= i && Math.min(b, a + 30) <= e);
}

/** O texto tem regra própria para feriado? */
export const temRegraDeFeriado = (horario: string | null | undefined) => Boolean(horario && /\bPH\b/.test(horario));

export type EstadoHorario = 'aberto' | 'fechado' | 'fecha_antes' | 'sem_dado';
export interface SituacaoHorario {
  estado: EstadoHorario;
  /** Fecha neste minuto (quando fecha no meio da visita). */
  fecha?: number;
  /** Próxima abertura depois do início (minutos). */
  abre?: number;
  /** A visita cai num feriado e o horário não diz nada sobre feriado. */
  feriadoSemRegra?: boolean;
}

const maisUmDia = (data: string) => { const d = new Date(`${data}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };

/**
 * A visita inteira cabe no horário? `inicio` em minutos desde a meia-noite do dia da visita (pode passar de 1440:
 * visita que entra na madrugada usa as faixas do dia seguinte). `ehFeriado` diz se uma data é feriado no destino.
 */
export function situacaoNaVisita(horario: string | null | undefined, diaSemana: number, inicio: number, duracao: number,
  opc: { data?: string; ehFeriado?: (data: string) => boolean } = {}): SituacaoHorario {
  const feriado = opc.data ? Boolean(opc.ehFeriado?.(opc.data)) : false;
  const hoje = faixasDoDia(horario, diaSemana, { data: opc.data, feriado });
  if (hoje === null) return { estado: 'sem_dado' };
  const amanhaData = opc.data ? maisUmDia(opc.data) : undefined;
  const amanha = faixasDoDia(horario, (diaSemana + 1) % 7, { data: amanhaData, feriado: amanhaData ? Boolean(opc.ehFeriado?.(amanhaData)) : false });
  // Junta as faixas de hoje e as da madrugada seguinte; faixas coladas (…-24:00 e 00:00-…) viram uma só.
  const todas = [...hoje, ...(amanha ?? []).map(([a, e]) => [a + 1440, e + 1440] as [number, number])].sort((x, y) => x[0] - y[0]);
  const juntas: [number, number][] = [];
  for (const f of todas) { const u = juntas[juntas.length - 1]; if (u && f[0] <= u[1]) u[1] = Math.max(u[1], f[1]); else juntas.push([...f]); }
  const feriadoSemRegra = feriado && !temRegraDeFeriado(horario) ? true : undefined;
  const minimo = Math.min(30, duracao);
  const dentro = juntas.find(([a, e]) => inicio >= a && inicio + minimo <= e);
  const abre = juntas.map(([a]) => a).filter((a) => a > inicio).sort((a, b) => a - b)[0];
  if (!dentro) return { estado: 'fechado', abre, feriadoSemRegra };
  if (inicio + duracao > dentro[1]) return { estado: 'fecha_antes', fecha: dentro[1], feriadoSemRegra };
  return { estado: 'aberto', feriadoSemRegra };
}

/** Janelas dos períodos do roteiro (mesmas bases da agenda: manhã 9h, tarde 14h, fim de tarde 18h, noite 21h). */
const JANELA: Record<string, [number, number]> = { morning: [9 * 60, 12 * 60], afternoon: [14 * 60, 18 * 60], evening: [18 * 60, 21 * 60], night: [21 * 60, 24 * 60] };

/**
 * O lugar abre em algum momento do período (ao menos 60 min seguidos)? true/false; null = não sabemos.
 * Usado ao escolher dia e período para pôr um lugar na viagem (página do lugar).
 */
export function abreNoPeriodo(horario: string | null | undefined, diaSemana: number, periodo: string, opc: OpcoesHorario = {}): boolean | null {
  const j = JANELA[periodo];
  if (!j) return null;
  let viu = false;
  for (let t = j[0]; t + 60 <= j[1] + 30; t += 30) {
    const r = abertoEm(horario, diaSemana, `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`, 60, opc);
    if (r) return true;
    if (r === false) viu = true;
  }
  return viu ? false : null;
}

/** Próxima abertura a partir do dia da semana dado (ele incluso, a partir de `depoisDe` minutos): dias à frente e hora. */
export function proximaAbertura(horario: string | null | undefined, diaSemana: number, depoisDe = 0, opc: OpcoesHorario = {}): { dias: number; abre: number } | null {
  for (let k = 0; k < 8; k++) {
    let o: OpcoesHorario = {};
    if (opc.data) { const d = new Date(`${opc.data}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + k); o = { data: d.toISOString().slice(0, 10) }; }
    const f = faixasDoDia(horario, (diaSemana + k) % 7, o);
    if (f === null) return null;
    const r = f.filter(([i]) => k > 0 || i >= depoisDe).sort((a, b) => a[0] - b[0])[0];
    if (r) return { dias: k, abre: r[0] };
  }
  return null;
}

export type Encaixe = { dia: number; periodo: string; abre: number; data: string; diaSemana: number };
/**
 * Onde o lugar cabe na viagem (D-187): o dia e o período mais próximos do preferido em que ele abre (ao menos 60 min
 * seguidos). 'nenhum' = o horário que temos diz que não abre em nenhum dia/período da viagem; null = não sabemos
 * (horário ausente ou ilegível: nunca vira "fechado"). `abre`: minuto em que dá para começar (início do período ou a
 * abertura, o que vier depois). Usado ao montar o roteiro, ao pôr salvos, na página do lugar e no aviso do roteiro.
 */
export function encaixeNaViagem(horario: string | null | undefined, dataIda: string, noites: number, ehFeriado: (data: string) => boolean,
  prefere: { dia?: number; periodo?: string } = {}, periodos: string[] = ['afternoon', 'morning', 'evening', 'night']): Encaixe | 'nenhum' | null {
  if (!horario) return null;
  const total = Math.max(1, noites + 1);
  const d0 = prefere.dia && prefere.dia >= 1 && prefere.dia <= total ? prefere.dia : 1;
  const dias = Array.from({ length: total }, (_, i) => i + 1).sort((a, b) => Math.abs(a - d0) - Math.abs(b - d0) || a - b);
  const ordem = [...new Set([...(prefere.periodo ? [prefere.periodo] : []), ...periodos])];
  let soubeAlgo = false;
  for (const dia of dias) {
    const dt = new Date(`${dataIda}T12:00:00Z`); dt.setUTCDate(dt.getUTCDate() + dia - 1);
    const data = dt.toISOString().slice(0, 10); const dow = dt.getUTCDay();
    const opc = { data, feriado: ehFeriado(data) };
    for (const periodo of ordem) {
      const r = abreNoPeriodo(horario, dow, periodo, opc);
      if (r === null) continue;
      soubeAlgo = true;
      if (!r) continue;
      const [ini, fim] = JANELA[periodo]!;
      const faixa = (faixasDoDia(horario, dow, opc) ?? []).find(([a, b]) => b - Math.max(a, ini) >= 60 && Math.max(a, ini) < fim);
      return { dia, periodo, abre: faixa ? Math.max(faixa[0], ini) : ini, data, diaSemana: dow };
    }
  }
  return soubeAlgo ? 'nenhum' : null;
}
