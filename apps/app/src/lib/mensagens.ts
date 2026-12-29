/**
 * Mensagens diretas (29/12/2026). Regras no banco (migração 20261229100000): bloqueio corta tudo,
 * cada pessoa escolhe quem pode escrever (amigos ou qualquer pessoa) e responder é sempre possível.
 */
import { supabase } from './supabase';

export type QuemMandaMensagem = 'amigos' | 'todos';
export interface Conversa { conversa_id: string; outro: string; nome: string; usuario: string | null; foto_em: string | null; ultima_texto: string; ultima_em: string; ultima_minha: boolean; nao_lidas: number }
export interface MensagemDireta { id: string; conversa_id: string; autor: string; texto: string; criada_em: string; lida_em: string | null }
export const MAX_MENSAGEM = 2000;

export async function minhasConversas(): Promise<Conversa[]> {
  const { data, error } = await supabase.rpc('minhas_conversas');
  return error ? [] : ((data ?? []) as Conversa[]);
}

export async function conversaCom(alvo: string): Promise<string | null> {
  const { data } = await supabase.rpc('conversa_com', { alvo });
  return (data as string | null) ?? null;
}

export async function podeMandarMensagem(alvo: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('pode_mandar_mensagem', { alvo });
  return !error && Boolean(data);
}

export async function mensagensDaConversa(conversa: string, limite = 200): Promise<MensagemDireta[]> {
  const { data } = await supabase.from('dm_mensagens').select('id, conversa_id, autor, texto, criada_em, lida_em')
    .eq('conversa_id', conversa).order('criada_em', { ascending: false }).limit(limite);
  return ((data ?? []) as MensagemDireta[]).reverse();
}

export type ResultadoEnvio = { ok: true; id: string } | { ok: false; motivo: 'nao_pode' | 'devagar' | 'erro' };
export async function enviarMensagem(alvo: string, texto: string): Promise<ResultadoEnvio> {
  const t = texto.trim().slice(0, MAX_MENSAGEM);
  if (!t) return { ok: false, motivo: 'erro' };
  const { data, error } = await supabase.rpc('enviar_mensagem_direta', { alvo, texto: t });
  if (error) return { ok: false, motivo: /nao_pode/.test(error.message) ? 'nao_pode' : /devagar/.test(error.message) ? 'devagar' : 'erro' };
  return { ok: true, id: data as string };
}

export async function marcarLidas(conversa: string): Promise<void> {
  await supabase.rpc('marcar_mensagens_lidas', { conversa });
  window.dispatchEvent(new Event('voalar-mensagens'));
}

export async function apagarMensagem(id: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('apagar_minha_mensagem', { mensagem: id });
  return !error && Boolean(data);
}

export async function mensagensNaoLidas(): Promise<number> {
  const { data, error } = await supabase.rpc('mensagens_nao_lidas');
  return error ? 0 : Number(data ?? 0);
}

/** Ao vivo: chama quando chega ou some mensagem numa conversa minha (o Realtime segue as regras de leitura). */
export function acompanharMensagens(aoMudar: () => void, conversa?: string): () => void {
  const canal = supabase.channel(`dm-${conversa ?? 'todas'}-${Math.random().toString(36).slice(2, 8)}`);
  const filtro = conversa ? { filter: `conversa_id=eq.${conversa}` } : {};
  canal.on('postgres_changes' as never, { event: '*', schema: 'public', table: 'dm_mensagens', ...filtro } as never, aoMudar as never);
  canal.subscribe();
  return () => void supabase.removeChannel(canal);
}

export async function meuQuemMandaMensagem(): Promise<QuemMandaMensagem> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return 'amigos';
  const { data } = await supabase.from('profiles').select('quem_manda_mensagem').eq('user_id', u.user.id).maybeSingle();
  return ((data as { quem_manda_mensagem?: QuemMandaMensagem } | null)?.quem_manda_mensagem) ?? 'amigos';
}

export async function definirQuemMandaMensagem(valor: QuemMandaMensagem): Promise<boolean> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return false;
  const { error } = await supabase.from('profiles').update({ quem_manda_mensagem: valor }).eq('user_id', u.user.id);
  return !error;
}
