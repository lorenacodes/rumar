import { linhaDoMeuPerfil } from './meuPerfil';
import { supabase } from './supabase';

/**
 * 29/12 (fundadora): toda conta precisa de @ e da cidade de onde sai.
 * Quem já tem conta sem um dos dois é levado uma vez para completar. Guarda a resposta por sessão.
 */
let cache: { uid: string; ok: boolean; nascimento: boolean } | null = null;

export async function perfilCompleto(uid: string): Promise<boolean> {
  if (cache?.uid === uid) return cache.ok;
  const { data, error } = await linhaDoMeuPerfil(uid);
  // Sem internet ou erro: não prende a pessoa.
  if (error) return true;
  const ok = Boolean(data?.username) && Boolean(data?.origin_city);
  cache = { uid, ok, nascimento: Boolean((data as { birth_date?: string | null } | null)?.birth_date) };
  return ok;
}

/** 31/12 (fundadora): toda conta precisa da data de nascimento. Sem internet: não prende a pessoa. */
export async function temNascimento(uid: string): Promise<boolean> {
  if (cache?.uid !== uid) await perfilCompleto(uid);
  return cache?.uid === uid ? cache.nascimento : true;
}

export function perfilCompletoMudou(): void {
  cache = null;
}
