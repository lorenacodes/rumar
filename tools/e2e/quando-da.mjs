/**
 * "Quando dá para ir" (01/01/2027): o cartão "Planejar nova viagem" do Início sugere uma cidade que a pessoa quer
 * conhecer, com a passagem real (quando há preço visto), e abre a viagem nova com a cidade e as datas do voo.
 * Cidade marcada como "já fui" não é sugerida. Conta: e2e.ana (favoritas sem viagem, sai de São Paulo).
 */
import { chromium } from 'playwright';
import { comConta, sessaoDe } from './lib/conta.mjs';
const URL = process.env.URL ?? 'http://localhost:8793/';
const SB = 'https://iunrivtuhwaytmwclmui.supabase.co'; const PK = 'sb_publishable_d6lqjjWeuf81otJOT2xKFA_eWPaY0oG';
const OUT = process.env.OUT;
const erros = []; const confere = (r, ok) => { console.log(`   ${ok ? '✓' : '✗'} ${r}`); if (!ok) erros.push(r); };
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });

async function cartao() {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await comConta(ctx, 'e2e.ana');
  const p = await ctx.newPage(); p.on('pageerror', (e) => erros.push(String(e)));
  await p.goto(URL + '#/pessoa/eu'); await p.locator('.vg-planejar').waitFor({ timeout: 20000 });
  await p.locator('.vg-planejar small b').waitFor({ timeout: 20000 }).catch(() => {});
  await p.locator('.vg-planejar-voo').waitFor({ timeout: 15000 }).catch(() => {});
  return { p, ctx, cidade: await p.locator('.vg-planejar small b').innerText().catch(() => ''), voo: await p.locator('.vg-planejar-voo > button').innerText().catch(() => '') };
}

const a = await cartao();
confere(`sugere uma cidade (${a.cidade})`, a.cidade.length > 1);
if (a.voo) {
  confere(`passagem real com mês (${a.voo})`, /^Ida e volta por R\$\s?[\d.]+ em [a-zç]+( de \d{4})?$/.test(a.voo));
  confere('a fonte fica no (i)', (await a.p.getByRole('button', { name: 'Fonte' }).count()) >= 1);
} else console.log('     (sem passagem vista hoje para as favoritas: o cartão fica só com a sugestão)');
if (OUT) { await a.p.locator('.vg-planejar').scrollIntoViewIfNeeded(); await a.p.screenshot({ path: `${OUT}/quando-da.png` }); }
await a.p.locator('.vg-planejar-linha').click(); await a.p.waitForURL(/viagens\/nova/, { timeout: 10000 }).catch(() => {});
const url = a.p.url();
confere('abre a viagem nova já com a cidade', /viagens\/nova\?d=/.test(url));
if (a.voo) confere('e com as datas do voo', /&ida=\d{4}-\d{2}-\d{2}&noites=\d+/.test(url));
const destinoId = url.match(/d=([^&]+)/)?.[1];
confere('a tela mostra a cidade escolhida', Boolean(destinoId) && await a.p.getByText(new RegExp(a.cidade)).first().isVisible().catch(() => false));
await a.ctx.close();

// "Já fui" na cidade sugerida: ela sai da sugestão.
if (destinoId) {
  const s = await sessaoDe('e2e.ana'); const H = { apikey: PK, Authorization: `Bearer ${s.access_token}`, 'Content-Type': 'application/json' };
  await fetch(`${SB}/rest/v1/cidades_visitadas`, { method: 'POST', headers: H, body: JSON.stringify({ user_id: s.user.id, destino_id: destinoId }) });
  try {
    const c = await cartao();
    confere(`cidade onde já foi não é sugerida (antes ${a.cidade}, agora ${c.cidade || 'outra ideia'})`, c.cidade !== a.cidade);
    await c.ctx.close();
  } finally {
    await fetch(`${SB}/rest/v1/cidades_visitadas?user_id=eq.${s.user.id}&destino_id=eq.${destinoId}`, { method: 'DELETE', headers: H });
  }
}
confere('sem erro na página', !erros.some((e) => !/^(sugere|passagem|a fonte|abre|e com|a tela|cidade)/.test(e)));
console.log(erros.length ? `ERROS: ${erros.join(' | ')}` : 'Tudo certo.');
await b.close(); process.exit(erros.length ? 1 : 0);
