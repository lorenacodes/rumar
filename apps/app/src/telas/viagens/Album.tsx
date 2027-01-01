import { useEffect, useRef, useState } from 'react';
import { hojeLocal } from '../../lib/datas';

import { useNavigate } from 'react-router-dom';
import { apagarDaViagem, fotosDaViagem, type FotoDaViagem } from '../../lib/album';
import { fotosDasViagens } from '../../lib/fotosPessoa';
import { atualizarViagem } from '../../lib/viagens';
import { supabase } from '../../lib/supabase';
import { denunciar } from '../../lib/avaliacoes';
import type { Lugar } from '../../lib/planejador';
import type { ViagemCompleta } from '../../lib/viagens';

/** "Fotos da viagem" (D-059): álbum do grupo. Aparece quando a viagem começa; quem participa posta. */
export function AlbumDaViagem({ v, lugares, pode, recarregar }: { v: ViagemCompleta; lugares: Lugar[]; pode: boolean; recarregar?: () => void }) {
  const [fotos, setFotos] = useState<FotoDaViagem[] | null | undefined>(undefined);
  const [aberto, setAberto] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [vendo, setVendo] = useState<FotoDaViagem | null>(null);
  const navegar = useNavigate();
  const participa = v.papel !== null;
  // 29/12: além do álbum antigo, as fotos das avaliações que o dono da viagem fez em lugares da cidade.
  const carregar = () => void Promise.all([fotosDaViagem(v.viagem.id), fotosDasViagens([v.viagem.id], 10), supabase.auth.getSession()]).then(([album, todas, sessao]) => {
    if (album === null) { setFotos(null); return; }
    const dono = v.viagem.user_id;
    const extras: (FotoDaViagem & { daAvaliacao?: boolean })[] = (todas.get(v.viagem.id) ?? []).filter((f) => !album.some((a) => a.id === f.id))
      .map((f) => ({ id: f.id, user_id: dono, caminho: '', tipo: 'foto', legenda: null, place_id: f.place_id, created_at: '', url: f.url, mini: f.url, minha: dono === sessao.data.session?.user.id, daAvaliacao: true }));
    setFotos([...album, ...extras]);
  });
  useEffect(carregar, [v.viagem.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // Voltou do cadastro de um lugar novo: abre o álbum com ele marcado.
  useEffect(() => {
    const k = `album-lugar:${v.viagem.id}`;
    const g = sessionStorage.getItem(k);
    if (!g) return;
    sessionStorage.removeItem(k);
    try { const l = JSON.parse(g) as { id: string; nome: string }; navegar(`/lugar/${l.id}?viagem=${v.viagem.id}#avaliar=1`); } catch { /* ignora */ }
  }, [v.viagem.id]);

  const hoje = hojeLocal();
  if (v.viagem.data_ida > hoje || !fotos) return null;
  if (!participa && !fotos?.length) return null;
  const nome = (uid: string) => v.membros.find((m) => m.user_id === uid)?.nome ?? 'Alguém do grupo';
  const opcoesLugar = [...new Map(lugares.map((l) => [l.id, l])).values()];

  return (
    <section aria-label="Fotos da viagem" style={{ marginTop: '14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
        <h2 style={{ margin: 0, font: "600 18px 'Inter'", letterSpacing: '-0.02em' }}>Fotos da viagem{fotos?.length ? ` (${fotos.length})` : ''}</h2>
        {pode && participa && !aberto ? <button type="button" className="r-btn" onClick={() => { setAberto(true); setMsg(null); }} style={{ minHeight: '40px', padding: '0 14px', borderRadius: '20px', background: 'var(--amarelo)', color: 'var(--botao-principal-texto)', font: "600 14px 'Inter'" }}>Postar fotos</button> : null}
      </div>
      {v.papel === 'dono' && v.viagem.visibilidade === 'privada' && fotos.length ? (
        <p style={{ fontSize: '13px', color: 'var(--texto-sec)', margin: '4px 0 0' }}>Seus amigos não veem esta viagem.{' '}
          <button type="button" className="r-btn" onClick={() => void atualizarViagem(v.viagem.id, { visibilidade: 'amigos' }).then(() => recarregar?.())} style={{ color: 'var(--azul)', fontWeight: 600, fontSize: '13px', minHeight: '32px' }}>Mostrar para amigos</button>
        </p>
      ) : null}
      {msg ? <p role="status" style={{ fontSize: '14px', fontWeight: 600, color: msg.includes('postad') && !msg.includes(' de ') ? 'var(--verde)' : 'var(--texto)', margin: '6px 0 0' }}>{msg}</p> : null}

      {aberto ? (
        // 29/12 (fundadora: "muito confuso onde se deve colocar o lugar"): um caminho só. Escolhe o lugar e a foto
        // entra na avaliação dele (nota, comentário e fotos juntos), nunca solta num álbum à parte.
        <div style={{ marginTop: '10px', padding: '12px', borderRadius: '12px', background: 'var(--cartao-2)' }}>
          <p style={{ margin: 0, font: "600 15px/20px 'Inter'" }}>Onde foi a foto?</p>
          <OndeFoiNaViagem destinoId={v.viagem.destino_id ?? null} sugestoes={opcoesLugar} valor="" nomeValor="" tripId={v.viagem.id}
            aoEscolher={(id) => { if (id) navegar(`/lugar/${id}?viagem=${v.viagem.id}#avaliar=1`); }} />
          <button type="button" className="r-btn" onClick={() => setAberto(false)} style={{ width: '100%', height: '44px', marginTop: '10px', borderRadius: '8px', background: 'var(--fundo)', font: "600 15px 'Inter'" }}>Cancelar</button>
        </div>
      ) : null}

      {fotos?.length ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '3px', marginTop: '10px' }}>
          {fotos.map((f) => (
            <button key={f.id} type="button" className="r-btn" onClick={() => setVendo(f)} aria-label={f.legenda ?? `Foto de ${nome(f.user_id)}`} style={{ padding: 0, position: 'relative' }}>
              {f.tipo === 'video'
                ? <video src={f.url} muted playsInline preload="metadata" style={{ width: '100%', aspectRatio: '1 / 1', objectFit: 'cover', display: 'block', background: '#000' }} />
                : <img src={f.mini} alt="" loading="lazy" style={{ width: '100%', aspectRatio: '1 / 1', objectFit: 'cover', display: 'block' }} />}
              {f.tipo === 'video' ? <span style={{ position: 'absolute', right: '4px', bottom: '4px', padding: '1px 5px', borderRadius: '4px', background: 'rgba(0,0,0,.6)', color: '#fff', fontSize: '10px' }}>Vídeo</span> : null}
            </button>
          ))}
        </div>
      ) : participa && !aberto ? <p style={{ fontSize: '14px', color: 'var(--texto-sec)', margin: '4px 0 0' }}>Poste a primeira foto da viagem.</p> : null}

      {vendo ? (
        <div role="dialog" aria-label="Foto" onClick={() => setVendo(null)} style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,.92)', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 'env(safe-area-inset-top) 0 env(safe-area-inset-bottom)' }}>
          {vendo.tipo === 'video'
            ? <video src={vendo.url} controls autoPlay playsInline onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxHeight: '80vh' }} />
            : <img src={vendo.url} alt={vendo.legenda ?? ''} style={{ width: '100%', maxHeight: '80vh', objectFit: 'contain' }} />}
          <div style={{ color: '#fff', padding: '10px 16px', fontSize: '14px' }} onClick={(e) => e.stopPropagation()}>
            <b>{vendo.minha ? 'Você' : nome(vendo.user_id)}</b>{vendo.legenda ? ` · ${vendo.legenda}` : ''}
            {vendo.place_id ? <span style={{ display: 'block', opacity: 0.8 }}>{lugares.find((l) => l.id === vendo.place_id)?.nome ?? ''}</span> : null}
            <div style={{ display: 'flex', gap: '16px', marginTop: '8px' }}>
              <button type="button" className="r-btn" onClick={() => setVendo(null)} style={{ color: '#fff', fontWeight: 600, minHeight: '44px' }}>Fechar</button>
              {(vendo as { daAvaliacao?: boolean }).daAvaliacao && vendo.place_id ? <button type="button" className="r-btn" onClick={() => navegar(`/lugar/${vendo.place_id}`)} style={{ color: '#fff', fontWeight: 600, minHeight: '44px' }}>Ver o lugar</button> : null}
              {!(vendo as { daAvaliacao?: boolean }).daAvaliacao && (vendo.minha || v.papel === 'dono') ? <button type="button" className="r-btn" onClick={() => { if (window.confirm('Apagar esta foto da viagem?')) void apagarDaViagem(vendo).then(() => { setVendo(null); carregar(); }); }} style={{ color: '#ff9b9b', fontWeight: 600, minHeight: '44px' }}>Apagar</button> : null}
              {!vendo.minha ? <button type="button" className="r-btn" onClick={() => { if (window.confirm('Denunciar esta foto? A moderação vai olhar.')) void denunciar('foto', vendo.id, 'álbum').then(() => setVendo(null)); }} style={{ color: '#fff', opacity: 0.8, minHeight: '44px' }}>Denunciar</button> : null}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

/** Onde foi a foto: os lugares do roteiro primeiro, busca na cidade e cadastro se faltar. */
function OndeFoiNaViagem({ destinoId, sugestoes, valor, nomeValor, aoEscolher, tripId }: { destinoId: string | null; sugestoes: Lugar[]; valor: string; nomeValor: string; aoEscolher: (id: string, nome: string) => void; tripId: string }) {
  const [texto, setTexto] = useState('');
  const [achados, setAchados] = useState<{ id: string; nome: string }[]>([]);
  useEffect(() => {
    const t = texto.trim().replace(/[,()%]/g, '');
    if (t.length < 2) { setAchados([]); return; }
    let vivo = true;
    const pronto = window.setTimeout(() => {
      let q = supabase.from('lugares').select('id, nome').limit(8);
      for (const w of t.split(/\s+/).filter((x) => x.length >= 2)) q = q.or(`nome.ilike.${w}%,nome.ilike.% ${w}%`);
      if (destinoId) q = q.eq('destino_id', destinoId);
      void q.then(({ data }) => { if (vivo) setAchados((data ?? []) as { id: string; nome: string }[]); });
    }, 250);
    return () => { vivo = false; window.clearTimeout(pronto); };
  }, [texto, destinoId]);
  const chip = (ativo: boolean) => ({ minHeight: '38px', padding: '0 12px', borderRadius: '999px', border: ativo ? '2px solid #C9553B' : '1px solid var(--linha)', background: ativo ? '#FBE9E3' : 'var(--fundo)', font: "600 14px 'Inter'", color: 'var(--texto)' }) as const;
  if (valor) return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '10px' }}>
      <span style={{ fontSize: '13px', color: 'var(--texto-sec)' }}>Onde foi:</span>
      <b style={{ flex: 1, fontSize: '15px' }}>{nomeValor}</b>
      <button type="button" className="r-btn" onClick={() => aoEscolher('', '')} style={{ color: 'var(--azul)', fontWeight: 600, minHeight: '36px' }}>Trocar</button>
    </div>
  );
  return (
    <div style={{ marginTop: '10px' }}>
      <div style={{ fontSize: '14px', fontWeight: 600 }}>Onde foi?</div>
      {sugestoes.length ? <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px' }}>{sugestoes.slice(0, 6).map((l) => <button key={l.id} type="button" className="r-btn" onClick={() => aoEscolher(l.id, l.nome)} style={chip(false)}>{l.nome}</button>)}</div> : null}
      <input className="r-input" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Procure o lugar" aria-label="Procure o lugar da foto" autoComplete="off"
        style={{ display: 'block', width: '100%', boxSizing: 'border-box', minHeight: '44px', marginTop: '8px', padding: '0 12px', borderRadius: '10px', background: 'var(--fundo)', font: "500 16px 'Inter'" }} />
      {achados.length ? <ul style={{ listStyle: 'none', margin: '4px 0 0', padding: 0 }}>{achados.map((l) => <li key={l.id}><button type="button" className="r-btn" onClick={() => aoEscolher(l.id, l.nome)} style={{ width: '100%', minHeight: '44px', textAlign: 'left', borderBottom: '1px solid var(--linha)', font: "500 15px 'Inter'" }}>{l.nome}</button></li>)}</ul> : null}
      {texto.trim().length >= 2 ? (
        <p style={{ margin: '8px 0 0', fontSize: '14px' }}>Não está na lista?{' '}
          <a href={`#/cadastrar-lugar?${new URLSearchParams({ nome: texto.trim(), postar: '1', volta: tripId, ...(destinoId ? { d: destinoId } : {}) })}`} style={{ color: 'var(--azul)', fontWeight: 700 }}>Cadastre o lugar</a>
        </p>
      ) : null}
    </div>
  );
}
