import { beforeEach, describe, expect, it } from 'vitest';
import { guardarDepoisDaConta, temDepoisDaConta, tomarDepoisDaConta } from './rascunhoViagem';

const mem = new Map<string, string>();
beforeEach(() => {
  mem.clear();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k),
  };
});

describe('voltar depois de entrar', () => {
  it('quem chegou por um link volta para ele', () => {
    guardarDepoisDaConta('/lugar/abc?de=1');
    expect(tomarDepoisDaConta()).toBe('/lugar/abc?de=1');
    expect(temDepoisDaConta()).toBe(false);
  });
  it('quem acabou de sair não volta para o "Sair do Voalar?"', () => {
    guardarDepoisDaConta('/perfil/sair');
    expect(temDepoisDaConta()).toBe(false);
    mem.set('bovair.depoisDaConta', JSON.stringify({ rota: '/perfil/sair', em: Date.now() }));
    expect(tomarDepoisDaConta()).toBeNull();
  });
  it('rota estranha não é seguida', () => {
    mem.set('bovair.depoisDaConta', JSON.stringify({ rota: 'https://fora.com', em: Date.now() }));
    expect(tomarDepoisDaConta()).toBeNull();
  });
});
