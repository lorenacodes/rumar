/**
 * "Quanto posso gastar hoje" (Dinheiro → Na viagem), com conta, em 390 e 1366 px.
 * Cria uma viagem que começa hoje, confere o limite do dia, anota um gasto grande, confere o aviso de que passou
 * e o limite de amanhã, e apaga a viagem. Conta: e2e.cidades@bovair.com.br (senha em E2E_SENHA).
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { apagarViagem } from './apagar.mjs';
import { passo } from './lib/passos.mjs';
import { comConta as logar } from './lib/conta.mjs';
const OUT = process.env.E2E_OUT ?? 'tools/e2e/out';
mkdirSync(OUT, { recursive: true });
const URL = process.env.URL ?? 'http://localhost:8793/';
const SENHA = process.env.E2E_SENHA ?? (() => { throw new Error('Defina E2E_SENHA (senha das contas de teste)'); })();
const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
const falhas = [];
const confere = (r, ok) => { console.log(`   ${ok ? 'ok' : 'FALHOU'} ${r}`); if (!ok) falhas.push(r); };
const reais = (s) => Number(s.replace(/[^\d,]/g, '').replace(',', '.'));

const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); // entra pela tela, com e2e.cidades
const p = await ctx.newPage();
const erros = [];
p.on('console', (m) => m.type() === 'error' && !/tiles|glyph|sprite|ERR_/.test(m.text()) && erros.push(m.text().slice(0, 140)));
p.on('pageerror', (e) => erros.push(e.message.slice(0, 140)));
p.on('dialog', (d) => d.accept());
await p.goto(URL + '#/idade'); await p.locator('#nascimento').fill('15/03/1990'); await p.getByRole('button', { name: /Continuar/ }).click();
await p.goto(URL + '#/entrar'); await p.locator('#email').fill('e2e.cidades@bovair.com.br'); await p.locator('#senha').fill(SENHA);
await p.getByRole('button', { name: /^Entrar/ }).click(); await p.waitForTimeout(4000);

const hoje = await p.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
await p.goto(URL + '#/viagens/nova?d=fr-paris'); await p.waitForTimeout(2000);
if (!p.url().includes('/viagens/nova')) throw new Error(`Nova viagem redirecionou para ${p.url()} (perfil da conta de teste incompleto?)`);
await passo(p, 3); await p.locator('#ida').fill(hoje); await passo(p, 5);
await p.getByRole('button', { name: /Criar viagem/ }).click(); await p.waitForTimeout(7000);
const id = p.url().split('/viagem/')[1]?.split('?')[0];
confere(`viagem criada (${id})`, Boolean(id));

try {
  await p.getByRole('tab', { name: 'Dinheiro' }).click(); await p.waitForTimeout(800);
  await p.getByRole('tab', { name: 'Na viagem' }).click(); await p.waitForTimeout(800);
  const caixa = p.locator('section[aria-label="Quanto posso gastar hoje"]');
  confere('mostra "Quanto posso gastar hoje" no topo de Na viagem', await caixa.isVisible());
  let t = (await caixa.innerText()).replace(/\s+/g, ' ');
  console.log('   ' + t.slice(0, 120));
  const pode = t.match(/Pode gastar (R\$\s?[\d.,]+)/)?.[1];
  const de = t.match(/Já gastou R\$\s?0 de (R\$\s?[\d.,]+) hoje/)?.[1];
  confere('sem gasto: pode gastar o limite inteiro', Boolean(pode && de && reais(pode) === reais(de) && reais(pode) > 0));
  await p.screenshot({ path: `${OUT}/limite-do-dia-390.png`, fullPage: false });

  // Gasto bem maior que o limite do dia (em reais, para a conta não depender do câmbio).
  const limite = reais(pode ?? '0');
  const gasto = Math.ceil(limite * 2);
  await p.getByRole('button', { name: 'BRL', exact: true }).click().catch(() => {});
  const moeda = p.locator('select').filter({ has: p.locator('option[value="BRL"]') }).first();
  if (await moeda.count()) await moeda.selectOption('BRL').catch(() => {});
  await p.getByLabel('Valor do gasto').fill(String(gasto)); await p.getByLabel('Descrição').fill('Jantar de teste');
  await p.getByRole('button', { name: 'Anotar gasto' }).click(); await p.waitForTimeout(3000);
  t = (await caixa.innerText()).replace(/\s+/g, ' ');
  console.log('   ' + t.slice(0, 120));
  const passou = t.match(/Passou (R\$\s?[\d.,]+) do limite/)?.[1];
  confere('gasto acima do limite: avisa quanto passou', Boolean(passou) && reais(passou) > 0);
  const amanha = t.match(/Amanhã o limite fica (R\$\s?[\d.,]+)/)?.[1];
  confere('diz o limite de amanhã, menor que o de hoje', Boolean(amanha) && reais(amanha) < limite);
  await caixa.getByRole('button', { name: 'Como calculamos' }).click(); await p.waitForTimeout(300);
  confere('"Como calculamos" explica dias que faltam', /dias que faltam/.test(await caixa.innerText()));
  const cor = await caixa.getByRole('button', { name: 'Como calculamos' }).evaluate((e) => getComputedStyle(e).color);
  confere(`"Como calculamos" legível no fundo escuro (${cor})`, cor === 'rgb(255, 255, 255)');
  await p.screenshot({ path: `${OUT}/limite-do-dia-passou-390.png`, fullPage: false });

  await p.setViewportSize({ width: 1366, height: 800 }); await p.waitForTimeout(800);
  const box = await caixa.boundingBox();
  confere(`computador: caixa visível e dentro da coluna (${Math.round(box?.x ?? 0)}..${Math.round((box?.x ?? 0) + (box?.width ?? 0))})`, Boolean(box) && box.x >= 100 && box.x + box.width <= 1266);
  await p.screenshot({ path: `${OUT}/limite-do-dia-1366.png`, fullPage: false });
  confere(`sem erro no console${erros.length ? ': ' + erros.join(' | ') : ''}`, erros.length === 0);
} finally {
  confere('viagem de teste apagada', await apagarViagem(p, id));
  await b.close();
}
console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nTudo certo');
process.exit(falhas.length ? 1 : 0);
