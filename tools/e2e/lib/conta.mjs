/**
 * D-128 (26/12/2026): o app só abre com conta. Testes que antes navegavam sem conta usam isto:
 * entra numa conta e2e.* pela API (sem passar pela tela) e põe a sessão no navegador antes de abrir o app.
 *   import { comConta } from './lib/conta.mjs';  await comConta(contexto);  // depois: newPage / goto
 */
import { readFileSync } from 'node:fs';
const cfg = readFileSync(new URL('../../../apps/app/src/config.ts', import.meta.url), 'utf8');
const URL_SB = /https:\/\/[a-z0-9]+\.supabase\.co/.exec(cfg)?.[0];
const CHAVE = /sb_publishable_[A-Za-z0-9_-]+/.exec(cfg)?.[0];
const REF = /https:\/\/([a-z0-9]+)\.supabase\.co/.exec(URL_SB)?.[1];
const sessoes = new Map();

export async function sessaoDe(conta = 'e2e.tempo') {
  if (!sessoes.has(conta)) {
    const senha = process.env.E2E_SENHA;
    if (!senha) throw new Error('Defina E2E_SENHA');
    const r = await fetch(`${URL_SB}/auth/v1/token?grant_type=password`, {
      method: 'POST', headers: { apikey: CHAVE, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: `${conta}@bovair.com.br`, password: senha }),
    });
    if (!r.ok) throw new Error(`login ${conta}: ${r.status}`);
    sessoes.set(conta, await r.json());
  }
  return sessoes.get(conta);
}

export async function comConta(contexto, conta = 'e2e.tempo') {
  const s = await sessaoDe(conta);
  await contexto.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [`sb-${REF}-auth-token`, JSON.stringify(s)]);
  return contexto;
}

/** Tira a cidade de saída do perfil da conta de teste (o app guarda a cidade escolhida; testes que pedem a cidade começam sem). */
// 29/12: a cidade de onde sai é obrigatória (D: cadastro exige @ e cidade). Conta sem cidade não existe mais e,
// se a gente apagasse, o app mandaria completar o cadastro e quebraria os outros testes. Fica sem efeito.
export async function semCidade(_conta) {}
