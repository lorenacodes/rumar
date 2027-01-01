import { describe, expect, it, vi } from 'vitest';

vi.mock('./voos', () => ({ buscarMeses: vi.fn() }));
vi.mock('./guardado', () => ({ guardado: (_k: string, _v: number, f: () => Promise<unknown>) => f() }));
import { buscarMeses } from './voos';
import { candidatas, emQueMes, ideiaComPassagem, maisBarato } from './quandoDaParaIr';

const voo = (preco: number, ida: string) => ({ preco, ida, volta: ida, idaHora: null, voltaHora: null, escalas: null, companhia: null, vistoEm: ida, link: '' });

describe('candidatas', () => {
  it('tira quem já tem viagem (por id ou nome), quem já foi visitada, repetidas e sem id', () => {
    const favs = [
      { nome: 'Recife', destino_id: 'br-rec' }, { nome: 'Salvador', destino_id: 'br-ssa' }, { nome: 'Olinda', destino_id: 'br-oli' },
      { nome: 'São Paulo', destino_id: 'br-sp' }, { nome: 'Recife', destino_id: 'br-rec' }, { nome: 'Lugar velho', destino_id: null },
    ];
    const viagens = [{ destino: 'Salvador', destino_id: 'br-ssa' }, { destino: 'Sao Paulo', destino_id: null }];
    expect(candidatas(favs, viagens, [{ id: 'br-oli' }])).toEqual([{ destinoId: 'br-rec', nome: 'Recife' }]);
  });
});

describe('maisBarato e emQueMes', () => {
  it('pega o voo mais barato entre os meses (empate: o que sai antes)', () => {
    expect(maisBarato([{ mes: '2027-03', voo: voo(50000, '2027-03-10') }, { mes: '2027-04', voo: null }, { mes: '2027-05', voo: voo(41200, '2027-05-02') }, { mes: '2027-02', voo: voo(41200, '2027-02-20') }])?.ida).toBe('2027-02-20');
    expect(maisBarato(null)).toBeNull();
    expect(maisBarato([{ mes: '2027-03', voo: null }])).toBeNull();
  });
  it('diz o mês, com o ano só quando não é o de hoje', () => {
    expect(emQueMes('2027-03-10', '2027-01-01')).toBe('em março');
    expect(emQueMes('2028-01-10', '2027-11-01')).toBe('em janeiro de 2028');
  });
});

describe('ideiaComPassagem', () => {
  const lista = [{ destinoId: 'a', nome: 'A' }, { destinoId: 'b', nome: 'B' }, { destinoId: 'c', nome: 'C' }, { destinoId: 'd', nome: 'D' }];
  const onde = async () => ({ lat: 0, lon: 0 });
  it('só uma tem passagem vista: é ela (pede no máximo 3)', async () => {
    const m = vi.mocked(buscarMeses); m.mockReset();
    m.mockResolvedValue(null);
    m.mockImplementationOnce(async () => null).mockImplementationOnce(async () => [{ mes: '2027-03', voo: voo(61200, '2027-03-05') }]);
    const r = await ideiaComPassagem('GRU', lista, onde);
    expect(r?.nome).toBe('B'); expect(r?.voo?.preco).toBe(61200);
    expect(m).toHaveBeenCalledTimes(3);
  });
  it('entre as que têm passagem, a mais barata', async () => {
    vi.mocked(buscarMeses).mockReset().mockResolvedValueOnce([{ mes: '2027-05', voo: voo(341900, '2027-05-27') }])
      .mockResolvedValueOnce([{ mes: '2027-06', voo: voo(45200, '2027-06-08') }]).mockResolvedValueOnce(null);
    expect((await ideiaComPassagem('GRU', lista, onde))?.nome).toBe('B');
  });
  it('sem passagem vista ou sem cidade de saída: a primeira, sem preço (nunca inventa)', async () => {
    vi.mocked(buscarMeses).mockReset().mockResolvedValue(null);
    expect(await ideiaComPassagem('GRU', lista, onde)).toEqual({ destinoId: 'a', nome: 'A', voo: null });
    expect(await ideiaComPassagem(null, lista, onde)).toEqual({ destinoId: 'a', nome: 'A', voo: null });
    expect(await ideiaComPassagem('GRU', [], onde)).toBeNull();
  });
});
