import { describe, expect, it } from 'vitest';
import { detalheNoCardapio } from './lugares';

describe('detalheNoCardapio (D-198)', () => {
  const itens = [{ preco_centavos: 2900 }, { preco_centavos: 18900 }, { preco_centavos: 1090 }];
  it('esconde o detalhe quando todo valor já está no cardápio', () => {
    expect(detalheNoCardapio('Caldinho de sururu R$ 29 · chapa Cabra da Peste R$ 189', itens)).toBe(true);
  });
  it('mantém o detalhe quando há valor fora do cardápio (faixa, combo)', () => {
    expect(detalheNoCardapio('Sanduíche R$ 17 a R$ 23 · chope R$ 10,90', itens)).toBe(false);
  });
  it('sem cardápio ou sem valor, mantém', () => {
    expect(detalheNoCardapio('R$ 29', [])).toBe(false);
    expect(detalheNoCardapio('Só às quartas', itens)).toBe(false);
  });
  it('lê milhar com ponto', () => {
    expect(detalheNoCardapio('Chapa R$ 1.890,00', [{ preco_centavos: 189000 }])).toBe(true);
  });
});
