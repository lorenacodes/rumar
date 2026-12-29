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

/**
 * Para qualquer <img> do app: se a miniatura direta falhar, tenta o link original do Commons; se o original falhar,
 * tenta a miniatura. Ligado uma vez no início (main.tsx).
 */
export function ligarResgateDeFotos(): void {
  document.addEventListener('error', (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || img.dataset.resgate) return;
    const src = img.currentSrc || img.src;
    if (/commons\.wikimedia\.org\/wiki\/Special:FilePath\//i.test(src)) {
      img.dataset.resgate = '1';
      e.stopImmediatePropagation();
      img.src = fotoRapida(src);
    }
  }, true);
}
