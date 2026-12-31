import { createClient } from '@supabase/supabase-js';

import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../config';
import { eEscrita, houveEscrita } from './emVoo';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    // Links de e-mail chegam pelo deep link do app (tratado em conta/deepLink.ts).
    detectSessionInUrl: false,
    flowType: 'pkce',
  },
  global: {
    // Escrita invalida as leituras em andamento (lib/emVoo.ts).
    fetch: (entrada, opcoes) => {
      const url = typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url;
      const metodo = opcoes?.method ?? (entrada instanceof Request ? entrada.method : 'GET');
      if (!eEscrita(url, metodo)) return fetch(entrada, opcoes);
      // Invalida no começo e de novo no fim: uma leitura que saiu durante a gravação pode voltar com o dado
      // de antes (31/12: o pedido de exclusão gravava, mas a tela mostrava o perfil antigo).
      houveEscrita();
      return fetch(entrada, opcoes).finally(houveEscrita);
    },
  },
});

// Entrar, sair ou trocar de conta: nada do que estava no ar vale mais.
supabase.auth.onAuthStateChange(() => houveEscrita());

/** Há sessão guardada neste aparelho? Leitura síncrona, para decidir a rota antes de desenhar
 *  (quem já entrou não vê, nem por um instante, a tela de quem não tem conta). Não valida o token. */
export function haSessaoGuardada(): boolean {
  try {
    const chave = `sb-${new URL(SUPABASE_URL).hostname.split('.')[0]}-auth-token`;
    return typeof localStorage !== 'undefined' && localStorage.getItem(chave) !== null;
  } catch {
    return false;
  }
}
