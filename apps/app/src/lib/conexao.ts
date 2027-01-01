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

/**
 * Resposta chegou. Fora: 502/503/504 (porta de entrada sem o banco) e 52x/540 (projeto pausado ou inacessível).
 * 01/01/2027: 500 e 501 NÃO contam. São o servidor respondendo com erro de uma consulta (ex.: tempo esgotado numa
 * consulta lenta); contar como fora punha "Sem conexão agora" e depois uma faixa "Conexão de volta" que não saía.
 */
export const statusFora = (status: number) => status >= 502 && status <= 599;
export function respostaDoServidor(status: number) { mudar(statusFora(status) ? 'fora' : 'ok'); }
/** O pedido nem chegou (rede caiu, servidor não atende). Cancelamento de propósito não conta. */
export function falhaDoServidor(erro: unknown) {
  if (erro instanceof DOMException && (erro.name === 'AbortError' || erro.name === 'TimeoutError')) return;
  mudar('fora');
}
