/**
 * Conversa e mural do grupo da viagem (D-161). Só quem participa lê e escreve (regras no banco).
 * tipo: 'mensagem' (conversa), 'nota' e 'link' (mural), 'tarefa' (lista do grupo).
 */
import { supabase } from './supabase';

export type TipoConversa = 'mensagem' | 'nota' | 'link' | 'tarefa';
export type ItemConversa = { id: string; trip_id: string; user_id: string; tipo: TipoConversa; texto: string; url: string | null; feita: boolean; fixada: boolean; created_at: string };

export async function listarConversa(tripId: string): Promise<ItemConversa[]> {
  const { data } = await supabase.from('trip_conversa').select('*').eq('trip_id', tripId).order('created_at', { ascending: true }).limit(500);
  return (data ?? []) as ItemConversa[];
}

/** Link só https (o banco também recusa outros). */
export function linkValido(s: string): string | null {
  const t = s.trim();
  try { const u = new URL(/^https?:\/\//i.test(t) ? t.replace(/^http:/i, 'https:') : `https://${t}`); return u.hostname.includes('.') ? u.toString() : null; } catch { return null; }
}

export async function escrever(tripId: string, tipo: TipoConversa, texto: string, url?: string | null): Promise<ItemConversa | null> {
  const t = texto.trim().slice(0, 2000);
  if (!t) return null;
  const { data, error } = await supabase.from('trip_conversa').insert({ trip_id: tripId, tipo, texto: t, url: url ?? null }).select('*').single();
  return error ? null : (data as ItemConversa);
}

export async function marcar(id: string, campos: Partial<Pick<ItemConversa, 'feita' | 'fixada'>>): Promise<boolean> {
  const { error } = await supabase.from('trip_conversa').update(campos).eq('id', id);
  return !error;
}

export async function apagarDaConversa(id: string): Promise<boolean> {
  const { error } = await supabase.from('trip_conversa').delete().eq('id', id);
  return !error;
}

/** Ao vivo: chama de novo quando alguém do grupo escreve ou marca algo. */
export function acompanharConversa(tripId: string, aoMudar: () => void): () => void {
  const canal = supabase.channel(`conversa-${tripId}`);
  canal.on('postgres_changes' as never, { event: '*', schema: 'public', table: 'trip_conversa', filter: `trip_id=eq.${tripId}` } as never, aoMudar as never);
  canal.subscribe();
  return () => void supabase.removeChannel(canal);
}
