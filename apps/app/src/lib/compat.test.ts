import { describe, expect, it } from 'vitest';

describe('compat (WebView antiga)', () => {
  it('Array.at e randomUUID existem e funcionam', async () => {
    await import('./compat');
    expect([1, 2, 3].at(-1)).toBe(3);
    expect('abc'.at(-1)).toBe('c');
    expect(crypto.randomUUID()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});
