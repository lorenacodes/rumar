import { useEffect, useState } from 'react';

import { bloquear, meusBloqueados } from '../../lib/privacidadePerfil';
import { Voltar } from '../../ui/pecas';

/** Pessoas que bloqueei (28/12, fundadora). Elas não veem meu perfil nem pedem amizade. */
export function Bloqueados() {
  const [lista, setLista] = useState<{ user_id: string; display_name: string; username: string | null }[] | null>(null);
  const carregar = () => void meusBloqueados().then(setLista);
  useEffect(carregar, []);
  return (
    <main className="tela" data-tela="bloqueados">
      <div style={{ padding: 'calc(20px + env(safe-area-inset-top)) 20px 32px' }}>
        <Voltar />
        <h1 style={{ margin: '10px 0 0', font: "600 26px/31px 'Lexend Exa'", letterSpacing: '-0.02em' }}>Bloqueados</h1>
        <p style={{ margin: '6px 0 0', fontSize: '15px', color: 'var(--texto-sec)' }}>Não veem seu perfil nem pedem amizade.</p>
        {lista === null ? <p aria-busy="true">Carregando…</p> : lista.length ? (
          <ul style={{ listStyle: 'none', margin: '16px 0 0', padding: 0 }}>
            {lista.map((b) => (
              <li key={b.user_id} style={{ display: 'flex', alignItems: 'center', gap: '10px', minHeight: '56px', borderBottom: '1px solid var(--linha)' }}>
                <span style={{ flex: 1, minWidth: 0 }}><b style={{ display: 'block', fontSize: '16px' }}>{b.display_name}</b>{b.username ? <small style={{ color: 'var(--texto-sec)' }}>@{b.username}</small> : null}</span>
                <button type="button" className="r-btn" onClick={() => void bloquear(b.user_id, false).then(carregar)} style={{ minHeight: '40px', padding: '0 14px', border: '1px solid var(--linha)', fontWeight: 600 }}>Desbloquear</button>
              </li>
            ))}
          </ul>
        ) : <p style={{ marginTop: '16px', fontSize: '15px', color: 'var(--texto-sec)' }}>Ninguém bloqueado.</p>}
      </div>
    </main>
  );
}
