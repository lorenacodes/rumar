import { describe, expect, it } from 'vitest';
import { centavosDoTexto, formatarDigitado, textoDeCentavos } from '../ui/CampoDinheiro';

describe('campo de dinheiro', () => {
  it('digitando, os números entram pelos centavos', () => {
    expect(formatarDigitado('5')).toBe('0,05');
    expect(formatarDigitado('0,055')).toBe('0,55');
    expect(formatarDigitado('0,550')).toBe('5,50');
    expect(formatarDigitado('4.000,005')).toBe('40.000,05');
    expect(formatarDigitado('0,0')).toBe('');
  });
  it('colado sem vírgula vale reais inteiros', () => {
    expect(formatarDigitado('4000')).toBe('4.000,00');
    expect(formatarDigitado('1.500')).toBe('1.500,00');
    expect(formatarDigitado('1500,50')).toBe('1.500,50');
  });
  it('lê o texto em centavos', () => {
    expect(centavosDoTexto('4.000,00')).toBe(400000);
    expect(centavosDoTexto('1500,5')).toBe(150050);
    expect(centavosDoTexto('4000')).toBe(400000);
    expect(centavosDoTexto('')).toBe(0);
    expect(textoDeCentavos(126100)).toBe('1.261,00');
  });
});
