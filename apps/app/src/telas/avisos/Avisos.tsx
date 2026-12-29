import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useSessao } from '../../conta/servico';
import { carregarAvisos, guardarLidos, lidos, type Aviso } from '../../lib/avisos';
import { Abas } from '../../ui/abas';
import { Voltar } from '../../ui/pecas';
import '../../styles/avisos.css';

export { carregarAvisos, useNaoLidos, type Aviso } from '../../lib/avisos';

export function Avisos() {
  const navegar = useNavigate();
  const sessao = useSessao();
  const [lista, setLista] = useState<Aviso[] | null>(null);
  const [lido, setLido] = useState<Set<string>>(lidos);
  const [so, setSo] = useState<'todas' | 'novas'>('todas');
  useEffect(() => { if (sessao) void carregarAvisos(true).then(setLista); else if (sessao === null) setLista([]); }, [sessao]);
  const marcar = (ids: string[]) => { const s = new Set(lido); ids.forEach((i) => s.add(i)); setLido(s); guardarLidos(s); window.dispatchEvent(new Event('voala-avisos')); };
  const novas = (lista ?? []).filter((a) => !lido.has(a.id));
  const vistos = so === 'novas' ? novas : lista ?? [];
  return (
    <main className="tela avisos" data-tela="avisos" data-real="avisos">
      <div className="avisos-corpo">
        <Voltar para="/pessoa/eu" rotulo="Início" />
        <h1>Notificações</h1>
        {lista?.length ? (
          <div className="avisos-filtros">
            <button type="button" className={`r-btn avisos-chip ${so === 'todas' ? 'sel' : ''}`} aria-pressed={so === 'todas'} onClick={() => setSo('todas')}>Todos</button>
            <button type="button" className={`r-btn avisos-chip ${so === 'novas' ? 'sel' : ''}`} aria-pressed={so === 'novas'} onClick={() => setSo('novas')}>Não lidos{novas.length ? ` · ${novas.length}` : ''}</button>
            {novas.length ? <button type="button" className="r-btn avisos-ler" onClick={() => marcar(novas.map((a) => a.id))}>Marcar como lidos</button> : null}
          </div>
        ) : null}
        {lista === null ? <div className="avisos-cartao carregando" aria-busy="true" /> : vistos.length ? (
          <ul className="avisos-cartao">
            {vistos.map((a) => (
              <li key={a.id}>
                <button type="button" className="r-btn" onClick={() => { marcar([a.id]); navegar(a.ir); }}>
                  <span className={`avisos-marca ${a.tipo}`} aria-hidden="true"><Marca tipo={a.tipo} /></span>
                  <span className="t"><b>{a.titulo}</b><small>{a.texto}</small></span>
                  {!lido.has(a.id) ? <span className="ponto" aria-label="Não lido" /> : null}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="avisos-vazio">
            <b>{so === 'novas' ? 'Tudo lido' : 'Nenhum aviso por enquanto'}</b>
            <span>Curtidas, amigos e o clima da viagem aparecem aqui.</span>
          </div>
        )}
      </div>
      <Abas ativa="avisos" />
    </main>
  );
}

function Marca({ tipo }: { tipo: Aviso['tipo'] }) {
  const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <svg width="22" height="22" viewBox="0 0 24 24">
      {tipo === 'convite' ? <><rect {...p} x="3.5" y="6" width="17" height="12" rx="2" /><path {...p} d="m4 7 8 6 8-6" /></> : null}
      {tipo === 'amigo' ? <><circle {...p} cx="9" cy="9" r="3.2" /><path {...p} d="M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6M16 7.5v5M13.5 10h5" /></> : null}
      {tipo === 'viagem' ? <path {...p} d="M2.5 13.5 21 6l-3.5 13-5-4.5-3 3v-5L19 7" /> : null}
      {tipo === 'volta' ? <><rect {...p} x="3.5" y="6.5" width="17" height="12" rx="2.5" /><circle {...p} cx="12" cy="12.5" r="3.2" /><path {...p} d="M9 6.5 10.2 4.5h3.6L15 6.5" /></> : null}
      {tipo === 'curtida' ? <path {...p} d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /> : null}
      {tipo === 'comentario' ? <path {...p} d="M4 5h16v11H9l-5 4z" /> : null}
      {tipo === 'clima' ? <><circle {...p} cx="9" cy="9" r="3.5" /><path {...p} d="M9 2.5V4M2.5 9H4M4.4 4.4l1 1M13.6 4.4l-1 1M8 20h9a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.3 1.2A3 3 0 0 0 8 20z" /></> : null}
      {tipo === 'conta' ? <><circle {...p} cx="12" cy="12" r="3.5" /><path {...p} d="M15.5 12v1.5a2.5 2.5 0 0 0 5 0V12a8.5 8.5 0 1 0-3.3 6.7" /></> : null}
    </svg>
  );
}
