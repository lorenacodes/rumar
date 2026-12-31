import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Cidade } from '../lib/cidades';

/**
 * Plano montado sem cadastro (telas 1.x). Fica só no aparelho até a pessoa
 * guardar na conta (5.3). Desde 31/12 guarda também a data de nascimento (vai para o perfil ao criar a conta).
 */
export interface Plano {
  maior18: boolean;
  /** Data de nascimento "aaaa-mm-dd" (31/12, D-184). */
  nascimento: string | null;
  cidade: string;
  /** Cidade escolhida na lista, com os aeroportos próximos: é dela que saem os custos. */
  origem: Cidade | null;
  idiomaApp: 'pt' | 'en' | 'es' | 'fr';
  idiomasFalados: string[];
  /** Centavos por mês. */
  mensal: number;
  /** Centavos já guardados. */
  guardado: number;
  avisos: { preco: boolean; prazos: boolean; resumo: boolean } | null;
  /** 3.1: onde a pessoa sonha em ir. */
  sonho: 'brasil' | 'exterior' | 'os-dois' | null;
  /** Onde a pessoa mora e em que moeda pensa (escolhidos por ela, não deduzidos). */
  paisResidencia: string;
  moedaReferencia: string;
  /** País do passaporte (regras de visto dependem dele). */
  paisPassaporte: string;
}

interface PlanoState extends Plano {
  atualizar: (parcial: Partial<Plano>) => void;
  limpar: () => void;
}

export const PLANO_INICIAL: Plano = {
  maior18: false,
  nascimento: null,
  cidade: '',
  origem: null,
  idiomaApp: 'pt',
  idiomasFalados: ['Português'],
  mensal: 0,
  guardado: 0,
  avisos: null,
  sonho: null,
  paisResidencia: 'BR',
  moedaReferencia: 'BRL',
  paisPassaporte: 'BR',
};

export const usePlano = create<PlanoState>()(
  persist(
    (set) => ({
      ...PLANO_INICIAL,
      atualizar: (parcial) => set(parcial),
      limpar: () => set(PLANO_INICIAL),
    }),
    { name: 'bovair.plano', storage: createJSONStorage(() => localStorage), version: 2, migrate: (antigo) => ({ ...PLANO_INICIAL, ...(antigo as Partial<Plano>), origem: null }) },
  ),
);

export const ORIGEM_ANA: Cidade = {
  nome: 'Aracaju',
  outroNome: '',
  regiao: 'SE',
  pais: 'Brasil',
  aeroportos: [
    { iata: 'AJU', km: 8 },
    { iata: 'MCZ', km: 209 },
  ],
};

/** Plano de exemplo da Ana S. (especificação, "Decisões fixas"). */
export const PLANO_ANA: Plano = {
  maior18: true,
  nascimento: null,
  cidade: 'Aracaju, Brasil',
  origem: ORIGEM_ANA,
  idiomaApp: 'pt',
  idiomasFalados: ['Português', 'Inglês'],
  mensal: 60000,
  guardado: 200000,
  avisos: { preco: true, prazos: true, resumo: false },
  sonho: 'os-dois',
  paisResidencia: 'BR',
  moedaReferencia: 'BRL',
  paisPassaporte: 'BR',
};
