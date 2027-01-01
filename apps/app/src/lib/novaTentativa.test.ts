import { afterEach, describe, expect, it, vi } from 'vitest';

import { lerComNovaTentativa } from './supabase';

const resp = (status: number, corpo: string) => new Response(corpo, { status });
afterEach(() => vi.unstubAllGlobals());

describe('leitura com banco frio (57014)', () => {
  it('tenta de novo uma vez quando o banco estoura o tempo', async () => {
    const f = vi.fn().mockResolvedValueOnce(resp(500, '{"code":"57014"}')).mockResolvedValueOnce(resp(200, '[1]'));
    vi.stubGlobal('fetch', f);
    const r = await lerComNovaTentativa('https://x.supabase.co/rest/v1/rpc/busca_geral', { method: 'POST' });
    expect(r.status).toBe(200);
    expect(f).toHaveBeenCalledTimes(2);
  });
  it('outro erro 500 não repete (não esconde defeito)', async () => {
    const f = vi.fn().mockResolvedValue(resp(500, '{"code":"42883"}'));
    vi.stubGlobal('fetch', f);
    expect((await lerComNovaTentativa('https://x.supabase.co/rest/v1/rpc/y', { method: 'POST' })).status).toBe(500);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('tenta só uma vez: se falhar de novo, devolve o erro', async () => {
    const f = vi.fn().mockResolvedValue(resp(500, '{"code":"57014"}'));
    vi.stubGlobal('fetch', f);
    expect((await lerComNovaTentativa('https://x.supabase.co/rest/v1/rpc/y', {})).status).toBe(500);
    expect(f).toHaveBeenCalledTimes(2);
  });
});
