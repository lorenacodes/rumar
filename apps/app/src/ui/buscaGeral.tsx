import { useEffect, useState } from 'react';

import { fotoNaMedida } from '../lib/fotoCommons';
import { buscaGeral, CATEGORIAS_LUGAR, type CategoriaLugar, type ResultadoBusca } from '../lib/lugares';

/**
 * Busca inteligente (31/12, fundadora): cidades e lugares juntos, sem acento e tolerante a erro de digitação
 * ("odoya" acha o Odoyá, "gramdo" acha Gramado). Fica com a cara da barra fechada do Descobrir: mesma pílula com lupa.
 */
export function BuscaGeral({ aoEscolher, aoDigitar, aoCancelar, placeholder = 'Busque cidade ou lugar', autoFoco = false, so }: {
  aoEscolher: (r: ResultadoBusca) => void; aoDigitar?: (termo: string) => void; aoCancelar?: () => void;
  placeholder?: string; autoFoco?: boolean; so?: 'lugar' | 'cidade';
}) {
  const [termo, setTermo] = useState('');
  const [lista, setLista] = useState<ResultadoBusca[] | null>(null);
  // 01/01/2027: falha de rede ou banco não é "nada encontrado" (a pessoa desistiria de um lugar que existe).
  const [falhou, setFalhou] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  useEffect(() => { aoDigitar?.(termo); }, [termo]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (termo.trim().length < 2) { setLista(null); setFalhou(false); return; }
    let vivo = true;
    const t = setTimeout(() => void buscaGeral(termo, 8).then((l) => { if (vivo) { setFalhou(false); setLista(so ? l.filter((r) => r.tipo === so) : l); } }, () => { if (vivo) { setFalhou(true); setLista(null); } }), 200);
    return () => { vivo = false; clearTimeout(t); };
  }, [termo, so, tentativa]);
  return (
    <div>
      <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
        <span className="busca-pilula">
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          <label htmlFor="busca-geral" className="visualmente-oculto">Buscar</label>
          <input id="busca-geral" type="search" autoFocus={autoFoco} value={termo} placeholder={placeholder} onChange={(e) => setTermo(e.target.value)} autoComplete="off" enterKeyHint="search" />
        </span>
        {aoCancelar ? <button type="button" className="r-btn busca-cancelar" onClick={aoCancelar}>Cancelar</button> : null}
      </div>
      {falhou ? (
        <p role="status" className="busca-nada busca-falhou">Não deu para buscar agora.{' '}
          <button type="button" className="r-btn alvo-toque" onClick={() => setTentativa((n) => n + 1)}>Tentar de novo</button>
        </p>
      ) : null}
      {lista ? (
        <ul aria-label="Resultados" className="busca-lista">
          {lista.map((r) => (
            <li key={`${r.tipo}-${r.id}`}>
              <button type="button" className="r-btn" onClick={() => aoEscolher(r)}>
                {r.foto ? <img {...fotoNaMedida(r.foto, '48px')} alt="" loading="lazy" /> : <span className={`busca-icone ${r.tipo}`} aria-hidden="true" />}
                <span className="busca-texto">
                  <b>{r.nome}</b>
                  <small>{r.tipo === 'cidade' ? ['Cidade', r.detalhe].filter(Boolean).join(' · ') : [r.categoria ? CATEGORIAS_LUGAR[r.categoria as CategoriaLugar]?.nome : null, r.detalhe].filter(Boolean).join(' · ')}</small>
                </span>
              </button>
            </li>
          ))}
          {!lista.length ? <li className="busca-nada">Nada com esse nome ainda.</li> : null}
        </ul>
      ) : null}
    </div>
  );
}
