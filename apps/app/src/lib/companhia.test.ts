import { describe, expect, it } from 'vitest';
import { pelaCompanhia } from './viagens';
import type { Preferencias } from './planejador';

const base: Preferencias = { estilo: 'equilibrado', gostos: ['noite', 'museus'], ritmo: 'intense', evitar: [], orcamento: 'intermediario', gratuitos: true, periodo: 'dia', local: true, deslocamento: 'ambos' };

describe('pelaCompanhia', () => {
  it('família tira a noite, evita festas e acalma o ritmo', () => {
    const p = pelaCompanhia(base, 'familia');
    expect(p.gostos).not.toContain('noite');
    expect(p.gostos).toContain('parques');
    expect(p.evitar).toContain('festas');
    expect(p.ritmo).toBe('balanced');
  });
  it('amigos põe a noite e o período inteiro', () => {
    const p = pelaCompanhia({ ...base, gostos: [] }, 'amigos');
    expect(p.gostos).toContain('noite');
    expect(p.periodo).toBe('ambos');
  });
  it('sem resposta não muda nada', () => { expect(pelaCompanhia(base, null)).toBe(base); });
});
