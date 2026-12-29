/**
 * Fotos de quem foi (D-034), no Supabase REAL. Etapa 1 (padrão): Tempo envia a foto de um prato da
 * Adega Pérola e vê "esperando aprovação"; sem conta, a foto NÃO aparece. Etapa 2 (ETAPA=2, depois
 * de aprovar no banco): sem conta, a foto aparece na página e no mural com o @. Etapa 3 (ETAPA=3,
 * depois de recusar no banco): Tempo vê o aviso e apaga a foto.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { comConta as logar } from './lib/conta.mjs';
const OUT = 'tools/e2e/out/fotos'; mkdirSync(OUT, { recursive: true });
const URL = process.env.URL ?? 'http://localhost:8793/';
const LUGAR = 'osm-n3832775913';
const ETAPA = process.env.ETAPA ?? '1';
const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
const erros = [];
const confere = (r, ok) => { console.log(`   ${ok ? '✓' : '✗'} ${r}`); if (!ok) erros.push(r); };
async function pagina(entrar) {
  const p = await (await logar(await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }))).newPage();
  p.on('pageerror', (e) => erros.push(`JS: ${e.message.slice(0, 160)}`));
  await p.goto(URL + '#/idade'); await p.locator('#nascimento').fill('15/03/1990'); await p.getByRole('button', { name: /Continuar/ }).click(); await p.waitForTimeout(1500);
  if (entrar) { await p.goto(URL + '#/entrar'); await p.locator('#email').fill('e2e.tempo@bovair.com.br'); await p.locator('#senha').fill((process.env.E2E_SENHA ?? (() => { throw new Error('Defina E2E_SENHA (senha das contas de teste)'); })())); await p.getByRole('button', { name: /^Entrar/ }).click(); await p.waitForTimeout(4000); }
  return p;
}
if (ETAPA === '1') {
  const t = await pagina(true);
  await t.goto(URL + `#/lugar/${LUGAR}`); await t.waitForTimeout(3500);
  // 29/12 (fundadora): foto do lugar só entra pela avaliação e só aparece nela.
  confere('sem "Fotos de quem foi" nem botão de mandar foto à parte', (await t.locator('section[aria-label="Fotos de quem foi"]').count()) === 0 && (await t.getByRole('button', { name: /Mandar foto/ }).count()) === 0);
  await t.getByRole('button', { name: 'Avaliar este lugar' }).click(); await t.waitForTimeout(800);
  confere('avaliar abre o formulário com foto', await t.locator('#avaliar input[type=file]').count() >= 1);
  await t.getByRole('radio', { name: '5 de 5' }).click();
  await t.locator('#avaliar input[type=file]').setInputFiles('apps/app/public/fotos/destaque-sao-paulo.jpg'); await t.waitForTimeout(800);
  await t.getByLabel(/São minhas/).check();
  await t.getByLabel('Comentário').fill('Teste automático (apagar)');
  await t.screenshot({ path: `${OUT}/01-formulario.png`, fullPage: true });
  await t.getByRole('button', { name: /^Publicar$/ }).click(); await t.waitForTimeout(6000);
  confere('publicada na hora (D-072)', (await t.getByText(/Avaliação publicada/).count()) === 1);
  await t.screenshot({ path: `${OUT}/02-enviada.png`, fullPage: true });
  const a = await pagina(false);
  await a.goto(URL + `#/lugar/${LUGAR}`); await a.waitForTimeout(3500);
  confere('sem conta, a foto já aparece', (await a.locator('section[aria-label="Avaliações"] img').count()) >= 1);
  // Limpa: a lixeira do cartão apaga a avaliação e a foto.
  t.on('dialog', (d) => d.accept());
  await t.getByRole('button', { name: 'Apagar minha avaliação' }).click(); await t.waitForTimeout(3000);
  confere('lixeira apaga a avaliação e a foto', (await t.getByText('Teste automático (apagar)').count()) === 0);
} else if (ETAPA === '3') {
  // Depois de marcar como recusada no banco: Tempo vê o aviso e apaga (limpa o teste).
  const t = await pagina(true);
  await t.goto(URL + `#/lugar/${LUGAR}`); await t.waitForTimeout(3500);
  confere('recusada: aviso com as regras', (await t.getByText(/não foi aprovada/).count()) === 1);
  await t.getByRole('button', { name: 'Apagar' }).click(); await t.waitForTimeout(3000);
  await t.reload(); await t.waitForTimeout(3500);
  confere('apagada: aviso some', (await t.getByText(/não foi aprovada/).count()) === 0);
} else {
  const a = await pagina(false);
  await a.goto(URL + `#/lugar/${LUGAR}`); await a.waitForTimeout(4500);
  confere('aprovada: aparece como capa com crédito @', (await a.getByText(/Foto: @/).count()) >= 1);
  confere('aprovada: aparece só na avaliação', (await a.locator('section[aria-label="Avaliações"] img').count()) >= 1);
  await a.screenshot({ path: `${OUT}/03-aprovada-sem-conta.png`, fullPage: true });
  confere('sem conta, botão leva a entrar', (await a.getByRole('button', { name: 'Entre para avaliar' }).count()) === 1);
  await a.goto(URL + '#/descobrir?d=br-3304557'); await a.locator('article.postal').first().waitFor({ timeout: 20000 });
  await a.locator('.mural-selo', { hasText: 'Restaurantes' }).click(); await a.waitForTimeout(3000);
  for (let i = 0; i < 25 && !(await a.locator('article.postal[aria-label="Adega Pérola"]').count()); i++) { await a.mouse.wheel(0, 5000); await a.waitForTimeout(700); }
  const post = a.locator('article.postal[aria-label="Adega Pérola"]').first();
  confere('no mural, o postal usa a foto enviada com crédito', (await post.locator('.postal-frente img').count()) === 1 && (await post.getByText(/Foto: @/).count()) === 1);
  if (await post.count()) { await post.scrollIntoViewIfNeeded(); await a.screenshot({ path: `${OUT}/04-mural.png` }); }
}
await b.close();
console.log(erros.length ? `ERROS:\n${erros.join('\n')}` : 'Tudo certo.');
process.exit(erros.length ? 1 : 0);
