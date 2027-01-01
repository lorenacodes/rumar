import { supabase } from './supabase';

/** Cidades onde a pessoa já foi, marcadas sem foto e sem data (31/12, primeira usuária nova). */
export async function minhasCidadesVisitadas(): Promise<{ id: string; nome: string }[]> {
  const { data: s } = await supabase.auth.getSession();
  const uid = s.session?.user.id;
  if (!uid) return [];
  const { data } = await supabase.from('cidades_visitadas').select('destino_id, destinos(nome)').eq('user_id', uid);
  return ((data ?? []) as unknown as { destino_id: string; destinos: { nome: string } | null }[]).map((x) => ({ id: x.destino_id, nome: x.destinos?.nome ?? '' }));
}

export async function marcarCidadeVisitada(destinoId: string, sim: boolean): Promise<boolean> {
  const { data: s } = await supabase.auth.getSession();
  const uid = s.session?.user.id;
  if (!uid) return false;
  const r = sim
    ? await supabase.from('cidades_visitadas').upsert({ user_id: uid, destino_id: destinoId }, { onConflict: 'user_id,destino_id', ignoreDuplicates: true })
    : await supabase.from('cidades_visitadas').delete().eq('user_id', uid).eq('destino_id', destinoId);
  return !r.error;
}
