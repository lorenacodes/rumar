import { describe, expect, it } from 'vitest';
import { enderecoMapaGoogle } from '../ui/mapaGoogle';

describe('mapa do Google embutido', () => {
  it('um ponto vira mapa com marcador', () => {
    expect(enderecoMapaGoogle({ ponto: { lat: -12.97, lon: -38.51 } })).toBe('https://maps.google.com/maps?q=-12.970000,-38.510000&z=17&t=h&hl=pt-BR&output=embed');
  });
  it('vários pontos viram rota a pé, na ordem', () => {
    const u = enderecoMapaGoogle({ rota: [{ lat: 1, lon: 2 }, { lat: 3, lon: 4 }, { lat: 5, lon: 6 }] })!;
    expect(u).toContain('saddr=1.000000,2.000000');
    expect(u).toContain('daddr=3.000000,4.000000+to:5.000000,6.000000');
    expect(u).toContain('output=embed');
  });
  it('sem pontos, nada', () => { expect(enderecoMapaGoogle({ rota: [] })).toBeNull(); });
});

it('lugar com ponto aproximado: busca pelo nome e endereço', () => {
  expect(enderecoMapaGoogle({ busca: 'Tuju, Rua Fradique Coutinho, 1248, São Paulo' })).toBe('https://maps.google.com/maps?q=Tuju%2C%20Rua%20Fradique%20Coutinho%2C%201248%2C%20S%C3%A3o%20Paulo&z=17&t=h&hl=pt-BR&output=embed');
});
