import { describe, expect, it } from 'vitest';

import { detalheVoo, maisBarato, type Voo } from './voos';

const voo = (preco: number, ida = '2027-02-17', extra: Partial<Voo> = {}): Voo => ({ preco, ida, volta: '2027-02-24', escalas: 0, companhia: 'Azul', idaHora: null, voltaHora: null, vistoEm: null, link: 'x', ...extra });

describe('voos', () => {
  it('avisa o dia mais barato só quando economiza R$ 50 ou mais', () => {
    expect(maisBarato({ exato: voo(90000), opcoes: [voo(80000, '2027-02-15')], doMes: null })).toEqual({ voo: voo(80000, '2027-02-15'), economia: 10000 });
    expect(maisBarato({ exato: voo(90000), opcoes: [voo(87000, '2027-02-15')], doMes: null })).toBeNull();
    expect(maisBarato({ exato: null, opcoes: [voo(80000)], doMes: null })).toBeNull();
  });
  it('descreve paradas e companhia', () => {
    expect(detalheVoo(voo(1))).toBe('direto · Azul');
    expect(detalheVoo(voo(1, undefined, { escalas: 2, companhia: null }))).toBe('2 paradas');
    expect(detalheVoo(voo(1, undefined, { escalas: null, companhia: null }))).toBe('');
  });
});
