import { describe, expect, it } from 'vitest';
import { agendaDoDia, porDoSol } from './agenda';
import type { Lugar } from './planejador';

const L = (categoria: Lugar['categoria'], extra: Partial<Lugar> = {}) => ({ id: 'x', nome: 'x', categoria, tags: [], slots: [], ...extra }) as unknown as Lugar;

describe('agendaDoDia', () => {
  it('encadeia: visita + deslocamento, sem duas paradas na mesma hora', () => {
    const a = agendaDoDia([{ l: L('passeios'), periodo: 'afternoon' }, { l: L('cultura'), periodo: 'afternoon' }], [12], 3);
    expect(a[0]!.inicio).toBe(14 * 60);
    expect(a[1]!.inicio).toBe(14 * 60 + 60 + 10); // 60 de visita + 12 de caminho, arredondado
  });
  it('espera abrir e avisa quando fecha antes', () => {
    const a = agendaDoDia([{ l: L('cultura', { horario: 'Tu-Su 10:00-17:00' }), periodo: 'morning' }], [], 3);
    expect(a[0]!.inicio).toBe(10 * 60);
    expect(a[0]!.esperaAbrir).toBe(true);
    const b = agendaDoDia([{ l: L('cultura', { horario: 'Tu-Su 10:00-17:00' }), periodo: 'afternoon', hora: '16:50' }], [], 3);
    expect(b[0]!.fechaAntes).toBe(true);
  });
  it('almoço não antes do meio-dia', () => {
    const a = agendaDoDia([{ l: L('passeios'), periodo: 'morning' }, { l: L('gastronomia'), periodo: 'afternoon' }], [5], 2);
    expect(a[1]!.inicio).toBeGreaterThanOrEqual(12 * 60);
  });
});

describe('porDoSol', () => {
  it('Salvador em junho: perto das 17h20', () => {
    const m = porDoSol(-12.97, -38.51, '2027-06-10', -3)!;
    expect(m).toBeGreaterThan(17 * 60 + 5);
    expect(m).toBeLessThan(17 * 60 + 35);
  });
});
