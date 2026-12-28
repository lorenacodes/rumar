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

