import { describe, expect, it } from 'vitest';
import { soLocalizacao } from './Curiosos';
describe('soLocalizacao', () => {
  it('esconde frase que só diz onde fica', () => {
    expect(soLocalizacao('O Parque Nacional dos Lagos de Plitvice fica na Croácia.')).toBe(true);
    expect(soLocalizacao('O Parque Nacional Plitvice está situado na Croácia.')).toBe(true);
  });
  it('mantém frase com motivo', () => {
    expect(soLocalizacao('Guarda milhares de artefatos como veículos militares.')).toBe(false);
    expect(soLocalizacao('Fica na Croácia, com 16 lagos ligados por cachoeiras.')).toBe(false);
  });
});
