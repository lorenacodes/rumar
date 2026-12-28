import { describe, expect, it } from 'vitest';
import { pontosDoGosto, type CartaLugar } from './Cartas';

const c = (categoria: string, tipoBase: string): CartaLugar => ({ id: tipoBase, nome: tipoBase, cidade: '', tipo: '', foto: 'x', curadoria: false, categoria, tipoBase });

describe('gosto aprendido nas cartas', () => {
  it('lugar do mesmo tipo pesa mais que só da mesma categoria', () => {
    const g = { 'c:atracoes': 1, 't:viewpoint': 2 };
    expect(pontosDoGosto(c('atracoes', 'viewpoint'), g)).toBe(4);
    expect(pontosDoGosto(c('atracoes', 'museum'), g)).toBe(1);
    expect(pontosDoGosto(c('praias', 'beach'), g)).toBe(0);
  });
});
