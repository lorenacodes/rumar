/**
 * Fotos ilustrativas (D-093, 11/12/2026, pedido da fundadora: favoritos e recomendações com imagem).
 * Recife, no Supabase real: restaurantes, cafés e bares sem foto mostram a foto do tipo de comida (nada de letra),
 * nenhuma imagem quebrada, cafés não repetem uma foto só, a página do lugar marca "Foto ilustrativa",
 * museus nunca recebem foto ilustrativa e, com conta, o "Quero ir" mostra o restaurante salvo com imagem.
 */
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { comConta as logar } from './lib/conta.mjs';
const URL = process.env.URL ?? 'http://localhost:8793/';
const SENHA = process.env.E2E_SENHA;
const jpg = readFileSync('tools/e2e/foto-teste.jpg');
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
const falhas = [];
const confere = (r, ok) => { console.log(`   ${ok ? 'ok' : 'FALHOU'} ${r}`); if (!ok) falhas.push(r); };
const RECIFE = 'br-2611606';

async function abrir(comConta) {
  const p = await (await logar(await b.newContext({ viewport: { width: 390, height: 900 } }))).newPage();
  await p.route(/wikimedia\.org/, (r) => r.fulfill({ status: 200, contentType: 'image/jpeg', body: jpg }));
  p.erros = [];
  p.on('console', (m) => m.type() === 'error' && !/tiles|glyph|sprite|ERR_|open-meteo|routing|foto-google/.test(m.text()) && p.erros.push(m.text().slice(0, 140)));
  p.on('pageerror', (e) => p.erros.push(e.message.slice(0, 140)));
  await p.goto(URL + '#/idade'); await p.locator('#nascimento').fill('15/03/1990'); await p.getByRole('button', { name: /Continuar/ }).click(); await p.waitForTimeout(1200);
  if (comConta) {
    await p.goto(URL + '#/entrar'); await p.locator('#email').fill('e2e.cidades@bovair.com.br'); await p.locator('#senha').fill(SENHA);
    await p.getByRole('button', { name: /^Entrar/ }).click(); await p.waitForTimeout(4000);
  }
  return p;
}
async function categoria(p, nome) {
  await p.goto(URL + `#/descobrir?d=${RECIFE}`); await p.waitForTimeout(3500);
  await p.getByRole('tab', { name: new RegExp(nome, 'i') }).first().click(); await p.waitForTimeout(2000);
  // 26/12: a categoria abre no mural; as miniaturas conferidas aqui são as da lista.
  await p.getByRole('button', { name: 'Ver em lista' }).click(); await p.waitForTimeout(4000);
}
/** Miniaturas da lista: quantas têm imagem carregada, quantas são letra, quantas quebraram e quais arquivos. */
const miniaturas = (p) => p.evaluate(() => {
  const itens = [...document.querySelectorAll('[role=tabpanel] li, main li')].filter((li) => li.querySelector('span[style*="width: 72px"]'));
  const r = { total: itens.length, comImagem: 0, letra: 0, quebradas: 0, arquivos: new Set() };
  for (const li of itens) {
    const img = li.querySelector('span[style*="width: 72px"] img');
    if (!img) { r.letra++; continue; }
    if (img.complete && img.naturalWidth === 0) r.quebradas++; else r.comImagem++;
    r.arquivos.add(img.getAttribute('src'));
  }
  return { ...r, arquivos: [...r.arquivos] };
});

console.log('sem conta');
const p = await abrir(false);
await categoria(p, 'Restaurantes');
await p.evaluate(() => document.querySelector('.tela').scrollBy(0, 1200)); await p.waitForTimeout(1500);
const rest = await miniaturas(p);
confere(`restaurantes com imagem, nenhuma letra (${rest.comImagem}/${rest.total}, letra ${rest.letra})`, rest.total >= 8 && rest.letra === 0);
confere(`nenhuma imagem quebrada nos restaurantes (${rest.quebradas})`, rest.quebradas === 0);
confere(`restaurantes com fotos de tipos diferentes (${rest.arquivos.length})`, rest.arquivos.length >= 4);

await categoria(p, 'Cafés');
const cafe = await miniaturas(p);
confere(`cafés com imagem (${cafe.comImagem}/${cafe.total}) e mais de uma foto (${cafe.arquivos.length})`, cafe.letra === 0 && cafe.arquivos.length >= 2);

await categoria(p, 'Museus');
const museus = await p.locator('.foto-ilustrativa').count();
confere(`museus nunca com foto ilustrativa (${museus})`, museus === 0);

await categoria(p, 'Restaurantes');
await p.getByText('Nirá Izakaya').first().click(); await p.waitForTimeout(3500);
const capa = await p.evaluate(() => { const c = document.querySelector('.foto-ilustrativa'); const img = c?.querySelector('img'); return { tem: Boolean(c), marca: c?.textContent ?? '', ok: Boolean(img && img.naturalWidth > 0), chave: c?.getAttribute('data-chave') }; });
confere(`página do lugar com foto ilustrativa marcada (${capa.chave}, "${capa.marca}")`, capa.tem && capa.ok && /Foto ilustrativa/.test(capa.marca) && capa.chave?.startsWith('japonesa'));
confere('sem erro no console', p.erros.length === 0);
if (p.erros.length) console.log('     ', p.erros.join(' | '));
await p.context().close();

if (SENHA) {
  console.log('com conta');
  const c = await abrir(true);
  await categoria(c, 'Restaurantes');
  const nome = 'Sumô Sushi Bar';
  const linha = c.locator('li', { hasText: nome }).first();
  const salvo = await linha.getByRole('button', { name: /Remover|Tirar|salvo/i }).count();
  if (!salvo) { await linha.getByRole('button').last().click(); await c.waitForTimeout(1500); }
  await c.getByRole('tab', { name: /Quero ir/ }).first().click(); await c.waitForTimeout(3500);
  const salvos = await miniaturas(c);
  const temSushi = await c.locator('li', { hasText: nome }).first().locator('img').count();
  confere(`"Quero ir" com o restaurante salvo e imagem (${salvos.comImagem}/${salvos.total})`, temSushi === 1 && salvos.letra === 0 && salvos.quebradas === 0);
  // Desfaz para o teste poder rodar de novo do mesmo jeito.
  if (!salvo) { await c.locator('li', { hasText: nome }).first().getByRole('button').last().click(); await c.waitForTimeout(1200); }
  confere('sem erro no console (com conta)', c.erros.length === 0);
  if (c.erros.length) console.log('     ', c.erros.join(' | '));
} else console.log('   (sem E2E_SENHA: caminho com conta não rodou)');

console.log(falhas.length ? `FALHAS: ${falhas.join(' | ')}` : 'Tudo certo.');
await b.close(); process.exit(falhas.length ? 1 : 0);
