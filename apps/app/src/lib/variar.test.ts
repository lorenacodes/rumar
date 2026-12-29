import { describe, expect, it } from 'vitest';
import { tipoDoNome, variar } from './variar';

const L = (nome: string, categoria = 'historico') => ({ nome, categoria });
const k = (x: { nome: string; categoria: string }) => ({ tipo: tipoDoNome(x.nome), categoria: x.categoria });

describe('variar', () => {
  it('não põe cinco fontes seguidas', () => {
    const lista = [L('Fonte das Pedreiras'), L('Fonte do Dique'), L('Fonte da Munganga'), L('Fonte do Gabriel'), L('Largo do Cruzeiro'), L('Igreja do Bonfim'), L('Praia da Barra', 'praias'), L('Museu Náutico', 'museus')];
    const r = variar(lista, [], k);
    for (let i = 1; i < r.length; i++) {
      const tiposPerto = r.slice(Math.max(0, i - 2), i).map((x) => tipoDoNome(x.nome));
      if (r.length - i > 3) expect(tiposPerto).not.toContain(tipoDoNome(r[i]!.nome));
    }
    expect(r).toHaveLength(lista.length);
  });
  it('considera o que já está na tela', () => {
    const r = variar([L('Fonte B'), L('Igreja C')], [L('Fonte A')], k);
    expect(r[0]!.nome).toBe('Igreja C');
  });
  it('ignora preposições', () => { expect(tipoDoNome('Igreja de São Francisco')).toBe('igreja'); });
});
