import { supabase } from './supabase';
import { semRede } from './offline';

/**
 * 28/12 (como no Triplly): o que a pessoa salva sem internet fica guardado neste aparelho e é enviado
 * sozinho quando a internet volta. Vale para gasto anotado, parada feita e tarefa concluída.
 */
export type Pendente =
  | { tipo: 'gasto'; linha: Record<string, unknown> }
  | { tipo: 'feito'; id: string; feito: boolean }
  | { tipo: 'tarefa'; linha: Record<string, unknown> };

const CHAVE = 'bovair.pendentes';
export const EVENTO_PENDENTES = 'bovair:pendentes';

export function lerPendentes(): Pendente[] {
  try { return JSON.parse(localStorage.getItem(CHAVE) ?? '[]') as Pendente[]; } catch { return []; }
}
function gravar(l: Pendente[]) {
  try { localStorage.setItem(CHAVE, JSON.stringify(l.slice(-200))); } catch { /* sem espaço */ }
  window.dispatchEvent(new Event(EVENTO_PENDENTES));
}
export function guardarPendente(p: Pendente) { gravar([...lerPendentes(), p]); }

async function enviar(p: Pendente): Promise<'ok' | 'rede' | 'erro'> {
  const r = p.tipo === 'gasto' ? await supabase.from('trip_spend').insert(p.linha)
    : p.tipo === 'feito' ? await supabase.from('trip_items').update({ feito: p.feito }).eq('id', p.id)
    : await supabase.from('trip_tasks').upsert(p.linha, { onConflict: 'trip_id,chave' });
  return !r.error ? 'ok' : semRede(r.error) ? 'rede' : 'erro';
}

let enviando = false;
/** Envia o que ficou guardado. Devolve quantos foram. O que o banco recusa sai da fila (não trava as outras). */
export async function enviarPendentes(): Promise<number> {
  if (enviando || (typeof navigator !== 'undefined' && !navigator.onLine)) return 0;
  enviando = true;
  let ok = 0;
  try {
    const fila = lerPendentes();
    const resto: Pendente[] = [];
    for (let i = 0; i < fila.length; i++) {
      const r = await enviar(fila[i]!).catch(() => 'rede' as const);
      if (r === 'ok') ok++;
      if (r === 'rede') { resto.push(...fila.slice(i)); break; }
    }
    gravar(resto);
  } finally { enviando = false; }
  return ok;
}
