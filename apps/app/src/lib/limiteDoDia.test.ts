import { describe, expect, it } from 'vitest';

import { limiteDoDia } from './limiteDoDia';

const base = { planoDiaADia: 60_000, gastoDiaADiaAntes: 0, gastoHoje: 0, dataIda: '2026-12-10', noites: 5 };

describe('limite do dia na viagem', () => {
  it('primeiro dia: planejado dividido pelos 6 dias', () => {
    const r = limiteDoDia({ ...base, hoje: '2026-12-10' })!;
    expect(r.diasRestantes).toBe(6);
    expect(r.limiteHoje).toBe(10_000);
    expect(r.restanteHoje).toBe(10_000);
  });
  it('gastou mais nos dias anteriores: o limite de hoje cai', () => {
    const r = limiteDoDia({ ...base, gastoDiaADiaAntes: 30_000, hoje: '2026-12-12' })!;
    expect(r.diasRestantes).toBe(4);
    expect(r.limiteHoje).toBe(7_500);
  });
  it('passou do limite hoje: restante negativo e amanhã fica menor', () => {
    const r = limiteDoDia({ ...base, gastoHoje: 15_000, hoje: '2026-12-10' })!;
    expect(r.restanteHoje).toBe(-5_000);
    expect(r.limiteAmanha).toBe(9_000);
  });
  it('último dia: sem limite de amanhã', () => {
    expect(limiteDoDia({ ...base, hoje: '2026-12-15' })!.limiteAmanha).toBeNull();
  });
  it('fora da viagem ou sem planejado: não mostra', () => {
    expect(limiteDoDia({ ...base, hoje: '2026-12-09' })).toBeNull();
    expect(limiteDoDia({ ...base, hoje: '2026-12-16' })).toBeNull();
    expect(limiteDoDia({ ...base, planoDiaADia: 0, hoje: '2026-12-10' })).toBeNull();
  });
  it('estourou o planejado inteiro: limite zero, nunca negativo', () => {
    expect(limiteDoDia({ ...base, gastoDiaADiaAntes: 70_000, hoje: '2026-12-12' })!.limiteHoje).toBe(0);
  });
});
