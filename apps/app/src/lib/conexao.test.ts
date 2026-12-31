import { describe, expect, it } from 'vitest';

import { estadoServidor, falhaDoServidor, ouvirServidor, respostaDoServidor } from './conexao';

describe('conexao (31/12)', () => {
  it('5xx e falha de rede marcam fora; resposta normal volta ao ar; cancelamento não conta', () => {
    const vistos: string[] = [];
    const parar = ouvirServidor((e) => vistos.push(e));
    respostaDoServidor(200); expect(estadoServidor()).toBe('ok');
    respostaDoServidor(540); expect(estadoServidor()).toBe('fora');
    respostaDoServidor(404); expect(estadoServidor()).toBe('ok');
    falhaDoServidor(new DOMException('x', 'AbortError')); expect(estadoServidor()).toBe('ok');
    falhaDoServidor(new TypeError('Failed to fetch')); expect(estadoServidor()).toBe('fora');
    respostaDoServidor(200);
    parar();
    expect(vistos).toEqual(['fora', 'ok', 'fora', 'ok']);
  });
});
