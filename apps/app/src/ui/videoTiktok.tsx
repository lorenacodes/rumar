/**
 * Vídeo público do TikTok sobre um lugar (D-195). Privacidade (LGPD): nada do TikTok carrega ao abrir a
 * página; a prévia é nossa. Só quando a pessoa toca o player oficial (tiktok.com/player/v1) entra, já tocando.
 * O link vem da pesquisa do Voalar e é conferido no banco (formato fixo); o id aqui é conferido de novo.
 */
import React from 'react';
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
  if (aberto) {
    return (
      <div className="video-tiktok-player">
        <iframe
          title="Vídeo no TikTok"
          src={`https://www.tiktok.com/player/v1/${id}?autoplay=1&description=1&music_info=0&rel=0`}
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
        <button type="button" className="r-btn video-tiktok-fechar" aria-label="Fechar o vídeo" onClick={() => setAberto(false)}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
        </button>
      </div>
    );
  }
  return (
    <button type="button" className="r-btn video-tiktok" onClick={() => setAberto(true)} aria-label={`Ver o vídeo no TikTok${detalhe ? `: ${detalhe}` : ''}`}>
      <span className="video-tiktok-quadro" aria-hidden="true">
        <svg width="26" height="26" viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></svg>
      </span>
      <span className="video-tiktok-texto">
        <b>Veja no vídeo</b>
        {detalhe ? <span>{detalhe}</span> : null}
        <small>TikTok</small>
      </span>
    </button>
  );
}
