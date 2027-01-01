import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { LINK_MAPA, localizarEndereco, nomeDoLink, pontoDoLink } from '../../lib/endereco';

import { useSessao } from '../../conta/servico';
import { buscaGeral, CATEGORIAS_LUGAR, destinoPorId, type CategoriaLugar, type Destino, type ResultadoBusca } from '../../lib/lugares';
import { cadastrarLugar, type CategoriaCadastro, registrarPeriodo, type Periodo } from '../../lib/cadastroLugar';
import { MarcarNoMapa } from '../../ui/MarcarNoMapa';
import { BotaoPrincipal, Voltar } from '../../ui/pecas';

const TIPOS: { id: CategoriaCadastro; nome: string }[] = [
  { id: 'restaurantes', nome: 'Restaurante' }, { id: 'bares', nome: 'Bar' }, { id: 'cafes', nome: 'Café ou padaria' },
  { id: 'vida-noturna', nome: 'Balada' }, { id: 'atracoes', nome: 'Passeio' }, { id: 'praias', nome: 'Praia' },
  { id: 'parques', nome: 'Parque' }, { id: 'museus', nome: 'Museu' }, { id: 'cultura', nome: 'Arte e cultura' },
  { id: 'compras', nome: 'Loja' }, { id: 'mercados', nome: 'Mercado ou feira' }, { id: 'trabalho', nome: 'Trabalho' },
];
const PERIODOS: { id: Periodo; nome: string }[] = [{ id: 'manha', nome: 'Manhã' }, { id: 'tarde', nome: 'Tarde' }, { id: 'noite', nome: 'Noite' }];

/**
 * Cadastrar um restaurante, bar ou café que ainda não está no app (D-089): nome, tipo e o ponto no mapa.
 * Depois abre a ficha com a avaliação pronta para preencher.
 */
export function CadastrarLugar() {
  const [params] = useSearchParams();
  const navegar = useNavigate();
  const sessao = useSessao();
  const destinoId = params.get('d') ?? '';
  const [destino, setDestino] = useState<Destino | null | undefined>(undefined);
  const [nome, setNome] = useState(params.get('nome') ?? '');
  const [tipo, setTipo] = useState<CategoriaCadastro>((['restaurantes', 'bares', 'cafes'] as string[]).includes(params.get('tipo') ?? '') ? (params.get('tipo') as CategoriaCadastro) : 'restaurantes');
  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [ponto, setPonto] = useState<{ lat: number; lon: number } | null>(null);
  const [link, setLink] = useState('');
  const [avisoLink, setAvisoLink] = useState<string | null>(null);
  const lerLink = (v: string) => {
    setLink(v);
    const t = v.trim();
    if (!t) return setAvisoLink(null);
    if (!LINK_MAPA.test(t)) return setAvisoLink('Esse não parece um link do Google Maps.');
    const aplicar = (url: string) => {
      const pt = pontoDoLink(url);
      const n = nomeDoLink(url);
      if (n) setNome((atual) => atual.trim() && atual.trim().toLowerCase() !== (params.get('nome') ?? '').toLowerCase() ? atual : n);
      if (!pt) return setAvisoLink('Não achamos o ponto no link. Toque no mapa abaixo.');
      setPonto(pt);
      setAvisoLink('Pronto: o lugar está marcado no mapa. Confira.');
      // Se o ponto é de outra cidade da base, troca a cidade sozinho.
      void cidadeMaisPerto(pt).then((d) => { if (d && destino && d.id !== destino.id) { setDestino(d); setAvisoLink(`Pronto: fica em ${d.nome}. Confira no mapa.`); } });
    };
    if (pontoDoLink(t)) return aplicar(t);
    setAvisoLink('Abrindo o link…');
    void supabase.functions.invoke('abrir-link-mapa', { body: { link: t } }).then(async ({ data }) => {
      const r = (data ?? {}) as { url?: string | null; nome?: string; endereco?: string; busca?: string };
      if (r.url && pontoDoLink(r.url)) return aplicar(r.url);
      if (r.nome) setNome(r.nome);
      if (r.busca && destino?.lat != null && destino.lon != null) {
        // O link longo traz só "Nome - Endereço": acha o ponto do endereço (OpenStreetMap, nossa base).
        const pt = await pontoDoEndereco(r.busca, destino);
        if (pt) { setPonto({ lat: pt.lat, lon: pt.lon }); setAvisoLink(`Pronto: ${(r.endereco ?? r.busca).split(' - ')[0]}. Confira no mapa.`); return; }
        return setAvisoLink(`${r.endereco ?? r.busca}. Toque nesse ponto do mapa.`);
      }
      setAvisoLink(r.nome ? 'Achamos o nome. Toque no mapa onde fica.' : 'Não deu para abrir o link. Toque no mapa abaixo.');
    });
  };

  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => { void destinoPorId(destinoId).then((d) => setDestino(d ?? null)); }, [destinoId]);
  // 28/12: vindo de "Trazer do Google Maps", o link já chega colado.
  const linkVeio = params.get('link');
  useEffect(() => { if (linkVeio && destino && !link) lerLink(linkVeio); }, [destino]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (sessao === null) navegar('/entrar', { replace: true }); }, [sessao, navegar]);

  // 31/12 (fundadora: "a pessoa pode criar um lugar duplicado"): enquanto digita o nome, mostra os parecidos da
  // mesma cidade (busca inteligente, sem acento e com erro de digitação). Um toque usa o que já existe.
  const [parecidos, setParecidos] = useState<ResultadoBusca[]>([]);
  useEffect(() => {
    const t = nome.trim();
    if (t.length < 3 || !destino?.id) { setParecidos([]); return; }
    let vivo = true;
    const espera = window.setTimeout(() => void buscaGeral(t, 10).then((l) => vivo && setParecidos(l.filter((r) => r.tipo === 'lugar' && r.destino_id === destino.id).slice(0, 3)), () => undefined), 250);
    return () => { vivo = false; window.clearTimeout(espera); };
  }, [nome, destino?.id]);
  const usarExistente = (id: string, nomeExistente: string) => {
    const volta = params.get('volta');
    if (volta) { sessionStorage.setItem(`album-lugar:${volta}`, JSON.stringify({ id, nome: nomeExistente })); navegar(`/viagem/${volta}`, { replace: true }); return; }
    navegar(params.get('postar') ? `/lugar/${id}?postar=1` : `/lugar/${id}#avaliar=1`, { replace: true });
  };

  if (destino === undefined || sessao === undefined) return <main className="tela" aria-busy="true" style={{ padding: '40px 20px' }}>Carregando…</main>;
  // 28/12 (fundadora: "não acha o lugar"): sem a cidade no link, pergunta aqui mesmo.
  if (!destino || destino.lat == null || destino.lon == null) return <EscolherCidadeDoLugar aoEscolher={(id) => { const q = new URLSearchParams(params); q.set('d', id); navegar(`/cadastrar-lugar?${q}`, { replace: true }); }} />;

  const pronto = nome.trim().length >= 2 && ponto !== null && !enviando;
  const enviar = async () => {
    if (!ponto) return;
    setEnviando(true); setErro(null);
    const r = await cadastrarLugar({ destino: destino.id, nome, categoria: tipo, lat: ponto.lat, lon: ponto.lon, endereco: '' });
    setEnviando(false);
    if ('erro' in r) { setErro(r.erro); return; }
    await registrarPeriodo(r.id, periodos);
    const volta = params.get('volta');
    if (volta) { sessionStorage.setItem(`album-lugar:${volta}`, JSON.stringify({ id: r.id, nome: nome.trim() })); navegar(`/viagem/${volta}`, { replace: true }); return; }
    navegar(params.get('postar') ? `/lugar/${r.id}?postar=1` : `/lugar/${r.id}#avaliar=1`, { replace: true });
  };

  const rotulo = { display: 'block', margin: '18px 0 6px', font: "600 15px 'Inter'" } as const;
  const campo = { width: '100%', boxSizing: 'border-box', minHeight: '48px', padding: '0 14px', borderRadius: '12px', border: '1px solid var(--linha)', background: 'var(--cartao-1)', color: 'var(--texto)', font: "400 16px 'Inter'" } as const;
  return (
    <main className="tela" data-tela="cadastrar-lugar">
      <div style={{ padding: 'calc(20px + env(safe-area-inset-top)) 20px 24px' }}>
        <Voltar />
        <h1 style={{ margin: '10px 0 0', font: "600 28px/33px 'Inter'", letterSpacing: '-0.02em' }}>Cadastre o lugar.</h1>
        {/* 28/12 (fundadora: "nem pergunta de qual cidade é"): a cidade fica à vista e dá para trocar. */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '12px', padding: '10px 14px', borderRadius: '12px', background: 'var(--cartao-1)', border: '1px solid var(--linha)' }}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="#C9553B" strokeWidth="2" d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" fill="#C9553B" /></svg>
          <span style={{ flex: 1, font: "600 16px 'Inter'" }}>Em {destino.nome}{destino.regiao ? <span style={{ fontWeight: 400, color: 'var(--texto-sec)' }}> · {destino.regiao}</span> : null}</span>
          <button type="button" className="r-btn" onClick={() => { const q = new URLSearchParams(params); q.delete('d'); q.set('nome', nome); navegar(`/cadastrar-lugar?${q}`, { replace: true }); }} style={{ color: 'var(--azul)', fontWeight: 700, minHeight: '36px' }}>Trocar</button>
        </div>

        {/* 28/12 (fundadora: "tem no Google"): o link que a pessoa cola é dela; lemos só o nome e o ponto do próprio link. */}
        <label htmlFor="cad-link" style={rotulo}>Link do Google Maps <span style={{ fontWeight: 400, color: 'var(--texto-sec)' }}>(mais rápido)</span></label>
        <input id="cad-link" value={link} onChange={(e) => lerLink(e.target.value)} maxLength={600} autoComplete="off" inputMode="url" placeholder="Cole aqui" style={campo} />
        {avisoLink ? <p role="status" style={{ margin: '6px 0 0', fontSize: '14px', color: 'var(--texto-sec)' }}>{avisoLink}</p> : null}
        <label htmlFor="cad-nome" style={rotulo}>Nome do lugar</label>
        <input id="cad-nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={120} autoComplete="off" placeholder="Ex.: Bar do Peixe" style={campo} />
        {parecidos.length ? (
          <div role="region" aria-label="Já está no app?" className="cad-parecidos">
            <p>Já está no app? Toque para usar.</p>
            <ul>
              {parecidos.map((r) => <li key={r.id}><button type="button" className="r-btn" onClick={() => usarExistente(r.id, r.nome)}><b>{r.nome}</b><small>{r.categoria ? CATEGORIAS_LUGAR[r.categoria as CategoriaLugar]?.nome : r.detalhe}</small></button></li>)}
            </ul>
          </div>
        ) : null}

        <span style={rotulo}>O que é?</span>
        <div role="radiogroup" aria-label="O que é" className="cad-chips">
          {TIPOS.map((t) => <button key={t.id} type="button" role="radio" aria-checked={tipo === t.id} className="r-btn" onClick={() => setTipo(t.id)}>{t.nome}</button>)}
        </div>
        {/* 28/12 (fundadora): em que período foi, para sabermos quando funciona. */}
        <span style={rotulo}>Quando você foi?</span>
        <div role="group" aria-label="Quando você foi" className="cad-chips">
          {PERIODOS.map((p) => <button key={p.id} type="button" aria-pressed={periodos.includes(p.id)} className="r-btn" onClick={() => setPeriodos((v) => (v.includes(p.id) ? v.filter((x) => x !== p.id) : [...v, p.id]))}>{p.nome}</button>)}
        </div>

        <span style={rotulo}>{ponto ? 'Está aqui?' : 'Onde fica? Toque no mapa'}</span>
        <MarcarNoMapa centro={{ lat: destino.lat, lon: destino.lon }} ponto={ponto} aoMarcar={setPonto} />
        <p aria-live="polite" style={{ margin: '6px 0 0', fontSize: '13px', color: 'var(--texto-sec)' }}>{ponto ? 'Se não, arraste o marcador.' : 'Aproxime para achar a rua.'}</p>


        {erro ? <p role="alert" style={{ margin: '14px 0 0', fontSize: '15px', color: 'var(--vermelho)' }}>{erro}</p> : null}
        <div style={{ marginTop: '20px' }}>
          <BotaoPrincipal onClick={() => void enviar()} disabled={!pronto}>{enviando ? 'Cadastrando…' : params.get('postar') ? 'Cadastrar e postar a foto' : 'Cadastrar'}</BotaoPrincipal>
        </div>
        <p style={{ margin: '10px 0 0', fontSize: '13px', color: 'var(--texto-sec)' }}>Só estabelecimentos, nunca casas.</p>
      </div>
    </main>
  );
}

function EscolherCidadeDoLugar({ aoEscolher }: { aoEscolher: (destinoId: string) => void }) {
  const [texto, setTexto] = useState('');
  const [achadas, setAchadas] = useState<{ id: string; nome: string; regiao: string | null }[]>([]);
  useEffect(() => {
    const t = texto.trim().replace(/[,()%]/g, '');
    if (t.length < 2) { setAchadas([]); return; }
    let vivo = true;
    const pronto = window.setTimeout(() => void supabase.from('destinos').select('id, nome, regiao').ilike('nome', `${t}%`).order('peso', { ascending: false }).limit(8)
      .then(({ data }) => { if (vivo) setAchadas((data ?? []) as { id: string; nome: string; regiao: string | null }[]); }), 250);
    return () => { vivo = false; window.clearTimeout(pronto); };
  }, [texto]);
  return (
    <main className="tela" data-tela="cadastrar-lugar">
      <div style={{ padding: 'calc(20px + env(safe-area-inset-top)) 20px 24px' }}>
        <Voltar />
        <h1 style={{ margin: '10px 0 0', font: "600 24px/30px 'Inter'", letterSpacing: '-0.02em' }}>Em qual cidade fica?</h1>
        <input className="r-input" autoFocus value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nome da cidade" aria-label="Cidade do lugar" autoComplete="off"
          style={{ width: '100%', minHeight: '48px', marginTop: '14px', fontSize: '16px', boxSizing: 'border-box' }} />
        <ul style={{ listStyle: 'none', margin: '6px 0 0', padding: 0 }}>
          {achadas.map((d) => (
            <li key={d.id}><button type="button" className="r-btn" onClick={() => aoEscolher(d.id)} style={{ width: '100%', minHeight: '52px', textAlign: 'left', borderBottom: '1px solid var(--linha)', font: "600 16px 'Inter'" }}>{d.nome}{d.regiao ? <span style={{ fontWeight: 400, color: 'var(--texto-sec)' }}> · {d.regiao}</span> : null}</button></li>
          ))}
        </ul>
      </div>
    </main>
  );
}

/** Cidade da base mais perto de um ponto (até ~40 km). */
async function cidadeMaisPerto(p: { lat: number; lon: number }): Promise<Destino | null> {
  const { data } = await supabase.from('destinos').select('id').gte('lat', p.lat - 0.4).lte('lat', p.lat + 0.4).gte('lon', p.lon - 0.4).lte('lon', p.lon + 0.4).limit(60);
  const ids = ((data ?? []) as { id: string }[]).map((x) => x.id);
  const todos = (await Promise.all(ids.map((id) => destinoPorId(id)))).filter((d): d is Destino => Boolean(d && d.lat != null && d.lon != null));
  todos.sort((a, b) => ((a.lat! - p.lat) ** 2 + (a.lon! - p.lon) ** 2) - ((b.lat! - p.lat) ** 2 + (b.lon! - p.lon) ** 2));
  return todos[0] ?? null;
}

/** Ponto de um endereço: Photon e Nominatim (OpenStreetMap); se falharem, a mesma rua na nossa base. */
async function pontoDoEndereco(busca: string, destino: Destino): Promise<{ lat: number; lon: number } | null> {
  const perto = { lat: destino.lat!, lon: destino.lon! };
  const longe = (p: { lat: number; lon: number }) => Math.abs(p.lat - perto.lat) > 0.6 || Math.abs(p.lon - perto.lon) > 0.6;
  try {
    const r = await fetch(`https://photon.komoot.io/api/?limit=1&lat=${perto.lat}&lon=${perto.lon}&q=${encodeURIComponent(busca)}`);
    const f = r.ok ? ((await r.json()) as { features?: { geometry: { coordinates: [number, number] } }[] }).features?.[0] : null;
    if (f) { const p = { lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] }; if (!longe(p)) return p; }
  } catch { /* segue */ }
  const n = await localizarEndereco(busca, perto).catch(() => null);
  if (n) return { lat: n.lat, lon: n.lon };
  const rua = busca.split(',')[0]?.trim() ?? '';
  if (rua.length >= 6) {
    const { data } = await supabase.from('lugares').select('lat, lon').eq('destino_id', destino.id).ilike('endereco', `${rua}%`).not('lat', 'is', null).limit(20);
    const l = (data ?? []) as { lat: number; lon: number }[];
    if (l.length) return { lat: l.reduce((a, x) => a + x.lat, 0) / l.length, lon: l.reduce((a, x) => a + x.lon, 0) / l.length };
  }
  return null;
}
