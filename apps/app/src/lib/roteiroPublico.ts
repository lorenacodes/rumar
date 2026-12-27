import { supabase } from './supabase';
import { base } from './convite';
import { lugarPorId } from './catalogo';
import { nomeLugar } from './nomeLugar';

/** Roteiro por link (D-145): o que qualquer pessoa vê, sem datas, grupo ou gastos. */
export interface RoteiroPublico { destino: string; destino_id: string | null; noites: number; autor: string; usuario: string | null; salvos: number; dono: boolean }
export interface ParadaPublica { dia: number; periodo: string; ordem: number; hora: string | null; place_id: string; nome: string; foto: string | null; categoria: string | null; fotoPropria: string | null }

export const linkDoRoteiro = (id: string) => `${base()}#/r/${id}`;

export async function verRoteiro(id: string): Promise<{ r: RoteiroPublico; paradas: ParadaPublica[] } | null> {
  const [{ data: info }, { data: itens }, { data: fotos }] = await Promise.all([
    supabase.rpc('roteiro_publico', { p_trip: id }),
    supabase.rpc('roteiro_publico_itens', { p_trip: id }),
    supabase.rpc('roteiro_publico_fotos', { p_trip: id }),
  ]);
  const r = Array.isArray(info) ? (info[0] as RoteiroPublico | undefined) : undefined;
  if (!r) return null;
  const lista = (itens ?? []) as { dia: number; periodo: string; ordem: number; hora: string | null; place_id: string; nome_livre: string | null }[];
  const ids = [...new Set(lista.map((i) => i.place_id).filter((x) => !x.startsWith('livre-')))];
  const { data: ls } = ids.length ? await supabase.from('lugares').select('id, nome, foto, categoria').in('id', ids) : { data: [] };
  const porId = new Map(((ls ?? []) as { id: string; nome: string; foto: string | null; categoria: string }[]).map((l) => [l.id, l]));
  // Fotos que quem fez tirou nos lugares (só as dela; a mais recente de cada lugar).
  const minhas = new Map<string, string>();
  const fl = (fotos ?? []) as { place_id: string; caminho: string }[];
  if (fl.length) {
    const { data: urls } = await supabase.storage.from('fotos-viagem').createSignedUrls(fl.map((f) => f.caminho), 60 * 60 * 6);
    fl.forEach((f, k) => { const u = urls?.[k]?.signedUrl; if (u && !minhas.has(f.place_id)) minhas.set(f.place_id, u); });
  }
  const paradas = lista.map((i) => {
    const l = porId.get(i.place_id);
    const cur = l ? null : lugarPorId(i.place_id);
    return { ...i, nome: l?.nome ?? cur?.nome ?? i.nome_livre ?? 'Lugar', foto: l?.foto ?? null, categoria: l?.categoria ?? null, fotoPropria: minhas.get(i.place_id) ?? null };
  }).filter((p) => p.nome !== 'Lugar');
  return { r, paradas };
}

export async function roteiroSalvo(id: string): Promise<boolean> {
  const { data } = await supabase.from('roteiros_salvos').select('trip_id').eq('trip_id', id).maybeSingle();
  return Boolean(data);
}
export async function salvarRoteiro(id: string): Promise<boolean> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return false;
  const { error } = await supabase.from('roteiros_salvos').upsert({ user_id: u.user.id, trip_id: id }, { onConflict: 'user_id,trip_id', ignoreDuplicates: true });
  return !error;
}
export async function tirarRoteiro(id: string): Promise<boolean> {
  const { error } = await supabase.from('roteiros_salvos').delete().eq('trip_id', id);
  return !error;
}

/** Roteiros que a pessoa salvou e que continuam públicos. */
export async function meusRoteirosSalvos(): Promise<(RoteiroPublico & { id: string })[]> {
  const { data } = await supabase.from('roteiros_salvos').select('trip_id').order('criado_em', { ascending: false }).limit(20);
  const ids = ((data ?? []) as { trip_id: string }[]).map((x) => x.trip_id);
  const infos = await Promise.all(ids.map(async (id) => {
    const { data: i } = await supabase.rpc('roteiro_publico', { p_trip: id });
    const r = Array.isArray(i) ? (i[0] as RoteiroPublico | undefined) : undefined;
    return r ? { ...r, id } : null;
  }));
  return infos.filter((x): x is RoteiroPublico & { id: string } => Boolean(x));
}

/** Story do roteiro (D-145): quem fez e os lugares de cada dia; nenhuma data. */
export function dadosStory(id: string, r: { destino: string; noites: number; autor: string; usuario: string | null }, paradas: { dia: number; nome: string; fotoPropria?: string | null }[]) {
  const dias = [...new Set(paradas.map((p) => p.dia))].sort((a, b) => a - b).map((d) => paradas.filter((p) => p.dia === d).map((p) => nomeLugar(p.nome)));
  return { id, destino: r.destino, dataIda: '2000-01-01', noites: r.noites, numero: '', legenda: '', roteiro: { autor: r.usuario ? `@${r.usuario}` : r.autor, dias, fotos: [...new Set(paradas.map((p) => p.fotoPropria).filter((u): u is string => Boolean(u)))].slice(0, 3) } };
}
