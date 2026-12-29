import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { cabeNoBolso, type DestinoVoo } from '../../lib/paraOndeDa';
import { curiosidades, type Curiosidade } from '../../lib/curiosidades';
import { supabase } from '../../lib/supabase';
import { useViajante } from '../../state/viajante';
import { CampoDinheiro, centavosDoTexto, paraUrl } from '../../ui/CampoDinheiro';
import { FotoMini } from '../../ui/fotoMini';
import { Info } from '../../ui/info';

/**
 * Três motivos para voltar ao Descobrir (29/12, fundadora: "pode fazer todas"):
 * - Hoje no voalar: muda todo dia (a passagem mais barata de hoje, um lugar com história, um passeio de graça);
 * - Viagem que cabe em R$ X: digita quanto tem e vê passagem e quanto sobra por dia;
 * - Ficou mais barato: a passagem para um destino salvo caiu desde a última vez que a pessoa viu.
 * Preço sempre do Aviasales (menor preço visto, ida e volta, 1 pessoa), com a fonte no Info. Nada inventado.
 */
const reais = (c: number) => `R$ ${Math.round(c / 100).toLocaleString('pt-BR')}`;
const FONTE = 'Menor preço visto no Aviasales, ida e volta, 1 pessoa. Muda a toda hora: confira antes de comprar.';
const dia = Math.floor(Date.now() / 864e5);

type Foto = { url: string } | null;
export type Gratis = { id: string; nome: string; foto: string | null; cidade: string | null };

export function HojeNoVoalar({ lista, fotos, gratis }: { lista: DestinoVoo[] | null; fotos: Map<string, Foto>; gratis: Gratis[] }) {
  const navegar = useNavigate();
  const [cur, setCur] = useState<Curiosidade | null>(null);
  useEffect(() => { void curiosidades(0, 1).then((l) => setCur(l[0] ?? null)); }, []);
  const barata = lista?.[0] ?? null;
  const livre = gratis.length ? gratis[dia % gratis.length]! : null;
  const hoje = new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
  const tiles = [
    barata ? { k: 'voo', foto: fotos.get(barata.destino.id)?.url ?? null, titulo: barata.destino.nome, linha: `Passagem mais barata hoje: ${reais(barata.voo.preco)}`, ir: () => navegar(`/cidade/${barata.destino.id}`) } : null,
    cur ? { k: 'cur', foto: cur.foto, titulo: cur.nome, linha: cur.porque ?? cur.pais ?? '', ir: () => navegar(`/curiosos?c=${cur.id}`) } : null,
    livre ? { k: 'gratis', foto: livre.foto, titulo: livre.nome, linha: `De graça${livre.cidade ? `, em ${livre.cidade}` : ''}`, ir: () => navegar(`/lugar/${livre.id}`) } : null,
  ].filter((t): t is NonNullable<typeof t> => Boolean(t));
  if (tiles.length < 2) return null;
  return (
    <section className="hoje" aria-label="Hoje no voalar">
      <h2>Hoje no voalar<span>{hoje}</span></h2>
      <div className="hoje-tiles">
        {tiles.map((t) => (
          <button key={t.k} type="button" className="r-btn hoje-tile" onClick={t.ir} aria-label={`${t.titulo}. ${t.linha}`}>
            <FotoMini url={t.foto} className="hoje-foto" />
            <span className="hoje-texto"><b>{t.titulo}</b><small>{t.linha}</small></span>
          </button>
        ))}
      </div>
      {barata ? <Info rotulo="Fonte do preço">{FONTE}</Info> : null}
    </section>
  );
}

export function CabeEmQuanto({ lista, fotos, saida }: { lista: DestinoVoo[] | null; fotos: Map<string, Foto>; saida: string | null }) {
  const navegar = useNavigate();
  const [valor, setValor] = useState(() => localStorage.getItem('voalar.cabe') ?? '');
  useEffect(() => { localStorage.setItem('voalar.cabe', valor); }, [valor]);
  if (!lista?.length || !saida) return null;
  const centavos = centavosDoTexto(valor);
  const cabe = centavos ? cabeNoBolso(lista, { valor: centavos, pessoas: 1 }).sort((a, b) => b.sobraPorDia - a.sobraPorDia).slice(0, 3) : [];
  return (
    <section className="cabe" aria-label="Viagem que cabe no seu bolso">
      <h2>Quanto você tem para viajar?</h2>
      <p>Saindo de {saida}, 1 pessoa.</p>
      <CampoDinheiro id="cabe-valor" valor={valor} aoMudar={setValor} rotulo="Quanto você tem para a viagem" placeholder="0,00" />
      {centavos ? (
        cabe.length ? (
          <ul className="cabe-lista">
            {cabe.map((c) => (
              <li key={c.destino.id}>
                <button type="button" className="r-btn" onClick={() => navegar(`/cidade/${c.destino.id}`)}>
                  <FotoMini url={fotos.get(c.destino.id)?.url ?? null} className="cabe-foto" />
                  <span><b>{c.destino.nome}</b><small>Passagem {reais(c.passagem)} · sobra {reais(c.sobraPorDia)} por dia</small></span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="cabe-nada">Ainda não cabe uma passagem. Tente um valor maior.</p>
      ) : null}
      {centavos ? <button type="button" className="r-btn cabe-todos" onClick={() => navegar(`/para-onde-da?v=${paraUrl(valor)}`)}>Ver todos os destinos que cabem</button> : null}
      <Info rotulo="Como calculamos">{`${FONTE} A sobra é o que fica para hotel, comida e passeios, dividido pelas noites da passagem.`}</Info>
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
