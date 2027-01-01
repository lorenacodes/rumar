/** Fotos de uma pessoa (D-082): álbuns das viagens que eu posso ver + fotos de lugares publicadas. */
import { assinarComMini } from './miniatura';
import { comMini } from './miniatura';
import { supabase } from './supabase';

export interface FotoDaPessoa { id: string; origem: 'viagem' | 'lugar'; tipo: 'foto' | 'video'; trip_id: string | null; place_id: string | null; titulo: string | null; created_at: string; url: string; mini: string; balde: string; caminho: string }

async function assinar(balde: string, caminhos: string[]): Promise<Map<string, string>> {
  if (!caminhos.length) return new Map();
  const { data } = await supabase.storage.from(balde).createSignedUrls(caminhos, 60 * 60 * 6);
  return new Map((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [`${balde}/${d.path}`, d.signedUrl as string]));
}

export async function fotosDaPessoa(userId: string, limite = 60): Promise<FotoDaPessoa[]> {
  const { data, error } = await supabase.rpc('fotos_da_pessoa', { dono: userId, limite });
  if (error || !data?.length) return [];
  const linhas = data as Omit<FotoDaPessoa, 'url' | 'mini'>[];
  const urls = new Map<string, { url: string; mini: string }>();
  for (const balde of ['fotos-viagem', 'fotos-enviadas']) {
    for (const [k, v] of await assinarComMini(balde, linhas.filter((l) => l.balde === balde).map((l) => l.caminho))) urls.set(`${balde}/${k}`, v);
  }
  // 29/12 (fundadora viu a mesma foto duas vezes): se o lugar já tem foto da avaliação, a do álbum da viagem não repete.
  const comFotoNaAvaliacao = new Set(linhas.filter((l) => l.origem === 'lugar' && l.place_id).map((l) => l.place_id));
  return linhas.filter((l) => urls.has(`${l.balde}/${l.caminho}`) && !(l.origem === 'viagem' && l.place_id && comFotoNaAvaliacao.has(l.place_id)))
    .map((l) => ({ ...l, ...urls.get(`${l.balde}/${l.caminho}`)! }));
}

/** Até 5 fotos por viagem (para o feed deslizar no cartão). */
export async function fotosDasViagens(ids: string[], porViagem = 5): Promise<Map<string, { id: string; url: string; place_id: string | null }[]>> {
  if (!ids.length) return new Map();
  const { data } = await supabase.rpc('fotos_das_viagens', { ids: ids.slice(0, 50), por_viagem: porViagem });
  const linhas = (data ?? []) as { id: string; trip_id: string; caminho: string; place_id: string | null; balde: string | null }[];
  const balde = (l: { balde: string | null }) => l.balde ?? 'fotos-viagem';
  const urls = new Map<string, string>();
  for (const b of ['fotos-viagem', 'fotos-enviadas']) for (const [k, v] of await assinar(b, linhas.filter((l) => balde(l) === b).map((l) => l.caminho))) urls.set(k, v);
  const m = new Map<string, { id: string; url: string; place_id: string | null }[]>();
  for (const l of linhas) {
    const u = urls.get(`${balde(l)}/${l.caminho}`); if (!u) continue;
    m.set(l.trip_id, [...(m.get(l.trip_id) ?? []), { id: l.id, url: u, place_id: l.place_id ?? null }]);
  }
  return m;
}

/** Apaga uma foto minha (do álbum de uma viagem ou de um lugar): a linha e o arquivo (LGPD). */
export async function apagarMinhaFotoQualquer(f: FotoDaPessoa): Promise<boolean> {
  const tabela = f.origem === 'viagem' ? 'viagem_fotos' : 'fotos_enviadas';
  const { error } = await supabase.from(tabela).delete().eq('id', f.id);
  if (error) return false;
  await supabase.storage.from(f.balde).remove(comMini([f.caminho])); // 01/01/2027: e a miniatura
  return true;
}
