import { describe, expect, it } from 'vitest';

import { cabeNoBolso, type DestinoVoo, rotaCidadeComVoo } from './paraOndeDa';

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
    expect(r[0]!.sobraPorDia).toBe(17500); // 4 noites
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

describe('rotaCidadeComVoo (01/01/2027)', () => {
  it('leva a data e as noites da passagem vista para a cidade', () => {
    expect(rotaCidadeComVoo('br-3106200', { ida: '2027-04-22', volta: '2027-04-25' })).toBe('/cidade/br-3106200?ida=2027-04-22&noites=3');
  });
  it('sem data válida, só a cidade (nada inventado)', () => {
    expect(rotaCidadeComVoo('br-1', { ida: '2027-04-22', volta: '2027-04-22' })).toBe('/cidade/br-1');
    expect(rotaCidadeComVoo('br-1', { ida: 'x', volta: '2027-04-22' })).toBe('/cidade/br-1');
    expect(rotaCidadeComVoo('br-1', { ida: '2027-01-01', volta: '2027-06-01' })).toBe('/cidade/br-1');
  });
});
