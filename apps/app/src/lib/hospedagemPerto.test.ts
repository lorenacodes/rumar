import { describe, expect, it, vi } from 'vitest';
vi.mock('./supabase', () => ({ supabase: {} }));
import { maisPerto, textoKm } from './hospedagemPerto';

const centro = { lat: -12.97, lon: -38.51 };
const h = (nome: string, lat: number, tipo: string | null = 'hotel') => ({ nome, lat, lon: -38.51, tipo });

describe('hospedagens perto do roteiro', () => {
  it('ordena pela distância e corta em n', () => {
    const r = maisPerto([h('Longe', -12.99), h('Perto', -12.971), h('Meio', -12.98)], centro, 2);
    expect(r.map((x) => x.nome)).toEqual(['Perto', 'Meio']);
    expect(r[0]!.km).toBeLessThan(r[1]!.km);
  });
  it('tira motel e camping, e nome repetido', () => {
    const r = maisPerto([h('Motel X', -12.9701, 'motel'), h('Camping', -12.9702, 'camp_site'), h('Pousada Sol', -12.972, 'guest_house'), h('pousada sol ', -12.973, 'guest_house')], centro, 6);
    expect(r.map((x) => x.nome)).toEqual(['Pousada Sol']);
  });
  it('lista vazia não quebra', () => {
    expect(maisPerto([], centro, 6)).toEqual([]);
  });
  it('distância curta e legível', () => {
    expect(textoKm(0.012)).toBe('50 m');
    expect(textoKm(0.62)).toBe('600 m');
    expect(textoKm(1.24)).toBe('1,2 km');
  });
});
