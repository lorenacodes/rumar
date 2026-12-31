/** Busca e filtros (D-084): restaurantes por faixa e cozinha em Recife; cidades por estado e tipo. */
import { chromium } from 'playwright';
import { comConta as logar } from './lib/conta.mjs';
const URL = process.env.URL ?? 'http://localhost:8793/';
const OUT = process.env.OUT;
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
const erros = []; const confere = (r, ok) => { console.log(`   ${ok ? '✓' : '✗'} ${r}`); if (!ok) erros.push(r); };
const p = await (await logar(await b.newContext({ viewport: { width: 390, height: 844 } }))).newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.goto(URL + '#/idade'); await p.locator('#nascimento').fill('15/03/1990'); await p.getByRole('button', { name: /Continuar/ }).click(); await p.waitForTimeout(1500);
await p.goto(URL + '#/descobrir?d=br-2611606'); await p.waitForTimeout(5000);
confere('barra de busca à vista', await p.locator('#busca-lugar').isVisible());
confere('botão Filtros à vista', await p.getByRole('button', { name: /^Filtros/ }).isVisible());
await p.getByRole('tab', { name: /^Restaurantes/ }).click(); await p.waitForTimeout(3000);
await p.getByRole('button', { name: /^Filtros/ }).click();
await p.getByRole('dialog', { name: 'Filtros' }).getByRole('button', { name: 'Em conta' }).click(); await p.waitForTimeout(4000);
const rotulos = await p.locator('main li').allInnerTexts();
confere('"Em conta" traz resultados e todos marcados', rotulos.length > 0 && rotulos.every((t) => /EM CONTA/i.test(t)));
if (OUT) await p.screenshot({ path: `${OUT}/busca-em-conta.png` });
await p.getByRole('dialog', { name: 'Filtros' }).getByRole('button', { name: 'Em conta' }).click();
await p.getByRole('dialog', { name: 'Filtros' }).getByRole('button', { name: 'Japonesa e sushi' }).click(); await p.waitForTimeout(4000);
const jap = await p.locator('main li').allInnerTexts();
confere('cozinha japonesa filtra', jap.length > 0 && jap.every((t) => /japon|sushi/i.test(t)));
await p.getByRole('dialog', { name: 'Filtros' }).getByRole('button', { name: 'Limpar' }).click(); await p.waitForTimeout(500);
await p.getByRole('dialog', { name: 'Filtros' }).getByRole('button', { name: /^Ver / }).click(); await p.waitForTimeout(300);
confere('filtro fecha e some da tela', (await p.getByRole('dialog', { name: 'Filtros' }).count()) === 0);
// "Paço" sozinho agora acha restaurantes do CNPJ ("Espaco ..."); o nome completo não.
await p.locator('#busca-lugar').fill('Paço do Frevo'); await p.waitForTimeout(3000);
confere('em Restaurantes, oferece "Buscar em tudo"', await p.getByRole('button', { name: 'Buscar em tudo' }).isVisible());
await p.getByRole('button', { name: 'Buscar em tudo' }).click(); await p.waitForTimeout(3000);
confere('busca por nome acha o Paço do Frevo', /Paço do Frevo/.test(await p.locator('main').innerText()));
// Cidades
await p.goto(URL + '#/descobrir'); await p.waitForTimeout(4000);
await p.getByRole('button', { name: 'Escolher cidade' }).click(); await p.waitForTimeout(800);
const sec = p.getByRole('region', { name: 'Explorar cidades' });
// 31/12: uma busca só, na mesma barra, para cidades e lugares, sem acento e com erro de digitação.
const barra = await p.locator('.busca-pilula').boundingBox();
confere('a barra aberta fica no mesmo lugar', barra && Math.abs(barra.y - 73) < 30 && (await p.locator('input[type=search]').count()) === 1);
await p.locator('#busca-geral').fill('odoya'); await p.waitForTimeout(3000);
confere('"odoya" acha o restaurante Odoyá', /Odoyá/.test(await p.getByRole('list', { name: 'Resultados' }).innerText().catch(() => '')));
await p.locator('#busca-geral').fill('gramdo'); await p.waitForTimeout(3000);
confere('"gramdo" acha a cidade de Gramado', /^Gramado/.test(await p.getByRole('list', { name: 'Resultados' }).getByRole('button').first().innerText().catch(() => '')));
await p.locator('#busca-geral').fill('');
confere('compacto: sem lista antes de buscar', (await sec.locator('li').count()) === 0);
const altura = (await sec.boundingBox())?.height ?? 999;
confere(`compacto: bloco baixo (${Math.round(altura)} px)`, altura < 180);
await sec.locator('#estado-cidade').selectOption('BA');
await sec.getByRole('group', { name: 'Tipo de viagem' }).getByRole('button', { name: 'Praia' }).click(); await p.waitForTimeout(3000);
if (await sec.getByRole('button', { name: /^Ver mais/ }).count()) await sec.getByRole('button', { name: /^Ver mais/ }).click();
const cidades = await sec.locator('li').allInnerTexts();
confere('cidades de praia da Bahia', cidades.length > 0 && cidades.every((t) => /· BA/.test(t) && /Praia/.test(t)));
await sec.locator('#estado-cidade').selectOption(''); await sec.getByRole('group', { name: 'Tipo de viagem' }).getByRole('button', { name: 'Praia' }).click();
await sec.locator('#estado-cidade').selectOption('PE'); await p.waitForTimeout(3000);
const pe = await sec.locator('li').allInnerTexts();
confere('o estado filtra as cidades', pe.length > 0 && pe.every((t) => /· PE/.test(t)));
if (OUT) { await sec.scrollIntoViewIfNeeded(); await p.screenshot({ path: `${OUT}/busca-cidades.png` }); }
console.log(erros.length ? `ERROS: ${erros.join(' | ')}` : 'Tudo certo.');
await b.close(); process.exit(erros.length ? 1 : 0);
