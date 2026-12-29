import { fotoNaMedida } from '../../lib/fotoCommons';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { denunciar } from '../../lib/avaliacoes';
import { feedViagens, type PostViagem } from '../../lib/feed';
import { tempoRelativo } from '../../lib/datas';
import { fotosDasViagens } from '../../lib/fotosPessoa';
import { inspiracao, type PasseioInspira } from '../../lib/inspiracao';
import type { LugarBase } from '../../lib/lugares';
import { useSessao } from '../../conta/servico';
import { Abas } from '../../ui/abas';
import { Avatar } from '../../ui/avatar';
import { BotaoPrincipal, Voltar } from '../../ui/pecas';
import { textoMotivo } from '../../lib/viagens';
import { periodo } from '../viagens/comum';

/** Feed de viagens (D-071): de amigos e de quem mostrou para todos. Toque abre o roteiro e o álbum. */
export function FeedViagens() {
  const navegar = useNavigate();
  const sessao = useSessao();
  const meuId = sessao?.user.id;
  const [posts, setPosts] = useState<PostViagem[] | null>(null);
  const [fim, setFim] = useState(false);
  const [denunciados, setDenunciados] = useState<Set<string>>(new Set());
  // Até 5 fotos do álbum por viagem, para deslizar no próprio cartão (D-082).
  const [album, setAlbum] = useState<Map<string, { id: string; url: string }[]>>(new Map());
  useEffect(() => {
    const faltam = (posts ?? []).map((p) => p.trip_id).filter((id) => !album.has(id));
    if (faltam.length) void fotosDasViagens(faltam).then((m) => setAlbum((a) => new Map([...a, ...faltam.map((id) => [id, m.get(id) ?? []] as const)])));
  }, [posts]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (sessao) void feedViagens(20).then((p) => { setPosts(p); setFim(p.length < 20); }); else if (sessao === null) setPosts([]); }, [sessao]);
  const mais = async () => {
    const ultimo = posts?.at(-1); if (!ultimo) return;
    const novos = await feedViagens(20, ultimo.quando);
    setPosts((p) => [...(p ?? []), ...novos.filter((n) => !p?.some((x) => x.trip_id === n.trip_id))]); setFim(novos.length < 20);
  };
  const denunciarFoto = async (p: PostViagem) => {
    if (!p.foto_id || !window.confirm('Denunciar esta foto? A moderação vai olhar.')) return;
    if (await denunciar('foto', p.foto_id, 'feed de viagens')) setDenunciados((s) => new Set(s).add(p.trip_id));
  };

  return (
    <main className="tela" data-tela="feed-viagens" data-real="feed-viagens">
      <div style={{ padding: 'calc(20px + env(safe-area-inset-top)) 20px 0' }}>
        <div className="feed-barra"><Voltar para="/inicio" /><h1>Viagens da galera</h1><span /></div>

        {sessao === null ? (
          <div style={{ marginTop: '20px' }}><BotaoPrincipal onClick={() => navegar('/entrar')}>Entre para ver</BotaoPrincipal></div>
        ) : posts === null ? <p aria-busy="true" style={{ marginTop: '20px' }}>Carregando…</p> : !posts.length ? (
          <div style={{ marginTop: '20px' }}>
            <p style={{ fontSize: '15px', margin: 0 }}>Seus amigos ainda não mostraram viagens.</p>
            <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
              <button type="button" className="r-btn" onClick={() => navegar('/viagens/ja-fiz')} style={{ minHeight: '44px', color: 'var(--azul)', fontWeight: 600, fontSize: '15px' }}>Mostrar uma viagem ›</button>
              <button type="button" className="r-btn" onClick={() => navegar('/perfil/amigos')} style={{ minHeight: '44px', color: 'var(--azul)', fontWeight: 600, fontSize: '15px' }}>Encontrar amigos ›</button>
            </div>
          </div>
        ) : (
          <div role="feed" aria-label="Viagens da galera" style={{ display: 'grid', gap: '26px', marginTop: '8px' }}>
            {posts.filter((p) => !denunciados.has(p.trip_id)).map((p) => {
              const eu = p.user_id === meuId;
              return (
                <article key={p.trip_id} aria-label={`${p.nome} em ${p.destino}`} className="feed-post">
                  <div className="feed-post-topo">
                    <button type="button" className="r-btn" onClick={() => navegar(`/pessoa/${eu ? 'eu' : p.user_id}`)} aria-label={eu ? 'Ver meu perfil' : `Ver o perfil de ${p.nome}`}>
                      <Avatar userId={p.user_id} nome={p.nome} tamanho={32} />
                      <span style={{ display: 'block', minWidth: 0 }}>
                        <b style={{ display: 'block' }}>{eu ? 'Você' : p.nome}</b>
                        <span style={{ display: 'block' }}>{p.destino}</span>
                      </span>
                    </button>
                    {p.foto_id && !eu ? (
                      <button type="button" className="r-btn feed-mais" onClick={() => void denunciarFoto(p)} aria-label="Denunciar foto">
                        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.8" fill="currentColor" /><circle cx="12" cy="12" r="1.8" fill="currentColor" /><circle cx="19" cy="12" r="1.8" fill="currentColor" /></svg>
                      </button>
                    ) : null}
                  </div>
                  <button type="button" className="r-btn feed-post-foto" onClick={() => navegar(`/viagem/${p.trip_id}?aba=roteiro`)} aria-label={`Ver a viagem de ${p.nome} para ${p.destino}`}>
                    {(album.get(p.trip_id)?.length ?? 0) > 1 ? (
                      <Carrossel fotos={album.get(p.trip_id)!} />
                    ) : (
                      <span style={{ display: 'block', aspectRatio: '4 / 5', background: 'var(--cartao-2)' }}>
                        <img src={p.url} alt="" loading="lazy" onError={() => setPosts((l) => l?.filter((x) => x !== p) ?? null)} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                      </span>
                    )}
                  </button>
                  <p className="feed-post-linha">{[periodo(p.data_ida, p.noites), textoMotivo(p), p.lugares ? `${p.lugares} ${p.lugares === 1 ? 'lugar' : 'lugares'}` : null].filter(Boolean).join(' · ')}</p>
                  <p className="feed-post-quando">{[eu ? null : p.amigo ? 'Amigo' : null, tempoRelativo(p.quando)].filter(Boolean).join(' · ')}</p>
                </article>
              );
            })}
            {!fim ? <button type="button" className="r-btn" onClick={() => void mais()} style={{ minHeight: '44px', color: 'var(--azul)', fontWeight: 600 }}>Ver mais viagens</button> : null}
          </div>
        )}
        {/* Feed limpo: só viagens. Sem nenhuma, passeios reais da base para inspirar. */}
        {posts !== null && posts.length > 0 && fim ? (
          <p style={{ margin: '20px 0 0', fontSize: '14px', color: 'var(--texto-sec)', textAlign: 'center' }}>
            Isso é tudo por agora. <button type="button" className="r-btn" onClick={() => navegar('/perfil/amigos')} style={{ color: 'var(--azul)', fontWeight: 600, fontSize: '14px', minHeight: '44px' }}>Encontrar amigos</button>
          </p>
        ) : null}
        {posts !== null && posts.length === 0 ? <Inspiracao /> : null}
        <div style={{ height: '24px' }} />
      </div>
      <Abas ativa="inicio" />
    </main>
  );
}

/** Fotos da viagem deslizando no cartão, com pontinhos que mostram em qual está. */
function Carrossel({ fotos }: { fotos: { id: string; url: string }[] }) {
  const [atual, setAtual] = useState(0);
  return (
    <span style={{ position: 'relative', display: 'block' }}>
      <span onScroll={(e) => { const el = e.currentTarget; setAtual(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))); }}
        style={{ display: 'flex', overflowX: 'auto', scrollSnapType: 'x mandatory', scrollbarWidth: 'none', aspectRatio: '4 / 5', background: 'var(--cartao-2)' }}>
        {fotos.map((f) => <img key={f.id} src={f.url} alt="" loading="lazy" style={{ flex: 'none', width: '100%', height: '100%', objectFit: 'cover', scrollSnapAlign: 'start', display: 'block' }} />)}
      </span>
      <span aria-label={`Foto ${atual + 1} de ${fotos.length}`} style={{ position: 'absolute', left: 0, right: 0, bottom: '10px', display: 'flex', justifyContent: 'center', gap: '6px', pointerEvents: 'none' }}>
        {fotos.map((f, i) => <span key={f.id} style={{ width: '7px', height: '7px', borderRadius: '50%', background: i === atual ? '#fff' : 'rgba(255,255,255,.5)' }} />)}
      </span>
    </span>
  );
}

const NOME_TIPO: Record<string, string> = { passeio: 'Passeio', museu: 'Museu', natureza: 'Natureza', cultura: 'Cultura', gastronomia: 'Comida', noite: 'Noite' };
const FUNDO_TIPO: Record<string, string> = { passeio: 'var(--azul)', natureza: 'var(--verde)', gastronomia: 'var(--ambar)', cultura: 'var(--marinho)', museu: 'var(--marinho)', noite: 'var(--marinho)' };

/** Para se inspirar: passeios que só existem em cada cidade (deslizando) e lugares em cartões grandes. */
function Inspiracao() {
  const navegar = useNavigate();
  const [d, setD] = useState<{ passeios: PasseioInspira[]; lugares: (LugarBase & { cidade: string })[] } | null>(null);
  useEffect(() => { void inspiracao().then(setD); }, []);
  if (!d || (!d.passeios.length && !d.lugares.length)) return null;
  return (
    <section aria-label="Para se inspirar" style={{ marginTop: '28px' }}>
      <h2 style={{ margin: 0, font: "600 20px/25px 'Inter'", letterSpacing: '-0.02em' }}>Para se inspirar</h2>
      {d.passeios.length ? (
        <>
          <p style={{ margin: '2px 0 0', fontSize: '14px', color: 'var(--texto-sec)' }}>Passeios que só existem lá.</p>
          <ul aria-label="Passeios" style={{ listStyle: 'none', display: 'flex', alignItems: 'stretch', gap: '10px', overflowX: 'auto', margin: '10px -20px 0', padding: '0 0 4px', scrollSnapType: 'x mandatory', scrollPaddingLeft: '20px', scrollbarWidth: 'none' }}>
            {d.passeios.map((p, i) => (
              <li key={p.id} style={{ flex: 'none', width: '72%', scrollSnapAlign: 'start', marginLeft: i === 0 ? '20px' : 0, marginRight: i === d.passeios.length - 1 ? '20px' : 0 }}>
                <button type="button" className="r-btn" onClick={() => navegar(`/descobrir?d=${p.destino_id}`)} aria-label={`${p.titulo}, ${p.cidade}`}
                  style={{ position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', width: '100%', height: p.foto ? undefined : '100%', minHeight: '180px', aspectRatio: p.foto ? '4 / 5' : undefined, boxSizing: 'border-box', borderRadius: '18px', overflow: 'hidden', textAlign: 'left', background: FUNDO_TIPO[p.tipo] ?? 'var(--marinho)', color: '#fff' }}>
                  {p.foto ? <img {...fotoNaMedida(p.foto)} alt="" loading="lazy" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} /> : null}
                  <span style={{ position: p.foto ? 'absolute' : 'relative', left: 0, right: 0, bottom: 0, padding: '14px', background: p.foto ? 'rgba(11,31,75,.82)' : 'transparent' }}>
                    <span style={{ display: 'block', font: "600 13px/17px 'Inter'", color: 'var(--amarelo)' }}>{[NOME_TIPO[p.tipo] ?? 'Passeio', p.cidade, p.gratis ? 'Grátis' : null].filter(Boolean).join(' · ')}</span>
                    <span style={{ display: 'block', marginTop: '4px', font: "600 18px/22px 'Inter'", letterSpacing: '-0.01em' }}>{p.titulo}</span>
                    <span style={{ display: 'block', marginTop: '4px', fontSize: '13px', lineHeight: '18px' }}>{p.resumo}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {d.lugares.length ? (
        <div style={{ display: 'grid', gap: '20px', marginTop: '22px' }}>
          {d.lugares.map((l) => (
            <button key={l.id} type="button" className="r-btn" onClick={() => navegar(`/lugar/${l.id}`)} aria-label={`${l.nome}, ${l.cidade}`} style={{ display: 'block', width: '100%', textAlign: 'left', padding: 0 }}>
              <span style={{ display: 'block', aspectRatio: '4 / 5', borderRadius: '16px', overflow: 'hidden', background: 'var(--cartao-2)' }}>
                <img {...fotoNaMedida(l.foto!)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              </span>
              <span style={{ display: 'block', marginTop: '8px', font: "600 13px/17px 'Inter'", color: 'var(--azul)' }}>{[l.cidade, l.bairro].filter(Boolean).join(' · ')}</span>
              <b style={{ display: 'block', font: "600 20px/25px 'Inter'", letterSpacing: '-0.02em' }}>{l.nome}</b>
              {l.destaque ? <span style={{ display: 'block', fontSize: '14px', color: 'var(--texto-sec)' }}>{l.destaque}</span> : null}
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}
