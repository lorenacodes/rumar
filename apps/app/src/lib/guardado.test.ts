import { beforeEach, describe, expect, it, vi } from 'vitest';
import { guardado } from './guardado';

describe('guardado', () => {
  beforeEach(() => localStorage.clear());
  it('busca na primeira vez e usa a cópia depois', async () => {
    const buscar = vi.fn(async () => [1, 2]);
    expect(await guardado('a', 60_000, buscar)).toEqual([1, 2]);
    expect(await guardado('a', 60_000, buscar)).toEqual([1, 2]);
    expect(buscar).toHaveBeenCalledTimes(1);
  });
  it('cópia vencida: devolve a antiga na hora e atualiza por trás', async () => {
    await guardado('b', 60_000, async () => ['velho']);
    const agora = Date.now(); vi.spyOn(Date, 'now').mockReturnValue(agora + 120_000);
    const buscar = vi.fn(async () => ['novo']);
    expect(await guardado('b', 60_000, buscar)).toEqual(['velho']);
    await Promise.resolve(); await Promise.resolve();
    expect(buscar).toHaveBeenCalledTimes(1);
    vi.restoreAllMocks();
    expect(await guardado('b', 60_000, buscar)).toEqual(['novo']);
  });
  it('lista vazia não fica guardada', async () => {
    await guardado('c', 60_000, async () => []);
    const buscar = vi.fn(async () => ['x']);
    expect(await guardado('c', 60_000, buscar)).toEqual(['x']);
  });
});
