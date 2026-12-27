import { useEffect, useState } from 'react';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const SEM_CURTA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const deIso = (s: string) => { const [a, m, d] = s.split('-').map(Number); return new Date(a!, (m ?? 1) - 1, d ?? 1); };
const somar = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const curta = (d: Date) => `${SEM_CURTA[d.getDay()]}, ${d.getDate()} ${MES_CURTO[d.getMonth()]}`;

/** Ida, volta e dias (D-160): o resumo que fica sobre a foto do destino. */
export function IdaVolta({ ida, noites }: { ida: string; noites: number }) {
  if (!ida) return null;
  const a = deIso(ida);
  return (
    <div className="cal-idavolta">
      <div><small>Ida</small><b>{curta(a)}</b></div>
      <div><small>Volta</small><b>{curta(somar(a, noites))}</b></div>
      <div><small>Dias</small><b className="cal-dias">{noites + 1}</b></div>
    </div>
  );
}

/** Calendário do mês (D-160): toque no dia de ida; os dias da viagem ficam marcados até a volta. */
export function Calendario({ ida, noites, min, aoEscolher }: { ida: string; noites: number; min: string; aoEscolher: (d: string) => void }) {
  const base = ida ? deIso(ida) : deIso(min);
  const [mes, setMes] = useState(() => new Date(base.getFullYear(), base.getMonth(), 1));
  // Se a ida mudar por fora (ex.: escolheu um mês sugerido), o calendário vai junto.
  useEffect(() => { if (ida) { const d = deIso(ida); setMes((m) => (m.getFullYear() === d.getFullYear() && m.getMonth() === d.getMonth() ? m : new Date(d.getFullYear(), d.getMonth(), 1))); } }, [ida]);
  const inicio = somar(mes, -mes.getDay());
  const dias = Array.from({ length: 42 }, (_, i) => somar(inicio, i));
  const semanas = dias[35]!.getMonth() !== mes.getMonth() ? dias.slice(0, 35) : dias;
  const volta = ida ? iso(somar(deIso(ida), noites)) : '';
  const minMes = new Date(deIso(min).getFullYear(), deIso(min).getMonth(), 1);
  const podeVoltar = mes > minMes;
  return (
    <section className="cal" aria-label="Calendário">
      <div className="cal-topo">
        <b aria-live="polite">{MESES[mes.getMonth()]![0]!.toUpperCase() + MESES[mes.getMonth()]!.slice(1)} de {mes.getFullYear()}</b>
        <span>
          <button type="button" className="r-btn cal-nav" aria-label="Mês anterior" disabled={!podeVoltar} onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() - 1, 1))}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <button type="button" className="r-btn cal-nav" aria-label="Próximo mês" onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() + 1, 1))}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
          </button>
        </span>
      </div>
      <div className="cal-grade" role="grid">
        {SEMANA.map((s, i) => <span key={i} className="cal-sem" aria-hidden="true">{s}</span>)}
        {semanas.map((d) => {
          const s = iso(d);
          const fora = d.getMonth() !== mes.getMonth();
          const passado = s < min;
          const dentro = ida && s > ida && s < volta;
          const ponta = s === ida || s === volta;
          const cls = ['cal-dia', fora ? 'fora' : '', dentro ? 'dentro' : '', ponta ? 'ponta' : '', s === ida ? 'ida' : '', s === volta ? 'volta' : '', d.getDay() === 0 ? 'dom' : '', d.getDay() === 6 ? 'sab' : ''].filter(Boolean).join(' ');
          return (
            <button key={s} type="button" className={`r-btn ${cls}`} disabled={passado} aria-pressed={s === ida}
              aria-label={`${d.getDate()} de ${MESES[d.getMonth()]}${s === ida ? ', ida' : s === volta ? ', volta' : ''}`}
              onClick={() => aoEscolher(s)}>
              <span>{d.getDate()}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
