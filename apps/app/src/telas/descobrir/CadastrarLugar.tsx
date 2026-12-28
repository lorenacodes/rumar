import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { LINK_MAPA, nomeDoLink, pontoDoLink } from '../../lib/endereco';

import { useSessao } from '../../conta/servico';
import { destinoPorId, type Destino } from '../../lib/lugares';
import { cadastrarLugar, type CategoriaCadastro } from '../../lib/cadastroLugar';
import { Abas } from '../../ui/abas';
import { MarcarNoMapa } from '../../ui/MarcarNoMapa';
import { BotaoPrincipal, Voltar } from '../../ui/pecas';

const TIPOS: { id: CategoriaCadastro; nome: string }[] = [
  { id: 'restaurantes', nome: 'Restaurante' },
  { id: 'bares', nome: 'Bar' },
  { id: 'cafes', nome: 'Café ou padaria' },
];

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
  const [ponto, setPonto] = useState<{ lat: number; lon: number } | null>(null);
  const [endereco, setEndereco] = useState('');
  const [link, setLink] = useState('');
  const [avisoLink, setAvisoLink] = useState<string | null>(null);
  const lerLink = (v: string) => {
    setLink(v);
    const t = v.trim();
    if (!t) return setAvisoLink(null);
    if (!LINK_MAPA.test(t)) return setAvisoLink('Esse não parece um link do Google Maps.');
    const pt = pontoDoLink(t);
    const n = nomeDoLink(t);
    if (n && !nome.trim()) setNome(n);
    if (pt) setPonto(pt);
    setAvisoLink(pt ? 'Pronto: marcamos o lugar no mapa. Confira abaixo.' : 'Link curto não traz o local. Marque no mapa abaixo.');
  };
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => { void destinoPorId(destinoId).then((d) => setDestino(d ?? null)); }, [destinoId]);
  useEffect(() => { if (sessao === null) navegar('/entrar', { replace: true }); }, [sessao, navegar]);

  if (destino === undefined || sessao === undefined) return <main className="tela" aria-busy="true" style={{ padding: '40px 20px' }}>Carregando…</main>;
  // 28/12 (fundadora: "não acha o lugar"): sem a cidade no link, pergunta aqui mesmo.
  if (!destino || destino.lat == null || destino.lon == null) return <EscolherCidadeDoLugar aoEscolher={(id) => { const q = new URLSearchParams(params); q.set('d', id); navegar(`/cadastrar-lugar?${q}`, { replace: true }); }} />;

  const pronto = nome.trim().length >= 2 && ponto !== null && !enviando;
  const enviar = async () => {
    if (!ponto) return;
    setEnviando(true); setErro(null);
    const r = await cadastrarLugar({ destino: destino.id, nome, categoria: tipo, lat: ponto.lat, lon: ponto.lon, endereco });
    setEnviando(false);
    if ('erro' in r) { setErro(r.erro); return; }
    const volta = params.get('volta');
    if (volta) { sessionStorage.setItem(`album-lugar:${volta}`, JSON.stringify({ id: r.id, nome: nome.trim() })); navegar(`/viagem/${volta}`, { replace: true }); return; }
    navegar(params.get('postar') ? `/lugar/${r.id}?postar=1` : `/lugar/${r.id}#avaliar=1`, { replace: true });
  };

  const rotulo = { display: 'block', margin: '18px 0 6px', font: "600 15px 'Open Sans'" } as const;
  const campo = { width: '100%', boxSizing: 'border-box', minHeight: '48px', padding: '0 14px', borderRadius: '12px', border: '1px solid var(--linha)', background: 'var(--cartao-1)', color: 'var(--texto)', font: "400 16px 'Open Sans'" } as const;
  return (
    <main className="tela" data-tela="cadastrar-lugar">
      <div style={{ padding: 'calc(20px + env(safe-area-inset-top)) 20px 24px' }}>
        <Voltar para={`/descobrir?d=${destino.id}`} />
        <div style={{ font: "600 15px 'Open Sans'", color: 'var(--azul)' }}>{destino.nome}</div>
        <h1 style={{ margin: '6px 0 0', font: "600 28px/33px 'Lexend Exa'", letterSpacing: '-0.02em' }}>Cadastre onde você comeu.</h1>
        <p style={{ margin: '8px 0 0', fontSize: '15px', lineHeight: '22px', color: 'var(--texto-sec)' }}>Depois é só avaliar e contar quanto gastou.</p>

        {/* 28/12 (fundadora: "tem no Google"): o link que a pessoa cola é dela; lemos só o nome e o ponto do próprio link. */}
        <label htmlFor="cad-link" style={rotulo}>Tem o link do Google Maps? (opcional)</label>
        <input id="cad-link" value={link} onChange={(e) => lerLink(e.target.value)} maxLength={600} autoComplete="off" inputMode="url" placeholder="Cole o link aqui" style={campo} />
        {avisoLink ? <p role="status" style={{ margin: '6px 0 0', fontSize: '14px', color: 'var(--texto-sec)' }}>{avisoLink}</p> : null}
        <label htmlFor="cad-nome" style={rotulo}>Nome do lugar</label>
        <input id="cad-nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={120} autoComplete="off" placeholder="Ex.: Bar do Peixe" style={campo} />

        <div role="radiogroup" aria-label="Tipo" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '14px' }}>
          {TIPOS.map((t) => (
            <button key={t.id} type="button" role="radio" aria-checked={tipo === t.id} className="r-btn" onClick={() => setTipo(t.id)}
              style={{ minHeight: '44px', padding: '0 16px', borderRadius: '999px', background: tipo === t.id ? 'var(--fundo-escuro)' : 'var(--cartao-2)', color: tipo === t.id ? '#fff' : 'var(--texto)', font: "600 14px 'Open Sans'" }}>
              {t.nome}
            </button>
          ))}
        </div>

        <span style={rotulo}>Toque no mapa onde ele fica</span>
        <MarcarNoMapa centro={{ lat: destino.lat, lon: destino.lon }} ponto={ponto} aoMarcar={setPonto} />
        <p aria-live="polite" style={{ margin: '6px 0 0', fontSize: '13px', color: 'var(--texto-sec)' }}>{ponto ? 'Marcado. Arraste o marcador para ajustar.' : 'Aproxime o mapa para acertar a rua.'}</p>

        <label htmlFor="cad-endereco" style={rotulo}>Endereço (se souber)</label>
        <input id="cad-endereco" value={endereco} onChange={(e) => setEndereco(e.target.value)} maxLength={200} autoComplete="off" placeholder="Rua e número" style={campo} />

        {erro ? <p role="alert" style={{ margin: '14px 0 0', fontSize: '15px', color: 'var(--vermelho)' }}>{erro}</p> : null}
        <div style={{ marginTop: '20px' }}>
          <BotaoPrincipal onClick={() => void enviar()} disabled={!pronto}>{enviando ? 'Cadastrando…' : 'Cadastrar e avaliar'}</BotaoPrincipal>
        </div>
        <p style={{ margin: '10px 0 0', fontSize: '13px', color: 'var(--texto-sec)' }}>Só estabelecimentos. Nada de endereço de casa.</p>
      </div>
      <Abas ativa="descobrir" />
    </main>
  );
}

function EscolherCidadeDoLugar({ aoEscolher }: { aoEscolher: (destinoId: string) => void }) {
  const [texto, setTexto] = useState('');
  const [achadas, setAchadas] = useState<{ id: string; nome: string; regiao: string | null }[]>([]);
  useEffect(() => {
    const t = texto.trim().replace(/[,()%]/g, '');
    if (t.length < 2) { setAchadas([]); return; }
    const pronto = window.setTimeout(() => void supabase.from('destinos').select('id, nome, regiao').ilike('nome', `${t}%`).order('peso', { ascending: false }).limit(8)
      .then(({ data }) => setAchadas((data ?? []) as { id: string; nome: string; regiao: string | null }[])), 250);
    return () => window.clearTimeout(pronto);
  }, [texto]);
  return (
    <main className="tela" data-tela="cadastrar-lugar">
      <div style={{ padding: 'calc(20px + env(safe-area-inset-top)) 20px 24px' }}>
        <Voltar />
        <h1 style={{ margin: '10px 0 0', font: "600 24px/30px 'Lexend Exa'", letterSpacing: '-0.02em' }}>Em qual cidade fica?</h1>
        <input className="r-input" autoFocus value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nome da cidade" aria-label="Cidade do lugar" autoComplete="off"
          style={{ width: '100%', minHeight: '48px', marginTop: '14px', fontSize: '16px', boxSizing: 'border-box' }} />
        <ul style={{ listStyle: 'none', margin: '6px 0 0', padding: 0 }}>
          {achadas.map((d) => (
            <li key={d.id}><button type="button" className="r-btn" onClick={() => aoEscolher(d.id)} style={{ width: '100%', minHeight: '52px', textAlign: 'left', borderBottom: '1px solid var(--linha)', font: "600 16px 'Open Sans'" }}>{d.nome}{d.regiao ? <span style={{ fontWeight: 400, color: 'var(--texto-sec)' }}> · {d.regiao}</span> : null}</button></li>
          ))}
        </ul>
      </div>
    </main>
  );
}
