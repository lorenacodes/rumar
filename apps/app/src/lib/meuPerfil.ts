/**
 * A linha do próprio perfil (profiles), lida uma vez para todas as partes do app (30/12, desempenho).
 * Antes, ao abrir, cinco partes pediam a mesma linha, cada uma com colunas diferentes. A resposta vale por 5 s;
 * qualquer gravação ou troca de conta faz a próxima leitura ir ao banco de novo (lib/emVoo.ts). Erro não é guardado.
 */
import type { PostgrestError } from '@supabase/supabase-js';

import { emVoo } from './emVoo';
import { supabase } from './supabase';

export type LinhaPerfil = Record<string, unknown>;
export function linhaDoMeuPerfil(uid: string): Promise<{ data: LinhaPerfil | null; error: PostgrestError | null }> {
  return emVoo(`perfil:${uid}`, async () => {
    const r = await supabase.from('profiles').select('*').eq('user_id', uid).maybeSingle();
    return { data: (r.data as LinhaPerfil | null) ?? null, error: r.error };
  }, 5000, (r) => !r.error);
}
