/**
 * D-128 (26/12/2026): o app só abre com conta. Testes que antes navegavam sem conta usam isto:
 * entra numa conta e2e.* pela API (sem passar pela tela) e põe a sessão no navegador antes de abrir o app.
 *   import { comConta } from './lib/conta.mjs';  await comConta(contexto);  // depois: newPage / goto
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const cfg = readFileSync(new URL('../../../apps/app/src/config.ts', import.meta.url), 'utf8');
const URL_SB = /https:\/\/[a-z0-9]+\.supabase\.co/.exec(cfg)?.[0];
const CHAVE = /sb_publishable_[A-Za-z0-9_-]+/.exec(cfg)?.[0];
const REF = /https:\/\/([a-z0-9]+)\.supabase\.co/.exec(URL_SB)?.[1];
const sessoes = new Map();

// 31/12: a bateria toda entrava dezenas de vezes e o Supabase passava a recusar (429, limite de logins por
// endereço). A sessão fica guardada num arquivo temporário (fora do repositório) e é reaproveitada entre arquivos
// enquanto vale; se ainda vier 429, espera e tenta de novo.
const CACHE = join(tmpdir(), 'voalar-e2e-sessoes.json');
const lerCache = () => { try { return JSON.parse(readFileSync(CACHE, 'utf8')); } catch { return {}; } };
export async function sessaoDe(conta = 'e2e.tempo') {
  if (!sessoes.has(conta)) {
    const guardada = lerCache()[conta];
    if (guardada?.expires_at && guardada.expires_at - Date.now() / 1000 > 600) {
      // Algum teste pode ter saído da conta com esta sessão: confere antes de reaproveitar.
      const viva = await fetch(`${URL_SB}/auth/v1/user`, { headers: { apikey: CHAVE, Authorization: `Bearer ${guardada.access_token}` } }).then((r) => r.ok, () => false);
      if (viva) { sessoes.set(conta, guardada); return guardada; }
    }
    const senha = process.env.E2E_SENHA;
    if (!senha) throw new Error('Defina E2E_SENHA');
    for (let tentativa = 0; ; tentativa++) {
      const r = await fetch(`${URL_SB}/auth/v1/token?grant_type=password`, {
        method: 'POST', headers: { apikey: CHAVE, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: `${conta}@bovair.com.br`, password: senha }),
      });
      if (r.status === 429 && tentativa < 4) { await new Promise((ok) => setTimeout(ok, 30000 * (tentativa + 1))); continue; }
      if (!r.ok) throw new Error(`login ${conta}: ${r.status}`);
      const s = await r.json();
      sessoes.set(conta, s);
      try { writeFileSync(CACHE, JSON.stringify({ ...lerCache(), [conta]: s }), { mode: 0o600 }); } catch { /* sem cache: segue */ }
      break;
    }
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
