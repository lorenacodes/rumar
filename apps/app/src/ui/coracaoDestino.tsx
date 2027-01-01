import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { alternarQueroConhecer, useQueroConhecer } from '../lib/queroConhecer';
import { CoracaoQueroIr } from './CoracaoQueroIr';

/**
 * Coração "Quero conhecer" de um destino (01/01/2027): cidade e cartões de passagem. Grava na lista de destinos
 * favoritos (lib/queroConhecer). Sem conta: não grava; mostra uma barra curta para criar conta ou entrar.
 */
export function CoracaoDestino({ destino, tamanho = 40, sobreFoto = false, className }: {
  destino: { id: string; nome: string; regiao?: string | null; pais?: string | null };
  tamanho?: number; sobreFoto?: boolean; className?: string;
}) {
  const { marcado, comConta } = useQueroConhecer(destino);
  const [pedirConta, setPedirConta] = useState(false);
  const navegar = useNavigate();
  useEffect(() => { if (!pedirConta) return; const t = window.setTimeout(() => setPedirConta(false), 6000); return () => window.clearTimeout(t); }, [pedirConta]);
  return (
    <span className={className}>
      <CoracaoQueroIr marcado={marcado} nome={destino.nome} tamanho={tamanho} sobreFoto={sobreFoto}
        aoTocar={() => { if (!comConta) setPedirConta(true); else void alternarQueroConhecer(destino); }} />
      {pedirConta ? (
        <span role="status" className="pedir-conta-barra" onClick={(e) => e.stopPropagation()}>
          <span>Crie uma conta para guardar destinos.</span>
          <button type="button" className="r-btn" onClick={() => navegar('/conta/criar')}>Criar conta</button>
          <button type="button" className="r-btn pedir-conta-entrar" onClick={() => navegar('/entrar')}>Entrar</button>
        </span>
      ) : null}
    </span>
  );
}
