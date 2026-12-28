/**
 * Rascunho da "Nova viagem" (09/12): quem preenche sem conta (ou sem perfil de viajante) não perde o que digitou.
 * Fica só neste aparelho, por até 1 dia, e some quando a viagem é criada.
 * Junto vai o "depois da conta": para onde voltar quando a pessoa terminar de criar a conta ou entrar.
 */
const CHAVE = 'bovair.rascunhoViagem';
const DEPOIS = 'bovair.depoisDaConta';
const VALIDADE = 24 * 60 * 60 * 1000;

export interface RascunhoViagem {
  destinoId: string | null;
  dataIda: string;
  noites: number;
  viajantes: number;
  orcamento: string;
  definida: 'sim' | 'nao';
  guardado: string;
  mensal: string;
  passagem: string;
  diaria: string;
  diaADia: string;
  sabeTotal: boolean;
  /** 28/12: orçamento em faixa (baixo, médio, alto), sem valor. */
  faixa?: 'economico' | 'intermediario' | 'conforto' | null;
  horaChegada?: string;
  horaSaida?: string;
  companhia?: import('./viagens').Companhia | null;
}

function ler<T>(chave: string): (T & { em: number }) | null {
  try {
    const v = JSON.parse(localStorage.getItem(chave) ?? 'null') as (T & { em: number }) | null;
    if (!v || typeof v.em !== 'number' || Date.now() - v.em > VALIDADE) return null;
    return v;
  } catch {
    return null;
  }
}
function gravar(chave: string, valor: unknown) {
  try { localStorage.setItem(chave, JSON.stringify({ ...(valor as object), em: Date.now() })); } catch { /* sem armazenamento: segue sem rascunho */ }
}
function apagar(chave: string) {
  try { localStorage.removeItem(chave); } catch { /* nada a fazer */ }
}

export const guardarRascunho = (r: RascunhoViagem) => gravar(CHAVE, r);
export const lerRascunho = (): RascunhoViagem | null => ler<RascunhoViagem>(CHAVE);
export const apagarRascunho = () => apagar(CHAVE);

/** Guarda para onde voltar depois de criar a conta ou entrar. */
/** Telas que não fazem sentido reabrir depois de entrar (ex.: o "Sair do Voalar?" de quem acabou de sair). */
const NAO_VOLTAR = ['/perfil/sair'];
const podeVoltar = (rota: string) => !NAO_VOLTAR.some((r) => rota === r || rota.startsWith(r + '?'));
export const guardarDepoisDaConta = (rota: string) => { if (podeVoltar(rota)) gravar(DEPOIS, { rota }); };
/** Lê e apaga o destino guardado (só rotas internas do app). */
export function tomarDepoisDaConta(): string | null {
  const v = ler<{ rota: string }>(DEPOIS);
  apagar(DEPOIS);
  return v && /^\/[a-z0-9/?=&_.-]*$/i.test(v.rota) && podeVoltar(v.rota) ? v.rota : null;
}
export const temDepoisDaConta = (): boolean => ler<{ rota: string }>(DEPOIS) !== null;
