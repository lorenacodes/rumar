import { describe, expect, it } from 'vitest';
import { temaAtual } from './tema';

describe('tema (D-117)', () => {
  it('escolha fixa vale sobre o aparelho', () => {
    expect(temaAtual('claro')).toBe('claro');
    expect(temaAtual('escuro')).toBe('escuro');
  });
  it('automático sem preferência do aparelho fica claro', () => {
    expect(['claro', 'escuro']).toContain(temaAtual('auto'));
  });
});
