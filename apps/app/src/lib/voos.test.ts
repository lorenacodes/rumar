import { describe, expect, it } from 'vitest';

import { detalheVoo, maisBarato, podeEscolherSozinho, sugerirMes, type Voo } from './voos';

const voo = (preco: number, ida = '2027-02-17', extra: Partial<Voo> = {}): Voo => ({ preco, ida, volta: '2027-02-24', escalas: 0, companhia: 'Azul', idaHora: null, voltaHora: null, vistoEm: null, link: 'x', ...extra });

describe('voos', () => {
  it('avisa o dia mais barato só quando economiza R$ 50 ou mais', () => {
    expect(maisBarato({ exato: voo(90000), opcoes: [voo(80000, '2027-02-15')], doMes: null })).toEqual({ voo: voo(80000, '2027-02-15'), economia: 10000 });
    expect(maisBarato({ exato: voo(90000), opcoes: [voo(87000, '2027-02-15')], doMes: null })).toBeNull();
    expect(maisBarato({ exato: null, opcoes: [voo(80000)], doMes: null })).toBeNull();
  });
  it('descreve paradas e companhia', () => {
    expect(detalheVoo(voo(1))).toBe('Azul · direto');
    expect(detalheVoo(voo(1, undefined, { escalas: 2, companhia: null }))).toBe('2 paradas');
    expect(detalheVoo(voo(1, undefined, { escalas: null, companhia: null }))).toBe('');
  });
});

describe('sugerirMes (D-112)', () => {
  const v = (ida: string, reais: number) => ({ preco: reais * 100, ida, volta: ida, idaHora: null, voltaHora: null, escalas: 0, companhia: null, vistoEm: null, link: 'x' });
  const meses = [
    { mes: '2027-01', voo: v('2027-01-10', 900) },
    { mes: '2027-02', voo: null },
    { mes: '2027-03', voo: v('2027-03-10', 600) },
    { mes: '2027-04', voo: v('2027-04-10', 700) },
  ];
  it('sugere o primeiro mês em que o dinheiro guardado até lá cobre passagem + resto + 10%', () => {
    // 1 pessoa, sem resto: jan custa 990 e terá 500 (0 meses); mar custa 660 e terá 500+2*100=700.
    const s = sugerirMes({ meses, hoje: '2026-12-25', guardado: 50000, mensal: 10000, pessoas: 1, outros: 0 })!;
    expect(s.voo?.ida).toBe('2027-03-10');
    expect(s.custo).toBe(66000);
    expect(s.barato.ida).toBe('2027-03-10');
    expect(s.mensalParaBarato).toBe(0);
  });
  it('conta todas as pessoas e o resto anotado', () => {
    const s = sugerirMes({ meses, hoje: '2026-12-25', guardado: 100000, mensal: 0, pessoas: 2, outros: 50000 })!;
    expect(s.voo).toBeNull(); // mar: (1200+500)*1,1 = 1870 > 1000
    expect(s.mensalParaBarato).toBe(43500); // falta 870 em 2 meses
  });
  it('já tem o dinheiro: o primeiro mês com voo', () => {
    expect(sugerirMes({ meses, hoje: '2026-12-25', guardado: 500000, mensal: 0, pessoas: 1, outros: 0 })!.voo?.ida).toBe('2027-01-10');
  });
  it('sem nenhum voo visto: nada', () => {
    expect(sugerirMes({ meses: [{ mes: '2027-01', voo: null }], hoje: '2026-12-25', guardado: 1, mensal: 1, pessoas: 1, outros: 0 })).toBeNull();
  });
});

describe('escolher a data sozinho (D-121)', () => {
  it('aceita o voo com as noites da viagem, ±1', () => {
    expect(podeEscolherSozinho({ ida: '2027-02-06', volta: '2027-02-11' }, 5)).toBe(true);
    expect(podeEscolherSozinho({ ida: '2027-02-06', volta: '2027-02-10' }, 5)).toBe(true);
  });
  it('não encurta a viagem: voo de 3 noites numa viagem de 5 fica para a pessoa decidir', () => {
    expect(podeEscolherSozinho({ ida: '2027-02-06', volta: '2027-02-09' }, 5)).toBe(false);
    expect(podeEscolherSozinho(null, 5)).toBe(false);
  });
});

describe('onde comprar', () => {
  it('Google Voos em português e reais, com cidades e datas', async () => {
    const { linkGoogleVoos } = await import('./voos');
    const l = linkGoogleVoos('AJU', 'REC', { ida: '2027-06-15', volta: '2027-06-22' });
    expect(l).toBe('https://www.google.com/travel/flights?q=Flights%20to%20REC%20from%20AJU%20on%202027-06-15%20through%202027-06-22&hl=pt-BR&gl=BR&curr=BRL');
  });
});
