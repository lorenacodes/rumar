/**
 * Viagens sem conta (09/12/2026): a aba mostra destinos com foto que abrem a Nova viagem,
 * e no computador o rodapé de "Criar conta" encosta na borda (não cobre cartões nem deixa vão).
 * Não precisa de conta. Uso: URL=http://localhost:8795/ node tools/e2e/viagens-sem-conta.mjs
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { passo } from './lib/passos.mjs';
const OUT = process.env.E2E_OUT ?? 'tools/e2e/out';
mkdirSync(OUT, { recursive: true });
const URL = process.env.URL ?? 'http://localhost:8793/';
const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
const falhas = [];
const confere = (rotulo, ok) => { console.log(`   ${ok ? 'ok' : 'FALHOU'} ${rotulo}`); if (!ok) falhas.push(rotulo); };

for (const [w, h] of [[390, 844], [1366, 800]]) {
  console.log(`— ${w}x${h}`);
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  const p = await ctx.newPage();
  const erros = [];
  p.on('console', (m) => m.type() === 'error' && !/tiles|glyph|sprite|ERR_/.test(m.text()) && erros.push(m.text().slice(0, 140)));
  p.on('pageerror', (e) => erros.push(e.message.slice(0, 140)));
  await p.goto(URL + '#/idade'); await p.locator('#nascimento').fill('15/03/1990');
  await p.getByRole('button', { name: /Continuar/ }).click(); await p.waitForTimeout(600);

  await p.goto(URL + '#/viagens'); await p.waitForTimeout(2500);
  const cartoes = p.getByRole('list', { name: 'Destinos para começar' }).getByRole('button');
  const n = await cartoes.count();
  confere(`mostra destinos para começar (${n})`, n >= 8);
  const comFoto = await p.locator('.viagens-destinos img').evaluateAll((imgs) => imgs.filter((i) => i.complete && i.naturalWidth > 0).length);
  confere(`fotos carregadas nos cartões visíveis (${comFoto})`, comFoto >= 2);
  confere('ainda oferece criar conta', await p.getByRole('button', { name: 'Criar conta' }).isVisible());
  const rod = await p.locator('main > .rodape').boundingBox();
  if (w >= 1100) confere(`rodapé encosta na borda no computador (${Math.round(rod.y + rod.height)} de ${h})`, Math.abs(rod.y + rod.height - h) <= 1);
  await p.screenshot({ path: `${OUT}/viagens-sem-conta-${w}.png` });

  const nome = (await cartoes.first().getAttribute('aria-label')).replace('Planejar viagem para ', '');
  await cartoes.first().click(); await p.waitForTimeout(2500);
  confere(`abre a Nova viagem com ${nome}`, /#\/viagens\/nova\?d=/.test(p.url()) && (await p.locator('main').innerText()).includes(nome));
  await passo(p, 5);
  confere('Nova viagem deixa seguir sem conta', await p.getByRole('button', { name: /Criar conta grátis e salvar/ }).isVisible());

  if (w >= 1100) {
    await p.goto(URL + '#/inicio'); await p.waitForTimeout(2500);
    const r = await p.locator('main > .rodape').boundingBox();
    confere(`Início: rodapé encosta na borda (${Math.round(r.y + r.height)} de ${h})`, Math.abs(r.y + r.height - h) <= 1);
    await p.screenshot({ path: `${OUT}/inicio-sem-conta-${w}.png` });
  }
  confere(`sem erro no console${erros.length ? ': ' + erros.join(' | ') : ''}`, erros.length === 0);
  await ctx.close();
}
await b.close();
console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nTudo certo');
process.exit(falhas.length ? 1 : 0);
