import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSessao } from '../../conta/servico';
import { nomeLugar } from '../../lib/nomeLugar';

import { CoracaoDestino } from '../../ui/coracaoDestino';
import { rotaCidadeComVoo, type DestinoVoo } from '../../lib/paraOndeDa';
import { supabase } from '../../lib/supabase';
import { fotoDoDestino } from '../../lib/storyViagem';
import { linkOnibus } from '../../lib/voos';
import { useViajante } from '../../state/viajante';
import { FotoMini } from '../../ui/fotoMini';
import { enderecosDaFoto } from '../../lib/fotoCommons';
import { Info } from '../../ui/info';

/**
 * Três motivos para voltar ao Descobrir (29/12, fundadora: "pode fazer todas"):
 * - Hoje no voalar: muda todo dia (a passagem mais barata de hoje, um lugar com história, um passeio de graça);
 * - Passagem até R$ X: toca num valor e vê os destinos com passagem até ele (só o preço que temos);
 * - Ficou mais barato: a passagem para um destino salvo caiu desde a última vez que a pessoa viu.
 * Preço sempre do Aviasales (menor preço visto, ida e volta, 1 pessoa), com a fonte no Info. Nada inventado.
 */
const reais = (c: number) => `R$\u00a0${Math.round(c / 100).toLocaleString('pt-BR')}`;
const FONTE = 'Menor preço visto no Aviasales, ida e volta, 1 pessoa. Muda a toda hora: confira antes de comprar.';
const dia = Math.floor(Date.now() / 864e5);

type Foto = { url: string } | null;
export type ItemHoje = { id: string; nome: string; foto: string | null; linha: string; rota: string; cidade?: string | null; destino?: string | null;
  /** Por que vale (trecho da Wikipédia gravado na base, com link); nunca inventado. */ motivo?: string | null; motivoUrl?: string | null; gratis?: boolean; preco?: number | null };

/**
 * Passagens que combinam com o bolso (01/01/2027, fundadora: "bolso Pouco e oferece um destino de R$ 10 mil").
 * Teto por pessoa, ida e volta: Pouco R$ 1.500, No meio R$ 4.000, Sem limite sem teto. Se nenhuma couber, as 3 mais
 * baratas (melhor mostrar a mais perto do bolso do que nada).
 */
export const TETO_BOLSO: Record<'economico' | 'intermediario' | 'conforto', number | null> = { economico: 150000, intermediario: 400000, conforto: null };
export function voosNoBolso<T extends { voo: { preco: number } }>(lista: T[] | null, bolso: keyof typeof TETO_BOLSO): T[] | null {
  if (!lista) return null;
  const teto = TETO_BOLSO[bolso];
  if (teto === null) return lista;
  const cabem = lista.filter((d) => d.voo.preco <= teto);
  return cabem.length ? cabem : [...lista].sort((a, b) => a.voo.preco - b.voo.preco).slice(0, 3);
}

/**
 * Escolhe os três do dia: uma passagem, um lugar com história e um passeio de graça.
 * Nunca repete (29/12, fundadora): guarda no aparelho o que a pessoa já viu; o do dia fica fixo até a meia-noite;
 * só volta a mostrar um item depois que todos daquele tipo já passaram. Dois do mesmo lugar no mesmo dia, nunca.
 */
type Memoria = { dia: number; hoje: string[]; vistos: string[] };
export function escolherHoje(voos: DestinoVoo[] | null, fotos: Map<string, Foto>, historias: ItemHoje[], gratis: ItemHoje[], motivos: ItemHoje[] = []): ItemHoje[] {
  let m: Memoria = { dia, hoje: [], vistos: [] };
  try { m = { ...m, ...(JSON.parse(localStorage.getItem('voalar.hoje') ?? '{}') as Partial<Memoria>) }; } catch { /* começa do zero */ }
  if (m.dia !== dia) m = { dia, hoje: [], vistos: [...m.vistos, ...m.hoje].slice(-400) };
  const vistos = new Set(m.vistos);
  const voosItens: ItemHoje[] = (voos ?? []).filter((d) => fotos.get(d.destino.id)?.url).map((v) => ({
    id: v.destino.id, nome: v.destino.nome, foto: fotos.get(v.destino.id)!.url, linha: v.destino.id.startsWith('br-') ? 'Brasil' : ((v.destino as { pais?: string }).pais ?? ''), rota: rotaCidadeComVoo(v.destino.id, v.voo), cidade: v.destino.nome, destino: v.destino.id,
  }));
  // Os três no mesmo formato (29/12, fundadora): se temos a passagem para a cidade dos três, todos mostram
  // "Ida e volta R$ X"; senão, nenhum mostra preço. Por isso, história e passeio grátis preferem cidades com passagem.
  const preco = new Map((voos ?? []).map((d) => [d.destino.id, d.voo.preco]));
  const comPreco = (l: ItemHoje[]) => l.filter((i) => i.destino && preco.has(i.destino));
  historias = comPreco(historias); gratis = comPreco(gratis);
  const usadas = new Set<string>();
  const pegar = (lista: ItemHoje[]): ItemHoje | null => {
    if (!lista.length) return null;
    const fixo = lista.find((i) => m.hoje.includes(i.id));
    if (fixo) return fixo;
    const livres = lista.filter((i) => !vistos.has(i.id) && !(i.cidade && usadas.has(i.cidade)));
    // Todos já vistos: recomeça só este tipo (tira os dele da memória).
    if (!livres.length) { lista.forEach((i) => vistos.delete(i.id)); m.vistos = m.vistos.filter((v) => !lista.some((i) => i.id === v)); }
    const i = (livres.length ? livres : lista.filter((x) => !(x.cidade && usadas.has(x.cidade))))[0] ?? lista[0]!;
    m.hoje.push(i.id);
    return i;
  };
  // 01/01/2027 (fundadora: "uma foto por vez, com o valor da passagem e o motivo de ser interessante"): até 5 lugares
  // com motivo real, cada um numa cidade diferente com passagem no bolso. Sem 3 assim, fica o trio de antes.
  const comMotivo = comPreco(motivos).filter((i) => i.motivo);
  if (new Set(comMotivo.map((i) => i.destino)).size >= 3) {
    const r: ItemHoje[] = [];
    for (let k = 0; k < 5; k++) {
      const i = pegar(comMotivo.filter((x) => !(x.cidade && usadas.has(x.cidade)) && !r.includes(x)));
      if (!i) break;
      if (i.cidade) usadas.add(i.cidade);
      r.push(i);
    }
    localStorage.setItem('voalar.hoje', JSON.stringify(m));
    return r.map((i) => ({ ...i, preco: preco.get(i.destino!) ?? null, linha: `Ida e volta ${reais(preco.get(i.destino!)!)}` }));
  }
  const r = [voosItens, historias, gratis].map((l) => { const i = pegar(l); if (i?.cidade) usadas.add(i.cidade); return i; }).filter((x): x is ItemHoje => Boolean(x));
  if (r.length) localStorage.setItem('voalar.hoje', JSON.stringify(m));
  const todosComPreco = r.length > 0 && r.every((i) => i.destino && preco.has(i.destino));
  return r.map((i) => (todosComPreco ? { ...i, linha: `Ida e volta ${reais(preco.get(i.destino!)!)}` } : i));
}

export function HojeNoVoalar({ itens, temPreco }: { itens: ItemHoje[]; temPreco: boolean }) {
  const navegar = useNavigate();
  const hoje = new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
  const trilho = useRef<HTMLDivElement>(null);
  const [atual, setAtual] = useState(0);
  const mexeu = useRef(false);
  // Passa sozinha a cada 5 s até a pessoa mexer; quem pede menos movimento passa com o dedo.
  useEffect(() => {
    if (itens.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = window.setInterval(() => {
      const el = trilho.current;
      if (!el || mexeu.current || document.hidden) return;
      const passo = el.scrollWidth / itens.length;
      const prox = (Math.round(el.scrollLeft / passo) + 1) % itens.length;
      el.scrollTo({ left: prox * passo, behavior: 'smooth' });
    }, 5000);
    return () => window.clearInterval(t);
  }, [itens.length]);
  if (itens.length < 2) return null;
  const umPorVez = itens.some((i) => i.motivo);
  if (!umPorVez) {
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
  const ir = (k: number) => { mexeu.current = true; const el = trilho.current; el?.scrollTo({ left: (k * el.scrollWidth) / itens.length, behavior: 'smooth' }); };
  const daVez = itens[atual] ?? itens[0]!;
  return (
    <section className="hoje hoje-um" aria-label="Hoje no voalar" aria-roledescription="carrossel">
      <h2>Hoje no voalar<span>{hoje}</span></h2>
      <div className="hoje-trilho" ref={trilho} onPointerDown={() => { mexeu.current = true; }}
        onScroll={(e) => { const el = e.currentTarget; setAtual(Math.round(el.scrollLeft / (el.scrollWidth / itens.length))); }}>
        {itens.map((t, k) => (
          <button key={t.id} type="button" className="r-btn hoje-slide" onClick={() => navegar(t.rota)}
            aria-label={`${k + 1} de ${itens.length}: ${t.nome}, ${t.cidade ?? ''}. ${t.motivo ?? ''} ${t.linha}`}>
            <FotoGrande url={t.foto} primeira={k === 0} />
            <span className="hoje-slide-texto">
              <small className="hoje-slide-onde">{t.cidade}{t.gratis ? ' · entrada grátis' : ''}</small>
              <b>{t.nome}</b>
              {t.motivo ? <span className="hoje-slide-motivo">{t.motivo}</span> : null}
              <span className="hoje-slide-preco">{t.linha}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="hoje-pontos" role="tablist" aria-label="Escolher lugar">
        {itens.map((t, k) => <button key={t.id} type="button" role="tab" aria-selected={k === atual} aria-label={t.nome} className="r-btn" onClick={() => ir(k)}><i /></button>)}
      </div>
      <Info rotulo="Fonte">
        {FONTE} Por que vale: trecho da Wikipédia{daVez.motivoUrl ? <> (<a href={daVez.motivoUrl} target="_blank" rel="noreferrer">ver</a>)</> : null}, licença CC BY-SA.
      </Info>
    </section>
  );
}

/** Foto do "Hoje" em 960 px (a de 500 px fica borrada na largura toda); se um endereço falhar, tenta o próximo. */
function FotoGrande({ url, primeira }: { url: string | null; primeira: boolean }) {
  const lista = url ? [...enderecosDaFoto(url).filter((u) => /\/(960|500)px-/.test(u)), url] : [];
  const [i, setI] = useState(0);
  const atual = lista[i];
  if (!atual) return <span className="hoje-slide-foto" aria-hidden="true" />;
  return <img className="hoje-slide-foto" src={atual} alt="" loading={primeira ? 'eager' : 'lazy'} decoding="async" onError={() => setI((n) => n + 1)} />;
}

/** Passagem até R$ X: só o preço que temos de verdade (ida e volta), sem chutar hotel ou comida. */
export function CabeEmQuanto({ lista, fotos, saida, inicial, fora }: { lista: DestinoVoo[] | null; fotos: Map<string, Foto>; saida: string | null; inicial: number; fora: Set<string> }) {
  const navegar = useNavigate();
  const comFoto = (lista ?? []).filter((d) => fotos.get(d.destino.id)?.url && !fora.has(d.destino.id));
  // Filtro de valor: do menor ao maior preço visto, de R$ 50 em R$ 50.
  const precos = comFoto.map((d) => d.voo.preco / 100);
  const min = precos.length ? Math.floor(Math.min(...precos) / 50) * 50 + 50 : 100;
  const max = precos.length ? Math.ceil(Math.max(...precos) / 50) * 50 : 100;
  const [teto, setTeto] = useState<number | null>(() => Number(localStorage.getItem('voalar.teto-reais')) || null);
  useEffect(() => { if (teto) localStorage.setItem('voalar.teto-reais', String(teto)); }, [teto]);
  const [modo, setModo] = useState<'aviao' | 'terra'>(() => (localStorage.getItem('voalar.modo-ida') === 'terra' ? 'terra' : 'aviao'));
  useEffect(() => { localStorage.setItem('voalar.modo-ida', modo); }, [modo]);
  if (!saida) return null;
  const abas = (
    <div className="cabe-modo" role="tablist" aria-label="Como ir">
      <button type="button" role="tab" className="r-btn raio-proprio" aria-selected={modo === 'aviao'} aria-label="Avião" onClick={() => setModo('aviao')}>
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15.5v-2l-8-5V3.8a1.5 1.5 0 0 0-3 0v4.7l-8 5v2l8-2.5v5.2l-2 1.5V21l3.5-1 3.5 1v-1.3l-2-1.5V13z" fill="currentColor" /></svg>
      </button>
      <button type="button" role="tab" className="r-btn raio-proprio" aria-selected={modo === 'terra'} aria-label="Ônibus ou carona" onClick={() => setModo('terra')}>
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2v1.5a1 1 0 0 1-2 0V18H7v1.5a1 1 0 0 1-2 0V18a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm0 3v5h14V7zm2 7.5a1.2 1.2 0 1 0 0 .01zm10 0a1.2 1.2 0 1 0 0 .01z" fill="currentColor" /></svg>
      </button>
    </div>
  );
  if (modo === 'terra' || !comFoto.length) {
    return (
      <section className="cabe vit-fileira" aria-label={`Por terra saindo de ${saida}`}>
        <h2>Ida e volta saindo de {saida}<Info rotulo="Fonte" style={{ display: 'inline', marginLeft: '8px' }}>Distância em linha reta; pela estrada é um pouco mais. Ainda não há preço público de ônibus nem de carona no Brasil: os botões abrem a busca no Google e no BlaBlaCar.</Info></h2>
        <div className="cabe-linha">{abas}<span className="cabe-nota">Até 700 km</span></div>
        <PorTerra saida={saida} />
      </section>
    );
  }
  const valor = Math.min(max, Math.max(min, teto ?? (inicial || max)));
  const cabe = comFoto.filter((d) => d.voo.preco <= valor * 100).sort((a, b) => a.voo.preco - b.voo.preco);
  return (
    <section className="cabe vit-fileira" aria-label={`Passagens saindo de ${saida}`}>
      <h2>Ida e volta saindo de {saida}<Info rotulo="Fonte" style={{ display: 'inline', marginLeft: '8px' }}>{FONTE}</Info></h2>
      <div className="cabe-linha">
        {abas}
        <input type="range" min={min} max={max} step={50} value={valor} aria-label="Valor máximo da passagem de ida e volta"
          style={{ ['--pct' as string]: `${max > min ? ((valor - min) / (max - min)) * 100 : 100}%` }}
          onChange={(e) => setTeto(Number(e.target.value))} />
        <b className="cabe-valor">até R$ {valor.toLocaleString('pt-BR')}</b>
      </div>
      {cabe.length ? null : <p className="cabe-nota">Nada até esse valor. Arraste para mais.</p>}
      {cabe.length ? (
        <div role="list" className="fileira perto-fileira">
          {cabe.slice(0, 12).map((c) => (
            <div key={c.destino.id} role="listitem" className="cartao-com-coracao">
              <button type="button" className="r-btn perto-cartao" onClick={() => navegar(rotaCidadeComVoo(c.destino.id, c.voo))} aria-label={`${c.destino.nome}, ida e volta ${reais(c.voo.preco)}`}>
                <FotoMini url={fotos.get(c.destino.id)?.url ?? null} className="perto-foto" />
                <b>{c.destino.nome}</b>
                <small className="cabe-preco">Ida e volta {reais(c.voo.preco)}</small>
                <small>Em {new Date(`${c.voo.ida}T12:00:00`).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</small>
              </button>
              <CoracaoDestino destino={c.destino} sobreFoto className="coracao-no-cartao" />
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}

/** Linha reta entre duas cidades, em km (a estrada é um pouco mais longa; dito no Info). */
function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const r = (g: number) => (g * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}
const linkCarona = (de: string, para: string) => `https://www.blablacar.com.br/search?${new URLSearchParams({ fn: de, tn: para })}`;
type Perto = { id: string; nome: string; km: number; foto: string | null };

/** Ônibus ou carona: cidades a até 700 km. Não há preço público de ônibus no Brasil; mostramos a distância e levamos à busca. */
function PorTerra({ saida }: { saida: string }) {
  const navegar = useNavigate();
  const [perto, setPerto] = useState<Perto[] | null>(null);
  useEffect(() => {
    let vivo = true;
    void (async () => {
      const { data: o } = await supabase.from('destinos').select('lat, lon').ilike('nome', saida).not('lat', 'is', null).like('id', 'br-%').order('peso', { ascending: false }).limit(1).maybeSingle();
      if (!o) { if (vivo) setPerto([]); return; }
      const c = o as { lat: number; lon: number };
      const { data } = await supabase.from('destinos').select('id, nome, lat, lon').like('id', 'br-%').not('lat', 'is', null)
        .gte('lat', c.lat - 6.5).lte('lat', c.lat + 6.5).gte('lon', c.lon - 6.5).lte('lon', c.lon + 6.5).order('peso', { ascending: false }).limit(80);
      const lista = ((data ?? []) as { id: string; nome: string; lat: number; lon: number }[])
        .map((d) => ({ id: d.id, nome: d.nome, km: km(c, d) })).filter((d) => d.km >= 40 && d.km <= 700).slice(0, 16);
      const fotos = await Promise.all(lista.map((d) => fotoDoDestino(d.id).catch(() => null)));
      if (vivo) setPerto(lista.map((d, i) => ({ ...d, foto: fotos[i]?.url ?? null })).filter((d) => d.foto).sort((a, b) => a.km - b.km));
    })();
    return () => { vivo = false; };
  }, [saida]);
  if (!perto) return <div className="mural-esqueleto" role="status" aria-label="Carregando" style={{ height: 220 }} />;
  if (!perto.length) return <p>Ainda não achamos cidades perto de {saida}.</p>;
  return (
    <>
      <div role="list" className="fileira perto-fileira">
        {perto.map((d) => (
          <div key={d.id} role="listitem" className="perto-cartao terra-cartao">
            <button type="button" className="r-btn" onClick={() => navegar(`/cidade/${d.id}`)} aria-label={`${d.nome}, a ${Math.round(d.km)} km`}>
              <FotoMini url={d.foto} className="perto-foto" />
              <b>{d.nome}</b>
              <small>A {Math.round(d.km / 10) * 10} km</small>
            </button>
            <span className="terra-links">
              <a href={linkOnibus(saida, d.nome)} target="_blank" rel="noopener noreferrer">Ônibus</a>
              <a href={linkCarona(saida, d.nome)} target="_blank" rel="noopener noreferrer">Carona</a>
            </span>
          </div>
        ))}
      </div>
    </>
  );
}

/** Compara a passagem de hoje com a última vista (no aparelho) para os destinos que a pessoa salvou. */
export function FicouMaisBarato({ lista }: { lista: DestinoVoo[] | null }) {
  const navegar = useNavigate();
  const { salvos } = useViajante();
  const [quedas, setQuedas] = useState<{ id: string; nome: string; antes: number; agora: number; rota: string }[]>([]);
  useEffect(() => {
    if (!lista?.length) return;
    void (async () => {
      const ids = salvos.slice(0, 300);
      const { data } = ids.length ? await supabase.from('lugares').select('destino_id').in('id', ids) : { data: [] };
      // Sem conta não há favoritos no banco (o pedido só voltava 401).
      const { data: fav } = (await supabase.auth.getSession()).data.session ? await supabase.from('favorite_destinations').select('destino_id') : { data: [] };
      const meus = new Set([...((data ?? []) as { destino_id: string }[]).map((l) => l.destino_id), ...((fav ?? []) as { destino_id: string | null }[]).map((f) => f.destino_id ?? '')].filter(Boolean));
      let vistos: Record<string, number> = {};
      try { vistos = JSON.parse(localStorage.getItem('voalar.precos-vistos') ?? '{}') as Record<string, number>; } catch { /* começa do zero */ }
      const achou: typeof quedas = [];
      for (const d of lista) {
        if (!meus.has(d.destino.id)) continue;
        const antes = vistos[d.destino.id];
        // Só avisa queda de verdade: pelo menos 5% e R$ 20 a menos.
        if (antes && d.voo.preco <= antes * 0.95 && antes - d.voo.preco >= 2000) achou.push({ id: d.destino.id, nome: d.destino.nome, antes, agora: d.voo.preco, rota: rotaCidadeComVoo(d.destino.id, d.voo) });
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
        <button key={q.id} type="button" className="r-btn baixou-item" onClick={() => navegar(q.rota)}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7l6 6 4-4 6 6M20 10v5h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span><b>{q.nome} ficou mais barato</b><small><s>{reais(q.antes)}</s> {reais(q.agora)} ida e volta</small></span>
        </button>
      ))}
      <Info rotulo="Fonte do preço">{`${FONTE} Comparado com o preço da última vez que você abriu o Descobrir.`}</Info>
    </section>
  );
}

/**
 * O que viver na sua cidade (29/12, fundadora): lugares da cidade da pessoa, com foto. Quem mora lá já foi em
 * muitos, então cada cartão tem "Já fui" para avaliar na hora (mais avaliações reais no app).
 * Fica de fora o que a pessoa já avaliou; os que ninguém avaliou ainda vêm primeiro.
 */
export function NaSuaCidade({ cidade }: { cidade: string }) {
  const sessao = useSessao();
  const [lista, setLista] = useState<{ id: string; nome: string; foto: string; porque: string | null; onde: string | null }[] | null>(null);
  const [falhas, setFalhas] = useState<Set<string>>(new Set());
  useEffect(() => {
    let vivo = true;
    void (async () => {
      const { data: d } = await supabase.from('destinos').select('id, lat, lon').ilike('nome', cidade).order('peso', { ascending: false }).limit(1).maybeSingle();
      if (!d) { if (vivo) setLista([]); return; }
      const o = d as { id: string; lat: number | null; lon: number | null };
      // 29/12 (fundadora: "só tem coisa entediante"): entram as cidades vizinhas (até ~120 km) e os temas se alternam.
      const { data: viz } = o.lat == null ? { data: [] } : await supabase.from('destinos').select('id, nome, lat, lon')
        .gte('lat', o.lat - 1.1).lte('lat', o.lat + 1.1).gte('lon', o.lon! - 1.1).lte('lon', o.lon! + 1.1).order('peso', { ascending: false }).limit(30);
      const vizinhas = ((viz ?? []) as { id: string; nome: string; lat: number; lon: number }[]).filter((v) => v.id !== o.id && km({ lat: o.lat!, lon: o.lon! }, v) <= 120);
      const nomeDe = new Map(vizinhas.map((v) => [v.id, v.nome]));
      const ids = [o.id, ...vizinhas.map((v) => v.id)];
      const [{ data }, minhas] = await Promise.all([
        supabase.from('lugares').select('id, nome, foto, porque, categoria, destino_id, fama, selo').eq('ativo', true).in('destino_id', ids).not('foto', 'is', null)
          .in('categoria', ['praias', 'parques', 'atracoes', 'historico', 'museus', 'cultura', 'mercados', 'restaurantes', 'bares', 'cafes', 'lazer'])
          .or('fama.not.is.null,selo.not.is.null').order('fama', { ascending: false, nullsFirst: false }).limit(150),
        sessao ? supabase.from('avaliacoes').select('place_id').eq('user_id', sessao.user.id).limit(1000) : Promise.resolve({ data: [] }),
      ]);
      // 29/12: cidade pequena quase não tem lugar com artigo na Wikipédia. Se faltar, completa com os lugares turísticos com foto.
      let todos = (data ?? []) as unknown[];
      if (todos.length < 40) {
        const { data: mais } = await supabase.from('lugares').select('id, nome, foto, porque, categoria, destino_id, fama, selo').eq('ativo', true).in('destino_id', ids).not('foto', 'is', null)
          .in('categoria', ['praias', 'parques', 'atracoes', 'historico', 'museus', 'cultura', 'mercados', 'lazer']).is('fama', null).is('selo', null).limit(150);
        todos = [...todos, ...((mais ?? []) as unknown[])];
      }
      const feitas = new Set(((minhas.data ?? []) as { place_id: string }[]).map((a) => a.place_id));
      type L = { id: string; nome: string; foto: string; porque: string | null; categoria: string; destino_id: string };
      const vistos = new Set<string>();
      const bons = (todos as L[]).filter((l) => !feitas.has(l.id) && !vistos.has(l.foto) && vistos.add(l.foto));
      // Um de cada tema por vez: praia, natureza, passeio, história, comida, mercado, arte (museu no máximo um por rodada).
      const TEMAS: string[][] = [['praias'], ['parques', 'lazer'], ['atracoes'], ['historico'], ['restaurantes', 'bares', 'cafes'], ['mercados'], ['museus', 'cultura']];
      const filas = TEMAS.map((t) => bons.filter((l) => t.includes(l.categoria)));
      const itens: L[] = [];
      for (let r = 0; itens.length < 14 && filas.some((f) => f.length); r++) for (const f of filas) { const x = f.shift(); if (x) itens.push(x); if (itens.length >= 14) break; }
      if (vivo) setLista(itens.map((l) => ({ id: l.id, nome: nomeLugar(l.nome), foto: l.foto, porque: l.porque, onde: nomeDe.get(l.destino_id) ?? null })));
    })();
    return () => { vivo = false; };
  }, [cidade, sessao]);
  const visiveis = (lista ?? []).filter((l) => !falhas.has(l.id));
  if (visiveis.length < 3) return null;
  return (
    <section className="vit-fileira sua-cidade" aria-label={`O que viver em ${cidade}`}>
      <h2>O que viver em {cidade} e arredores</h2>
      <p>Já foi? Conte como foi.</p>
      <div className="sua-cidade-fila">
        {visiveis.map((l) => (
          <article key={l.id} className="sua-cidade-cartao">
            <Link to={`/lugar/${l.id}`} className="sua-cidade-foto">
              <FotoMini url={l.foto} aoFalhar={() => setFalhas((f) => new Set(f).add(l.id))} />
              <b>{l.nome}{l.onde ? <small>{l.onde}</small> : null}</b>
            </Link>
            <Link to={sessao ? `/lugar/${l.id}?avaliar=1` : '/conta/criar'} className="sua-cidade-fui">Já fui</Link>
          </article>
        ))}
      </div>
    </section>
  );
}

/**
 * 29/12 (fundadora: "tá perto do Carnaval"): especial da época. Qualquer festa da nossa agenda que acontece em 3 cidades
 * ou mais nos próximos 75 dias vira uma fileira (Carnaval, São João, Réveillon...). Ordem: cidades mais procuradas.
 * Sem ranking de "melhor carnaval": não temos fonte para isso. Sem preço: a passagem que temos não é da data da festa.
 */
type Festa = { destino_id: string; nome: string; inicio: string; fim: string | null; resumo: string | null; fonte_url: string | null; publico: number | null; publico_ano: number | null; publico_fonte: string | null; foto: string | null; foto_credito: string | null; cidade: string };
export function EspecialDaEpoca() {
  const [festa, setFesta] = useState<{ nome: string; ano: number; dias: number; lista: Festa[] } | null>(null);
  useEffect(() => {
    let vivo = true;
    void (async () => {
      // eventos_destino só é legível com conta (grant só para authenticated): sem conta não pede (era 401 em toda abertura).
      if (!(await supabase.auth.getSession()).data.session) return;
      const hoje = new Date();
      const ate = new Date(hoje.getTime() + 75 * 864e5).toISOString().slice(0, 10);
      const { data } = await supabase.from('eventos_destino').select('destino_id, nome, inicio, fim, resumo, fonte_url, publico, publico_ano, publico_fonte, foto, foto_credito').gte('inicio', hoje.toISOString().slice(0, 10)).lte('inicio', ate).limit(200);
      const grupos = new Map<string, Omit<Festa, 'cidade'>[]>();
      for (const e of (data ?? []) as Omit<Festa, 'cidade'>[]) grupos.set(e.nome, [...(grupos.get(e.nome) ?? []), e]);
      const [nome, eventos] = [...grupos].filter(([, l]) => l.length >= 3).sort((a, b) => a[1][0]!.inicio.localeCompare(b[1][0]!.inicio))[0] ?? [];
      if (!nome || !eventos) return;
      const { data: ds } = await supabase.from('destinos').select('id, nome, peso').in('id', eventos.map((e) => e.destino_id));
      const dest = new Map(((ds ?? []) as { id: string; nome: string; peso: number | null }[]).map((d) => [d.id, d]));
      // Ordem: público que cada cidade divulgou (com fonte); sem número, as cidades mais procuradas no app.
      const ordem = eventos.filter((e) => dest.has(e.destino_id)).sort((a, b) => (b.publico ?? 0) - (a.publico ?? 0) || (dest.get(b.destino_id)!.peso ?? 0) - (dest.get(a.destino_id)!.peso ?? 0));
      const fotos = await Promise.all(ordem.map((e) => (e.foto ? Promise.resolve({ url: e.foto }) : fotoDoDestino(e.destino_id).catch(() => null))));
      const lista = ordem.map((e, i) => ({ ...e, cidade: dest.get(e.destino_id)!.nome, foto: fotos[i]?.url ?? null })).filter((e) => e.foto) as Festa[];
      const primeiro = ordem.map((e) => e.inicio).sort()[0]!;
      const dias = Math.max(0, Math.ceil((Date.parse(primeiro + 'T00:00:00') - hoje.getTime()) / 864e5));
      if (vivo && lista.length >= 3) setFesta({ nome, ano: Number(primeiro.slice(0, 4)), dias, lista });
    })();
    return () => { vivo = false; };
  }, []);
  if (!festa) return null;
  const mesmaData = festa.lista.every((e) => e.inicio === festa.lista[0]!.inicio && e.fim === festa.lista[0]!.fim);
  const milhoes = (n: number) => `${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${n >= 2e6 ? 'milhões' : 'milhão'}`;
  const periodo = (e: Festa) => {
    const f = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '').replace(' de ', ' ');
    return e.fim && e.fim !== e.inicio ? `De ${f(e.inicio).split(' ')[0]} a ${new Date(e.fim + 'T12:00:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}` : f(e.inicio);
  };
  return (
    <section className="vit-fileira sua-cidade epoca" aria-label={`${festa.nome} ${festa.ano}`}>
      <h2>{festa.nome} {festa.ano}</h2>
      {/* 29/12 (fundadora): a data é a mesma no país; vai uma vez só, aqui. No cartão, quanta gente cada cidade reúne. */}
      <p>{mesmaData ? `${periodo(festa.lista[0]!)}. ` : ''}{festa.dias ? `Faltam ${festa.dias} dias.` : 'É agora.'}</p>
      <div className="sua-cidade-fila">
        {festa.lista.map((e) => (
          <Link key={e.destino_id} to={`/cidade/${e.destino_id}`} className="sua-cidade-cartao epoca-cartao">
            <span className="sua-cidade-foto"><FotoMini url={e.foto} /><b>{e.cidade}{e.publico ? <small>{milhoes(e.publico)} de foliões</small> : mesmaData ? null : <small>{periodo(e)}</small>}</b></span>
            {e.resumo ? <span className="epoca-resumo">{e.resumo}</span> : null}
          </Link>
        ))}
      </div>
      <Info rotulo="Fonte">
        Público do Carnaval de {festa.lista.find((e) => e.publico_ano)?.publico_ano ?? festa.ano - 1}: o que cada prefeitura ou governo divulgou; cada um conta de um jeito, então não é ranking oficial.{' '}
        {festa.lista.filter((e) => e.publico_fonte).map((e, i) => <span key={e.destino_id}>{i ? ', ' : ''}<a href={e.publico_fonte!} target="_blank" rel="noreferrer">{e.cidade}</a></span>)}.
        {' '}Datas e descrições: Wikipédia (CC BY-SA).{festa.lista.some((e) => e.foto_credito) ? ` Fotos: Wikimedia Commons (${festa.lista.filter((e) => e.foto_credito).map((e) => e.foto_credito).join('; ')}).` : ''}
      </Info>
    </section>
  );
}
