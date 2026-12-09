import { useId, useState, type ReactNode } from 'react';

/**
 * Detalhe que só aparece se a pessoa quiser (D-035): fonte, licença, como foi calculado.
 * Mantém a honestidade sem encher a tela de texto.
 */
/** `escuro`: sobre fundo escuro, usa a cor do texto em volta (o cinza padrão fica ilegível no azul-marinho). */
export function Info({ rotulo = 'Fonte', children, style, escuro }: { rotulo?: string; children: ReactNode; style?: React.CSSProperties; escuro?: boolean }) {
  const cor = escuro ? 'inherit' : 'var(--texto-sec)';
  const [aberto, setAberto] = useState(false);
  const id = useId();
  return (
    <span style={{ display: 'block', ...style }}>
      <button type="button" className="r-btn" aria-expanded={aberto} aria-controls={id} onClick={() => setAberto(!aberto)}
        style={{ minHeight: '32px', padding: '0', fontSize: '12px', fontWeight: 600, color: cor, textDecoration: 'underline dotted' }}>
        {rotulo}
      </button>
      {aberto ? <span id={id} style={{ display: 'block', fontSize: '12px', lineHeight: '17px', color: cor, marginTop: '2px' }}>{children}</span> : null}
    </span>
  );
}
