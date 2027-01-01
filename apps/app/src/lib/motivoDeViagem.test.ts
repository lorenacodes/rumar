import { describe, expect, it } from 'vitest';
import { motivoDeViagem } from './motivoDeViagem';

describe('motivoDeViagem (01/01/2027)', () => {
  it('passa o que responde "por que eu viajaria"', () => {
    for (const t of ['Considerado o maior arquipélago fluvial do mundo.', 'Considerado um dos mais belos teatros do mundo.', 'É patrimônio Mundial pela UNESCO.',
      'É o maior cartão-postal da cidade do Rio de Janeiro e um dos mais famosos do Brasil.', 'Considerada a caminhada mais bonita do Brasil.',
      'É uma das dez maiores bibliotecas nacionais do mundo e a maior da América Latina.', 'Considerado um dos mercados públicos mais antigos do País.']) expect(motivoDeViagem(t), t).toBe(true);
  });
  it('recusa local, cortado, com negação ou sem sentido para viagem', () => {
    for (const t of ['É a maior e principal área verde do bairro Capão da Imbuia.', 'É a mais antiga instituição científica do Brasil que.',
      'É um dos estádios mais modernos do Brasil, não foi relacionado como sede da Copa do Mundo FIFA de 2014.', 'É o maior selo de sustentabilidade da organização.',
      'É o mais alto do parque, elevando-se 1 022 metros acima do nível do mar.', 'É o mais alto do Nordeste brasileiro, está a muitos quilômetros do Parque.',
      'É o maior, mais caro e mais pesado caça na história da aviação a ser motorizado por um único motor de combustão interna.', null, '']) expect(motivoDeViagem(t), String(t)).toBe(false);
  });
  it('recusa o que ninguém viaja para ver, mesmo com motivo forte', () => {
    expect(motivoDeViagem('É um dos mais famosos cartões postais da cidade.', 'Ponte Estaiada')).toBe(false);
    expect(motivoDeViagem('É o maior prédio da cidade de São Paulo e um dos maiores do Brasil.', 'Edifício Itália')).toBe(false);
    expect(motivoDeViagem('É um dos estádios mais modernos do Brasil.', 'Arena do Grêmio')).toBe(false);
    expect(motivoDeViagem('Considerado um dos mais belos teatros do mundo.', 'Teatro Amazonas')).toBe(true);
    expect(motivoDeViagem('Considerado o maior arquipélago fluvial do mundo.', 'Parque Nacional de Anavilhanas')).toBe(true);
  });
});
