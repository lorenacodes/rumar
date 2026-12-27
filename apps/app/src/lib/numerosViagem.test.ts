import { describe, expect, it } from 'vitest';
import { numerosDaViagem, textoCarimbo } from './numerosViagem';

const p = (dia: number, ordem: number, id: string, cat: 'natureza' | 'gastronomia', lat: number, lon: number, feito = false) => ({ dia, ordem, place_id: id, categoria: cat, lat, lon, feito });

describe('numerosDaViagem', () => {
  it('usa só o que foi feito quando há algo marcado', () => {
    const n = numerosDaViagem([p(1, 0, 'a', 'natureza', -12.97, -38.5, true), p(1, 1, 'b', 'natureza', -13.0, -38.5, true), p(2, 0, 'c', 'gastronomia', -12.9, -38.4)], 3);
    expect(n[0]).toEqual({ valor: '4', rotulo: 'dias' });
    expect(n[1]).toEqual({ valor: '2', rotulo: 'lugares visitados' });
    expect(n[2]!.rotulo).toBe('entre as paradas');
    expect(n[3]!.rotulo).toBe('o que mais fez');
  });
  it('sem nada feito, diz que é o roteiro e não mostra zero', () => {
    const n = numerosDaViagem([p(1, 0, 'a', 'natureza', -12.97, -38.5)], 0);
    expect(n).toEqual([{ valor: '1', rotulo: 'dia' }, { valor: '1', rotulo: 'parada no roteiro' }]);
  });
  it('carimbo com mês e ano', () => { expect(textoCarimbo('2027-05-10')).toMatch(/mai.*2027/); });
});
