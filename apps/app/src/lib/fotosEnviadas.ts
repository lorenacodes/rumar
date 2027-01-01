/**
 * Fotos de lugares e pratos enviadas por quem foi (D-034). O arquivo fica em armazenamento privado e
 * aparece na hora (D-072); com 2 denúncias sai do ar e volta para a moderação. Crédito público: só o @.
 * Fotos do Google Places (opcional, com teto mensal) vêm da função "foto-google".
 */
import { assinarComMini, comMini, enviarMini } from './miniatura';
import { supabase } from './supabase';

export interface FotoEnviada { id: string; place_id: string; caminho: string; tipo: 'lugar' | 'prato' | 'video'; legenda: string | null; usuario: string | null; user_id?: string | null; url: string }
export interface FotoGoogle { url: string; autores: { nome: string; link: string | null }[] }
export interface Pendente { id: string; place_id: string; caminho: string; tipo: 'lugar' | 'prato' | 'video'; legenda: string | null; created_at: string; url: string; mini: string }

const BALDE = 'fotos-enviadas';
const cache = new Map<string, FotoEnviada[]>();

async function assinar(caminhos: string[]): Promise<Map<string, string>> {
  if (!caminhos.length) return new Map();
  const { data } = await supabase.storage.from(BALDE).createSignedUrls(caminhos, 60 * 60 * 6);
  return new Map((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path!, d.signedUrl as string]));
}

/** Fotos aprovadas de vários lugares de uma vez (para o mural). */
export async function fotosAprovadas(ids: string[]): Promise<Map<string, FotoEnviada[]>> {
  const faltam = [...new Set(ids.filter((i) => !cache.has(i)))];
  // Em partes de 200 (limite do pedido); falha de rede não marca o lugar como "sem foto" (tenta de novo depois).
  for (let k = 0; k < faltam.length; k += 200) {
    const parte = faltam.slice(k, k + 200);
    const { data, error } = await supabase.rpc('fotos_do_lugar', { ids: parte });
    if (error) continue;
    const linhas = (data ?? []) as Omit<FotoEnviada, 'url'>[];
    const urls = await assinar(linhas.map((l) => l.caminho));
    for (const i of parte) cache.set(i, []);
    for (const l of linhas) if (urls.get(l.caminho)) cache.get(l.place_id)?.push({ ...l, url: urls.get(l.caminho)! });
  }
  return new Map(ids.map((i) => [i, cache.get(i) ?? []]));
}

/**
 * Capa de quem foi (01/01/2027): a primeira foto aprovada do lugar (foto do lugar antes de prato; sem vídeo).
 * Junta os pedidos feitos no mesmo instante num só (uma lista de 20 lugares = 1 pedido).
 */
const fila = new Map<string, ((f: FotoEnviada[]) => void)[]>();
let agendado = false;
/** Fotos (sem vídeo) para mostrar: as do lugar antes das de prato. */
export function fotosParaMostrar(lista: FotoEnviada[] | undefined): FotoEnviada[] {
  const fotos = (lista ?? []).filter((f) => f.tipo !== 'video');
  return [...fotos.filter((f) => f.tipo === 'lugar'), ...fotos.filter((f) => f.tipo !== 'lugar')];
}
export function capaDe(lista: FotoEnviada[] | undefined): FotoEnviada | null {
  return fotosParaMostrar(lista)[0] ?? null;
}
/** Fotos aprovadas de um lugar; junta os pedidos feitos no mesmo instante num só (uma tela = 1 pedido). */
export function fotosEnviadasDe(id: string): Promise<FotoEnviada[]> {
  if (cache.has(id)) return Promise.resolve(fotosParaMostrar(cache.get(id)));
  return new Promise((resolve) => {
    fila.set(id, [...(fila.get(id) ?? []), resolve]);
    if (agendado) return;
    agendado = true;
    setTimeout(() => {
      const pedidos = new Map(fila); fila.clear(); agendado = false;
      void fotosAprovadas([...pedidos.keys()]).then(
        (m) => { for (const [i, rs] of pedidos) for (const r of rs) r(fotosParaMostrar(m.get(i))); },
        () => { for (const rs of pedidos.values()) for (const r of rs) r([]); },
      );
    }, 30);
  });
}
export const capaEnviada = (id: string) => fotosEnviadasDe(id).then((fs) => fs[0] ?? null);

/** Reduz para no máximo 1600 px e JPEG (menos dados, sem metadados de localização da câmera). */
export async function preparar(arquivo: File): Promise<Blob> {
  const img = await createImageBitmap(arquivo);
  const escala = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * escala);
  c.height = Math.round(img.height * escala);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  img.close?.(); // libera a foto decodificada na hora (aparelho simples tem pouca memória)
  return new Promise((ok, erro) => c.toBlob((b) => (b ? ok(b) : erro(new Error('imagem'))), 'image/jpeg', 0.85));
}

/** Duração de um vídeo (segundos), lida no aparelho. */
export function duracao(arquivo: File): Promise<number> {
  return new Promise((ok) => {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.onloadedmetadata = () => { ok(v.duration); URL.revokeObjectURL(v.src); };
    v.onerror = () => ok(Number.NaN);
    v.src = URL.createObjectURL(arquivo);
  });
}
export const VIDEO_MAX_SEGUNDOS = 20;
export const VIDEO_MAX_MB = 25;

export async function enviarFoto(placeId: string, arquivo: File, tipo: 'lugar' | 'prato', legenda: string, avaliacaoId: string | null = null): Promise<{ ok: true } | { ok: false; mensagem: string }> {
  const { data: s } = await supabase.auth.getSession();
  const uid = s.session?.user.id;
  if (!uid) return { ok: false, mensagem: 'Entre na sua conta para enviar fotos.' };
  const video = arquivo.type.startsWith('video/');
  if (!video && !arquivo.type.startsWith('image/')) return { ok: false, mensagem: 'Escolha uma foto ou um vídeo.' };
  let blob: Blob = arquivo;
  let ext = 'jpg';
  let tipoArquivo = 'image/jpeg';
  if (video) {
    // Vídeo curto (D-047): até 20 s e 25 MB, como foi gravado (sem recompressão no aparelho).
    if (arquivo.size > VIDEO_MAX_MB * 1024 * 1024) return { ok: false, mensagem: `Vídeo grande demais (máximo ${VIDEO_MAX_MB} MB).` };
    const d = await duracao(arquivo);
    if (Number.isFinite(d) && d > VIDEO_MAX_SEGUNDOS + 1) return { ok: false, mensagem: `Vídeo longo demais (máximo ${VIDEO_MAX_SEGUNDOS} segundos).` };
    tipoArquivo = ['video/mp4', 'video/quicktime', 'video/webm'].includes(arquivo.type) ? arquivo.type : 'video/mp4';
    ext = tipoArquivo === 'video/webm' ? 'webm' : tipoArquivo === 'video/quicktime' ? 'mov' : 'mp4';
  } else {
    try { blob = await preparar(arquivo); } catch { return { ok: false, mensagem: 'Não deu para ler esta imagem.' }; }
  }
  const caminho = `${uid}/${crypto.randomUUID()}.${ext}`;
  const up = await supabase.storage.from(BALDE).upload(caminho, blob, { contentType: tipoArquivo, upsert: false });
  if (up.error) return { ok: false, mensagem: 'Não deu para enviar a foto. Confira a internet e tente de novo.' };
  if (!video) await enviarMini(BALDE, caminho, blob);
  const { error } = await supabase.from('fotos_enviadas').insert({ place_id: placeId, user_id: uid, caminho, tipo: video ? 'video' : tipo, legenda: legenda.trim() || null, declaracoes: true, avaliacao_id: avaliacaoId });
  cache.delete(placeId);
  if (error) {
    await supabase.storage.from(BALDE).remove(comMini([caminho]));
    return { ok: false, mensagem: /Limite/.test(error.message) ? 'Você chegou ao limite de 20 fotos por dia.' : /Até 3/.test(error.message) ? 'Até 3 fotos ou vídeos por avaliação.' : 'Não deu para registrar a foto.' };
  }
  return { ok: true };
}

/** Fotos que a pessoa mandou para este lugar (inclusive as que esperam aprovação). */
export async function minhasFotos(placeId: string): Promise<{ id: string; status: string; caminho: string }[]> {
  const { data: s } = await supabase.auth.getSession();
  if (!s.session) return [];
  const { data } = await supabase.from('fotos_enviadas').select('id, status, caminho').eq('place_id', placeId).eq('user_id', s.session.user.id).order('created_at', { ascending: false });
  return data ?? [];
}

export async function apagarMinhaFoto(id: string, caminho: string) {
  await supabase.from('fotos_enviadas').delete().eq('id', id);
  await supabase.storage.from(BALDE).remove(comMini([caminho]));
  cache.clear();
}

// ---------------------------------------------------------------- moderação
export async function souModerador(): Promise<boolean> {
  const { data } = await supabase.rpc('sou_moderador');
  return data === true;
}
export async function filaDeModeracao(): Promise<Pendente[]> {
  const { data } = await supabase.from('fotos_enviadas').select('id, place_id, caminho, tipo, legenda, created_at').eq('status', 'pendente').order('created_at').limit(50);
  const linhas = (data ?? []) as Omit<Pendente, 'url' | 'mini'>[];
  // A moderação vê também a miniatura (é ela que aparece nas grades): as duas precisam estar certas.
  const urls = await assinarComMini(BALDE, linhas.map((l) => l.caminho));
  return linhas.map((l) => ({ ...l, url: urls.get(l.caminho)?.url ?? '', mini: urls.get(l.caminho)?.mini ?? '' }));
}
export async function moderar(id: string, status: 'aprovada' | 'recusada'): Promise<boolean> {
  const { error } = await supabase.from('fotos_enviadas').update({ status, moderada_em: new Date().toISOString() }).eq('id', id);
  cache.clear();
  return !error;
}

/** Fotos de álbum de viagem com 2+ denúncias (somem para os outros até a decisão). */
export async function fotosViagemDenunciadas(): Promise<{ id: string; trip_id: string; caminho: string; legenda: string | null; denuncias: number; url: string; mini: string }[]> {
  const { data } = await supabase.rpc('fotos_viagem_denunciadas');
  const linhas = (data ?? []) as { id: string; trip_id: string; caminho: string; legenda: string | null; denuncias: number }[];
  if (!linhas.length) return [];
  const m = await assinarComMini('fotos-viagem', linhas.map((l) => l.caminho), 3600);
  return linhas.map((l) => ({ ...l, denuncias: Number(l.denuncias), url: m.get(l.caminho)?.url ?? '', mini: m.get(l.caminho)?.mini ?? '' }));
}
/** Manter: tira as denúncias. Apagar: tira a foto do álbum. */
export async function decidirFotoViagem(id: string, apagar: boolean): Promise<boolean> {
  const { error } = apagar ? await supabase.from('viagem_fotos').delete().eq('id', id) : await supabase.from('denuncias').delete().eq('alvo', 'foto').eq('alvo_id', id);
  return !error;
}

// ---------------------------------------------------------------- Google Places (opcional)
const google = new Map<string, FotoGoogle | null>();
/** Foto do Google para a página do lugar. Nulo quando não ligado, sem foto ou teto do mês atingido. */
export async function fotoGoogle(placeId: string): Promise<FotoGoogle | null> {
  if (google.has(placeId)) return google.get(placeId)!;
  const { data, error } = await supabase.functions.invoke('foto-google', { body: { lugar: placeId } });
  const f = !error && data?.url ? (data as FotoGoogle) : null;
  google.set(placeId, f);
  return f;
}

/** Avaliações denunciadas (moderação, D-047). */
export async function avaliacoesDenunciadas(): Promise<{ id: string; place_id: string; nota: number; comentario: string | null; denuncias: number }[]> {
  const { data: den } = await supabase.from('denuncias').select('alvo_id').eq('alvo', 'avaliacao').limit(500);
  const conta = new Map<string, number>();
  for (const d of den ?? []) conta.set(d.alvo_id as string, (conta.get(d.alvo_id as string) ?? 0) + 1);
  if (!conta.size) return [];
  const { data } = await supabase.from('avaliacoes').select('id, place_id, nota, comentario, escondida').in('id', [...conta.keys()]).eq('escondida', false);
  return ((data ?? []) as { id: string; place_id: string; nota: number; comentario: string | null }[]).map((a) => ({ ...a, denuncias: conta.get(a.id) ?? 0 })).sort((x, y) => y.denuncias - x.denuncias);
}
export async function esconderAvaliacao(id: string): Promise<boolean> {
  const { error } = await supabase.from('avaliacoes').update({ escondida: true }).eq('id', id);
  return !error;
}
