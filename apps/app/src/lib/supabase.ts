import { createClient } from '@supabase/supabase-js';

import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../config';
import { falhaDoServidor, respostaDoServidor } from './conexao';
import { eEscrita, emVoo, houveEscrita } from './emVoo';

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
      // Funções do servidor respondem 503 de propósito (ex.: hotéis ainda desligado): só banco, contas e fotos contam.
      const vigiar = (p: Promise<Response>) => (/\/functions\/v1\//.test(url) ? p : p.then((r) => { respostaDoServidor(r.status); return r; }, (e: unknown) => { falhaDoServidor(e); throw e; }));
      if (!eEscrita(url, metodo)) {
        const chave = chaveDeLeitura(url, metodo, opcoes);
        return chave ? vigiar(leituraDividida(chave, entrada, opcoes)) : vigiar(lerComNovaTentativa(entrada, opcoes));
      }
      // Invalida no começo e de novo no fim: uma leitura que saiu durante a gravação pode voltar com o dado
      // de antes (31/12: o pedido de exclusão gravava, mas a tela mostrava o perfil antigo).
      houveEscrita();
      return vigiar(fetch(entrada, opcoes)).finally(houveEscrita);
    },
  },
});

/**
 * 01/01/2027, desempenho: leituras idênticas (mesmo endereço, mesmo corpo, mesma conta) feitas ao mesmo tempo
 * por partes diferentes da tela viram um pedido só, e a resposta ainda vale por 2 s para quem pedir logo depois.
 * O Perfil pedia as mesmas avaliações, amizades e favoritos 2 a 4 vezes ao abrir. Mesma regra de emVoo:
 * qualquer gravação ou troca de conta invalida na hora. Só guarda resposta 2xx. Fica de fora quem pode
 * cancelar o pedido (abortSignal), o login e as funções do servidor.
 */
function chaveDeLeitura(url: string, metodo: string, opcoes?: RequestInit): string | null {
  if (opcoes?.signal || !/\/(rest|storage)\/v1\//.test(url)) return null;
  const corpo = opcoes?.body;
  if (corpo != null && typeof corpo !== 'string') return null;
  const h = new Headers(opcoes?.headers);
  return [metodo.toUpperCase(), url, corpo ?? '', h.get('authorization') ?? '', h.get('accept') ?? '', h.get('prefer') ?? '', h.get('range') ?? ''].join('\n');
}

/**
 * 01/01/2027: com o banco frio (depois de um tempo parado), a primeira leitura pesada às vezes passa do limite de
 * tempo do banco (erro 57014, resposta 500) e a tela mostrava vazio ("nada encontrado", globo sem cidades). A segunda,
 * já aquecida, leva menos de 1 s. Só leituras (nunca gravação) e só esse erro: tenta de novo uma vez.
 */
export async function lerComNovaTentativa(entrada: RequestInfo | URL, opcoes?: RequestInit): Promise<Response> {
  const r = await fetch(entrada, opcoes);
  if (r.status !== 500 || entrada instanceof Request) return r;
  const texto = await r.clone().text().catch(() => '');
  return texto.includes('"57014"') ? fetch(entrada, opcoes) : r;
}

type RespostaGuardada = { status: number; statusText: string; headers: [string, string][]; corpo: ArrayBuffer | null };
async function leituraDividida(chave: string, entrada: RequestInfo | URL, opcoes?: RequestInit): Promise<Response> {
  const r = await emVoo<RespostaGuardada>(`fetch:${chave}`, async () => {
    const x = await lerComNovaTentativa(entrada, opcoes);
    const semCorpo = x.status === 204 || x.status === 205 || x.status === 304;
    return { status: x.status, statusText: x.statusText, headers: [...x.headers.entries()], corpo: semCorpo ? null : await x.arrayBuffer() };
  }, 2000, (x) => x.status >= 200 && x.status < 300);
  return new Response(r.corpo, { status: r.status, statusText: r.statusText, headers: r.headers });
}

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
