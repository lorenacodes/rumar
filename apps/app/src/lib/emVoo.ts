/**
 * Leituras iguais pedidas ao mesmo tempo dividem uma resposta só (29/12, desempenho).
 * Antes, cada parte da tela pedia de novo: o Descobrir buscava a lista de viagens 5 vezes ao abrir.
 * Não é cache: a resposta só é dividida enquanto a primeira busca ainda está no ar. Se qualquer escrita
 * (insert, update, delete, função que grava) ou troca de conta acontecer nesse meio-tempo, a próxima
 * leitura vai de novo ao banco, para nunca mostrar dado de antes da mudança.
 */
let versao = 0;
const voando = new Map<string, { v: number; p: Promise<unknown>; ate?: number }>();

export function houveEscrita() { versao++; }

// Quem pega carona recebe uma cópia: nenhuma tela mexe no objeto da outra.
const copia = <T,>(x: T): T => {
  if (typeof structuredClone !== 'function') return x;
  try { return structuredClone(x); } catch { return x; } // algo que não se copia (função): entrega o mesmo
};

/**
 * `guardarMs` (opcional): depois de chegar, a resposta continua valendo por esse tempo para quem pedir de novo
 * (só se `guardarSe` aprovar, ex.: sem erro). Qualquer escrita ou troca de conta invalida na hora.
 */
export function emVoo<T>(chave: string, buscar: () => Promise<T>, guardarMs = 0, guardarSe: (x: T) => boolean = () => true): Promise<T> {
  const atual = voando.get(chave);
  if (atual && atual.v === versao && (atual.ate === undefined || Date.now() < atual.ate)) return (atual.p as Promise<T>).then(copia);
  const reg: { v: number; p: Promise<unknown>; ate?: number } = { v: versao, p: Promise.resolve() };
  const sai = () => { if (voando.get(chave) === reg) voando.delete(chave); };
  const p: Promise<T> = buscar().then(
    (x) => { if (guardarMs > 0 && guardarSe(x) && voando.get(chave) === reg) reg.ate = Date.now() + guardarMs; else sai(); return x; },
    (e) => { sai(); throw e; },
  );
  reg.p = p;
  voando.set(chave, reg);
  return p;
}

// Funções do banco que só leem. Qualquer outra (inclusive as novas) conta como escrita: na dúvida, busca de novo.
const SO_LEITURA = new Set(['roteiro_publico', 'perfil_publico', 'mural_geral', 'lugares_curiosos', 'viagens_visiveis_v2',
  'viagens_do_perfil', 'ver_convite', 'usuario_disponivel', 'tempo_de_visita', 'sou_moderador', 'roteiro_publico_itens',
  'roteiro_publico_fotos', 'recados_da_cidade', 'reacoes_nas_minhas_fotos', 'privacidade_do_perfil', 'preferencias_do_grupo_v2',
  'pode_mandar_mensagem', 'perfil_vitrine', 'onibus_de_quem_foi', 'notas_dos_lugares', 'minhas_conversas', 'meus_bloqueados',
  'meus_avisos_passagem', 'mensagens_nao_lidas', 'mapinha_da_cidade', 'mais_salvos_no_app', 'hospedagens_de_quem_foi',
  'hospedagem_de_quem_foi', 'globo_cidades', 'gastos_dos_lugares', 'fotos_viajantes_da_cidade', 'fotos_viagem_denunciadas',
  'fotos_do_lugar', 'fotos_de_perfil', 'fotos_das_viagens', 'fotos_da_pessoa', 'foto_social', 'feed_viagens', 'feed_publico',
  'destinos_perto', 'custo_de_quem_foi', 'curiosidades_feed', 'conversa_com', 'comentarios_da_foto', 'cidades_em_destaque',
  'buscar_pessoas', 'busca_geral', 'fotos_dos_destinos', 'bem_avaliados_da_cidade', 'avaliacoes_do_lugar_v2', 'avaliacoes_do_lugar', 'amigos_estiveram', 'amigos_do_perfil']);

/** O que um pedido ao Supabase faz: true quando pode mudar dados. */
export function eEscrita(url: string, metodo: string): boolean {
  const m = metodo.toUpperCase();
  if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return false;
  const rpc = /\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(url);
  if (rpc) return !SO_LEITURA.has(rpc[1]!);
  // Assinar link de foto (POST no storage) só lê.
  if (/\/storage\/v1\/object\/sign\//.test(url)) return false;
  return true;
}
