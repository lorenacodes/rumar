import { describe, expect, it } from 'vitest';

import { LUGARES } from './catalogo';
import { afinidade, distanciaKm, filtrar, planejar, type Lugar, type Preferencias } from './planejador';

const base: Preferencias = {
  estilo: 'equilibrado', gostos: [], ritmo: 'balanced', evitar: [], orcamento: 'intermediario',
  gratuitos: false, periodo: 'ambos', local: false, deslocamento: 'ambos',
};
const viagem = { destino: 'Paris', dataIda: '2027-07-12', noites: 4 };

describe('planejador', () => {
  it('evitar festas tira bares e vida noturna', () => {
    const r = filtrar(LUGARES, { ...base, evitar: ['festas'] });
    expect(r.some((l) => l.categoria === 'bares')).toBe(false);
  });

  it('orçamento econômico tira lugares caros', () => {
    expect(filtrar(LUGARES, { ...base, orcamento: 'economico' }).some((l) => l.custo >= 3)).toBe(false);
  });

  it('o estilo muda o que aparece primeiro no roteiro', () => {
    const cultural = planejar(LUGARES, { ...base, estilo: 'cultural', gostos: ['museus'] }, viagem);
    const gastro = planejar(LUGARES, { ...base, estilo: 'gastronomico', gostos: ['comer', 'cafes'] }, viagem);
    const cats = (d: ReturnType<typeof planejar>) => d.flatMap((x) => x.paradas).map((p) => p.lugar?.categoria);
    expect(cats(cultural).filter((c) => c === 'cultura').length).toBeGreaterThan(cats(gastro).filter((c) => c === 'cultura').length);
    expect(cats(gastro).filter((c) => c === 'gastronomia' || c === 'cafes').length).toBeGreaterThan(cats(cultural).filter((c) => c === 'gastronomia' || c === 'cafes').length);
  });

  it('ritmo muda quantos passeios cabem no dia; refeições sempre entram', () => {
    const passeios = (r: Preferencias['ritmo']) => planejar(LUGARES, { ...base, ritmo: r }, viagem).filter((x) => x.tipo === 'cheio')[0]!.paradas.filter((p) => p.papel === 'passeio').length;
    expect(passeios('calm')).toBeLessThanOrEqual(2);
    expect(passeios('balanced')).toBeGreaterThan(passeios('calm'));
    const dia = planejar(LUGARES, base, viagem)[1]!;
    expect(dia.paradas.some((p) => p.papel === 'almoco' && p.lugar?.categoria === 'gastronomia')).toBe(true);
    expect(dia.paradas.some((p) => p.papel === 'jantar' && p.lugar?.categoria === 'gastronomia')).toBe(true);
    expect(dia.paradas.map((p) => p.hora)).toEqual([...dia.paradas.map((p) => p.hora)].sort());
  });

  it('quem evita cultura não recebe museu; quem quer praia vê praia primeiro', () => {
    const dias = planejar(LUGARES, { ...base, evitar: ['cultura'] }, viagem);
    expect(dias.flatMap((d) => d.paradas).some((p) => p.lugar?.categoria === 'cultura')).toBe(false);
    const mk = (id: string, categoria: Lugar['categoria'], tags: string[], fama = 0): Lugar => ({ id, nome: id, descricao: '', categoria, area: '', tags, slots: ['morning', 'afternoon'], energia: 1, caminhada: 'low', custo: 1, local: false, lotado: false, fama });
    const museu = mk('museu', 'cultura', ['museums_art'], 40);
    const praia = mk('praia', 'natureza', ['nature_outdoors', 'beach']);
    const prefs = { ...base, estilo: 'praia' as const };
    expect(afinidade(praia, prefs).pontos).toBeGreaterThan(afinidade(museu, prefs).pontos);
  });

  it('dia de chegada não tem manhã e o de partida só tem manhã', () => {
    const dias = planejar(LUGARES, base, viagem);
    expect(dias[0]!.paradas.some((p) => p.periodo === 'morning')).toBe(false);
    expect(dias.at(-1)!.paradas.every((p) => p.periodo === 'morning')).toBe(true);
    expect(dias[0]!.paradas.some((p) => p.papel === 'jantar')).toBe(true);
    expect(dias).toHaveLength(5);
  });

  it('segue a hora de chegada e de saída', () => {
    const dias = planejar(LUGARES, base, { ...viagem, chegada: '08:00', saida: '18:00' });
    expect(dias[0]!.paradas.some((p) => p.periodo === 'morning')).toBe(true);
    expect(dias.at(-1)!.paradas.length).toBeGreaterThan(1);
    expect(dias.at(-1)!.paradas.every((p) => p.hora <= '14:00')).toBe(true);
    const tarde = planejar(LUGARES, base, { ...viagem, chegada: '19:00', saida: '07:00' });
    expect(tarde[0]!.paradas.every((p) => p.hora >= '20:00')).toBe(true);
    expect(tarde.at(-1)!.paradas).toHaveLength(0);
  });

  it('data e dia da semana corretos', () => {
    const dias = planejar(LUGARES, base, viagem);
    expect(dias[0]!.data).toBe('12/07');
    expect(dias[0]!.diaSemana).toBe('segunda-feira');
    expect(dias[2]!.diaSemana).toBe('quarta-feira');
  });

  it('nenhum lugar se repete e todo lugar tem motivo', () => {
    const paradas = planejar(LUGARES, { ...base, ritmo: 'intense' }, viagem).flatMap((d) => d.paradas).filter((p) => p.lugar);
    const ids = paradas.map((p) => p.lugar!.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of paradas) expect(p.motivo).toMatch(/^Escolhemos/);
  });

  it('prefere menos turístico quando a pessoa pede', () => {
    const l = LUGARES.find((x) => x.local && !x.lotado)!;
    expect(afinidade(l, { ...base, local: true }).pontos).toBeGreaterThan(afinidade(l, base).pontos);
  });

  it('distância por coordenadas', () => {
    // Torre Eiffel → Louvre: cerca de 3,4 km em linha reta.
    expect(distanciaKm({ lat: 48.8584, lon: 2.2945 }, { lat: 48.8606, lon: 2.3376 })).toBeCloseTo(3.2, 0);
  });
});

describe('variedade no roteiro (cidades da base)', () => {
  it('não enche o dia de uma categoria só quando há outras opções', () => {
    const mk = (id: string, categoria: Lugar['categoria'], slots: Lugar['slots'], lat: number): Lugar => ({ id, nome: id, descricao: '', categoria, area: '', tags: categoria === 'cultura' ? ['museums_art'] : ['food_drink'], slots, energia: 1, caminhada: 'low', custo: 1, local: false, lotado: false, lat, lon: -38.5 });
    const cat: Lugar[] = [
      ...Array.from({ length: 8 }, (_, i) => mk(`museu-${i}`, 'cultura', ['morning', 'afternoon', 'evening'], -12.97 + i * 0.001)),
      mk('restaurante', 'gastronomia', ['afternoon', 'evening'], -12.972),
      mk('praia', 'natureza', ['morning', 'afternoon'], -12.973),
    ];
    const dias = planejar(cat, { ...base, estilo: 'cultural', gostos: ['museus', 'comer', 'parques'] }, { destino: 'Salvador', dataIda: '2027-07-12', noites: 2 });
    const dia2 = dias[1]!.paradas.map((p) => p.lugar?.categoria);
    expect(new Set(dia2).size).toBeGreaterThan(1);
  });
});

describe('dias por região (D-121)', () => {
  const prefs = { ...base, ritmo: 'balanced' as const };
  const longa = { destino: 'Paris', dataIda: '2027-07-12', noites: 5 };
  const passeiosDoDia = (d: ReturnType<typeof planejar>[number]) => d.paradas.map((x) => x.lugar).filter((l): l is Lugar & { lat: number; lon: number } => typeof l?.lat === 'number' && l.categoria !== 'gastronomia' && l.categoria !== 'bares');
  const media = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

  it('os passeios de um dia ficam mais perto entre si do que de outros dias', () => {
    const dias = planejar(LUGARES, prefs, longa).filter((d) => d.tipo === 'cheio').map(passeiosDoDia).filter((x) => x.length >= 2);
    const dentro: number[] = []; const fora: number[] = [];
    dias.forEach((a, i) => dias.forEach((b, j) => { for (const x of a) for (const y of b) if (x !== y) (i === j ? dentro : fora).push(distanciaKm(x, y)); }));
    expect(media(dentro)).toBeLessThan(media(fora));
  });

  it('clube de sócios não entra', () => {
    const clube = { ...LUGARES[0]!, id: 'clube', nome: 'Cabanga Iate Clube' };
    expect(filtrar([clube], base)).toHaveLength(0);
  });

  it('café e doceria só no lanche da tarde', () => {
    const cafes = planejar(LUGARES, { ...base, gostos: ['cafes'] }, longa).flatMap((d) => d.paradas).filter((x) => x.lugar?.categoria === 'cafes');
    expect(cafes.every((x) => x.hora === '16:30')).toBe(true);
  });
});

describe('refeições que a pessoa faz fora (D-121)', () => {
  const v = { destino: 'Paris', dataIda: '2027-07-12', noites: 3 };
  const papeis = (p: Preferencias) => planejar(LUGARES, p, v).filter((d) => d.tipo === 'cheio').flatMap((d) => d.paradas.map((x) => x.papel));
  it('sem almoço fora, o dia não tem almoço', () => {
    expect(papeis({ ...base, refeicoes: ['jantar'] })).not.toContain('almoco');
  });
  it('com lanche da tarde, entra um lanche', () => {
    expect(papeis({ ...base, refeicoes: ['almoco', 'lanche', 'jantar'] })).toContain('lanche');
  });
  it('sem resposta, segue almoço e jantar', () => {
    const r = papeis(base);
    expect(r).toContain('almoco'); expect(r).toContain('jantar'); expect(r).not.toContain('lanche');
  });
});
