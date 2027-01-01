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

import { escolherHoje } from './Hoje';
const mem = new Map<string, string>();
globalThis.localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), clear: () => mem.clear() } as unknown as Storage;
describe('Hoje um por vez (01/01/2027)', () => {
  const voo = (id: string, preco: number) => ({ destino: { id, nome: id, lat: 0, lon: 0 }, voo: { preco, ida: '2027-03-01', volta: '2027-03-05' } }) as never;
  const lugar = (id: string, cidade: string, motivo: string | null) => ({ id, nome: id, foto: 'f', linha: '', rota: `/lugar/${id}`, destino: cidade, cidade, motivo });
  it('com 3 cidades com motivo: até 5 lugares, um por cidade, cada um com motivo e preço da cidade', () => {
    localStorage.clear();
    const r = escolherHoje([voo('a', 30000), voo('b', 40000), voo('c', 50000)], new Map(), [], [],
      [lugar('a1', 'a', 'Maior parque.'), lugar('a2', 'a', 'Outro.'), lugar('b1', 'b', 'Mais antigo.'), lugar('c1', 'c', 'Único.'), lugar('x1', 'x', 'Sem passagem.'), lugar('c2', 'c', null)]);
    expect(r.map((i) => i.id)).toEqual(['a1', 'b1', 'c1']);
    expect(r[0]!.linha).toBe('Ida e volta R$\u00a0300');
    expect(r.every((i) => i.motivo)).toBe(true);
  });
  it('menos de 3 cidades com motivo: volta ao trio sem motivo', () => {
    localStorage.clear();
    const r = escolherHoje([voo('a', 30000), voo('b', 40000)], new Map(), [], [], [lugar('a1', 'a', 'x'), lugar('b1', 'b', 'y')]);
    expect(r.some((i) => i.motivo)).toBe(false);
  });
});
