import { describe, expect, it } from 'vitest';

import { eEscrita, emVoo, houveEscrita } from './emVoo';

const devagar = <T,>(x: T) => new Promise<T>((ok) => setTimeout(() => ok(x), 10));

describe('emVoo (29/12)', () => {
  it('pedidos iguais ao mesmo tempo dividem uma busca e cada um recebe a sua cópia', async () => {
    let n = 0;
    const buscar = () => { n++; return devagar({ lista: [1, 2] }); };
    const [a, b] = await Promise.all([emVoo('t1', buscar), emVoo('t1', buscar)]);
    expect(n).toBe(1);
    expect(b).toEqual(a);
    b.lista.push(3);
    expect(a.lista).toEqual([1, 2]);
  });
  it('depois que a busca termina, o próximo pedido vai de novo ao banco (não é cache)', async () => {
    let n = 0;
    const buscar = () => { n++; return devagar(n); };
    await emVoo('t2', buscar);
    await emVoo('t2', buscar);
    expect(n).toBe(2);
  });
  it('uma escrita no meio da busca faz o próximo pedido buscar de novo', async () => {
    let n = 0;
    const buscar = () => { n++; return devagar(n); };
    const p1 = emVoo('t3', buscar);
    houveEscrita();
    const p2 = emVoo('t3', buscar);
    expect(await p1).toBe(1);
    expect(await p2).toBe(2);
  });
  it('leitura que começa durante uma escrita não vale depois que a escrita termina (31/12)', async () => {
    let n = 0;
    const buscar = () => Promise.resolve(++n);
    houveEscrita(); // a escrita começa
    expect(await emVoo('corrida', buscar, 5000)).toBe(1); // a leitura sai durante a escrita (dado de antes)
    houveEscrita(); // a escrita termina
    expect(await emVoo('corrida', buscar, 5000)).toBe(2);
  });
  it('erro não fica guardado', async () => {
    await expect(emVoo('t4', () => Promise.reject(new Error('rede')))).rejects.toThrow('rede');
    expect(await emVoo('t4', () => Promise.resolve('ok'))).toBe('ok');
  });
  it('classifica leitura e escrita', () => {
    expect(eEscrita('https://x.supabase.co/rest/v1/trips?id=eq.1', 'GET')).toBe(false);
    expect(eEscrita('https://x.supabase.co/rest/v1/trips', 'POST')).toBe(true);
    expect(eEscrita('https://x.supabase.co/rest/v1/trips?id=eq.1', 'PATCH')).toBe(true);
    expect(eEscrita('https://x.supabase.co/rest/v1/trips?id=eq.1', 'DELETE')).toBe(true);
    expect(eEscrita('https://x.supabase.co/rest/v1/rpc/viagens_visiveis_v2', 'POST')).toBe(false);
    expect(eEscrita('https://x.supabase.co/rest/v1/rpc/entrar_por_convite', 'POST')).toBe(true);
    expect(eEscrita('https://x.supabase.co/rest/v1/rpc/funcao_nova_qualquer', 'POST')).toBe(true);
    // 01/01/2027: fotos das cidades e busca só leem (antes contavam como escrita e esvaziavam o cache a cada pedido).
    expect(eEscrita('https://x.supabase.co/rest/v1/rpc/fotos_dos_destinos', 'POST')).toBe(false);
    expect(eEscrita('https://x.supabase.co/rest/v1/rpc/busca_geral', 'POST')).toBe(false);
    expect(eEscrita('https://x.supabase.co/storage/v1/object/sign/fotos-enviadas', 'POST')).toBe(false);
    expect(eEscrita('https://x.supabase.co/storage/v1/object/fotos-enviadas/a.jpg', 'POST')).toBe(true);
  });
});
