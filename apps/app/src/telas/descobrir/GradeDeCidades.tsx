import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { supabase } from '../../lib/supabase';
import { explorarCidades, TIPOS_CIDADE, type Destino } from '../../lib/lugares';
import { fotoPequena } from '../../lib/mapinha';

/**
 * Descobrir organizado (28/12, D-167): uma grade de cidades com foto real que abre a página da cidade.
 * Vale para qualquer destino da base (sem nome de cidade no código). Foto: a de um lugar da própria cidade.
 */
export function GradeDeCidades() {
  const navegar = useNavigate();
  const [tipo, setTipo] = useState<string | null>(null);
  const [lista, setLista] = useState<(Destino & { foto?: string })[] | null>(null);
  const [mais, setMais] = useState(false);
  useEffect(() => {
    let vivo = true;
    setLista(null); setMais(false);
    void (async () => {
      const cidades = (await explorarCidades({ tipo })).slice(0, 24);
      const ids = cidades.map((c) => c.id);
      const fotos = new Map<string, string>();
      if (ids.length) {
        // Cartão-postal primeiro: praia, atração, centro histórico; nunca aeroporto, hotel ou loja.
        const ORDEM = ['praias', 'atracoes', 'historico', 'parques', 'cultura', 'museus'];
        const { data } = await supabase.from('lugares').select('destino_id, foto, categoria').in('destino_id', ids).in('categoria', ORDEM).eq('ativo', true).not('foto', 'is', null).limit(1000);
        const melhor = new Map<string, number>();
        for (const l of (data ?? []) as { destino_id: string; foto: string; categoria: string }[]) {
          const r = ORDEM.indexOf(l.categoria);
          if (!melhor.has(l.destino_id) || r < melhor.get(l.destino_id)!) { melhor.set(l.destino_id, r); fotos.set(l.destino_id, l.foto); }
        }
      }
      // Só cidade com foto real entra na grade (desejo com dado real).
      if (vivo) setLista(cidades.filter((c) => fotos.has(c.id)).map((c) => ({ ...c, foto: fotos.get(c.id) })));
    })();
    return () => { vivo = false; };
  }, [tipo]);
  const vistas = (lista ?? []).slice(0, mais ? 24 : 8);
  return (
    <section aria-label="Cidades" className="grade-cidades">
      <div className="grade-cidades-cab"><h2>Cidades</h2>{lista?.length ? <span className="qtd">{lista.length}</span> : null}</div>
      <div role="group" aria-label="Tipo de cidade" className="fileira-chips grade-cidades-chips">
        <button type="button" className={`r-btn gc-chip ${tipo === null ? 'sel' : ''}`} aria-pressed={tipo === null} onClick={() => setTipo(null)}>Em alta</button>
        {Object.entries(TIPOS_CIDADE).map(([id, nome]) => <button key={id} type="button" className={`r-btn gc-chip ${tipo === id ? 'sel' : ''}`} aria-pressed={tipo === id} onClick={() => setTipo(tipo === id ? null : id)}>{nome}</button>)}
      </div>
      {lista === null ? <div className="grade-cidades-lista carregando" aria-busy="true"><span /><span /><span /><span /></div> : !lista.length ? <p className="grade-cidades-vazio">Nenhuma cidade com foto nesse filtro ainda.</p> : (
        <ul className="grade-cidades-lista">
          {vistas.map((c) => (
            <li key={c.id}>
              <button type="button" className="r-btn" onClick={() => navegar(`/cidade/${c.id}`)} aria-label={`${c.nome}, ${c.regiao}: ver a cidade`}>
                <img src={fotoPequena(c.foto!)} alt="" loading="lazy" onError={(e) => { if (e.currentTarget.src !== c.foto) e.currentTarget.src = c.foto!; }} />
                <span className="n"><b>{c.nome}</b><small>{[c.regiao, ...(c.tipos ?? []).slice(0, 1).map((t) => TIPOS_CIDADE[t] ?? t)].join(' · ')}</small></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {lista && lista.length > 8 ? <button type="button" className="r-btn grade-cidades-mais" onClick={() => setMais(!mais)}>{mais ? 'Ver menos' : `Ver todas as ${lista.length}`}</button> : null}
    </section>
  );
}
