import { describe, expect, it } from 'vitest';
import { abertoEm } from './horario';

describe('abertoEm', () => {
  it('lê dias e faixas do OSM', () => {
    expect(abertoEm('Tu-Su 10:00-18:00; Mo off', 1, '11:00')).toBe(false); // segunda
    expect(abertoEm('Tu-Su 10:00-18:00; Mo off', 2, '11:00')).toBe(true);
    expect(abertoEm('Tu-Su 10:00-18:00', 2, '17:50')).toBe(false); // fecha em 10 min
    expect(abertoEm('Mo-Th 11:30-15:30,17:30-23:00; Fr-Sa 11:30-23:30; Su,PH 11:30-23:00', 3, '16:00')).toBe(false);
    expect(abertoEm('Mo-Th 11:30-15:30,17:30-23:00; Fr-Sa 11:30-23:30; Su,PH 11:30-23:00', 0, '20:00')).toBe(true);
    expect(abertoEm('Mo-Sa 10:00-04:00; Su 12:00-04:00', 6, '23:30')).toBe(true);
    expect(abertoEm('24/7', 4, '03:00')).toBe(true);
    expect(abertoEm('Tu-Su 18:00-23:00', 1, '19:00')).toBe(false); // dia não citado: fechado
  });
  it('sem dado ou formato estranho: não sabe', () => {
    expect(abertoEm(null, 1, '10:00')).toBeNull();
    expect(abertoEm('Jan-Mar Mo-Fr 10:00-12:00', 1, '10:00')).toBeNull();
    expect(abertoEm('sunrise-sunset', 1, '10:00')).toBeNull();
  });
});
