import { describe, expect, it } from 'vitest';
import { nomeLugar } from './nomeLugar';
describe('nomeLugar', () => {
  it('preposições no meio ficam minúsculas', () => {
    expect(nomeLugar('Praia Da Pajuçara')).toBe('Praia da Pajuçara');
    expect(nomeLugar('Igreja De Nosso Senhor Do Bonfim')).toBe('Igreja de Nosso Senhor do Bonfim');
  });
  it('não mexe no começo nem em siglas', () => {
    expect(nomeLugar('Da Vinci Café')).toBe('Da Vinci Café');
    expect(nomeLugar('Museu DE Arte')).toBe('Museu DE Arte');
  });
});
