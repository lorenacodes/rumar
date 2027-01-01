/**
 * Banco lento ou falhando (01/01/2027). Simula a consulta cancelada por demora (500, código 57014, como o
 * Supabase responde) e confere que a tela diz "não deu" com "Tentar de novo", em vez de "Perfil não encontrado"
 * ou "Nenhuma viagem marcada"; que tentar de novo funciona quando o banco volta; e que o meu perfil abre na hora
 * com a cópia do aparelho mesmo com o banco demorando. Conta: e2e.ana (tem perfil e viagens).
 */
import { chromium } from 'playwright';
import { comConta } from './lib/conta.mjs';
const URL = process.env.URL ?? 'http://localhost:8793/';
const OUT = process.env.OUT;
const erros = []; const confere = (r, ok) => { console.log(`   ${ok ? '✓' : '✗'} ${r}`); if (!ok) erros.push(r); };
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
const cancelada = (r) => r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ code: '57014', message: 'canceling statement due to statement timeout' }) });

async function contexto() {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await comConta(ctx, 'e2e.ana');
  const p = await ctx.newPage(); p.on('pageerror', (e) => erros.push(String(e)));
  return { ctx, p };
}

console.log('Perfil com o banco falhando (primeira vez no aparelho)');
{
  const { ctx, p } = await contexto();
  await p.route('**/rest/v1/rpc/perfil_vitrine', cancelada);
  await p.goto(URL + '#/pessoa/eu');
  const aviso = p.getByText('Não deu para abrir o perfil agora.');
  await aviso.waitFor({ timeout: 20000 }).catch(() => {});
  confere('diz que não deu (não "Perfil não encontrado")', (await aviso.count()) === 1 && (await p.getByText('Perfil não encontrado.').count()) === 0);
  if (OUT) await p.screenshot({ path: `${OUT}/banco-lento-perfil.png` });
  await p.unroute('**/rest/v1/rpc/perfil_vitrine');
  await p.getByRole('button', { name: 'Tentar de novo' }).click();
  await p.locator('.perfil-ig-nome').waitFor({ timeout: 20000 }).catch(() => {});
  confere('tentar de novo abre o perfil quando o banco volta', (await p.locator('.perfil-ig-nome').count()) === 1);

  console.log('Perfil com o banco lento (segunda abertura, com a cópia do aparelho)');
  await p.route('**/rest/v1/rpc/perfil_vitrine', async (r) => { await new Promise((ok) => setTimeout(ok, 4000)); await r.continue(); });
  const p2 = await ctx.newPage(); // abertura nova do app (recarrega tudo), no mesmo aparelho
  await p2.route('**/rest/v1/rpc/perfil_vitrine', async (r) => { await new Promise((ok) => setTimeout(ok, 4000)); await r.continue(); });
  const t0 = Date.now();
  await p2.goto(URL + '#/pessoa/eu');
  await p2.locator('.perfil-ig-nome').waitFor({ timeout: 10000 }).catch(() => {});
  const ms = Date.now() - t0;
  confere(`o perfil aparece antes do banco responder (${ms} ms, banco atrasado 4 s)`, ms < 3000);
  await ctx.close();
}

console.log('Perfil na primeira abertura, banco lento e nada no aparelho (01/01/2027)');
{
  const { ctx, p } = await contexto();
  await p.route('**/rest/v1/rpc/perfil_vitrine', async (r) => { await new Promise((ok) => setTimeout(ok, 4000)); await r.continue(); });
  const t0 = Date.now();
  await p.goto(URL + '#/pessoa/eu');
  await p.locator('.perfil-esqueleto').waitFor({ timeout: 3000 }).catch(() => {});
  const ms = Date.now() - t0;
  confere(`a estrutura aparece antes do banco responder (${ms} ms)`, (await p.locator('.perfil-esqueleto').count()) === 1 && ms < 3000);
  const texto = ((await p.locator('.perfil-esqueleto').textContent().catch(() => '')) ?? '').trim();
  confere('a estrutura não mostra nome, número nem texto provisório', texto === '' && !/\d/.test(texto));
  confere('o menu de baixo já está lá', (await p.locator('nav.abas, .abas').count()) > 0);
  await p.locator('.perfil-ig-nome').waitFor({ timeout: 20000 }).catch(() => {});
  confere('quando o banco responde, o perfil de verdade entra no lugar', (await p.locator('.perfil-ig-nome').count()) === 1 && (await p.locator('.perfil-esqueleto').count()) === 0);
  await ctx.close();
}

console.log('Viagens com o banco falhando');
{
  const { ctx, p } = await contexto();
  await p.route('**/rest/v1/v_minhas_viagens*', cancelada);
  await p.goto(URL + '#/viagens');
  const aviso = p.getByText('Não deu para abrir suas viagens agora.');
  await aviso.waitFor({ timeout: 20000 }).catch(() => {});
  confere('diz que não deu (não "Nenhuma viagem marcada")', (await aviso.count()) === 1 && (await p.getByText('Nenhuma viagem marcada').count()) === 0);
  if (OUT) await p.screenshot({ path: `${OUT}/banco-lento-viagens.png` });
  await p.unroute('**/rest/v1/v_minhas_viagens*');
  await p.getByRole('button', { name: 'Tentar de novo' }).click();
  await p.locator('.vg-abas').waitFor({ timeout: 20000 });
  await p.waitForFunction(() => !document.body.innerText.includes('Não deu para abrir suas viagens') && !document.body.innerText.includes('Carregando…'), null, { timeout: 20000 }).catch(() => {});
  if (OUT) await p.screenshot({ path: `${OUT}/banco-lento-viagens-volta.png` });
  confere('tentar de novo mostra as viagens', (await aviso.count()) === 0 && (await p.getByText('Carregando…').count()) === 0);

  await ctx.close();
}

console.log('Perfil com as viagens falhando (aparelho sem cópia das viagens)');
{
  const { ctx, p } = await contexto();
  await p.route('**/rest/v1/v_minhas_viagens*', cancelada);
  await p.goto(URL + '#/pessoa/eu');
  const av2 = p.getByText('Não deu para carregar as viagens.');
  await av2.waitFor({ timeout: 20000 }).catch(() => {});
  if (OUT) await p.screenshot({ path: `${OUT}/banco-lento-perfil-viagens.png` });
  confere('o perfil avisa e não convida a "mostrar por onde já passou"', (await av2.count()) === 1 && (await p.getByText('Mostre por onde você já passou').count()) === 0);
  await ctx.close();
}

await b.close();
if (erros.length) { console.log(`\n${erros.length} falha(s)`); process.exit(1); }
console.log('\nbanco-lento: tudo certo');
