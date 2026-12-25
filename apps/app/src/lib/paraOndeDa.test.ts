import { describe, expect, it } from 'vitest';

import { cabeNoBolso, type DestinoVoo } from './paraOndeDa';

const d = (id: string, reais: number, ida = '2027-03-01', volta = '2027-03-05'): DestinoVoo => ({
  destino: { id, nome: id, regiao: null, pais: 'BR' },
  voo: { preco: reais * 100, ida, volta, idaHora: null, voltaHora: null, escalas: 0, companhia: null, vistoEm: null, link: 'x' },
});

describe('cabeNoBolso (D-113)', () => {
  const lista = [d('caro', 900), d('barato', 300), d('medio', 500)];
  it('mostra só o que cabe, do mais barato, com a sobra para hotel e passeios', () => {
    const r = cabeNoBolso(lista, { valor: 100000, pessoas: 1 });
    expect(r.map((x) => x.destino.id)).toEqual(['barato', 'medio', 'caro']);
    expect(r[0]!.sobra).toBe(70000);
    expect(r[0]!.sobraPorDia).toBe(14000); // 5 dias (4 noites)
  });
  it('multiplica a passagem pelas pessoas', () => {
    const r = cabeNoBolso(lista, { valor: 100000, pessoas: 2 });
    expect(r.map((x) => x.destino.id)).toEqual(['barato', 'medio']);
    expect(r[1]!.sobra).toBe(0);
  });
  it('nada cabe: lista vazia', () => {
    expect(cabeNoBolso(lista, { valor: 10000, pessoas: 1 })).toEqual([]);
  });
});
