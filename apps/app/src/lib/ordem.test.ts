import { describe, expect, it } from 'vitest';
import { comprimento, melhorOrdem } from './ordem';

// Salvador: Barra, Palacete (Vitória), Farol da Barra, Monte Serrat (Cidade Baixa).
const barra = { lat: -13.0102, lon: -38.5285 }, palacete = { lat: -12.9979, lon: -38.5256 }, farol = { lat: -13.0103, lon: -38.5329 }, serrat = { lat: -12.9300, lon: -38.5177 };

describe('melhorOrdem', () => {
  it('não faz vai e volta', () => {
    const pts = [barra, palacete, farol, serrat];
    const o = melhorOrdem(pts);
    expect(comprimento(o.map((i) => pts[i]!))).toBeLessThan(comprimento(pts));
    // Farol e Barra ficam lado a lado
    expect(Math.abs(o.indexOf(0) - o.indexOf(2))).toBe(1);
  });
  it('respeita parada fixa e o que cabe em cada posição', () => {
    const pts = [serrat, barra, palacete, farol];
    const o = melhorOrdem(pts, { fixo: [false, true, false, false] });
    expect(o[1]).toBe(1);
    const o2 = melhorOrdem(pts, { pode: (i, pos) => !(i === 0 && pos !== 0) });
    expect(o2[0]).toBe(0);
  });
  it('sai da hospedagem pelo lugar mais perto', () => {
    const o = melhorOrdem([serrat, farol, barra], { inicio: { lat: -13.009, lon: -38.531 } });
    expect(o[0]).not.toBe(0);
  });
});
