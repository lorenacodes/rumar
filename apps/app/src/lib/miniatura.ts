/**
 * Miniatura das fotos enviadas (29/12): ao enviar, o próprio aparelho gera uma cópia de até 480 px (~30 KB) ao lado
 * da foto, com o mesmo nome terminado em .mini.jpg. As grades e carimbos usam a miniatura; a foto aberta usa a original.
 * Sem custo de servidor. Quem pode ver a original pode ver a miniatura (regra no banco). Foto antiga, sem miniatura,
 * cai na original.
 */
import { supabase } from './supabase';

export const caminhoMini = (caminho: string): string | null => (/\.jpg$/i.test(caminho) ? caminho.replace(/\.jpg$/i, '.mini.jpg') : null);

/** Cópia pequena (lado maior até 480 px), JPEG 0,8. */
export async function prepararMini(arquivo: Blob): Promise<Blob> {
  const img = await createImageBitmap(arquivo);
  const escala = Math.min(1, 480 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * escala);
  c.height = Math.round(img.height * escala);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  img.close?.(); // libera a foto decodificada na hora (aparelho simples tem pouca memória)
  return new Promise((ok, erro) => c.toBlob((b) => (b ? ok(b) : erro(new Error('imagem'))), 'image/jpeg', 0.8));
}

/** Envia a miniatura de uma foto já enviada. Falhar aqui não impede nada: a tela usa a original. */
export async function enviarMini(balde: string, caminho: string, foto: Blob): Promise<void> {
  const destino = caminhoMini(caminho);
  if (!destino) return;
  try {
    await supabase.storage.from(balde).upload(destino, await prepararMini(foto), { contentType: 'image/jpeg', upsert: false });
  } catch { /* sem miniatura: fica a original */ }
}

/** Caminhos a apagar junto com a foto (ela e a miniatura). */
export const comMini = (caminhos: string[]) => caminhos.flatMap((c) => [c, caminhoMini(c)].filter((x): x is string => Boolean(x)));

/** Assina as fotos e as miniaturas de uma vez. Mapa caminho → { url, mini } (mini = url quando não há miniatura). */
export async function assinarComMini(balde: string, caminhos: string[], segundos = 60 * 60 * 6): Promise<Map<string, { url: string; mini: string }>> {
  if (!caminhos.length) return new Map();
  const minis = caminhos.map(caminhoMini);
  const { data } = await supabase.storage.from(balde).createSignedUrls([...caminhos, ...minis.filter((x): x is string => Boolean(x))], segundos);
  const ass = new Map((data ?? []).filter((d) => d.signedUrl && d.path && !d.error).map((d) => [d.path!, d.signedUrl as string]));
  const m = new Map<string, { url: string; mini: string }>();
  caminhos.forEach((c, k) => { const url = ass.get(c); if (url) m.set(c, { url, mini: (minis[k] && ass.get(minis[k]!)) || url }); });
  return m;
}
