/** Curiosidades do mundo (D-039), sem conta e com conta: Início → faixa → ficha, deslizar, Quero ir, compartilhar. */
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { comConta as logar } from './lib/conta.mjs';
const todasCidades = async (p) => { await p.waitForTimeout(2500); if (/[?&]d=/.test(p.url())) { await p.evaluate(() => { location.hash = '#/descobrir'; }); await p.waitForTimeout(2000); } }; // conta em viagem hoje abre na cidade da viagem; volta ao mural geral
const OUT = 'tools/e2e/out/curiosos'; mkdirSync(OUT, { recursive: true });
const URL = process.env.URL ?? 'http://localhost:8793/';
const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
const erros = [];
const confere = (r, ok) => { console.log(`   ${ok ? 'ok ' : 'X  '} ${r}`); if (!ok) erros.push(r); };
async function pagina(entrar) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); if (entrar) await logar(ctx);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new globalThis.URL(URL).origin });
  const p = await ctx.newPage();
  // A Wikimedia bloqueia este ambiente (429): sem isso a faixa tira os cartões cuja foto falha e fica vazia.
  await p.route(/wikimedia\.org/, (r) => r.fulfill({ status: 200, contentType: 'image/jpeg', body: readFileSync('tools/e2e/foto-teste.jpg') }));
  p.on('pageerror', (e) => erros.push(`JS: ${e.message.slice(0, 160)}`));
  await p.goto(URL + '#/idade'); await p.locator('#nascimento').fill('15/03/1990'); await p.getByRole('button', { name: /Continuar/ }).click(); await p.waitForTimeout(1500);
  if (entrar) { await p.goto(URL + '#/entrar'); await p.locator('#email').fill('e2e.tempo@bovair.com.br'); await p.locator('#senha').fill((process.env.E2E_SENHA ?? (() => { throw new Error('Defina E2E_SENHA (senha das contas de teste)'); })())); await p.getByRole('button', { name: /^Entrar/ }).click(); await p.waitForTimeout(4000); }
  return p;
}
// 28/12 (D-128): sem conta o app só mostra a porta; a faixa é testada com conta, no Descobrir.
// 28/12 (noite): o convite do Descobrir saiu (fundadora); a faixa "Lugares curiosos" do Início sem conta é a entrada.
// 31/12 (D-185): sem conta o Início é o baralho; a faixa é testada com conta, pelo convite do Descobrir.
for (const entrar of [true]) {
  console.log(entrar ? '— Com conta' : '— Sem conta');
  const p = await pagina(entrar);
  // 28/12: com conta, a faixa mora no Descobrir (Início virou Viagens).
  // Sem conta, o Início abre depois do "Começar" da porta.
  if (!entrar) { await p.goto(URL); await p.waitForTimeout(2500); await p.getByRole('button', { name: 'Criar conta', exact: true }).click(); await p.waitForTimeout(3000); }
  await p.goto(URL + (entrar ? '#/descobrir' : '#/inicio')); await todasCidades(p); await p.waitForTimeout(2500);
  // Sem conta: a faixa do Início. Com conta: o convite com foto do Descobrir (uma entrada só).
  const faixa = p.getByRole('list', { name: 'Lugares curiosos' });
  let primeiro = null;
  if (!entrar) {
    confere('Início tem a faixa de curiosidades', (await faixa.getByRole('button').count()) >= 4);
    primeiro = (await faixa.getByRole('button').first().innerText()).split('\n')[0];
    await faixa.getByRole('button').first().click(); await p.waitForTimeout(3500);
  } else {
    // 31/12: a entrada com conta é a fileira "Lugares com história" do Descobrir.
    const hist = p.getByRole('region', { name: 'Lugares com história' }).getByRole('listitem');
    await hist.first().waitFor({ timeout: 20000 });
    confere('Descobrir tem a fileira Lugares com história', (await hist.count()) >= 3);
    // d73c4a8: o item agrupa o cartão e o coração; o nome fica no botão do cartão.
    const cartao = hist.first().locator('button.perto-cartao');
    primeiro = ((await cartao.getAttribute('aria-label')) ?? '').split(',')[0];
    await cartao.click(); await p.waitForTimeout(3500);
  }
  const fichas = p.locator('article.ficha');
  confere(`abre a ficha tocada primeiro (${primeiro})`, /#\/curiosos/.test(p.url()) && (primeiro === null || (await fichas.first().getAttribute('aria-label')) === primeiro));
  confere('ficha tem "Você sabia?" com fonte', (await p.getByText('Você sabia?').count()) > 0 && (await p.getByRole('link', { name: 'Wikipédia' }).count()) > 0);
  await p.screenshot({ path: `${OUT}/ficha-${entrar ? 'com' : 'sem'}-conta.png` });
  const antes = await fichas.count();
  for (let i = 0; i < 8; i++) { await p.locator('.gabinete').evaluate((g) => g.scrollBy(0, g.clientHeight)); await p.waitForTimeout(600); }
  confere(`deslizar carrega mais (${antes} → ${await fichas.count()})`, (await fichas.count()) > antes);
  const visivel = fichas.nth(3);
  await visivel.getByRole('button', { name: /^Quero ir:/ }).click(); await p.waitForTimeout(800);
  confere('Quero ir marca a curiosidade', (await visivel.getByRole('button', { name: /do Quero ir$/ }).count()) === 1);
  await visivel.getByRole('button', { name: 'Compartilhar' }).click(); await p.waitForTimeout(800);
  const copiado = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  confere('Compartilhar gera o texto com o nome e "Vi no Voalar"', copiado.length > 30 && /Vi no Voalar/.test(copiado));
  await visivel.getByRole('button', { name: /do Quero ir$/ }).click(); await p.waitForTimeout(500);
  // 28/12 (fundadora): o convite com foto do Descobrir saiu; a faixa do Início é a entrada (conferida acima).
}
await b.close();
console.log(erros.length ? `ERROS:\n${erros.join('\n')}` : 'Tudo certo.');
process.exit(erros.length ? 1 : 0);
