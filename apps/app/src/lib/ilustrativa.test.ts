import { describe, expect, it, vi } from 'vitest';

vi.mock('../dados/fotos-tipos.json', () => ({
  default: Object.fromEntries(['pizza', 'japonesa', 'cafe', 'cafe-2', 'cafe-3', 'prato', 'bar', 'cerveja', 'sorvete', 'regional', 'doces'].map((k) => [k, { arquivo: `fotos/tipo-${k}.jpg`, titulo: k, autor: 'A', licenca: 'CC BY-SA 4.0', licencaUrl: null, pagina: 'p' }])),
}));
const { chaveIlustrativa, fotoIlustrativa } = await import('./ilustrativa');

describe('foto ilustrativa por tipo (D-093)', () => {
  it('a cozinha manda: pizza, sushi, regional (com ou sem acento)', () => {
    expect(chaveIlustrativa({ categoria: 'restaurantes', tipo: 'restaurant', cozinha: 'pizza;italian' })).toBe('pizza');
    expect(chaveIlustrativa({ categoria: 'restaurantes', tipo: 'restaurant', cozinha: 'Sushi' })).toBe('japonesa');
    expect(chaveIlustrativa({ categoria: 'restaurantes', tipo: 'restaurant', cozinha: 'regional, frutos do mar' })).toBe('regional');
  });
  it('pula a cozinha sem foto escolhida e cai na seguinte, no tipo ou na categoria', () => {
    expect(chaveIlustrativa({ categoria: 'restaurantes', tipo: 'restaurant', cozinha: 'peruvian;sushi' })).toBe('japonesa');
    expect(chaveIlustrativa({ categoria: 'cafes', tipo: 'ice_cream', cozinha: null })).toBe('sorvete');
    expect(chaveIlustrativa({ categoria: 'bares', tipo: 'pub' })).toBe('cerveja');
    expect(chaveIlustrativa({ categoria: 'restaurantes', tipo: 'qualquer', cozinha: 'desconhecida' })).toBe('prato');
  });
  it('nunca para praia, museu, hotel ou parque: foto genérica ali enganaria', () => {
    for (const categoria of ['praias', 'museus', 'hospedagem', 'parques', 'atracoes']) {
      expect(chaveIlustrativa({ categoria, tipo: 'cafe', cozinha: 'pizza' })).toBeNull();
    }
  });
  it('o tipo da loja vence a cozinha: chocolateria "brasileira" é doce, sorveteria é sorvete', () => {
    expect(chaveIlustrativa({ categoria: 'cafes', tipo: 'chocolate', cozinha: 'brasileira;cafe' })).toBe('doces');
    expect(chaveIlustrativa({ categoria: 'cafes', tipo: 'ice_cream', cozinha: 'pizza' })).toBe('sorvete');
  });
  it('variantes: o mesmo lugar sempre igual, e uma lista de cafés não é uma foto só', () => {
    const ids = Array.from({ length: 30 }, (_, i) => `osm-n${1000 + i * 7}`);
    const chaves = ids.map((id) => chaveIlustrativa({ id, categoria: 'cafes', tipo: 'cafe' }));
    expect(new Set(chaves).size).toBe(3);
    expect(chaveIlustrativa({ id: ids[4], categoria: 'cafes', tipo: 'cafe' })).toBe(chaves[4]);
    expect(chaveIlustrativa({ id: 'x', categoria: 'bares', tipo: 'bar' })).toBe('bar');
  });
  it('traz arquivo e crédito', () => {
    expect(fotoIlustrativa({ categoria: 'cafes', tipo: 'cafe' })).toMatchObject({ chave: 'cafe', arquivo: 'fotos/tipo-cafe.jpg', licenca: 'CC BY-SA 4.0' });
  });
});
