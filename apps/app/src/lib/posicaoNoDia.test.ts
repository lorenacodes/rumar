import { describe, expect, it } from 'vitest';
import { posicaoPeloPeriodo } from './viagens';

// 01/01/2027: o lugar salvo entrava no fim do dia e virava "23h40 até 0h40" (Teatro Santa Isabel, Recife).
describe('posicaoPeloPeriodo', () => {
  const dia = [
    { id: 'mercado', ordem: 0, periodo: 'afternoon' },
    { id: 'jantar', ordem: 1, periodo: 'evening' },
    { id: 'bar', ordem: 2, periodo: 'night' },
  ];
  it('passeio da tarde entra antes do jantar e do bar, que descem uma posição', () => {
    expect(posicaoPeloPeriodo(dia, 'afternoon')).toEqual({ ordem: 1, descer: [{ id: 'jantar', ordem: 2 }, { id: 'bar', ordem: 3 }] });
  });
  it('programa da noite vai para o fim', () => {
    expect(posicaoPeloPeriodo(dia, 'night')).toEqual({ ordem: 3, descer: [] });
  });
  it('manhã entra antes de tudo', () => {
    expect(posicaoPeloPeriodo(dia, 'morning').ordem).toBe(0);
  });
  it('dia vazio', () => {
    expect(posicaoPeloPeriodo([], 'afternoon')).toEqual({ ordem: 0, descer: [] });
  });
});
