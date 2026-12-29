import { supabase } from './supabase';

/**
 * 29/12 (fundadora): toda conta precisa de @ e da cidade de onde sai.
 * Quem já tem conta sem um dos dois é levado uma vez para completar. Guarda a resposta por sessão.
 */
let cache: { uid: string; ok: boolean } | null = null;

export async function perfilCompleto(uid: string): Promise<boolean> {
  if (cache?.uid === uid) return cache.ok;
  const { data, error } = await supabase.from('profiles').select('username, origin_city').eq('user_id', uid).maybeSingle();
  // Sem internet ou erro: não prende a pessoa.
  if (error) return true;
  const ok = Boolean(data?.username) && Boolean(data?.origin_city);
  cache = { uid, ok };
  return ok;
}

export function perfilCompletoMudou(): void {
  cache = null;
}
