/**
 * Mala do post (31/12, fundadora: "pode criar um monte de viagem que nunca vai fazer"):
 * sem viagem para a cidade, o post não tem mala (só "Quero ir"); com viagem, tem. E o "Quero ir" de uma cidade
 * entra no roteiro quando a pessoa cria a viagem para lá. Contas: e2e.ana (sem viagem a Salvador), e2e.tempo (com).
 */
import { chromium } from 'playwright';
import { apagarViagem } from './apagar.mjs';
import { passo } from './lib/passos.mjs';
import { comConta, sessaoDe } from './lib/conta.mjs';
const URL = process.env.URL ?? 'http://localhost:8793/';
const SB = 'https://iunrivtuhwaytmwclmui.supabase.co'; const PK = 'sb_publishable_d6lqjjWeuf81otJOT2xKFA_eWPaY0oG';
const SALVADOR = 'br-2927408'; const ODOYA = 'osm-w865136108';
const OUT = process.env.OUT;
const erros = []; const confere = (r, ok) => { console.log(`   ${ok ? '✓' : '✗'} ${r}`); if (!ok) erros.push(r); };
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });

async function malasEmSalvador(conta) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await comConta(ctx, conta);
  const p = await ctx.newPage();
  await p.goto(URL + '#/descobrir'); await p.waitForURL(/[?&]d=/, { timeout: 10000 }).catch(() => {});
  if (/[?&]d=/.test(p.url())) { await p.evaluate(() => { location.hash = '#/descobrir'; }); await p.waitForTimeout(2000); }
  await p.waitForTimeout(5000);
  for (let i = 0; i < 12 && !(await p.locator('.vit-post').count()); i++) { await p.mouse.wheel(0, 1500); await p.waitForTimeout(700); }
  const deSalvador = p.locator('.vit-post').filter({ has: p.locator('.vit-post-quem small', { hasText: /^Salvador/ }) });
  const posts = await deSalvador.count();
  const malas = await deSalvador.locator('.vit-post-levar').count();
  if (OUT && conta === 'e2e.ana') { await p.locator('.vit-post').first().scrollIntoViewIfNeeded().catch(() => {}); await p.screenshot({ path: `${OUT}/mala-sem-viagem.png` }); }
  await ctx.close();
  return { posts, malas };
}
const ana = await malasEmSalvador('e2e.ana');
confere(`sem viagem para Salvador: posts sem mala (${ana.posts} posts, ${ana.malas} malas)`, ana.posts > 0 && ana.malas === 0);
const tempo = await malasEmSalvador('e2e.tempo');
confere(`com viagem para Salvador: a mala aparece (${tempo.malas})`, tempo.malas > 0);

// "Quero ir" no Odoyá vira parada da viagem nova para Salvador.
const s = await sessaoDe('e2e.ana');
const H = { apikey: PK, Authorization: `Bearer ${s.access_token}`, 'Content-Type': 'application/json' };
const jaSalvo = ((await (await fetch(`${SB}/rest/v1/saved_places?select=place_id&user_id=eq.${s.user.id}&place_id=eq.${ODOYA}`, { headers: H })).json()) ?? []).length > 0;
if (!jaSalvo) await fetch(`${SB}/rest/v1/saved_places`, { method: 'POST', headers: H, body: JSON.stringify({ user_id: s.user.id, place_id: ODOYA }) });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await comConta(ctx, 'e2e.ana');
const p = await ctx.newPage(); p.on('dialog', (d) => d.accept());
await p.goto(URL + `#/viagens/nova?d=${SALVADOR}`); await p.waitForTimeout(3000);
const ida = await p.evaluate(() => { const d = new Date(Date.now() + 200 * 864e5); return d.toISOString().slice(0, 10); });
await passo(p, 3); await p.locator('#ida').fill(ida); await passo(p, 5);
await p.getByRole('button', { name: /Criar viagem/ }).click(); await p.waitForURL(/#\/viagem\//, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(1500);
const id = p.url().split('/viagem/')[1]?.split('?')[0];
confere(`viagem criada (${id})`, Boolean(id));
if (id) {
  const itens = await (await fetch(`${SB}/rest/v1/trip_items?select=place_id&trip_id=eq.${id}&place_id=eq.${ODOYA}`, { headers: H })).json();
  confere('o Odoyá do "Quero ir" entrou no roteiro', Array.isArray(itens) && itens.length > 0);
  confere('viagem de teste apagada', await apagarViagem(p, id));
}
if (!jaSalvo) await fetch(`${SB}/rest/v1/saved_places?user_id=eq.${s.user.id}&place_id=eq.${ODOYA}`, { method: 'DELETE', headers: H });
console.log(erros.length ? `ERROS: ${erros.join(' | ')}` : 'Tudo certo.');
await b.close(); process.exit(erros.length ? 1 : 0);
