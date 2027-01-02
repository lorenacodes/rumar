import { describe, expect, it } from 'vitest';
import { gratisNosDias, detalheVigente, precoVigente, idVideoTiktok, mesAno, refeicoesTexto } from './lugares';
import { planejar, type Lugar, type Preferencias } from './planejador';

describe('D-195: dia grátis, detalhe e vídeo', () => {
  it('escreve os dias grátis em português, de segunda a domingo', () => {
    expect(gratisNosDias([3])).toBe('Grátis às quartas');
    expect(gratisNosDias([0, 2])).toBe('Grátis às terças e aos domingos');
    expect(gratisNosDias([])).toBeNull();
    expect(gratisNosDias(null)).toBeNull();
  });
  it('preço e detalhe não somem por idade', () => {
    expect(precoVigente({ preco_min_centavos: 2000, preco_em: '2026-10-01' })).toBe(true);
    // 02/01/2027 (fundadora): preço antigo não some; aparece com o mês em que foi visto.
    expect(precoVigente({ preco_min_centavos: 2000, preco_em: '2025-12-01' })).toBe(true);
    expect(detalheVigente({ preco_em: '2025-12-01' })).toBe(true);
    expect(precoVigente({ preco_min_centavos: null, preco_em: '2026-10-01' })).toBe(false);
    expect(mesAno('2026-10-03')).toBe('out/2026');
  });
  it('só aceita link de vídeo do TikTok', () => {
    expect(idVideoTiktok('https://www.tiktok.com/@a.b/video/7686478099197725972')).toBe('7686478099197725972');
    expect(idVideoTiktok('https://exemplo.com/video/123')).toBeNull();
  });
  it('o roteiro põe o lugar no dia em que a entrada é grátis', () => {
    const base = { descricao: '', categoria: 'cultura' as const, area: 'Centro', tags: ['museums_art'], slots: ['morning', 'afternoon'] as Lugar['slots'], energia: 1, caminhada: 'low' as const, custo: 1, local: false, lotado: false, lat: -12.97, lon: -38.51, destaque: true };
    const galeria: Lugar = { ...base, id: 'galeria', nome: 'Galeria', gratisDias: [3] } as Lugar;
    const prefs: Preferencias = { estilo: 'cultural', gostos: ['museus'], ritmo: 'balanced', evitar: [], orcamento: 'intermediario', gratuitos: false, periodo: 'ambos', local: false, deslocamento: 'ambos' };
    // 04/01/2027 é segunda; a viagem tem a quarta 06/01.
    const dias = planejar([galeria], prefs, { destino: 'x', dataIda: '2027-01-04', noites: 4 } as Parameters<typeof planejar>[2]);
    const dia = dias.find((d) => d.paradas.some((p) => p.lugar?.id === 'galeria'));
    expect(dia?.diaSemana).toMatch(/qua/i);
  });
  it('refeição vista no vídeo: lanche não vira almoço nem jantar', () => {
    expect(refeicoesTexto(['jantar', 'almoco'])).toBe('Almoço e jantar');
    expect(refeicoesTexto(['cafe', 'lanche'])).toBe('Café da manhã e lanche');
    const mk = (id: string, refeicoes?: Lugar['refeicoes']): Lugar => ({ id, nome: id, descricao: '', categoria: 'gastronomia', area: 'Centro', tags: ['food_drink'], slots: ['morning', 'afternoon', 'evening', 'night'], energia: 1, caminhada: 'low', custo: 1, local: false, lotado: false, lat: -12.97, lon: -38.51, refeicoes });
    const prefs: Preferencias = { estilo: 'gastronomico', gostos: ['comer'], ritmo: 'balanced', evitar: [], orcamento: 'economico', gratuitos: false, periodo: 'ambos', local: false, deslocamento: 'ambos', refeicoes: ['almoco', 'lanche', 'jantar'] };
    const dias = planejar([mk('pastel', ['lanche']), mk('restaurante')], prefs, { destino: 'x', dataIda: '2027-01-04', noites: 2 } as Parameters<typeof planejar>[2]);
    const papeis = dias.flatMap((d) => d.paradas).filter((p) => p.lugar?.id === 'pastel').map((p) => p.papel);
    expect(papeis.every((p) => p === 'lanche')).toBe(true);
  });
});
