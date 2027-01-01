/**
 * Nomes dos restaurantes do CNPJ com acento (10/12): a Receita tira os acentos; o app mostra "Espaço", não "Espaco".
 * Sem conta (390 e 1366 px) e com conta (390 px; conta e2e.cidades, senha em E2E_SENHA, opcional).
 * Também confere que a busca acha com e sem acento.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { comConta as logar } from './lib/conta.mjs';
const OUT = process.env.E2E_OUT ?? 'tools/e2e/out';
mkdirSync(OUT, { recursive: true });
const URL = process.env.URL ?? 'http://localhost:8793/';
const SENHA = process.env.E2E_SENHA;
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
const falhas = [];
const confere = (r, ok) => { console.log(`   ${ok ? 'ok' : 'FALHOU'} ${r}`); if (!ok) falhas.push(r); };

async function rodada(largura, comConta) {
  const rotulo = `${largura}px ${comConta ? 'com conta' : 'sem conta'}`;
  console.log(rotulo);
  const p = await (await logar(await b.newContext({ viewport: { width: largura, height: largura > 1000 ? 900 : 844 } }))).newPage();
  const erros = [];
  p.on('console', (m) => m.type() === 'error' && !/tiles|glyph|sprite|ERR_/.test(m.text()) && erros.push(m.text().slice(0, 140)));
  p.on('pageerror', (e) => erros.push(e.message.slice(0, 140)));
  await p.goto(URL + '#/idade'); await p.locator('#nascimento').fill('15/03/1990'); await p.getByRole('button', { name: /Continuar/ }).click();
  await p.waitForTimeout(1200);
  if (comConta) {
    await p.goto(URL + '#/entrar'); await p.locator('#email').fill('e2e.cidades@bovair.com.br'); await p.locator('#senha').fill(SENHA);
    await p.getByRole('button', { name: /^Entrar/ }).click(); await p.waitForTimeout(4000);
  }
  await p.goto(URL + '#/descobrir?d=br-2611606'); await p.waitForTimeout(4000);
  await p.getByRole('tab', { name: /^Restaurantes/ }).click(); await p.waitForTimeout(2500);
  for (const termo of ['Espaço Moe', 'espaco moe']) {
    await p.locator('#busca-lugar').fill(termo);
    await p.locator('main').getByText(/Espaço Moe/).first().waitFor({ timeout: 12000 }).catch(() => {}); await p.waitForTimeout(500);
    const texto = await p.locator('main').innerText();
    confere(`busca "${termo}" mostra "Espaço Moe"`, /Espaço Moe/.test(texto));
    confere(`busca "${termo}" não mostra "Espaco"`, !/Espaco/.test(texto));
  }
  await p.screenshot({ path: `${OUT}/nomes-acentos-${largura}${comConta ? '-conta' : ''}.png` });
  await p.locator('#busca-lugar').fill('refeições'); await p.waitForTimeout(3000);
  const itens = await p.locator('main li').allInnerTexts();
  // 01/01/2027: falhou 3 vezes em bateria com 0 itens (nunca isolado). Sem mudar o critério, guarda a prova do estado.
  if (!itens.length) {
    await p.screenshot({ path: `${OUT}/nomes-acentos-zero-${largura}${comConta ? '-conta' : ''}.png` });
    console.log('     diagnóstico: campo =', JSON.stringify(await p.locator('#busca-lugar').inputValue().catch(() => '(sem campo)')), '| endereço =', p.url());
  }
  confere(`"refeições" acha restaurantes, todos com acento (${itens.length})`, itens.length > 0 && !itens.some((t) => /Refeicoes/.test(t)));
  confere('sem erro no console', erros.length === 0);
  if (erros.length) console.log('     ', erros.join(' | '));
  await p.context().close();
}

await rodada(390, false);
await rodada(1366, false);
if (SENHA) await rodada(390, true); else console.log('   (sem E2E_SENHA: caminho com conta não rodou)');
console.log(falhas.length ? `FALHAS: ${falhas.join(' | ')}` : 'Tudo certo.');
await b.close(); process.exit(falhas.length ? 1 : 0);
