/**
 * Vídeo público do TikTok sobre um lugar (D-195). Capa (02/01, fundadora): o player oficial parado
 * (tiktok.com/player/v1, sem autoplay e sem controles) mostra a capa no cartão. Só carrega quando o cartão
 * entra na tela (privacidade: a política cita o TikTok, R.1). Não guardamos imagem do vídeo: a capa que a
 * busca devolve expira em um dia e é de quem gravou. O toque abre a tela cheia, já tocando.
 * Tela cheia (02/01, fundadora): o player abre por cima do app, com a marca numa faixa acima do vídeo
 * (nunca sobre o vídeo: o conteúdo é de quem gravou).
 * O link vem da pesquisa do Voalar e é conferido no banco (formato fixo); o id aqui é conferido de novo.
 */
import React from 'react';
import { createPortal } from 'react-dom';
import { Logo } from './logo';
import { idVideoTiktok, mesAno } from '../lib/lugares';

export function curtidas(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi curtidas`;
  if (n >= 1000) return `${Math.round(n / 1000).toLocaleString('pt-BR')} mil curtidas`;
  return `${n} curtidas`;
}

export function VideoTiktok({ url, data, likes, preco }: { url: string; data: string | null; likes: number | null; preco: string | null }) {
  const id = idVideoTiktok(url);
  const [aberto, setAberto] = React.useState(false);
  if (!id) return null;
  const detalhe = [preco, likes ? curtidas(likes) : null, data ? mesAno(data) : null].filter(Boolean).join(' · ');
  React.useEffect(() => {
    if (!aberto) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false); };
    window.addEventListener('keydown', tecla);
    return () => { document.body.style.overflow = antes; window.removeEventListener('keydown', tecla); };
  }, [aberto]);
  const cartao = React.useRef<HTMLButtonElement>(null);
  const [visivel, setVisivel] = React.useState(false);
  React.useEffect(() => {
    const el = cartao.current;
    if (!el || visivel) return;
    if (typeof IntersectionObserver === 'undefined') { setVisivel(true); return; }
    const obs = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setVisivel(true); obs.disconnect(); } }, { rootMargin: '200px' });
    obs.observe(el);
    return () => obs.disconnect();
  }, [visivel]);
  const player = aberto ? createPortal(
    <div className="video-tiktok-tela" role="dialog" aria-modal="true" aria-label="Vídeo no TikTok">
      <div className="video-tiktok-topo">
        <Logo versao="branca" altura={22} />
        <button type="button" className="r-btn video-tiktok-fechar" aria-label="Fechar o vídeo" onClick={() => setAberto(false)} autoFocus>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
        </button>
      </div>
      <iframe
        title="Vídeo no TikTok"
        src={`https://www.tiktok.com/player/v1/${id}?autoplay=1&description=1&music_info=0&rel=0`}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </div>,
    document.body,
  ) : null;
  return (
    <>
    {player}
    <button ref={cartao} type="button" className="r-btn video-tiktok" onClick={() => setAberto(true)} aria-label={`Ver o vídeo no TikTok${detalhe ? `: ${detalhe}` : ''}`}>
      <span className="video-tiktok-quadro" aria-hidden="true">
        {visivel ? (
          <iframe className="video-tiktok-capa" title="" tabIndex={-1} loading="lazy" referrerPolicy="strict-origin-when-cross-origin"
            src={`https://www.tiktok.com/player/v1/${id}?autoplay=0&controls=0&play_button=0&progress_bar=0&volume_control=0&fullscreen_button=0&timestamp=0&description=0&music_info=0&rel=0&native_context_menu=0&closed_caption=0`} />
        ) : null}
        <svg className="video-tiktok-play" width="26" height="26" viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></svg>
      </span>
      <span className="video-tiktok-texto">
        <b>Veja no vídeo</b>
        {detalhe ? <span>{detalhe}</span> : null}
        <small>TikTok</small>
      </span>
    </button>
    </>
  );
}
