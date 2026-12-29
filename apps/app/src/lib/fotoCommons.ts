import { md5 } from './md5';

/**
 * Endereços para desenhar a foto. O link Special:FilePath do Commons redireciona sem a permissão (CORS) que o desenho
 * precisa; o servidor de imagens (upload.wikimedia.org) tem. Tenta tamanhos padrão e, por fim, o original.
 */
export function enderecosDaFoto(url: string): string[] {
  const m = url.match(/commons\.wikimedia\.org\/wiki\/Special:FilePath\/([^?#]+)/i);
  if (!m) return [url];
  const nome = decodeURIComponent(m[1]!).replace(/ /g, '_');
  const h = md5(nome);
  const base = `https://upload.wikimedia.org/wikipedia/commons`;
  const cod = encodeURIComponent(nome);
  const png = /\.(svg|tiff?)$/i.test(nome) ? '.png' : '';
  return [1280, 960, 500].map((w) => `${base}/thumb/${h[0]}/${h.slice(0, 2)}/${cod}/${w}px-${cod}${png}`).concat(png ? [] : [`${base}/${h[0]}/${h.slice(0, 2)}/${cod}`]);
}


/**
 * 29/12: o Commons passou a recusar (429) miniaturas em larguras fora do padrão (?width=640) quando muitas são pedidas
 * juntas, e o cartão ficava branco. Aqui o link vira a miniatura direta do servidor de imagens, numa largura padrão
 * (250, 500, 960, 1280), que fica em cache. Outros links voltam iguais.
 */
const PADRAO = [250, 500, 960, 1280];
export function fotoRapida(url: string): string {
  const m = url.match(/commons\.wikimedia\.org\/wiki\/Special:FilePath\/([^?#]+)(?:\?width=(\d+))?/i);
  if (!m) return url;
  const pedido = Number(m[2] ?? 960);
  const w = PADRAO.find((x) => x >= pedido) ?? 1280;
  const nome = decodeURIComponent(m[1]!).replace(/ /g, '_');
  const h = md5(nome);
  const cod = encodeURIComponent(nome);
  const png = /\.(svg|tiff?)$/i.test(nome) ? '.png' : '';
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${h[0]}/${h.slice(0, 2)}/${cod}/${w}px-${cod}${png}`;
}

/** Nome do arquivo do Commons num link Special:FilePath, ou null. */
function nomeCommons(url: string): string | null {
  const m = url.match(/commons\.wikimedia\.org\/wiki\/Special:FilePath\/([^?#]+)/i);
  return m ? decodeURIComponent(m[1]!).replace(/ /g, '_') : null;
}

function miniatura(nome: string, w: number): string {
  const h = md5(nome), cod = encodeURIComponent(nome);
  const png = /\.(svg|tiff?)$/i.test(nome) ? '.png' : '';
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${h[0]}/${h.slice(0, 2)}/${cod}/${w}px-${cod}${png}`;
}

/**
 * Atributos de <img> para uma foto do Commons: miniatura direta (sem os dois redirecionamentos do link Special:FilePath)
 * em larguras padrão, e o navegador escolhe pelo tamanho na tela (`sizes="auto"` em imagens com loading="lazy").
 * Uma cartinha de 52 px baixa 250 px, não 960. Outros links voltam iguais. Se a miniatura falhar, o resgate abaixo
 * volta para o link original.
 */
export function fotoNaMedida(url: string, sizes = 'auto, 100vw'): { src: string; srcSet?: string; sizes?: string } {
  const nome = nomeCommons(url);
  if (!nome) return { src: url };
  return { src: miniatura(nome, 960), srcSet: PADRAO.map((w) => `${miniatura(nome, w)} ${w}w`).join(', '), sizes };
}

/** Miniatura direta do servidor de imagens → link original do Commons (para o resgate). */
function originalDaMiniatura(url: string): string | null {
  const m = url.match(/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\/[0-9a-f]\/[0-9a-f]{2}\/([^/]+)\/\d+px-/i);
  return m ? `https://commons.wikimedia.org/wiki/Special:FilePath/${m[1]}?width=640` : null;
}

/**
 * Para qualquer <img> do app: se a miniatura direta falhar, tenta o link original do Commons; se o original falhar,
 * tenta a miniatura. Uma tentativa só; depois o erro segue para a tela (que tira a foto). Ligado uma vez (main.tsx).
 */
export function ligarResgateDeFotos(): void {
  document.addEventListener('error', (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || img.dataset.resgate) return;
    const src = img.currentSrc || img.src;
    const outro = /commons\.wikimedia\.org\/wiki\/Special:FilePath\//i.test(src) ? fotoRapida(src) : originalDaMiniatura(src);
    if (!outro || outro === src) return;
    img.dataset.resgate = '1';
    e.stopImmediatePropagation();
    img.removeAttribute('srcset');
    img.src = outro;
  }, true);
}
