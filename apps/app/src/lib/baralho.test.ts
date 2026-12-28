import { describe, expect, it } from 'vitest';
import { MAX_POR_DIA, melhorDia, ordenarBaralho, periodoDo } from './baralho';
import type { Lugar } from './planejador';

// Pontos de uma cidade qualquer: 0,01 grau ≈ 1,1 km.
const P = (lat: number, lon: number, dia: number) => ({ lat, lon, dia });

describe('melhor dia para um lugar novo', () => {
  it('vai para o dia em que as paradas ficam mais perto', () => {
    const paradas = [P(0, 0, 2), P(0.001, 0, 2), P(0.05, 0.05, 3), P(0.051, 0.05, 3)];
    const e = melhorDia({ lat: 0.0505, lon: 0.0502 }, paradas, 4);
    expect(e.dia).toBe(3);
    expect(e.perto === 2 || e.perto === 3).toBe(true);
    expect(e.km).toBeLessThan(0.2);
  });
  it('dia cheio não recebe mais', () => {
    const cheio = Array.from({ length: MAX_POR_DIA }, () => P(0, 0, 2));
    const e = melhorDia({ lat: 0, lon: 0 }, [...cheio, P(0.03, 0, 3)], 4);
    expect(e.dia).not.toBe(2);
  });
  it('sem coordenada, vai para o dia mais leve (fora chegada e volta)', () => {
    const paradas = [P(0, 0, 2), P(0, 0, 2), P(0, 0, 3)];
    expect(melhorDia({}, paradas, 4).dia).toBe(3);
  });
  it('viagem de um dia: sempre o dia 1', () => {
    expect(melhorDia({ lat: 1, lon: 1 }, [], 1)).toEqual({ dia: 1, perto: null, km: null });
  });
});

describe('período', () => {
  it('pega o primeiro horário que o lugar aceita', () => {
    expect(periodoDo({ slots: ['evening', 'morning'] })).toBe('morning');
    expect(periodoDo({ slots: [] })).toBe('afternoon');
  });
});

describe('ordem do baralho', () => {
  const L = (id: string, categoria: Lugar['categoria'], fama = 0, menor = false) => ({ id, nome: id, categoria, fama, menor, slots: ['afternoon'], tags: [] }) as unknown as Lugar;
  const lugares = [L('r1', 'gastronomia', 1), L('r2', 'gastronomia', 2), L('r3', 'gastronomia', 3), L('m1', 'cultura', 0), L('semfoto', 'cultura', 99), L('estatua', 'cultura', 50, true), L('ja', 'natureza', 99)];
  const extra = (id: string) => ({ foto: id !== 'semfoto', selo: id === 'r1' ? 'Premiado' : null, popularidade: null });
  const ordem = ordenarBaralho(lugares, new Set(['ja']), extra, () => 0).map((l) => l.id);
  it('sem foto, ponto menor e o que já está no roteiro ficam de fora', () => {
    expect(ordem).not.toContain('semfoto');
    expect(ordem).not.toContain('estatua');
    expect(ordem).not.toContain('ja');
  });
  it('premiado vem primeiro e as categorias se alternam', () => {
    expect(ordem[0]).toBe('r1');
    expect(ordem[1]).toBe('m1');
    expect(ordem).toHaveLength(4);
  });
  it('restaurante e bar sem foto entram só se a curadoria escolheu', () => {
    const base = { slots: ['night'], custo: 0 } as unknown as Lugar;
    const bar = { ...base, id: 'bar', nome: 'Bar', categoria: 'bares' } as Lugar;
    const rest = { ...base, id: 'rest', nome: 'Rest', categoria: 'gastronomia' } as Lugar;
    const museu = { ...base, id: 'museu', nome: 'Museu', categoria: 'cultura' } as Lugar;
    const r = ordenarBaralho([bar, rest, museu], new Set(), (id) => ({ foto: false, curado: id !== 'rest' }), () => 0);
    expect(r.map((l) => l.id)).toEqual(['bar']);
  });
});
