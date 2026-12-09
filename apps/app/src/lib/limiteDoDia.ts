/**
 * "Quanto posso gastar hoje" durante a viagem (09/12): o que sobra do planejado para o dia a dia
 * (comida, passeios e transporte local), dividido pelos dias que faltam, contando hoje.
 * Motivo: 52% dos brasileiros estouraram o orçamento na última viagem (pesquisa de jun/2026).
 * Valores em centavos da moeda de planejamento. Passagem e hospedagem ficam de fora (já estão pagas
 * ou têm valor fechado).
 */
export const CATEGORIAS_DO_DIA = ['alimentacao', 'lazer', 'transporte'] as const;

export interface LimiteDoDia {
  /** Quanto dá para gastar hoje sem passar do planejado. */
  limiteHoje: number;
  gastoHoje: number;
  /** limiteHoje − gastoHoje (negativo = passou do limite de hoje). */
  restanteHoje: number;
  /** Dias que faltam contando hoje. */
  diasRestantes: number;
  /** Quanto ainda sobra do planejado para o dia a dia (até o fim da viagem). */
  sobraTotal: number;
  /** Limite de amanhã se nada mais for gasto hoje. */
  limiteAmanha: number | null;
}

const dias = (de: string, ate: string) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000);

export function limiteDoDia(e: { planoDiaADia: number; gastoDiaADiaAntes: number; gastoHoje: number; dataIda: string; noites: number; hoje: string }): LimiteDoDia | null {
  if (e.planoDiaADia <= 0) return null;
  const desdeIda = dias(e.dataIda, e.hoje);
  const total = e.noites + 1;
  if (desdeIda < 0 || desdeIda >= total) return null;
  const diasRestantes = total - desdeIda;
  const disponivel = e.planoDiaADia - e.gastoDiaADiaAntes;
  const limiteHoje = Math.max(0, Math.floor(disponivel / diasRestantes));
  const sobraTotal = disponivel - e.gastoHoje;
  return {
    limiteHoje,
    gastoHoje: e.gastoHoje,
    restanteHoje: limiteHoje - e.gastoHoje,
    diasRestantes,
    sobraTotal,
    limiteAmanha: diasRestantes > 1 ? Math.max(0, Math.floor(sobraTotal / (diasRestantes - 1))) : null,
  };
}
