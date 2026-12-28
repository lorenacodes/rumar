/**
 * Foto viva (28/12, fundadora, comparando com o Roameo): no baralho só entram fotos coloridas, claras e com contraste.
 * Mede no próprio aparelho (grátis, vale para todas as cidades): colorido (Hasler e Süsstrunk, 2003), brilho e contraste
 * numa miniatura 32x32. Foto em preto e branco, sépia, desbotada ou escura fica de fora. Se não der para medir
 * (servidor sem CORS), a foto não é punida.
 */
import { enderecosDaFoto } from './fotoCommons';

export interface Medida { colorido: number; brilho: number; contraste: number }

/** Mede uma imagem em RGBA (0 a 255). */
export function medirCor(px: Uint8ClampedArray | number[]): Medida {
  let n = 0, sRg = 0, sYb = 0, sRg2 = 0, sYb2 = 0, sL = 0, sL2 = 0;
  for (let i = 0; i + 3 < px.length; i += 4) {
    const r = px[i]!, g = px[i + 1]!, b = px[i + 2]!;
    const rg = r - g; const yb = 0.5 * (r + g) - b; const l = 0.299 * r + 0.587 * g + 0.114 * b;
    sRg += rg; sYb += yb; sRg2 += rg * rg; sYb2 += yb * yb; sL += l; sL2 += l * l; n++;
  }
  if (!n) return { colorido: 0, brilho: 0, contraste: 0 };
  const mRg = sRg / n, mYb = sYb / n, mL = sL / n;
  const dRg = Math.sqrt(Math.max(0, sRg2 / n - mRg * mRg)), dYb = Math.sqrt(Math.max(0, sYb2 / n - mYb * mYb));
  const colorido = Math.sqrt(dRg * dRg + dYb * dYb) + 0.3 * Math.sqrt(mRg * mRg + mYb * mYb);
  return { colorido, brilho: mL, contraste: Math.sqrt(Math.max(0, sL2 / n - mL * mL)) };
}

/** Limites: abaixo de 24 de colorido a foto parece sem cor; brilho fora de 55 a 225, escura ou estourada. */
export const fotoViva = (m: Medida) => m.colorido >= 24 && m.brilho >= 55 && m.brilho <= 225 && m.contraste >= 28;

const CHAVE = 'bovair.fotoViva.v1';
let guardado: Record<string, boolean> | null = null;
const memoria = () => (guardado ??= (() => { try { return JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as Record<string, boolean>; } catch { return {}; } })());
const lembrar = (url: string, ok: boolean) => {
  const m = memoria(); m[url] = ok;
  const chaves = Object.keys(m); if (chaves.length > 3000) for (const k of chaves.slice(0, 1000)) delete m[k];
  try { localStorage.setItem(CHAVE, JSON.stringify(m)); } catch { /* sem espaço: mede de novo depois */ }
};

/** true = foto boa (ou não deu para medir); false = sem cor, escura, estourada ou não carrega. */
export async function medirFoto(url: string, tempo = 6000): Promise<boolean> {
  const ja = memoria()[url];
  if (ja !== undefined) return ja;
  // O link Special:FilePath do Commons não deixa ler a imagem (CORS); o servidor de imagens deixa. Miniatura menor primeiro.
  const ends = enderecosDaFoto(url);
  // Wikimedia pede miniaturas em tamanho padrão (nunca o original): 500 px basta para medir.
  const tentativas = [ends.find((u) => u.includes('/500px-')) ?? ends[0]!];
  for (const u of tentativas) {
    const r = await medirUma(u, tempo);
    if (r === 'tempo') return true; // lento: não pune
    if (r !== 'erro') { lembrar(url, r); return r; }
  }
  // Não deu para ler os pixels: se a foto ao menos abre, fica (sem punir); se não abre, sai.
  const abre = await new Promise<boolean>((ok) => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = url; });
  if (!abre) lembrar(url, false);
  return abre;
}

function medirUma(url: string, tempo: number): Promise<boolean | 'erro' | 'tempo'> {
  return new Promise((ok) => {
    const img = new Image();
    const relogio = window.setTimeout(() => ok('tempo'), tempo);
    img.crossOrigin = 'anonymous';
    img.onerror = () => { window.clearTimeout(relogio); ok('erro'); };
    img.onload = () => {
      window.clearTimeout(relogio);
      try {
        const c = document.createElement('canvas'); c.width = 32; c.height = 32;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (!ctx) return ok('erro');
        ctx.drawImage(img, 0, 0, 32, 32);
        ok(fotoViva(medirCor(ctx.getImageData(0, 0, 32, 32).data)));
      } catch { ok('erro'); }
    };
    img.src = url;
  });
}
