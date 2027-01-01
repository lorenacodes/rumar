import { describe, expect, it } from 'vitest';
import { voosNoBolso } from './Hoje';

const v = (id: string, preco: number) => ({ id, voo: { preco } });
const lista = [v('foz', 110200), v('madri', 1081400), v('rio', 125600), v('lisboa', 380000)];

describe('voosNoBolso (01/01/2027)', () => {
  it('Pouco: só ida e volta até R$ 1.500 (sem o destino de R$ 10 mil)', () => {
    expect(voosNoBolso(lista, 'economico')!.map((d) => d.id)).toEqual(['foz', 'rio']);
  });
  it('No meio: até R$ 4.000', () => {
    expect(voosNoBolso(lista, 'intermediario')!.map((d) => d.id)).toEqual(['foz', 'rio', 'lisboa']);
  });
  it('Sem limite: todas', () => { expect(voosNoBolso(lista, 'conforto')).toHaveLength(4); });
  it('nada cabe: as 3 mais baratas; sem lista: nada', () => {
    expect(voosNoBolso([v('a', 900000), v('b', 300000), v('c', 500000), v('d', 200000)], 'economico')!.map((d) => d.id)).toEqual(['d', 'b', 'c']);
    expect(voosNoBolso(null, 'economico')).toBeNull();
  });
});
