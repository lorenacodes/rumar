import { describe, expect, it } from 'vitest';

import { cidadesComSuaCara, type DestinoCurado } from './cidadesComSuaCara';

const L: DestinoCurado[] = [
  { id: 'br-3509700', nome: 'Campos do Jordão', pais: 'BR', tipos: ['natureza', 'gastronomia', 'rural'], peso: 2 },
  { id: 'br-4108304', nome: 'Foz do Iguaçu', pais: 'BR', tipos: ['natureza', 'aventura'], peso: 2 },
  { id: 'br-3146107', nome: 'Ouro Preto', pais: 'BR', tipos: ['historica', 'cultural'], peso: 2 },
  { id: 'br-3168804', nome: 'Tiradentes', pais: 'BR', tipos: ['historica', 'gastronomia'], peso: 2 },
  { id: 'fr-paris', nome: 'Paris', pais: 'FR', tipos: ['historica', 'gastronomia'], peso: 3 },
];
const foto = () => true;

describe('cidadesComSuaCara', () => {
  it('casal que gosta de natureza: quem mais vai em casal sobe, com o motivo', () => {
    const s = cidadesComSuaCara(L, { viagem: ['natureza'], companhia: 'casal' }, 31, foto);
    expect(s[0]).toMatchObject({ nome: 'Campos do Jordão', motivo: '53% vão em casal' });
  });
  it('quem pediu menos subida não recebe cidade com ladeiras', () => {
    const s = cidadesComSuaCara(L, { viagem: ['historia'], escadas: 'evitar' }, 65, foto);
    expect(s.map((x) => x.nome)).not.toContain('Ouro Preto');
  });
  it('orçamento curto fica no Brasil', () => {
    const s = cidadesComSuaCara(L, { viagem: ['comida'], gasto: 'ate100' }, 25, foto);
    expect(s.map((x) => x.nome)).not.toContain('Paris');
  });
  it('só sugere cidade que casa com o tipo escolhido', () => {
    const s = cidadesComSuaCara(L, { viagem: ['praia'] }, 30, foto);
    expect(s).toEqual([]);
  });
});
