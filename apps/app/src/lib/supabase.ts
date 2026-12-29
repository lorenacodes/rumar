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
      if (eEscrita(url, metodo)) houveEscrita();
      return fetch(entrada, opcoes);
    },
  },
});

// Entrar, sair ou trocar de conta: nada do que estava no ar vale mais.
supabase.auth.onAuthStateChange(() => houveEscrita());
