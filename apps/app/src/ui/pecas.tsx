/**
 * Peças repetidas nas telas, com as medidas exatas do design.
 * Visual copiado do Fluxo Unificado; aqui só entra semântica e comportamento.
 */
import type { CSSProperties, InputHTMLAttributes, ReactNode } from 'react';
import { useRef } from 'react';
import { Check } from './check';
import { useNavigate } from 'react-router-dom';

// Nome da tela de destino no botão de voltar (D-062): "Perfil", "Viagens"... em vez de só uma seta.
const NOME_DESTINO: Record<string, string> = {
  '/inicio': 'Início', '/descobrir': 'Descobrir', '/viagens': 'Viagens', '/perfil': 'Perfil', '/perfil/amigos': 'Amigos',
  '/destinos': 'Destinos', '/curiosos': 'Curiosidades',
};

export function Voltar({ para, rotulo, sobreFoto = false, aoTocar }: { para?: string; rotulo?: string; sobreFoto?: boolean; aoTocar?: () => void }) {
  const navegar = useNavigate();
  const texto = rotulo ?? (para ? NOME_DESTINO[para] : undefined) ?? 'Voltar';
  return (
    <button
      type="button"
      className={`r-btn voltar${sobreFoto ? ' voltar--foto' : ''}`}
      aria-label={texto === 'Voltar' ? 'Voltar' : `Voltar para ${texto}`}
      onClick={() => (aoTocar ? aoTocar() : para ? navegar(para) : window.history.state?.idx > 0 ? navegar(-1) : navegar('/inicio'))}
      style={{ width: '48px', height: '48px', display: 'flex', alignItems: 'center', fontSize: '24px', marginLeft: '-4px' }}>
      {/* No modo de comparação com o design fica só a seta "←"; no visual novo, ícone + nome. */}
      <span className="voltar-seta" aria-hidden="true">←</span>
      <svg className="voltar-icone" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
      <span className="voltar-texto">{texto}</span>
    </button>
  );
}

/** Voltar com texto ao lado ("← Guardar o plano", "← Meu perfil"). */
export function VoltarComTexto({ texto, para }: { texto: string; para?: string }) {
  const navegar = useNavigate();
  return (
    <button
      type="button"
      className="r-btn"
      onClick={() => (para ? navegar(para) : window.history.state?.idx > 0 ? navegar(-1) : navegar('/inicio'))}
      style={{ display: 'flex', alignItems: 'center', gap: '8px', height: '48px', font: "600 15px 'Inter'", color: 'var(--azul)' }}>
      <span style={{ fontSize: '22px' }}>←</span>
      {texto}
    </button>
  );
}

export function Rodape({ children, padding = '10px 20px 22px', style }: { children: ReactNode; padding?: string; style?: CSSProperties }) {
  return (
    <div
      className="rodape"
      style={{
        // Preso embaixo sem cobrir o conteúdo (ver .tela em tela.css).
        position: 'sticky',
        bottom: '0px',
        marginTop: 'auto',
        zIndex: 1,
        padding,
        borderTop: '1px solid var(--linha)',
        background: 'var(--fundo)',
        ...style,
      }}>
      {children}
    </div>
  );
}

export function BotaoPrincipal({
  children,
  onClick,
  disabled,
  type = 'button',
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: 'button' | 'submit';
}) {
  // Toque duplo rápido não repete a ação (31/12: "Adicionar gasto" gravava o gasto duas vezes).
  const ultimo = useRef(0);
  return (
    <button
      type={type}
      className="r-btn"
      disabled={disabled}
      onClick={onClick ? () => { const agora = Date.now(); if (agora - ultimo.current < 800) return; ultimo.current = agora; onClick(); } : undefined}
      style={{
        width: '100%',
        height: '56px',
        background: 'var(--amarelo)',
        color: 'var(--botao-principal-texto)',
        font: "600 17px 'Inter'",
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '10px',
      }}>
      {children}
    </button>
  );
}

/** Botão de texto cinza abaixo do principal ("Agora não", "Corrigir a data"). */
export function BotaoTexto({ children, onClick, marginTop }: { children: ReactNode; onClick?: () => void; marginTop?: string }) {
  return (
    <button
      type="button"
      className="r-btn alvo-toque"
      onClick={onClick}
      style={{
        width: '100%',
        height: '40px',
        marginTop,
        font: "600 15px 'Inter'",
        color: 'var(--texto-sec)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      {children}
    </button>
  );
}

/** Botão secundário de contorno, 52 px. */
export function BotaoContorno({ children, onClick, style }: { children: ReactNode; onClick?: () => void; style?: CSSProperties }) {
  return (
    <button
      type="button"
      className="r-btn"
      onClick={onClick}
      style={{
        width: '100%',
        height: '52px',
        border: '2px solid var(--texto)',
        font: "600 16px 'Inter'",
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        ...style,
      }}>
      {children}
    </button>
  );
}

/** Link azul em linha ("Esqueci a senha"). */
export function LinkAzul({ children, onClick, style }: { children: ReactNode; onClick?: () => void; style?: CSSProperties }) {
  return (
    <button type="button" className="r-btn alvo-toque" onClick={onClick} style={{ font: "600 15px 'Inter'", color: 'var(--azul)', ...style }}>
      {children}
    </button>
  );
}

const rotuloStyle: CSSProperties = { display: 'block', font: "600 15px 'Inter'", color: 'var(--texto-sec)', marginTop: '14px' };

/**
 * Campo do design: rótulo + linha de 2 px embaixo. A linha fica marinho quando o
 * campo tem valor ou foco, e cinza quando está vazio (como no design).
 */
export function Campo({
  id,
  rotulo,
  valor,
  aoMudar,
  erro,
  rotuloStyle: rotuloExtra,
  ...input
}: {
  id: string;
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  erro?: boolean;
  rotuloStyle?: CSSProperties;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'value' | 'onChange'>) {
  const vazio = valor.length === 0;
  return (
    <>
      <label htmlFor={id} style={{ ...rotuloStyle, ...rotuloExtra }}>
        {rotulo}
      </label>
      <input
        id={id}
        className="r-input campo-design"
        value={valor}
        aria-invalid={erro || undefined}
        onChange={(e) => aoMudar(e.target.value)}
        style={{
          display: 'block',
          borderBottom: `2px solid ${erro ? 'var(--vermelho)' : vazio ? 'var(--linha)' : 'var(--texto)'}`,
          padding: '8px 0',
          font: `${vazio ? 400 : 500} 19px 'Inter'`,
          color: 'var(--texto)',
        }}
        {...input}
      />
    </>
  );
}

/** Caixa de seleção quadrada de 24 px com texto (termos, privacidade). */
export function Caixa({ marcada, aoMudar, children }: { marcada: boolean; aoMudar: (v: boolean) => void; children: ReactNode }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: '12px', minHeight: '44px', cursor: 'pointer' }}>
      <input type="checkbox" checked={marcada} onChange={(e) => aoMudar(e.target.checked)} className="visualmente-oculto" />
      <span
        aria-hidden
        style={{
          width: '24px',
          height: '24px',
          border: '2px solid var(--texto)',
          boxSizing: 'border-box',
          flex: 'none',
          background: marcada ? 'var(--fundo-escuro)' : undefined,
          color: 'var(--sobre-escuro)',
          font: "600 14px/20px 'Inter'",
          textAlign: 'center',
        }}>
        {marcada ? <Check /> : ''}
      </span>
      <span style={{ fontSize: '15px', lineHeight: '20px' }}>{children}</span>
    </label>
  );
}

/** Mensagem de erro ou aviso logo abaixo de um campo. */
export function Aviso({ children, cor = 'var(--vermelho)' }: { children: ReactNode; cor?: string }) {
  return (
    <div role="alert" style={{ fontSize: '14px', lineHeight: '20px', color: cor, marginTop: '8px' }}>
      {children}
    </div>
  );
}
