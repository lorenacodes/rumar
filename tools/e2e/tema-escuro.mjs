/**
 * Tema escuro (D-117): segue o aparelho, a escolha no Perfil vale neste aparelho, e a auditoria de acessibilidade
 * (contraste incluído) passa também no escuro. Pré-requisito: E2E_SENHA (contas e2e.*).
 */
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
const URL = process.env.URL ?? 'http://localhost:8793/';
const senha = process.env.E2E_SENHA ?? (() => { throw new Error('Defina E2E_SENHA'); })();
const erros = []; const confere = (r, ok) => { console.log(`   ${ok ? 'ok' : 'FALHOU'} ${r}`); if (!ok) erros.push(r); };
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
const fundo = (p) => p.evaluate(() => getComputedStyle(document.body).backgroundColor);
const escuro = (cor) => { const [r, g, bl] = cor.match(/\d+/g).map(Number); return r + g + bl < 120; };

const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' });
const p = await ctx.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.goto(URL + '#/idade'); await p.waitForTimeout(1200);
confere('aparelho no escuro: app abre escuro', escuro(await fundo(p)) && (await p.evaluate(() => document.documentElement.dataset.tema)) === 'escuro');
await p.locator('#nascimento').fill('15/03/1990'); await p.getByRole('button', { name: /Continuar/ }).click(); await p.waitForTimeout(2000);
await p.goto(URL + '#/entrar'); await p.locator('#email').fill('e2e.tempo@bovair.com.br'); await p.locator('#senha').fill(senha);
await p.getByRole('button', { name: /^Entrar/ }).click(); await p.waitForTimeout(4000);
await p.goto(URL + '#/perfil'); await p.waitForTimeout(2500);
confere('Perfil mostra Aparência em Automático', (await p.getByRole('radio', { name: 'Automático' }).getAttribute('aria-checked')) === 'true');
await p.getByRole('radio', { name: 'Claro' }).click(); await p.waitForTimeout(300);
confere('escolher Claro clareia na hora', !escuro(await fundo(p)));
await p.reload(); await p.waitForTimeout(2500);
confere('Claro continua depois de reabrir', !escuro(await fundo(p)) && (await p.getByRole('radio', { name: 'Claro' }).getAttribute('aria-checked')) === 'true');
await p.getByRole('radio', { name: 'Automático' }).click(); await p.waitForTimeout(300);
confere('voltar a Automático segue o aparelho (escuro)', escuro(await fundo(p)));
await ctx.close();

const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'light' });
const p2 = await c2.newPage();
await p2.goto(URL + '#/idade'); await p2.waitForTimeout(1200);
confere('aparelho no claro: app abre claro', !escuro(await fundo(p2)));
await c2.close(); await b.close();

console.log('— acessibilidade no tema escuro');
const r = spawnSync(process.execPath, ['tools/e2e/acessibilidade.mjs'], { env: { ...process.env, TEMA: 'escuro' }, encoding: 'utf8' });
console.log(r.stdout.split('\n').filter((l) => !/agent-proxy|open-meteo|openstreetmap/.test(l)).slice(-12).join('\n'));
confere('auditoria de acessibilidade passa no escuro', r.status === 0);

if (erros.length) { console.log(`\n${erros.length} falha(s)`); for (const e of erros) console.log('   FALHOU', e); process.exit(1); }
console.log('\nTudo certo.');
