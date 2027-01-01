import { describe, expect, it } from 'vitest';
import { abertoEm, abreNoPeriodo, deTextoEmPortugues, faixasDoDia, encaixeNaViagem, fechadoDeVez, proximaAbertura, situacaoNaVisita } from './horario';
import { feriadoNacionalBR, feriadosDoDestino, pascoa } from './feriados';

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
    expect(abertoEm('Jan-Mar Mo-Fr 10:00-12:00', 1, '10:00')).toBeNull(); // regra por data, sem a data
    expect(abertoEm('sunrise-sunset', 1, '10:00')).toBeNull();
    expect(abertoEm('Mo-Fr 10:00+', 1, '10:00')).toBeNull();
  });
  it('regras por data (com a data da visita)', () => {
    const h = 'Mo-Th 05:00-24:00; Fr 05:00-02:00; Sa 05:00-24:00; Su 00:00-24:00; Jun 23 05:00-24:00; Dec 24 05:00-23:00';
    expect(abertoEm(h, 4, '23:30', 30, { data: '2027-12-23' })).toBe(true); // quinta comum
    expect(abertoEm(h, 5, '23:30', 30, { data: '2027-12-24' })).toBe(false); // véspera de Natal fecha às 23h
    expect(abertoEm('Jan-Mar Mo-Fr 10:00-12:00', 1, '10:00', 60, { data: '2027-02-01' })).toBe(true);
    expect(abertoEm('Jan-Mar Mo-Fr 10:00-12:00', 1, '10:00', 60, { data: '2027-05-03' })).toBe(false);
    expect(abertoEm('Mo-Su 09:00-18:00; Dec 24-Jan 02 off', 2, '10:00', 60, { data: '2027-12-28' })).toBe(false);
    expect(abertoEm('Mo-Su 09:00-18:00; Dec 24-Jan 02 off', 2, '10:00', 60, { data: '2027-11-30' })).toBe(true);
  });
  it('vírgula separando regras', () => {
    expect(faixasDoDia('Mo-Fr 08:00-18:00, Sa 08:00-12:00', 6)).toEqual([[480, 720]]);
    expect(faixasDoDia('Su,PH 11:30-23:00', 0)).toEqual([[690, 1380]]);
  });
});

describe('situacaoNaVisita', () => {
  const br = { ehFeriado: feriadosDoDestino('br-2611606') };
  it('aberto durante toda a visita', () => {
    expect(situacaoNaVisita('Tu-Su 10:00-18:00', 2, 14 * 60, 90, { data: '2027-06-15', ...br }).estado).toBe('aberto');
  });
  it('fechado no horário planejado (o caso do teatro às 23h40)', () => {
    expect(situacaoNaVisita('Tu-Su 10:00-18:00', 2, 23 * 60 + 40, 60, { data: '2027-06-15', ...br }).estado).toBe('fechado');
  });
  it('fecha no meio da visita', () => {
    const s = situacaoNaVisita('Tu-Su 10:00-18:00', 2, 17 * 60, 90, { data: '2027-06-15', ...br });
    expect(s).toMatchObject({ estado: 'fecha_antes', fecha: 18 * 60 });
  });
  it('fecha para o almoço e reabre', () => {
    const h = 'Mo-Fr 09:00-12:00,14:00-18:00';
    expect(situacaoNaVisita(h, 1, 12 * 60 + 30, 60, { data: '2027-06-14' })).toMatchObject({ estado: 'fechado', abre: 14 * 60 });
    expect(situacaoNaVisita(h, 1, 14 * 60, 90, { data: '2027-06-14' }).estado).toBe('aberto');
    expect(situacaoNaVisita(h, 1, 11 * 60 + 20, 75, { data: '2027-06-14' })).toMatchObject({ estado: 'fecha_antes', fecha: 12 * 60 });
  });
  it('visita que atravessa a meia-noite', () => {
    // Bar de sexta até 2h: 23h30 + 2h = 1h30 de sábado, cabe.
    expect(situacaoNaVisita('Fr-Sa 18:00-02:00', 5, 23 * 60 + 30, 120, { data: '2027-06-18' }).estado).toBe('aberto');
    // Fecha à meia-noite de sexta e reabre sábado 00:00 (faixas coladas contam como uma só).
    expect(situacaoNaVisita('Fr 18:00-24:00; Sa 00:00-03:00', 5, 23 * 60, 120, { data: '2027-06-18' }).estado).toBe('aberto');
    // Começa depois da meia-noite: usa o sábado.
    expect(situacaoNaVisita('Fr 18:00-23:00; Sa 00:00-02:00', 5, 24 * 60 + 30, 60, { data: '2027-06-18' }).estado).toBe('aberto');
    expect(situacaoNaVisita('Mo-Su 10:00-22:00', 5, 24 * 60 + 30, 60, { data: '2027-06-18' }).estado).toBe('fechado');
  });
  it('horário desconhecido: não confirmado (nunca "aberto")', () => {
    expect(situacaoNaVisita(null, 5, 23 * 60 + 40, 60, { data: '2027-06-18' }).estado).toBe('sem_dado');
    expect(situacaoNaVisita('sunrise-sunset', 5, 10 * 60, 60, { data: '2027-06-18' }).estado).toBe('sem_dado');
  });
  it('feriado', () => {
    // 15/11/2027 (Proclamação da República, segunda): "PH off" fecha; sem regra de feriado, avisa para confirmar.
    expect(situacaoNaVisita('Mo-Fr 09:00-18:00; PH off', 1, 10 * 60, 60, { data: '2027-11-15', ...br }).estado).toBe('fechado');
    expect(situacaoNaVisita('Mo-Fr 09:00-18:00; PH off', 1, 10 * 60, 60, { data: '2027-11-22', ...br }).estado).toBe('aberto');
    expect(situacaoNaVisita('Mo-Fr 09:00-18:00', 1, 10 * 60, 60, { data: '2027-11-15', ...br })).toMatchObject({ estado: 'aberto', feriadoSemRegra: true });
    expect(situacaoNaVisita('Mo-Fr 09:00-18:00; PH 10:00-14:00', 1, 15 * 60, 60, { data: '2027-11-15', ...br }).estado).toBe('fechado');
    // Fora do Brasil: sem calendário de feriados.
    expect(situacaoNaVisita('Mo-Fr 09:00-18:00; PH off', 1, 10 * 60, 60, { data: '2027-11-15', ehFeriado: feriadosDoDestino('fr-paris') }).estado).toBe('aberto');
  });
});

describe('feriados nacionais', () => {
  it('Páscoa e Sexta-feira da Paixão', () => {
    expect(pascoa(2027)).toBe('2027-03-28');
    expect(pascoa(2026)).toBe('2026-04-05');
    expect(feriadoNacionalBR('2027-03-26')).toBe(true);
    expect(feriadoNacionalBR('2027-11-20')).toBe(true);
    expect(feriadoNacionalBR('2027-06-18')).toBe(false);
  });
});

// 01/01/2027: 75 horários da curadoria estão em português. Só traduz o que dá para ler inteiro; o resto fica "não sabemos".
describe('horário escrito em português', () => {
  it('traduz os formatos comuns', () => {
    expect(deTextoEmPortugues('Diariamente: 11h–0h30')).toBe('Mo-Su 11:00-00:30');
    expect(deTextoEmPortugues('Terça a Sábado: 11h30–23h; Domingo: 11h30–17h')).toBe('Tu-Sa 11:30-23:00; Su 11:30-17:00');
    expect(deTextoEmPortugues('Qui a Sab, de 11h às 23h Dom, das 11h às 20h30')).toBe('Th-Sa 11:00-23:00; Su 11:00-20:30');
    expect(deTextoEmPortugues('De terça a sábado, das 10h às 17h, domingos e feriados, das 8h às 12h.')).toBe('Tu-Sa 10:00-17:00; Su,PH 08:00-12:00');
    expect(deTextoEmPortugues('segunda-feira Fechado terça-feira 10:00-17:00 quarta-feira 10:00-17:00 quinta-feira 10:00-17:00 sexta-feira 10:00-17:00 sábado 13:00-17:00 domingo 09:00-13:00'))
      .toBe('Mo off; Tu 10:00-17:00; We 10:00-17:00; Th 10:00-17:00; Fr 10:00-17:00; Sa 13:00-17:00; Su 09:00-13:00');
    expect(deTextoEmPortugues('Segunda a Sábado (11:00 às 23:00) / Domingo (11:00 às 22:30)')).toBe('Mo-Sa 11:00-23:00; Su 11:00-22:30');
    expect(deTextoEmPortugues('terça a Domingo 17 horas ás 22 horas')).toBe('Tu-Su 17:00-22:00');
  });
  it('não chuta quando falta informação', () => {
    expect(deTextoEmPortugues('Quarta e Quinta - 21h / Sexta e Sábado - 22h / Domingo - 18h')).toBeNull(); // só a hora de abrir
    expect(deTextoEmPortugues('Terça a Sabado - A partir das 18:00')).toBeNull();
    expect(deTextoEmPortugues('Diariamente: 11h–Último cliente')).toBeNull();
    expect(deTextoEmPortugues('Segunda a sábado 20:00-23-00')).toBeNull(); // erro de digitação
  });
  it('vale no roteiro: Beco da Sereia às 19h30 de uma segunda está fechado', () => {
    // 2027-05-17 é segunda: "Qui a Sab ... Dom" não abre na segunda.
    expect(situacaoNaVisita('Qui a Sab, de 11h às 23h Dom, das 11h às 20h30', 1, 19 * 60 + 30, 90, { data: '2027-05-17' }).estado).toBe('fechado');
    expect(situacaoNaVisita('Qui a Sab, de 11h às 23h Dom, das 11h às 20h30', 4, 19 * 60 + 30, 90, { data: '2027-05-13' }).estado).toBe('aberto');
  });
});

describe('fechado de vez', () => {
  it('"closed", "off" e "fechado permanentemente" contam como fechado', () => {
    for (const h of ['closed', 'off', 'off; PH off', 'fechado permanentemente', 'Permanentemente Fechado', 'fechado para reforma', 'Cerrado permanentemente']) {
      expect(fechadoDeVez(h)).toBe(true);
      expect(situacaoNaVisita(h, 2, 14 * 60, 60).estado).toBe('fechado');
    }
    expect(fechadoDeVez('Mo-Fr 09:00-18:00; PH off')).toBe(false);
  });
});

describe('abre no período escolhido', () => {
  it('museu das 9h às 18h: tarde sim, noite não', () => {
    expect(abreNoPeriodo('Tu-Su 09:00-18:00', 3, 'afternoon')).toBe(true);
    expect(abreNoPeriodo('Tu-Su 09:00-18:00', 3, 'night')).toBe(false);
    expect(abreNoPeriodo('Tu-Su 09:00-18:00', 1, 'afternoon')).toBe(false); // segunda fechado
  });
  it('abre no meio do período conta (bar das 19h)', () => {
    expect(abreNoPeriodo('Mo-Su 19:00-02:00', 3, 'evening')).toBe(true);
  });
  it('sem horário: não sabemos', () => {
    expect(abreNoPeriodo(null, 3, 'night')).toBeNull();
    expect(abreNoPeriodo('sunrise-sunset', 3, 'night')).toBeNull();
  });
});

describe('próxima abertura', () => {
  it('teatro só de domingo: numa sexta 23h40, abre em 2 dias às 14h', () => {
    expect(proximaAbertura('Su 14:00-17:00', 5, 23 * 60 + 40)).toEqual({ dias: 2, abre: 14 * 60 });
  });
  it('no mesmo dia, mais tarde', () => {
    expect(proximaAbertura('Mo-Su 18:00-23:00', 2, 10 * 60)).toEqual({ dias: 0, abre: 18 * 60 });
  });
  it('sem horário: null', () => { expect(proximaAbertura(null, 2)).toBeNull(); });
});

describe('encaixe na viagem (D-187)', () => {
  const nada = () => false;
  // Viagem a Recife: sexta 18/06/2027, 4 noites (sex, sáb, dom, seg, ter).
  it('teatro só de domingo: vai para o dia 3 à tarde, às 14h', () => {
    expect(encaixeNaViagem('Su 14:00-17:00', '2027-06-18', 4, nada, { dia: 1, periodo: 'afternoon' })).toMatchObject({ dia: 3, periodo: 'afternoon', abre: 14 * 60 });
  });
  it('abre no dia preferido: fica nele', () => {
    expect(encaixeNaViagem('Mo-Su 09:00-18:00', '2027-06-18', 4, nada, { dia: 2, periodo: 'afternoon' })).toMatchObject({ dia: 2, periodo: 'afternoon', abre: 14 * 60 });
  });
  it('bar que abre às 19h: vai para o fim de tarde, às 19h', () => {
    expect(encaixeNaViagem('Mo-Su 19:00-02:00', '2027-06-18', 4, nada, { dia: 1, periodo: 'afternoon' })).toMatchObject({ dia: 1, periodo: 'evening', abre: 19 * 60 });
  });
  it('não abre em nenhum dia da viagem: nenhum', () => {
    expect(encaixeNaViagem('We 10:00-16:00', '2027-06-18', 4, nada)).toBe('nenhum'); // sex a ter, sem quarta
  });
  it('sem horário ou ilegível: null (nunca vira fechado)', () => {
    expect(encaixeNaViagem(null, '2027-06-18', 4, nada)).toBeNull();
    expect(encaixeNaViagem('sunrise-sunset', '2027-06-18', 4, nada)).toBeNull();
  });
  it('feriado com "PH off" conta', () => {
    // 15/11/2027 (segunda) é feriado; viagem só nesse dia.
    expect(encaixeNaViagem('Mo-Su 09:00-18:00; PH off', '2027-11-15', 0, (d) => d === '2027-11-15')).toBe('nenhum');
  });
});
