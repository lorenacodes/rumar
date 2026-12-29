/** Álbum da viagem (D-059): posta uma foto numa viagem já feita, vê a miniatura e apaga. */
import { chromium } from 'playwright';
const URL = process.env.URL ?? 'http://localhost:8793/';
const senha = process.env.E2E_SENHA ?? (() => { throw new Error('Defina E2E_SENHA'); })();
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
const erros = []; const confere = (r, ok) => { console.log(`   ${ok ? '✓' : '✗'} ${r}`); if (!ok) erros.push(r); };
const p = await (await b.newContext({ viewport: { width: 390, height: 1200 } })).newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.goto(URL + '#/idade'); await p.locator('#nascimento').fill('15/03/1990'); await p.getByRole('button', { name: /Continuar/ }).click(); await p.waitForTimeout(1500);
await p.goto(URL + '#/entrar'); await p.locator('#email').fill('e2e.tempo@bovair.com.br'); await p.locator('#senha').fill(senha); await p.getByRole('button', { name: /^Entrar/ }).click(); await p.waitForTimeout(4000);
await p.goto(URL + '#/viagens'); await p.waitForTimeout(3000);
// 28/12: "Já feitas" virou aba.
const feitas = p.getByRole('tab', { name: /Já feitas/ });
if (await feitas.count()) { await feitas.click(); await p.waitForTimeout(800); }
await p.getByRole('button', { name: /Recife/ }).first().click(); await p.waitForTimeout(4000);
// 29/12 (fundadora): um caminho só. "Postar fotos" pergunta o lugar e abre a avaliação dele (foto vai junto com a nota).
await p.getByRole('button', { name: 'Postar fotos' }).click();
confere('pergunta onde foi a foto', await p.getByText('Onde foi a foto?').isVisible());
confere('não tem mais envio solto no álbum', !(await p.getByLabel('Escolher fotos e vídeos').count()));
await p.getByLabel('Procure o lugar da foto').fill('Marco Zero'); await p.waitForTimeout(2500);
await p.locator('section[aria-label="Fotos da viagem"] li button').filter({ hasText: /Marco Zero/ }).first().click(); await p.waitForTimeout(4000);
confere('abre a avaliação do lugar', /#\/lugar\/.+viagem=/.test(p.url()) && (await p.getByRole('radiogroup', { name: 'Nota' }).count()) === 1);
confere('a avaliação aceita fotos', (await p.getByLabel('Escolher fotos ou vídeos').count()) === 1);
console.log(erros.length ? `ERROS: ${erros.join(' | ')}` : 'Tudo certo.');
await b.close(); process.exit(erros.length ? 1 : 0);
