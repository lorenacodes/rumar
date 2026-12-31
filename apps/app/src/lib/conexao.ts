/**
 * O servidor (Supabase) responde? (31/12). O aviso de "sem internet" só via o celular desligado da rede; quando o
 * servidor caiu (ex.: projeto pausado) as telas mostravam vazio falso ("Nenhuma viagem marcada"). Aqui cada resposta
 * do Supabase diz se está no ar; a faixa de aviso (ui/semInternet.tsx) escuta isto.
 */
export type EstadoServidor = 'ok' | 'fora';
let estado: EstadoServidor = 'ok';
const ouvintes = new Set<(e: EstadoServidor) => void>();

export const estadoServidor = () => estado;
export function ouvirServidor(f: (e: EstadoServidor) => void): () => void { ouvintes.add(f); return () => ouvintes.delete(f); }
function mudar(e: EstadoServidor) { if (e === estado) return; estado = e; for (const f of ouvintes) f(e); }

/** Resposta chegou: 5xx (inclui 540 de projeto pausado) conta como fora; o resto, no ar. */
export function respostaDoServidor(status: number) { mudar(status >= 500 ? 'fora' : 'ok'); }
/** O pedido nem chegou (rede caiu, servidor não atende). Cancelamento de propósito não conta. */
export function falhaDoServidor(erro: unknown) {
  if (erro instanceof DOMException && (erro.name === 'AbortError' || erro.name === 'TimeoutError')) return;
  mudar('fora');
}
