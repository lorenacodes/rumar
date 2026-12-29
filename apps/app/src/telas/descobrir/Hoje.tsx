import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import type { DestinoVoo } from '../../lib/paraOndeDa';
import { supabase } from '../../lib/supabase';
import { useViajante } from '../../state/viajante';
import { FotoMini } from '../../ui/fotoMini';
import { Info } from '../../ui/info';

/**
 * Três motivos para voltar ao Descobrir (29/12, fundadora: "pode fazer todas"):
 * - Hoje no voalar: muda todo dia (a passagem mais barata de hoje, um lugar com história, um passeio de graça);
 * - Passagem até R$ X: toca num valor e vê os destinos com passagem até ele (só o preço que temos);
 * - Ficou mais barato: a passagem para um destino salvo caiu desde a última vez que a pessoa viu.
 * Preço sempre do Aviasales (menor preço visto, ida e volta, 1 pessoa), com a fonte no Info. Nada inventado.
 */
const reais = (c: number) => `R$ ${Math.round(c / 100).toLocaleString('pt-BR')}`;
const FONTE = 'Menor preço visto no Aviasales, ida e volta, 1 pessoa. Muda a toda hora: confira antes de comprar.';
const dia = Math.floor(Date.now() / 864e5);

type Foto = { url: string } | null;
export type ItemHoje = { id: string; nome: string; foto: string | null; linha: string; rota: string };

/** Escolhe os três do dia (mudam a cada dia, iguais para todo mundo no mesmo dia). */
export function escolherHoje(voos: DestinoVoo[] | null, fotos: Map<string, Foto>, historias: ItemHoje[], gratis: ItemHoje[]): ItemHoje[] {
  const comFoto = (voos ?? []).filter((d) => fotos.get(d.destino.id)?.url).slice(0, 6);
  const v = comFoto.length ? comFoto[dia % comFoto.length]! : null;
  return [
    v ? { id: v.destino.id, nome: v.destino.nome, foto: fotos.get(v.destino.id)!.url, linha: `Ida e volta por ${reais(v.voo.preco)}`, rota: `/cidade/${v.destino.id}` } : null,
    historias.length ? historias[dia % historias.length]! : null,
    gratis.length ? gratis[(dia + 3) % gratis.length]! : null,
  ].filter((x): x is ItemHoje => Boolean(x));
}

export function HojeNoVoalar({ itens, temPreco }: { itens: ItemHoje[]; temPreco: boolean }) {
  const navegar = useNavigate();
  const hoje = new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
  if (itens.length < 2) return null;
  return (
    <section className="hoje" aria-label="Hoje no voalar">
      <h2>Hoje no voalar<span>{hoje}</span></h2>
      <div className="hoje-tiles">
        {itens.map((t) => (
          <button key={t.id} type="button" className="r-btn hoje-tile" onClick={() => navegar(t.rota)} aria-label={`${t.nome}. ${t.linha}`}>
            <FotoMini url={t.foto} className="hoje-foto" />
            <span className="hoje-texto"><b>{t.nome}</b><small>{t.linha}</small></span>
          </button>
        ))}
      </div>
      {temPreco ? <Info rotulo="Fonte do preço">{FONTE}</Info> : null}
    </section>
  );
}

/** Passagem até R$ X: só o preço que temos de verdade (ida e volta), sem chutar hotel ou comida. */
const TETOS = [300, 500, 800, 1200, 0];
export function CabeEmQuanto({ lista, fotos, saida, inicial }: { lista: DestinoVoo[] | null; fotos: Map<string, Foto>; saida: string | null; inicial: number }) {
  const navegar = useNavigate();
  const salvo = localStorage.getItem('voalar.teto');
  const [teto, setTeto] = useState(() => (salvo !== null && TETOS.includes(Number(salvo)) ? Number(salvo) : inicial));
  useEffect(() => { localStorage.setItem('voalar.teto', String(teto)); }, [teto]);
  if (!lista?.length || !saida) return null;
  const cabe = lista.filter((d) => (!teto || d.voo.preco <= teto * 100) && fotos.get(d.destino.id)?.url).sort((a, b) => a.voo.preco - b.voo.preco);
  return (
    <section className="cabe vit-fileira" aria-label={`Passagens saindo de ${saida}`}>
      <h2>Ida e volta saindo de {saida}</h2>
      <div className="cabe-chips" role="radiogroup" aria-label="Valor máximo da passagem de ida e volta">
        {TETOS.map((r) => (
          <button key={r} type="button" role="radio" className="r-btn raio-proprio" aria-checked={teto === r} onClick={() => setTeto(r)}>{r ? `Até R$ ${r.toLocaleString('pt-BR')}` : 'Qualquer valor'}</button>
        ))}
      </div>
      <p>{cabe.length ? 'Passagem ida e volta, menor preço visto.' : 'Nada até esse valor. Tente o próximo.'}<Info rotulo="Fonte" style={{ display: 'inline', marginLeft: '8px' }}>{FONTE}</Info></p>
      {cabe.length ? (
        <div role="list" className="fileira perto-fileira">
          {cabe.slice(0, 12).map((c) => (
            <button key={c.destino.id} role="listitem" type="button" className="r-btn perto-cartao" onClick={() => navegar(`/cidade/${c.destino.id}`)} aria-label={`${c.destino.nome}, ida e volta ${reais(c.voo.preco)}`}>
              <FotoMini url={fotos.get(c.destino.id)?.url ?? null} className="perto-foto" />
              <b>{c.destino.nome}</b>
              <small className="cabe-preco">Ida e volta {reais(c.voo.preco)}</small>
              <small>Em {new Date(`${c.voo.ida}T12:00:00`).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</small>
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}

/** Compara a passagem de hoje com a última vista (no aparelho) para os destinos que a pessoa salvou. */
export function FicouMaisBarato({ lista }: { lista: DestinoVoo[] | null }) {
  const navegar = useNavigate();
  const { salvos } = useViajante();
  const [quedas, setQuedas] = useState<{ id: string; nome: string; antes: number; agora: number }[]>([]);
  useEffect(() => {
    if (!lista?.length) return;
    void (async () => {
      const ids = salvos.slice(0, 300);
      const { data } = ids.length ? await supabase.from('lugares').select('destino_id').in('id', ids) : { data: [] };
      const { data: fav } = await supabase.from('favorite_destinations').select('destino_id');
      const meus = new Set([...((data ?? []) as { destino_id: string }[]).map((l) => l.destino_id), ...((fav ?? []) as { destino_id: string | null }[]).map((f) => f.destino_id ?? '')].filter(Boolean));
      let vistos: Record<string, number> = {};
      try { vistos = JSON.parse(localStorage.getItem('voalar.precos-vistos') ?? '{}') as Record<string, number>; } catch { /* começa do zero */ }
      const achou: typeof quedas = [];
      for (const d of lista) {
        if (!meus.has(d.destino.id)) continue;
        const antes = vistos[d.destino.id];
        // Só avisa queda de verdade: pelo menos 5% e R$ 20 a menos.
        if (antes && d.voo.preco <= antes * 0.95 && antes - d.voo.preco >= 2000) achou.push({ id: d.destino.id, nome: d.destino.nome, antes, agora: d.voo.preco });
        vistos[d.destino.id] = d.voo.preco;
      }
      localStorage.setItem('voalar.precos-vistos', JSON.stringify(vistos));
      setQuedas(achou.slice(0, 3));
    })();
  }, [lista, salvos]);
  if (!quedas.length) return null;
  return (
    <section className="baixou" aria-label="Ficou mais barato">
      {quedas.map((q) => (
        <button key={q.id} type="button" className="r-btn baixou-item" onClick={() => navegar(`/cidade/${q.id}`)}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7l6 6 4-4 6 6M20 10v5h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span><b>{q.nome} ficou mais barato</b><small><s>{reais(q.antes)}</s> {reais(q.agora)} ida e volta</small></span>
        </button>
      ))}
      <Info rotulo="Fonte do preço">{`${FONTE} Comparado com o preço da última vez que você abriu o Descobrir.`}</Info>
    </section>
  );
}
