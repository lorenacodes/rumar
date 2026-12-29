import { describe, expect, it } from 'vitest';
import { fotoRapida } from './fotoCommons';

describe('fotoRapida', () => {
  it('vira miniatura padrão do servidor de imagens', () => {
    const u = fotoRapida('https://commons.wikimedia.org/wiki/Special:FilePath/Olodum-drummers.jpg?width=640');
    expect(u).toMatch(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\/.\/..\/Olodum-drummers\.jpg\/960px-Olodum-drummers\.jpg$/);
  });
  it('não mexe em outros links', () => { expect(fotoRapida('https://x.com/a.jpg')).toBe('https://x.com/a.jpg'); });
});
