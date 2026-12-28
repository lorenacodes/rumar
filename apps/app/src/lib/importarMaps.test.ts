import { describe, expect, it } from 'vitest';
import { parecidos, separarLinks } from './importarMaps';

describe('separarLinks', () => {
  it('acha links no texto do compartilhar, sem repetir', () => {
    const t = 'Olinda Art & Grill https://maps.app.goo.gl/XFT9jVFJLNpjHaa76?g_st=ic\nhttps://maps.app.goo.gl/XFT9jVFJLNpjHaa76?g_st=ic e https://www.google.com/maps/place/Forte/@-8.0,-34.8,17z.';
    expect(separarLinks(t)).toEqual(['https://maps.app.goo.gl/XFT9jVFJLNpjHaa76?g_st=ic', 'https://www.google.com/maps/place/Forte/@-8.0,-34.8,17z']);
  });
  it('ignora o que não é do Google Maps', () => { expect(separarLinks('https://exemplo.com/maps')).toEqual([]); });
});

describe('parecidos', () => {
  it('nomes iguais com acento e símbolo', () => { expect(parecidos('Olinda Art & Grill', 'Olinda Art e Grill')).toBe(1); });
  it('nomes diferentes', () => { expect(parecidos('Bar do Peixe', 'Museu do Homem')).toBe(0); });
});
