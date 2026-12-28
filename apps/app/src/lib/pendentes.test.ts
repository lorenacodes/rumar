import { beforeEach, describe, expect, it, vi } from 'vitest';

const respostas: { error: { message: string } | null }[] = [];
vi.mock('./supabase', () => {
  const r = () => Promise.resolve(respostas.shift() ?? { error: null });
  const q = { insert: r, upsert: r, update: () => ({ eq: r }) };
  return { supabase: { from: () => q } };
});

const mem = new Map<string, string>();
beforeEach(() => {
  mem.clear(); respostas.length = 0;
  vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v), removeItem: (k: string) => mem.delete(k) });
  vi.stubGlobal('window', { dispatchEvent: () => true });
  vi.stubGlobal('navigator', { onLine: true });
});

describe('pendentes', () => {
  it('envia o que ficou guardado e limpa a fila', async () => {
    const { guardarPendente, enviarPendentes, lerPendentes } = await import('./pendentes');
    guardarPendente({ tipo: 'feito', id: 'a', feito: true });
    guardarPendente({ tipo: 'gasto', linha: { valor: 1 } });
    expect(await enviarPendentes()).toBe(2);
    expect(lerPendentes()).toEqual([]);
  });
  it('para no primeiro erro de rede e guarda o resto', async () => {
    const { guardarPendente, enviarPendentes, lerPendentes } = await import('./pendentes');
    guardarPendente({ tipo: 'feito', id: 'a', feito: true });
    guardarPendente({ tipo: 'feito', id: 'b', feito: true });
    respostas.push({ error: null }, { error: { message: 'Failed to fetch' } });
    expect(await enviarPendentes()).toBe(1);
    expect(lerPendentes()).toHaveLength(1);
  });
  it('erro do banco tira da fila (não trava)', async () => {
    const { guardarPendente, enviarPendentes, lerPendentes } = await import('./pendentes');
    guardarPendente({ tipo: 'feito', id: 'a', feito: true });
    respostas.push({ error: { message: 'permission denied' } });
    expect(await enviarPendentes()).toBe(0);
    expect(lerPendentes()).toEqual([]);
  });
});
