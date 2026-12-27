/** Rosca dos gastos (D-160): cada parte da viagem com a sua cor; total no meio. Só mostra o que tem valor. */
const CORES = ['#C8553D', '#E9A23B', '#2F7D5B', '#8DA9C4', '#9B6A8E', '#C9B79C', '#5E8C8A', '#D98A72'];

export function Rosca({ partes, total, rotuloTotal }: { partes: { nome: string; valor: number; texto: string }[]; total: string; rotuloTotal: string }) {
  const comValor = partes.filter((p) => p.valor > 0);
  const soma = comValor.reduce((s, p) => s + p.valor, 0);
  if (!soma || comValor.length < 2) return null;
  const R = 46, C = 2 * Math.PI * R;
  let ja = 0;
  return (
    <div className="rosca cartao-app">
      <svg viewBox="0 0 120 120" width="112" height="112" role="img" aria-label={`${rotuloTotal}: ${total}`}>
        <circle cx="60" cy="60" r={R} fill="none" stroke="var(--linha)" strokeWidth="16" />
        {comValor.map((p, i) => {
          const fr = p.valor / soma;
          const el = <circle key={p.nome} className="rosca-fatia" cx="60" cy="60" r={R} fill="none" stroke={CORES[i % CORES.length]} strokeWidth="16"
            strokeDasharray={`${Math.max(0, fr * C - 1.5)} ${C}`} strokeDashoffset={-ja * C} transform="rotate(-90 60 60)" style={{ animationDelay: `${i * 90}ms` }} />;
          ja += fr;
          return el;
        })}
        <text x="60" y="55" textAnchor="middle" className="rosca-rot">{rotuloTotal}</text>
        <text x="60" y="72" textAnchor="middle" className="rosca-total">{total}</text>
      </svg>
      <ul>
        {comValor.map((p, i) => (
          <li key={p.nome}><i style={{ background: CORES[i % CORES.length] }} /><span>{p.nome}</span><b>{p.texto}</b></li>
        ))}
      </ul>
    </div>
  );
}

/** Ícone de cada parte do custo, num quadradinho com a cor da parte (D-160). */
const IC: Record<string, string> = {
  hospedagem: 'M3 18V8M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5M7 11.5a1.5 1.5 0 1 0 0-.01',
  alimentacao: 'M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M16 21V3c-2 1.5-3 4-3 7h3',
  lazer: 'M4 9h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM14 9v10',
  transporte: 'M6 17h12M5 17V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v9M5 12h14M8 17v2M16 17v2',
  outros: 'M5 12h.01M12 12h.01M19 12h.01',
};
const COR_CAT: Record<string, [string, string]> = {
  hospedagem: ['#EEE7F3', '#7A5A86'], alimentacao: ['#FBE3D8', '#B04A33'], lazer: ['#FBEBCF', '#A86B12'], transporte: ['#DDEEE5', '#2F7D5B'], outros: ['#ECE6DD', '#75675b'],
};
export function IconeCusto({ id }: { id: string }) {
  const [fundo, cor] = COR_CAT[id] ?? COR_CAT.outros!;
  return (
    <span className="custo-icone" aria-hidden="true" style={{ background: fundo, color: cor }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={id === 'outros' ? 3 : 1.8} strokeLinecap="round" strokeLinejoin="round"><path d={IC[id] ?? IC.outros} /></svg>
    </span>
  );
}
