import { fotoNaMedida } from '../lib/fotoCommons';
import { useEffect, useState, type CSSProperties } from 'react';

import FOTOS_EMBUTIDAS from '../dados/fotos.json';
import { useDemo } from '../dev/demo';
import { supabase } from '../lib/supabase';
import { basePorId } from '../lib/lugares';
import { fotoIlustrativa, ILUSTRATIVAS_LIGADAS, type FotoTipo } from '../lib/ilustrativa';

/**
 * Fotos dos destinos e lugares (Wikimedia Commons, com autor e licença).
 *
 * De onde vêm: resolvidas uma vez pela automação "Fotos dos lugares" (GitHub Actions,
 * tools/dados/fotos.mjs) e gravadas em dados/fotos.json (embutido no app) e na tabela
 * public.fotos_lugares (Supabase). O app NÃO chama a API da Wikipédia durante o uso:
 * ela limita pedidos e falhava em celulares e servidores. A imagem vem direto do CDN
 * upload.wikimedia.org. Sem foto ou sem internet: fica o fundo do design, sem quebrar.
 */
interface Foto {
  /** Arquivo embutido no app (public/fotos), baixado pela automação. */
  arquivo?: string;
  url: string;
  autor: string;
  licenca: string;
  pagina?: string;
}

const embutidas = FOTOS_EMBUTIDAS as Record<string, Foto>;

/** Miniatura (320 px) da foto embutida, para pinos, selos e cartões pequenos (29/12, desempenho:
 *  um pino de 46 px baixava a foto de 1280 px, até 600 KB). Gerada ao lado da original, em fotos/mini. */
/** Fotos embutidas que têm versão de 800 px em fotos/media/ (as de 1280 px). Para refazer: redimensionar cada
 *  public/fotos/*.jpg com 1280 px para 800 px (JPEG 82, progressivo) em public/fotos/media/ e listar aqui. */
const COM_MEDIA = new Set(["destaque-aracaju.jpg", "destaque-barcelona.jpg", "destaque-bonito.jpg", "destaque-buenos-aires.jpg", "destaque-campos-do-jordao.jpg", "destaque-cascais.jpg", "destaque-fernando-de-noronha.jpg", "destaque-florianopolis.jpg", "destaque-foz-do-iguacu.jpg", "destaque-gramado.jpg", "destaque-lagos.jpg", "destaque-lisboa.jpg", "destaque-londres.jpg", "destaque-maceio.jpg", "destaque-madri.jpg", "destaque-montevideu.jpg", "destaque-nova-york.jpg", "destaque-ouro-preto.jpg", "destaque-paris.jpg", "destaque-penedo.jpg", "destaque-recife.jpg", "destaque-rio-de-janeiro.jpg", "destaque-roma.jpg", "destaque-salvador.jpg", "destaque-santiago.jpg", "destaque-sao-paulo.jpg"]);
const fotoMedia = (arquivo: string) => `${import.meta.env.BASE_URL}${arquivo.replace(/^fotos\//, 'fotos/media/')}`;
/** srcset das fotos embutidas: miniatura de 320, média de 800 (quando há) e a original. */
const srcSetEmbutida = (arquivo: string, src: string) =>
  [`${fotoMini(arquivo)} 320w`, COM_MEDIA.has(arquivo.replace(/^fotos\//, '')) ? `${fotoMedia(arquivo)} 800w` : null, `${src} 1280w`].filter(Boolean).join(', ');
export const fotoMini = (arquivo: string) => `${import.meta.env.BASE_URL}${arquivo.replace(/^fotos\//, 'fotos/mini/')}`;
let doBanco: Promise<Record<string, Foto>> | null = null;

/** Lê a tabela uma vez por abertura do app (fotos novas sem precisar de APK novo). */
function fotosDoBanco(): Promise<Record<string, Foto>> {
  doBanco ??= (async () => {
    const { data, error } = await supabase.from('fotos_lugares').select('chave, url, autor, licenca, pagina_arquivo');
    if (error || !data) return {};
    return Object.fromEntries(data.map((f) => [f.chave as string, { url: f.url as string, autor: f.autor as string, licenca: f.licenca as string, pagina: f.pagina_arquivo as string }]));
  })();
  return doBanco;
}

export const DESTINOS_COM_FOTO = Object.keys(embutidas);

function useFoto(nome: string): Foto | null {
  const demo = useDemo();
  const [foto, setFoto] = useState<Foto | null>(demo ? null : (embutidas[nome] ?? null));
  useEffect(() => {
    if (demo) return;
    let vivo = true;
    void fotosDoBanco().then((banco) => {
      // A foto embutida (escolhida pela automação) vale mais que a do banco, que pode ser antiga.
      if (vivo && banco[nome] && !embutidas[nome]) setFoto(banco[nome]);
    });
    return () => {
      vivo = false;
    };
  }, [nome, demo]);
  return foto;
}

/** Ocupa o espaço da foto do design (o elemento pai precisa ter position). */
export function FotoDestino({ nome, credito = true, prioridade = false }: { nome: string; credito?: boolean; prioridade?: boolean }) {
  const foto = useFoto(nome);
  // 1º o arquivo embutido; se faltar, o CDN da Wikimedia; se falhar, fica o fundo do design.
  const fontes = foto ? [foto.arquivo ? `${import.meta.env.BASE_URL}${foto.arquivo}` : null, foto.url].filter((x): x is string => Boolean(x)) : [];
  const [tentativa, setTentativa] = useState(0);
  const src = fontes[tentativa];
  if (!foto || !src) return null;
  return (
    <>
      <img
        src={src}
        // Cartão pequeno leva a miniatura; o tamanho é decidido pelo navegador (sizes=auto, Chrome 126+ e WebView atual).
        // Onde "auto" não existe, vale 100vw: baixa a grande, como antes.
        {...(tentativa === 0 && foto.arquivo?.startsWith('fotos/') ? { srcSet: srcSetEmbutida(foto.arquivo, src), sizes: prioridade ? '100vw' : 'auto, 100vw' } : {})}
        alt={`Foto de ${nome}`}
        // A foto principal da tela (LCP) não espera: carrega já e na frente das outras.
        loading={prioridade ? 'eager' : 'lazy'}
        fetchPriority={prioridade ? 'high' : 'auto'}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setTentativa((t) => t + 1)}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', zIndex: 0, filter: 'saturate(1.15) contrast(1.05)' }}
      />
      {credito ? (
      <span
        title={`${foto.autor} · ${foto.licenca}`}
        style={{ position: 'absolute', left: 6, bottom: 4, right: 6, zIndex: 1, font: "400 10px/13px 'Inter'", color: '#fff', textShadow: '0 1px 2px rgba(0,0,0,.7)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        Foto: {foto.autor} · {foto.licenca}
      </span>
      ) : null}
    </>
  );
}

/** Rótulo "Foto de X" do design: aparece só enquanto não há foto (e no modo de comparação). */
export function RotuloFoto({ nome, style }: { nome: string; style?: CSSProperties }) {
  const foto = useFoto(nome);
  if (foto) return null;
  return <span style={style}>Foto de {nome}</span>;
}

/** Foto de quem foi: endereço e quem publicou (para abrir o perfil). */
export interface FotoDeQuemFoi { url: string; usuario: string | null; userId: string | null }
/** Fotos aprovadas de quem foi ao lugar (undefined enquanto carrega; módulo carregado só quando precisa). */
export function useFotosEnviadas(id: string, ligado: boolean): FotoDeQuemFoi[] | undefined {
  const [fotos, setFotos] = useState<FotoDeQuemFoi[] | undefined>(undefined);
  useEffect(() => {
    setFotos(undefined);
    if (!ligado || !id || id.startsWith('livre-')) { setFotos([]); return; }
    let vivo = true;
    void import('../lib/fotosEnviadas').then((m) => m.fotosEnviadasDe(id)).then(
      (fs) => { if (vivo) setFotos(fs.map((f) => ({ url: f.url, usuario: f.usuario, userId: f.user_id ?? null }))); },
      () => { if (vivo) setFotos([]); });
    return () => { vivo = false; };
  }, [id, ligado]);
  return fotos;
}
/** A primeira foto de quem foi (capa quando não há foto da base). */
export function useCapaEnviada(id: string, ligado: boolean): string | null {
  return useFotosEnviadas(id, ligado)?.[0]?.url ?? null;
}

/** "@pessoa" sobre a foto de quem foi: abre o perfil de quem publicou (01/01/2027, fundadora). */
function QuemPublicou({ f }: { f: FotoDeQuemFoi }) {
  if (!f.userId) return null;
  return (
    <a className="foto-autor" href={`#/pessoa/${f.userId}`} onClick={(e) => e.stopPropagation()} aria-label={`Foto de ${f.usuario ? `@${f.usuario}` : 'quem foi'}: ver perfil`}>
      {f.usuario ? `@${f.usuario}` : 'Ver quem postou'}
    </a>
  );
}

/**
 * Fotos que passam (01/01/2027, fundadora): a nossa foto primeiro e depois as de quem foi, uma a cada 4 s.
 * Só baixa a da vez e a próxima; sem movimento se a pessoa pediu menos animação (fica a primeira).
 */
function RodaDeFotos({ camadas, proporcao }: { camadas: { foto: React.ReactNode; autor?: FotoDeQuemFoi }[]; proporcao: string }) {
  const [i, setI] = useState(0);
  const [ate, setAte] = useState(0);
  useEffect(() => setAte((a) => Math.max(a, i)), [i]);
  useEffect(() => {
    if (camadas.length < 2 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setI((x) => (x + 1) % camadas.length), 4000);
    return () => clearInterval(t);
  }, [camadas.length]);
  return (
    <div className="roda-fotos" style={{ position: 'relative', width: '100%', aspectRatio: proporcao, overflow: 'hidden', background: 'var(--cartao-2)' }}>
      {camadas.map((c, k) => (k > ate + 1 ? null : (
        <div key={k} aria-hidden={k !== i} style={{ position: 'absolute', inset: 0, opacity: k === i ? 1 : 0, transition: 'opacity .8s ease', pointerEvents: k === i ? 'auto' : 'none' }}>
          {c.foto}{c.autor ? <QuemPublicou f={c.autor} /> : null}
        </div>
      )))}
      <span aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 8, display: 'flex', justifyContent: 'center', gap: '4px', pointerEvents: 'none' }}>
        {camadas.map((_, k) => <span key={k} style={{ width: '6px', height: '6px', borderRadius: '50%', background: k === i ? '#fff' : 'rgba(255,255,255,.5)', boxShadow: '0 0 2px rgba(0,0,0,.4)' }} />)}
      </span>
    </div>
  );
}

/** Existe foto para esta chave? (para mostrar o aviso "sem foto" em vez de um bloco vazio) */
export function temFoto(nome: string): boolean {
  return Boolean(embutidas[nome]);
}

/**
 * Foto do lugar com o aviso discreto quando não há foto conferida: nunca imagem
 * aleatória, nunca espaço quebrado.
 */
export function FotoLugar({ id, proporcao = '16 / 9', credito = true, compacto = false, prioridade = false, passando = false }: { id: string; proporcao?: string; credito?: boolean; compacto?: boolean; prioridade?: boolean; passando?: boolean }) {
  const tem = temFoto(id);
  const base = !tem ? basePorId(id) : null;
  // 01/01/2027 (fundadora): sem foto da base, vale a foto de quem foi (antes da ilustrativa);
  // com "passando", a nossa foto e as de quem foi vão passando.
  const enviadas = useFotosEnviadas(id, passando || (!tem && !base?.foto)) ?? [];
  const enviada = enviadas[0] ?? null;
  const nome = base?.nome ?? '';
  if (passando && (tem || base?.foto ? 1 : 0) + enviadas.length >= 2) {
    const nossa = base?.foto
      ? <FotoDaBase url={base.foto} pagina={base.foto_pagina} creditoTexto={base.foto_credito ?? null} nome={nome} proporcao={proporcao} credito={credito} />
      : tem ? <div style={{ position: 'relative', width: '100%', height: '100%' }}><FotoDestino nome={id} credito={credito} prioridade={prioridade} /></div> : null;
    const delas = enviadas.slice(0, 8).map((f) => ({ foto: <FotoDaBase url={f.url} pagina={null} creditoTexto={null} nome={nome} proporcao={proporcao} credito={false} />, autor: f }));
    return <RodaDeFotos proporcao={proporcao} camadas={nossa ? [{ foto: nossa }, ...delas] : delas} />;
  }
  if (base?.foto) return <FotoDaBase url={base.foto} pagina={base.foto_pagina} creditoTexto={base.foto_credito ?? null} nome={base.nome} proporcao={proporcao} credito={credito} />;
  if (enviada) {
    return (
      <div style={{ position: 'relative' }}>
        <FotoDaBase url={enviada.url} pagina={null} creditoTexto={null} nome={nome} proporcao={proporcao} credito={false} />
        {!compacto ? <QuemPublicou f={enviada} /> : null}
      </div>
    );
  }
  const ilustrativa = !tem && base && ILUSTRATIVAS_LIGADAS ? fotoIlustrativa(base) : null;
  if (ilustrativa) return <FotoIlustrativa foto={ilustrativa} proporcao={proporcao} compacto={compacto} />;
  return (
    <div style={{ position: 'relative', width: '100%', aspectRatio: proporcao, overflow: 'hidden', background: tem ? 'linear-gradient(155deg,#1F4FD8,#8FB0F5 55%,var(--amarelo))' : 'var(--cartao-2)' }}>
      {tem ? (
        <FotoDestino nome={id} credito={credito} prioridade={prioridade} />
      ) : (
        compacto ? (
          // Miniatura: só a inicial, sem texto espremido.
          <span aria-label="Sem foto conferida" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', font: "600 22px 'Inter'", color: 'var(--texto-sec)' }}>
            {(base?.nome ?? id).replace(/[^\p{L}]/gu, '')[0]?.toUpperCase() ?? '·'}
          </span>
        ) : (
          <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', font: "500 13px 'Inter'", color: 'var(--texto-sec)', textAlign: 'center', padding: '8px' }}>
            Sem foto conferida deste lugar
          </span>
        )
      )}
    </div>
  );
}

/**
 * Restaurante, café ou bar sem foto conferida (D-093): foto do tipo de comida ou bebida, sempre marcada.
 * Em miniatura a marca fica no texto alternativo (não cabe na imagem); na foto grande, aparece escrita.
 */
function FotoIlustrativa({ foto, proporcao, compacto }: { foto: FotoTipo & { chave: string }; proporcao: string; compacto: boolean }) {
  const [falhou, setFalhou] = useState(false);
  return (
    <div className="foto-ilustrativa" data-chave={foto.chave} style={{ position: 'relative', width: '100%', aspectRatio: proporcao, overflow: 'hidden', background: 'var(--cartao-2)' }}>
      {!falhou ? <img src={`${import.meta.env.BASE_URL}${foto.arquivo}`} alt="Foto ilustrativa do tipo de comida" loading="lazy" onError={() => setFalhou(true)} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', filter: 'saturate(1.1)' }} /> : null}
      {!compacto && !falhou ? (
        <a href={foto.pagina} target="_blank" rel="noreferrer" title={`${foto.autor} · ${foto.licenca}`} style={{ position: 'absolute', left: 8, bottom: 8, padding: '3px 8px', borderRadius: '10px', background: 'rgba(0,0,0,.6)', color: '#fff', font: "600 12px 'Inter'" }}>Foto ilustrativa</a>
      ) : null}
    </div>
  );
}

/** Foto de um lugar da base (Wikimedia Commons ou Flickr), com link para autor e licença. */
function FotoDaBase({ url, pagina, creditoTexto, nome, proporcao, credito }: { url: string; pagina: string | null; creditoTexto: string | null; nome: string; proporcao: string; credito: boolean }) {
  const [falhou, setFalhou] = useState(false);
  return (
    <div style={{ position: 'relative', width: '100%', aspectRatio: proporcao, overflow: 'hidden', background: 'var(--cartao-2)' }}>
      {!falhou ? <img {...fotoNaMedida(url)} alt={`Foto de ${nome}`} loading="lazy" onError={() => setFalhou(true)} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', filter: 'saturate(1.12) contrast(1.04)' }} /> : null}
      {credito && pagina && !falhou ? (
        <a href={pagina} target="_blank" rel="noreferrer" style={{ position: 'absolute', right: 0, bottom: 0, padding: '2px 6px', background: 'rgba(0,0,0,.55)', color: '#fff', fontSize: '12px' }}>{creditoTexto ? `Foto: ${creditoTexto}` : 'Foto: Wikimedia Commons (autor e licença)'}</a>
      ) : null}
    </div>
  );
}
