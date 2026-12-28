import { describe, expect, it } from 'vitest';
import { fotoViva, medirCor } from './qualidadeFoto';

/** Monta uma imagem 32x32 a partir de uma função de cor por pixel. */
const imagem = (cor: (i: number) => [number, number, number]) => {
  const px: number[] = [];
  for (let i = 0; i < 1024; i++) { const [r, g, b] = cor(i); px.push(r, g, b, 255); }
  return px;
};

describe('foto viva', () => {
  it('praia colorida (céu, mar e areia) passa', () => {
    const m = medirCor(imagem((i) => (i < 340 ? [120, 180, 240] : i < 700 ? [20, 120, 160] : [230, 200, 150])));
    expect(fotoViva(m)).toBe(true);
  });
  it('preto e branco fica de fora', () => {
    expect(fotoViva(medirCor(imagem((i) => { const v = (i * 7) % 256; return [v, v, v]; })))).toBe(false);
  });
  it('sépia (foto antiga) fica de fora', () => {
    expect(fotoViva(medirCor(imagem((i) => { const v = 60 + ((i * 5) % 160); return [Math.min(255, v + 30), v + 10, Math.max(0, v - 20)]; })))).toBe(false);
  });
  it('escura fica de fora', () => {
    expect(fotoViva(medirCor(imagem((i) => (i % 2 ? [40, 10, 60] : [10, 40, 20]))))).toBe(false);
  });
  it('lisa, sem contraste, fica de fora', () => {
    expect(fotoViva(medirCor(imagem(() => [200, 120, 60])))).toBe(false);
  });
});
