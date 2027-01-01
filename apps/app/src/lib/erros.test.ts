import { describe, expect, it } from 'vitest';
import { descrever, ehVersaoAntiga } from './erros';

describe('ehVersaoAntiga', () => {
  it('reconhece pedaço do app que sumiu (Chrome, Safari, Firefox)', () => {
    expect(ehVersaoAntiga(new Error('Failed to fetch dynamically imported module: https://x/assets/a.js'))).toBe(true);
    expect(ehVersaoAntiga(new TypeError('Importing a module script failed.'))).toBe(true);
    expect(ehVersaoAntiga(new Error('error loading dynamically imported module'))).toBe(true);
    expect(ehVersaoAntiga(new Error('x is undefined'))).toBe(false);
  });
});

describe('descrever', () => {
  it('objeto que não é Error diz o que foi (não "[object Object]")', () => {
    expect(descrever({ message: 'JWT expired', code: 'PGRST301', details: null })).toBe('Object{message=JWT expired code=PGRST301}');
    expect(descrever({ type: 'error', error: new Error('Failed to fetch') })).toBe('Object{type=error error=Failed to fetch}');
    expect(descrever('texto')).toBe('texto');
    expect(descrever(null)).toBe('null');
  });
});
