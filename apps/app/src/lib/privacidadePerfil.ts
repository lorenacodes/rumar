import { supabase } from './supabase';

/** Perfil público ou privado e bloqueio (28/12, fundadora). */
export interface PrivacidadeDoPerfil { privado: boolean; posso_ver: boolean; bloqueei: boolean; me_bloqueou: boolean }

export async function privacidadeDoPerfil(alvo: string): Promise<PrivacidadeDoPerfil | null> {
  const { data } = await supabase.rpc('privacidade_do_perfil', { alvo });
  return ((data ?? []) as PrivacidadeDoPerfil[])[0] ?? null;
}

export async function meuPerfilPrivado(): Promise<boolean> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return false;
  const { data } = await supabase.from('profiles').select('perfil_privado').eq('user_id', u.user.id).maybeSingle();
  return Boolean((data as { perfil_privado?: boolean } | null)?.perfil_privado);
}

export async function definirPerfilPrivado(sim: boolean): Promise<boolean> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return false;
  const { error } = await supabase.from('profiles').update({ perfil_privado: sim }).eq('user_id', u.user.id);
  return !error;
}

export async function bloquear(alvo: string, sim: boolean): Promise<boolean> {
  const { data, error } = await supabase.rpc('bloquear', { alvo, sim });
  return !error && Boolean(data);
}

export async function meusBloqueados(): Promise<{ user_id: string; display_name: string; username: string | null }[]> {
  const { data } = await supabase.rpc('meus_bloqueados');
  return (data ?? []) as { user_id: string; display_name: string; username: string | null }[];
}
