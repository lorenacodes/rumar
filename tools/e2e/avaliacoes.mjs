/** Avaliações (D-047) no Supabase REAL: com conta avalia (estrelas, comentário, acessível, gasto), sem conta vê; apaga no fim. */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { comConta as logar } from './lib/conta.mjs';
const OUT = 'tools/e2e/out/avaliacoes'; mkdirSync(OUT, { recursive: true });
const URL = process.env.URL ?? 'http://localhost:8793/';
const LUGAR = 'osm-r4514671'; // Paço Imperial (Rio)
const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
const erros = [];
const confere = (r, ok) => { console.log(`   ${ok ? 'ok ' : 'X  '} ${r}`); if (!ok) erros.push(r); };
async function pagina(entrar) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  if (!entrar) await logar(ctx, 'e2e.bia');
  const p = await ctx.newPage();
  p.on('pageerror', (e) => erros.push(`JS: ${e.message.slice(0, 160)}`));
  await p.goto(URL + '#/idade'); await p.locator('#nascimento').fill('15/03/1990'); await p.getByRole('button', { name: /Continuar/ }).click(); await p.waitForTimeout(1500);
  if (entrar) { await p.goto(URL + '#/entrar'); await p.locator('#email').fill('e2e.tempo@bovair.com.br'); await p.locator('#senha').fill((process.env.E2E_SENHA ?? (() => { throw new Error('Defina E2E_SENHA (senha das contas de teste)'); })())); await p.getByRole('button', { name: /^Entrar/ }).click(); await p.waitForTimeout(4000); }
  return p;
}
console.log('— Com conta: avaliar');
const t = await pagina(true);
await t.goto(URL + `#/lugar/${LUGAR}?avaliar=1`); await t.waitForTimeout(4000);
confere('formulário abre direto (?avaliar=1)', (await t.getByRole('radiogroup', { name: 'Nota' }).count()) === 1);
await t.getByRole('radio', { name: '5 de 5' }).click();
await t.getByLabel(/Comentário/).fill('Teste automático: lindo e gratuito.');
await t.getByRole('radiogroup', { name: /cadeira de rodas/ }).getByRole('radio', { name: 'Em parte' }).click();
await t.getByRole('radiogroup', { name: 'Wi-Fi livre?' }).getByRole('radio', { name: 'Sim' }).click();
const alt0 = await t.getByLabel(/Comentário/).evaluate((e) => e.offsetHeight);
await t.getByLabel(/Comentário/).fill('Teste automático: lindo e gratuito.\nLinha 2\nLinha 3\nLinha 4\nLinha 5');
confere('campo de comentário cresce com o texto', (await t.getByLabel(/Comentário/).evaluate((e) => e.offsetHeight)) > alt0);
await t.getByLabel(/Comentário/).fill('Teste automático: lindo e gratuito.');
await t.getByLabel('Escolher fotos ou vídeos').setInputFiles(['tools/e2e/foto-teste.jpg', 'tools/e2e/foto-teste.jpg', 'tools/e2e/foto-teste.jpg', 'tools/e2e/foto-teste.jpg']);
confere('várias mídias de uma vez (até 10)', (await t.locator('#avaliar img').count()) === 4);
await t.getByRole('button', { name: 'Tirar este arquivo' }).first().click();
await t.getByRole('radiogroup', { name: 'Com qual objetivo você foi?' }).getByRole('radio', { name: 'Cultura' }).click().catch(async () => { await t.getByRole('button', { name: 'Cultura' }).click(); });
confere('valor do passeio só aparece depois do objetivo', (await t.getByLabel(/Quanto pagou no passeio, por pessoa/).count()) === 1);
await t.getByLabel(/Quanto pagou no passeio, por pessoa/).fill('25');
await t.screenshot({ path: `${OUT}/01-formulario.png`, fullPage: true });
await t.getByRole('button', { name: /^(Publicar|Salvar)$/ }).click(); await t.waitForTimeout(3000);
await t.waitForTimeout(5000);
confere('agradece quem conta o valor', (await t.getByText('Seu valor ajuda quem vem depois.', { exact: false }).count()) >= 1);
await t.getByRole('region', { name: 'Avaliações' }).screenshot({ path: `${OUT}/02-publicada.png` }).catch(() => {});
confere('a avaliação mostra as 3 fotos', (await t.getByRole('region', { name: 'Avaliações' }).locator('li img').count()) === 3);
// 02/01: o comentário mais recente aparece também no topo da página; na lista, uma vez só.
confere('publicada e aparece na lista', (await t.getByRole('region', { name: 'Avaliações' }).getByText('Teste automático: lindo e gratuito.').count()) === 1 && (await t.getByRole('button', { name: 'Editar minha avaliação' }).count()) === 1);
confere('e no topo da página do lugar', (await t.getByText('Teste automático: lindo e gratuito.').count()) === 2);
console.log("— Sem conta, pelo link recebido (D-196: prévia), vê a avaliação");
const a = await pagina(false);
await a.goto(URL + `#/lugar/${LUGAR}`); await a.waitForTimeout(4000);
const sec = a.getByRole('region', { name: 'Avaliações' });
// Com 1 avaliação, Wi-Fi, acessibilidade e gasto ficam na própria avaliação (o resumo por contagem vem a partir de 2).
const txSec = await sec.innerText();
confere('resumo com nota, acessibilidade e gasto', /1 avaliação/.test(txSec) && /5,0/.test(txSec) && /Acessível em parte/.test(txSec) && /Wi-Fi livre/.test(txSec) && /R\$\s?25 por pessoa/.test(txSec));
await sec.scrollIntoViewIfNeeded(); await a.screenshot({ path: `${OUT}/02-sem-conta.png` });
confere('outra pessoa pode avaliar também', (await a.getByRole('button', { name: /^Avaliar/ }).count()) >= 1);
// Limpa
t.on('dialog', (d) => d.accept());
await t.getByRole('button', { name: 'Apagar minha avaliação' }).click(); await t.waitForTimeout(2500);
confere('apagou', (await t.getByText('Teste automático: lindo e gratuito.').count()) === 0);
await b.close();
console.log(erros.length ? `ERROS:\n${erros.join('\n')}` : 'Tudo certo.');
process.exit(erros.length ? 1 : 0);
