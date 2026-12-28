import { supabase } from './supabase';

/** Curtidas e comentários de fotos postadas (28/12, fundadora: "dá pra formar até uma comunidade"). */
export interface SocialDaFoto { curtidas: number; euCurti: boolean; comentarios: number }
export interface ComentarioFoto { id: string; user_id: string; nome: string | null; username: string | null; texto: string; created_at: string; meu: boolean; posso_apagar: boolean }
export const MAX_COMENTARIO_FOTO = 500;

export async function socialDasFotos(ids: string[]): Promise<Map<string, SocialDaFoto>> {
  if (!ids.length) return new Map();
  const { data } = await supabase.rpc('foto_social', { ids: ids.slice(0, 200) });
  return new Map(((data ?? []) as { foto_id: string; curtidas: number; eu_curti: boolean; comentarios: number }[])
    .map((r) => [r.foto_id, { curtidas: Number(r.curtidas), euCurti: r.eu_curti, comentarios: Number(r.comentarios) }]));
}

export async function curtirFoto(id: string, curtir: boolean): Promise<boolean> {
  const { error } = await supabase.rpc('curtir_foto', { foto: id, curtir });
  return !error;
}

export async function comentariosDaFoto(id: string): Promise<ComentarioFoto[]> {
  const { data } = await supabase.rpc('comentarios_da_foto', { foto: id });
  return (data ?? []) as ComentarioFoto[];
}

export async function comentarFoto(id: string, texto: string): Promise<boolean> {
  const t = texto.trim().slice(0, MAX_COMENTARIO_FOTO);
  if (!t) return false;
  const { error } = await supabase.rpc('comentar_foto', { foto: id, texto: t });
  return !error;
}

export async function apagarComentarioFoto(id: string): Promise<boolean> {
  const { data } = await supabase.rpc('apagar_comentario_foto', { comentario: id });
  return Boolean(data);
}

export interface ReacaoNaFoto { foto_id: string; curtidas: number; comentarios: number; ultimo_nome: string | null; lugar: string | null; place_id: string | null; trip_id: string | null; quando: string }
export async function reacoesNasMinhasFotos(): Promise<ReacaoNaFoto[]> {
  const { data } = await supabase.rpc('reacoes_nas_minhas_fotos');
  return ((data ?? []) as ReacaoNaFoto[]).map((r) => ({ ...r, curtidas: Number(r.curtidas), comentarios: Number(r.comentarios) }));
}
