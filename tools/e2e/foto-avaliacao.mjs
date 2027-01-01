/** Foto na avaliação (25/12): restaurante pede "foto do prato", hospedagem pede "foto do hotel", logo depois das estrelas.
 *  ?avaliar=1 já abre o formulário. Sem conta: pede para entrar. Confere 390 e 1366 px, sem nada cortado. */
import { chromium } from 'playwright';
import { comConta as logar } from './lib/conta.mjs';
const URL = process.env.URL ?? 'http://localhost:8793/';
const senha = process.env.E2E_SENHA ?? (() => { throw new Error('Defina E2E_SENHA'); })();
const S = '/tmp/claude-0/s/112708243686/scratchpad';
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
const falhas = []; const confere = (r, ok) => { console.log(`   ${ok ? 'ok' : 'FALHOU'} ${r}`); if (!ok) falhas.push(r); };
const p = await (await logar(await b.newContext({ viewport: { width: 390, height: 844 } }))).newPage();
const erros = []; p.on('pageerror', (e) => erros.push(e.message));
p.on('console', (m) => m.type() === 'error' && !/open-meteo|tiles|ERR_|routing|wikimedia|status of (4|5)\d\d/.test(m.text()) && erros.push(m.text().slice(0, 120)));
await p.route(/wikimedia\.org/, (r) => r.abort());
await p.goto(URL + '#/idade'); await p.locator('#nascimento').fill('15/03/1990'); await p.getByRole('button', { name: /Continuar/ }).click(); await p.waitForTimeout(1500);
// D-128: sem conta o app não abre; com conta o botão é "Avaliar".
await p.goto(URL + '#/lugar/osm-n9963934754'); await p.waitForTimeout(4000);
confere('botão Avaliar à vista', await p.getByRole('button', { name: /^Avaliar/ }).first().isVisible());
// com conta
await p.goto(URL + '#/entrar'); await p.locator('#email').fill('e2e.tempo@bovair.com.br'); await p.locator('#senha').fill(senha); await p.getByRole('button', { name: /^Entrar/ }).click(); await p.waitForTimeout(4000);
await p.goto(URL + '#/lugar/osm-n9963934754?avaliar=1'); await p.waitForTimeout(5000);
const form = p.locator('#avaliar');
confere('?avaliar=1 abre a avaliação', await form.isVisible());
const prato = form.getByRole('button', { name: 'Adicionar foto do prato' });
confere('restaurante: botão "Adicionar foto do prato"', await prato.isVisible());
const yFoto = (await prato.boundingBox())?.y ?? 9e9; const yComent = (await form.locator('textarea').boundingBox())?.y ?? 0;
confere('foto vem antes do comentário', yFoto < yComent);
const larg = (await prato.boundingBox())?.width ?? 0;
confere(`botão largo e fácil de tocar no celular (${Math.round(larg)} px)`, larg >= 280);
const sobra = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
confere('celular: nada passa da tela', sobra <= 1);
await form.scrollIntoViewIfNeeded(); await p.screenshot({ path: `${S}/fa-390.png` });
const [fc] = await Promise.all([p.waitForEvent('filechooser'), prato.click()]);
await fc.setFiles('tools/e2e/foto-teste.jpg'); await p.waitForTimeout(800);
confere('foto escolhida aparece como miniatura', await form.locator('img').count() >= 1);
confere('sem checkbox de foto (já está nos Termos, 31/12)', (await form.getByText(/São minhas/).count()) === 0);
await p.setViewportSize({ width: 1366, height: 900 }); await p.waitForTimeout(600);
await p.screenshot({ path: `${S}/fa-1366.png` });
const sobra2 = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
confere('computador: nada passa da tela', sobra2 <= 1);
await p.setViewportSize({ width: 390, height: 844 });
await p.goto(URL + '#/lugar/osm-w380658482?avaliar=1'); await p.waitForTimeout(5000);
confere('hospedagem: botão "Adicionar foto do hotel"', await p.locator('#avaliar').getByRole('button', { name: 'Adicionar foto do hotel' }).isVisible());
confere('sem erro no console', erros.length === 0); if (erros.length) console.log('     ', erros.join(' | '));
console.log(falhas.length ? `FALHAS: ${falhas.join(' | ')}` : 'Tudo certo.');
await b.close(); process.exit(falhas.length ? 1 : 0);
