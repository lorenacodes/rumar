import { useEffect, useState, type ReactNode } from 'react';

import { baixar, compartilharImagem, fotoDoDestino, gerarStory, type DadosStory } from '../lib/storyViagem';
import { FotosQuePassam } from './FotosQuePassam';
import { compartilharTexto } from '../lib/curiosidades';

/**
 * Cartão de embarque (D-137): a viagem em destaque, com foto, rota De → Para, ida, noites e contagem.
 * Usado no Início (próxima viagem) e no topo de Viagens (a mais próxima ou a que está acontecendo).
 */
export function CartaoEmbarque({ destino, destinoId, origem, dataIda, noites, selo, topo, aviso, lembrete, aoTocar, rotulo, story }: {
  destino: string; destinoId: string | null; origem?: string | null; dataIda: string; noites: number;
  selo: string; topo?: string | null; aviso?: ReactNode; lembrete?: string | null; aoTocar: () => void; rotulo: string;
  /** Com isto, aparece o botão de compartilhar (story). */ story?: Omit<DadosStory, 'foto' | 'destino' | 'origem' | 'dataIda' | 'noites'>;
}) {
  const [compartilhando, setCompartilhando] = useState(false);
  const ida = new Date(`${dataIda}T12:00:00Z`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '').replace(' de ', ' ');
  return (
    <div className="embarque-wrap">
    <button type="button" onClick={aoTocar} aria-label={rotulo}
      className="r-btn embarque" style={{ display: 'block', width: '100%', textAlign: 'left', color: '#fff' }}>
      <span className="embarque-foto">
        <FotosQuePassam destinoId={destinoId} nome={destino} />
        <span aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 1, background: 'linear-gradient(180deg, rgba(0,0,0,0) 45%, rgba(0,0,0,.6) 100%)' }} />
        <span style={{ position: 'absolute', left: 20, bottom: 16, right: 20, zIndex: 2 }}>
          {topo ? <span style={{ display: 'block', font: "500 14px/18px 'Open Sans'", opacity: 0.92 }}>{topo}</span> : null}
          {aviso}
        </span>
      </span>
      <span className="embarque-canhoto">
        <span className="embarque-rota">
          <span><small>De</small><b>{origem ?? 'Sua cidade'}</b></span>
          <svg className="embarque-aviao" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" transform="rotate(90 12 12)" /></svg>
          <span style={{ textAlign: 'right' }}><small>Para</small><b>{destino}</b></span>
        </span>
        <span className="embarque-rodape">
          <span><small>Ida</small><b>{ida}</b></span>
          <span><small>Noites</small><b>{noites}</b></span>
          <span className="embarque-faltam">{selo}</span>
        </span>
        {lembrete ? <span className="embarque-lembrete">{lembrete}</span> : null}
      </span>
    </button>
    {story ? (
      <button type="button" className="r-btn embarque-compartilhar" aria-label={`Compartilhar a viagem para ${destino}`} onClick={() => setCompartilhando(true)}>
        <IconeCompartilhar />
      </button>
    ) : null}
    {story && compartilhando ? <JanelaStory dados={{ ...story, destino, origem, dataIda, noites }} destinoId={destinoId} aoFechar={() => setCompartilhando(false)} /> : null}
    </div>
  );
}

/** Ícone de compartilhar (caixa com seta para cima), traço fino como os outros ícones do app. */
export function IconeCompartilhar({ tamanho = 20 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" /><path d="M8 11H6.5A1.5 1.5 0 0 0 5 12.5v7A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5H16" />
    </svg>
  );
}

/** Prévia do story e duas saídas: compartilhar (o Instagram aparece na lista) ou salvar a imagem. */
export function JanelaStory({ dados, destinoId, aoFechar, link }: { dados: Omit<DadosStory, 'foto'>; destinoId: string | null; aoFechar: () => void; link?: string }) {
  const [img, setImg] = useState<{ blob: Blob; url: string } | null>(null);
  const [erro, setErro] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const nome = `bovair-${dados.destino.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase()}.png`;
  useEffect(() => {
    let vivo = true;
    void fotoDoDestino(destinoId).then((foto) => gerarStory({ ...dados, foto })).then((blob) => { if (vivo) setImg({ blob, url: URL.createObjectURL(blob) }); }).catch(() => vivo && setErro(true));
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') aoFechar(); };
    window.addEventListener('keydown', esc);
    return () => { vivo = false; window.removeEventListener('keydown', esc); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="story-fundo" onClick={aoFechar}>
      <div role="dialog" aria-modal="true" aria-label="Compartilhar viagem" className="story-janela" onClick={(e) => e.stopPropagation()}>
        <div className="story-previa">{img ? <img src={img.url} alt={`Story da viagem para ${dados.destino}`} /> : <span aria-busy="true">{erro ? 'Não deu para montar a imagem.' : ''}</span>}</div>
        <p className="story-dica">{link ? 'O link vai copiado: cole no adesivo de link.' : 'Escolha o Instagram para postar nos stories.'}</p>
        <button type="button" className="r-btn story-principal" disabled={!img} onClick={() => img && void (link ? navigator.clipboard?.writeText(link).catch(() => undefined) ?? Promise.resolve() : Promise.resolve()).then(() => compartilharImagem(img.blob, nome)).then((r) => setAviso(r === 'baixou' ? 'Imagem salva. Poste pelo Instagram.' : null))}>
          <IconeCompartilhar tamanho={18} /> Compartilhar
        </button>
        <div className="story-acoes">
          <button type="button" className="r-btn" disabled={!img} onClick={() => { if (img) { baixar(img.blob, nome); setAviso('Imagem salva.'); } }}>Salvar imagem</button>
          {link ? <button type="button" className="r-btn" onClick={() => void compartilharTexto(dados.destino, link).then((r) => { if (r === 'copiado') setAviso('Link copiado.'); })}>Enviar só o link</button> : null}
          <button type="button" className="r-btn" onClick={aoFechar}>Fechar</button>
        </div>
        {aviso ? <p role="status" className="story-dica">{aviso}</p> : null}
      </div>
    </div>
  );
}
