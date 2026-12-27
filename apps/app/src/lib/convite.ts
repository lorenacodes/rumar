import { supabase } from './supabase';

/**
 * Convite por link (26/12/2026): chama para a viagem quem ainda não é amigo no app.
 * No app instalado o link aponta para o site público (abre em qualquer celular).
 * TROCAR quando o domínio próprio existir (CHECKLIST_FUNDADORA 7.1).
 */
const SITE_PUBLICO = 'https://lorenacodes.github.io/rumar/';

export function base(): string {
  const nativo = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
  return nativo ? SITE_PUBLICO : `${window.location.origin}${window.location.pathname}`;
}

export async function linkDeConvite(tripId: string, papel: 'editor' | 'leitor' = 'editor'): Promise<string | null> {
  const { data, error } = await supabase.rpc('criar_convite_link', { p_trip: tripId, p_papel: papel });
  if (error || typeof data !== 'string') return null;
  return `${base()}#/convite/${encodeURIComponent(data)}`;
}

export interface PreviaConvite { destino: string; destino_id: string | null; data_ida: string | null; noites: number; quem: string; pessoas: number }

export async function verConvite(codigo: string): Promise<PreviaConvite | null> {
  const { data, error } = await supabase.rpc('ver_convite', { p_codigo: codigo });
  if (error || !Array.isArray(data) || !data.length) return null;
  return data[0] as PreviaConvite;
}

export async function entrarPorConvite(codigo: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('entrar_por_convite', { p_codigo: codigo });
  return error || typeof data !== 'string' ? null : data;
}

/** Texto curto para WhatsApp ou o compartilhar do celular. */
export const textoConvite = (destino: string, link: string) => `Bora planejar ${destino} juntos? Entra na viagem pelo Bo Vair: ${link}`;

export async function compartilharConvite(destino: string, link: string): Promise<'ok' | 'copiado' | 'falhou'> {
  const texto = textoConvite(destino, link);
  try {
    if (navigator.share) { await navigator.share({ title: `Viagem para ${destino}`, text: texto }); return 'ok'; }
    await navigator.clipboard.writeText(texto); return 'copiado';
  } catch { return 'falhou'; }
}
