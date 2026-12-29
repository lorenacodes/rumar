import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Estrelas } from '../../ui/estrelas';

/**
 * Destaque de outra pessoa como story (29/12, fundadora: "não é criativo nem dá vontade de navegar").
 * Tela cheia: capa da cidade, depois uma tela por foto de cada lugar (nome, nota, comentário), e no fim o convite
 * para ir. Toque à direita avança, à esquerda volta, segurar pausa. Cada tela passa sozinha em 5 s.
 */
export type TelaStory =
  | { tipo: 'capa'; foto: string | null; titulo: string; linha: string; media: number }
  | { tipo: 'lugar'; id: string; foto: string | null; nome: string; nota: number | null; comentario: string | null }
  | { tipo: 'fim'; foto: string | null; cidade: string; destinoId: string; roteiro?: () => void; seguir?: () => void };

const DURACAO = 5000;

export function StoryCarimbo({ telas, autor, aoFechar }: { telas: TelaStory[]; autor: string; aoFechar: () => void }) {
  const navegar = useNavigate();
  const [i, setI] = useState(0);
  const [pausa, setPausa] = useState(false);
  const [prog, setProg] = useState(0);
  const inicio = useRef(0);
  const acumulado = useRef(0);
  const t = telas[i]!;
  const ultimo = i === telas.length - 1;
  useEffect(() => { acumulado.current = 0; setProg(0); }, [i]);
  useEffect(() => {
    if (pausa || ultimo) return;
    inicio.current = performance.now();
    let raf = 0;
    const passo = (agora: number) => {
      const p = (acumulado.current + agora - inicio.current) / DURACAO;
      if (p >= 1) { setI((x) => Math.min(x + 1, telas.length - 1)); return; }
      setProg(p);
      raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => { cancelAnimationFrame(raf); acumulado.current += performance.now() - inicio.current; };
  }, [i, pausa, ultimo, telas.length]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') aoFechar();
      if (e.key === 'ArrowRight') setI((x) => Math.min(x + 1, telas.length - 1));
      if (e.key === 'ArrowLeft') setI((x) => Math.max(x - 1, 0));
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [aoFechar, telas.length]);
  // Toque curto navega; segurar (mais de 250 ms) só pausa.
  const apertou = useRef(0);
  const soltar = (e: React.PointerEvent) => {
    setPausa(false);
    if (performance.now() - apertou.current > 250) return;
    const x = e.clientX / window.innerWidth;
    if (x < 0.33) setI((v) => Math.max(v - 1, 0)); else if (!ultimo) setI((v) => v + 1);
  };
  return createPortal(
    <div className="story" role="dialog" aria-modal="true" aria-label={`Destaque de ${autor}`}>
      {t.foto ? <img key={t.foto + i} className="story-foto" src={t.foto} alt="" /> : <div className="story-foto story-sem-foto" />}
      <div className="story-sombra" />
      <div className="story-toque" onPointerDown={() => { apertou.current = performance.now(); setPausa(true); }} onPointerUp={soltar} onPointerCancel={() => setPausa(false)} />
      <div className="story-topo">
        <div className="story-barras">
          {telas.map((_, k) => <span key={k}><i style={{ transform: `scaleX(${k < i ? 1 : k === i ? (ultimo ? 1 : prog) : 0})` }} /></span>)}
        </div>
        <div className="story-quem">
          <b>{autor}</b>
          <button type="button" className="r-btn story-fechar raio-proprio" onClick={aoFechar} aria-label="Fechar">
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
      </div>
      {t.tipo === 'capa' ? (
        <div className="story-texto story-capa">
          <h2>{t.titulo}</h2>
          <p>{t.linha}</p>
          {t.media ? <span className="story-nota"><Estrelas nota={t.media} tamanho={20} /><b>{t.media.toFixed(1).replace('.', ',')}</b></span> : null}
        </div>
      ) : t.tipo === 'lugar' ? (
        <div className="story-texto">
          <button type="button" className="r-btn story-lugar" onClick={() => navegar(`/lugar/${t.id}`)}>
            {t.nome}
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          {t.nota ? <Estrelas nota={t.nota} tamanho={18} /> : null}
          {t.comentario ? <p className="story-comentario">“{t.comentario}”</p> : null}
        </div>
      ) : (
        <div className="story-texto story-fim">
          <h2>Bora para {t.cidade}?</h2>
          <button type="button" className="r-btn story-botao" onClick={() => navegar(`/viagens/nova?d=${t.destinoId}`)}>Planejar viagem para {t.cidade}</button>
          {t.seguir ? <button type="button" className="r-btn story-botao claro" onClick={t.seguir}>Seguir o roteiro de {autor}</button> : null}
          {t.roteiro ? <button type="button" className="r-btn story-link" onClick={t.roteiro}>Ver roteiro por dia</button> : null}
          <button type="button" className="r-btn story-link" onClick={() => navegar(`/descobrir?d=${t.destinoId}`)}>Ver mais da cidade</button>
        </div>
      )}
    </div>, document.body,
  );
}
