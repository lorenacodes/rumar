/** Fotos de perfil dos outros e "Onde seus amigos estiveram" (D-063). */
import { supabase } from './supabase';

// Guarda a busca (não só o resultado): duas fotos pedindo a mesma pessoa ao mesmo tempo esperam a mesma resposta.
const cacheFoto = new Map<string, Promise<string | null>>();
export const EVENTO_FOTO_PERFIL = 'bovair:foto-perfil';
/** Trocou ou tirou a foto: esquece o endereço guardado e avisa as fotos na tela para buscarem de novo. */
export function esquecerFotoDePerfil(id: string) {
  cacheFoto.delete(id);
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENTO_FOTO_PERFIL, { detail: id }));
}

async function buscarFotos(ids: string[]): Promise<Map<string, string | null>> {
  const r = new Map<string, string | null>(ids.map((i) => [i, null]));
  const { data } = await supabase.rpc('fotos_de_perfil', { ids });
  const comFoto = (data ?? []) as { user_id: string; photo_updated_at: string }[];
  if (comFoto.length) {
    const { data: urls } = await supabase.storage.from('fotos-perfil').createSignedUrls(comFoto.map((p) => `${p.user_id}/perfil.jpg`), 3600);
    for (const p of comFoto) {
      const u = urls?.find((x) => x.path === `${p.user_id}/perfil.jpg`)?.signedUrl;
      if (u) r.set(p.user_id, `${u}&v=${Date.parse(p.photo_updated_at)}`);
    }
  }
  return r;
}

/** Endereço (temporário) da foto de perfil de cada pessoa; nulo = sem foto. */
export async function fotosDePerfil(ids: string[]): Promise<Map<string, string | null>> {
  const faltam = [...new Set(ids)].filter((i) => i && !cacheFoto.has(i));
  if (faltam.length) {
    const lote = buscarFotos(faltam);
    for (const i of faltam) {
      const pr = lote.then((m) => m.get(i) ?? null);
      cacheFoto.set(i, pr);
      // Falhou a rede: não guarda o vazio, tenta de novo na próxima vez.
      lote.catch(() => { if (cacheFoto.get(i) === pr) cacheFoto.delete(i); });
    }
  }
  const valores = await Promise.all(ids.map((i) => (cacheFoto.get(i) ?? Promise.resolve(null)).catch(() => null)));
  return new Map(ids.map((i, k) => [i, valores[k] ?? null]));
}

export interface AmigoEsteve {
  tipo: 'viagem' | 'lugar'; user_id: string; nome: string; titulo: string; cidade: string | null;
  trip_id: string | null; place_id: string | null; nota: number | null; fotos: number; quando: string; url: string;
}
export async function amigosEstiveram(limite = 20): Promise<AmigoEsteve[]> {
  const { data, error } = await supabase.rpc('amigos_estiveram', { limite });
  if (error || !data?.length) return [];
  const linhas = data as (Omit<AmigoEsteve, 'url'> & { balde: string; caminho: string })[];
  const urls = new Map<string, string>();
  for (const balde of ['fotos-viagem', 'fotos-enviadas']) {
    const caminhos = linhas.filter((l) => l.balde === balde).map((l) => l.caminho);
    if (!caminhos.length) continue;
    const { data: assinadas } = await supabase.storage.from(balde).createSignedUrls(caminhos, 60 * 60 * 6);
    for (const a of assinadas ?? []) if (a.signedUrl && a.path) urls.set(`${balde}/${a.path}`, a.signedUrl);
  }
  // Só entra o que tem foto que deu para abrir.
  return linhas.filter((l) => urls.has(`${l.balde}/${l.caminho}`)).map(({ balde, caminho, ...l }) => ({ ...l, fotos: Number(l.fotos), url: urls.get(`${balde}/${caminho}`)! }));
}
