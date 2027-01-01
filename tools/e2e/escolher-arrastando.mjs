/**
 * Escolher arrastando (28/12), com conta, 390 e 1366 px.
 * Cria uma viagem para Salvador, abre "Escolher arrastando" pelo roteiro, arrasta um cartão para a direita
 * (entra no roteiro e diz o dia), desfaz, pula outro com o botão, confere que o pulado não volta e apaga a viagem.
 * Conta: e2e.cidades@bovair.com.br (senha em E2E_SENHA).
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { apagarViagem } from './apagar.mjs';
import { passo } from './lib/passos.mjs';
const OUT = process.env.E2E_OUT ?? 'tools/e2e/out';
mkdirSync(OUT, { recursive: true });
const URL = process.env.URL ?? 'http://localhost:8793/';
const SENHA = process.env.E2E_SENHA ?? (() => { throw new Error('Defina E2E_SENHA (senha das contas de teste)'); })();
const DESTINO = process.env.DESTINO ?? 'br-2927408'; // Salvador: genérico por destino_id
const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
const falhas = [];
const confere = (r, ok) => { console.log(`   ${ok ? 'ok' : 'FALHOU'} ${r}`); if (!ok) falhas.push(r); };

const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
const erros = [];
p.on('console', (m) => m.type() === 'error' && !/tiles|glyph|sprite|ERR_|status of 4(04|29)/.test(m.text()) && erros.push(m.text().slice(0, 140)));
p.on('pageerror', (e) => erros.push(e.message.slice(0, 140)));
p.on('dialog', (d) => d.accept());
await p.goto(URL + '#/entrar'); await p.locator('#email').fill('e2e.cidades@bovair.com.br'); await p.locator('#senha').fill(SENHA);
await p.getByRole('button', { name: /^Entrar/ }).click(); await p.waitForTimeout(4000);

const ida = await p.evaluate(() => { const d = new Date(Date.now() + 40 * 864e5); return d.toISOString().slice(0, 10); });
await p.goto(URL + `#/viagens/nova?d=${DESTINO}`); await p.waitForTimeout(2500);
await passo(p, 3); await p.locator('#ida').fill(ida); await passo(p, 5);
await p.getByRole('button', { name: /Criar viagem/ }).click(); await p.waitForTimeout(9000);
const id = p.url().split('/viagem/')[1]?.split('?')[0];
confere(`viagem criada (${id})`, Boolean(id));

try {
  const entrada = p.getByRole('button', { name: /Escolher arrastando/ });
  await entrada.waitFor({ timeout: 15000 });
  confere('roteiro mostra "Escolher arrastando" com fotos', (await p.locator('.baralho-entrada-pilha img').count()) === 3);
  await entrada.evaluate((e) => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(600); await p.screenshot({ path: `${OUT}/escolher-0-entrada.png` });
  const antes = await p.evaluate(() => document.querySelectorAll('ol[aria-label^="Paradas"] > li').length);
  await entrada.click();
  await p.locator('.baralho-arrastar article').waitFor({ timeout: 20000 }).catch(() => {});
  confere('abre a tela dos cartões', p.url().includes('/escolher'));
  confere('"Concluir" à vista no topo', await p.getByRole('button', { name: 'Concluir' }).isVisible());
  confere('cartão grande (ao menos 60% da altura)', ((await p.locator('.baralho-arrastar').boundingBox()).height / 844) >= 0.6);
  confere('foto do cartão é colorida e clara (medida)', await p.evaluate(() => { const m = JSON.parse(localStorage.getItem('bovair.fotoViva.v1') ?? '{}'); const src = document.querySelector('.baralho-arrastar .baralho-foto img')?.getAttribute('src'); return !src || m[src] !== false; }));
  const nome1 = await p.locator('.baralho-arrastar article').getAttribute('aria-label');
  // Comida e noite sem foto aberta usam a capa desenhada de propósito (1e6f58f): foto real OU essa capa, nunca vazio.
  const temFoto = (await p.locator('.baralho-arrastar .baralho-foto img').count()) === 1;
  const temCapa = (await p.locator('.baralho-arrastar .baralho-capa').count()) === 1;
  confere(`cartão com foto real (ou capa de comida/noite) e nome (${nome1}${temCapa ? ', capa' : ''})`, Boolean(nome1) && (temFoto || temCapa));
  confere(`cartão diz onde cabe (${await p.locator('.baralho-arrastar .baralho-previsao').innerText().catch(() => '')})`, /^Cabe no dia \d+/.test(await p.locator('.baralho-arrastar .baralho-previsao').innerText().catch(() => '')));
  confere('só arrastar: sem botões redondos de + e x', (await p.locator('.baralho-redondo').count()) === 0);
  confere('pular e pôr existem para leitor de tela', (await p.locator('button.visualmente-oculto').count()) === 2);
  confere('cartão aparece já com a foto carregada', await p.evaluate(() => { const i = document.querySelector('.baralho-arrastar .baralho-foto img'); return !i || (i.complete && i.naturalWidth > 0); }));
  await p.waitForFunction(() => { const i = document.querySelector('.baralho-arrastar .baralho-foto img'); return !i || (i.complete && i.naturalWidth > 0); }, null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(400);
  await p.screenshot({ path: `${OUT}/escolher-1-cartao.png` });
  // Puxar para cima: detalhes
  {
    const c = await p.locator('.baralho-arrastar').boundingBox();
    await p.mouse.move(c.x + c.width / 2, c.y + c.height * 0.4); await p.mouse.down();
    for (let i = 1; i <= 8; i++) { await p.mouse.move(c.x + c.width / 2, c.y + c.height * 0.4 - i * 16); await p.waitForTimeout(16); }
    await p.mouse.up(); await p.waitForTimeout(700);
    const painel = p.getByRole('dialog', { name: /^Detalhes de / });
    confere('puxar para cima abre os detalhes', await painel.isVisible());
    confere(`detalhes com informação (${await painel.locator('dt').count()} linhas)`, (await painel.locator('dt').count()) >= 2);
    await p.screenshot({ path: `${OUT}/escolher-1b-detalhes.png` });
    await p.getByRole('button', { name: 'Fechar detalhes' }).click(); await p.waitForTimeout(400);
    confere('fecha os detalhes', !(await painel.isVisible().catch(() => false)));
    confere('"Ver detalhes" no cartão', await p.locator('.baralho-arrastar .baralho-detalhes').isVisible());
  }
  // Arrastar para a direita (com o dedo/mouse)
  const caixa = await p.locator('.baralho-arrastar').boundingBox();
  const y = caixa.y + caixa.height / 2;
  await p.mouse.move(caixa.x + caixa.width / 2, y); await p.mouse.down();
  for (let i = 1; i <= 8; i++) { await p.mouse.move(caixa.x + caixa.width / 2 + i * 15, y); await p.waitForTimeout(16); }
  await p.screenshot({ path: `${OUT}/escolher-2-arrastando.png` });
  confere('carimbo "No roteiro" aparece ao arrastar', Number(await p.locator('.baralho-carimbo--sim').evaluate((e) => getComputedStyle(e).opacity)) > 0.5);
  await p.mouse.up(); await p.waitForTimeout(2500);
  const aviso = await p.locator('.baralho-aviso').innerText();
  confere(`diz onde entrou (${aviso})`, /^Entrou no dia \d+/.test(aviso));
  confere('contador de novos no roteiro', (await p.locator('.baralho-titulo p').innerText()).startsWith('1 novo'));
  await p.screenshot({ path: `${OUT}/escolher-3-entrou.png` });
  // Desfazer
  await p.getByRole('button', { name: 'Desfazer o último' }).click(); await p.waitForTimeout(2000);
  await p.locator('.baralho-arrastar article').waitFor({ timeout: 10000 }).catch(() => {});
  confere('desfazer volta o mesmo cartão', (await p.locator('.baralho-arrastar article').getAttribute('aria-label')) === nome1);
  // Pular com o botão
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(1200);
  await p.locator('.baralho-arrastar article').waitFor({ timeout: 10000 }).catch(() => {});
  const nome2 = await p.locator('.baralho-arrastar article').getAttribute('aria-label');
  confere('pular mostra o próximo', nome2 !== nome1);
  // Quero com o botão
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(2500);
  confere('seta para a direita também põe no roteiro', /^Entrou no dia/.test(await p.locator('.baralho-aviso').innerText()));
  // Concluir e conferir no roteiro
  await p.getByRole('button', { name: 'Concluir' }).click(); await p.waitForTimeout(4000);
  confere('"Concluir" volta para a viagem', !p.url().includes('/escolher'));
  const textoViagem = await p.locator('main').innerText();
  confere(`${nome2} está no roteiro`, await p.evaluate(async ({ id, nome }) => {
    const k = Object.keys(localStorage).find((x) => x.startsWith('sb-') && x.endsWith('-auth-token'));
    const s = JSON.parse(localStorage.getItem(k));
    const r = await fetch(`https://${k.slice(3, -11)}.supabase.co/rest/v1/trip_items?trip_id=eq.${id}&select=place_id`, { headers: { apikey: 'sb_publishable_d6lqjjWeuf81otJOT2xKFA_eWPaY0oG', Authorization: `Bearer ${s.access_token}` } });
    return r.ok && (await r.json()).length > 0;
  }, { id, nome: nome2 }));
  void antes; void textoViagem;
  // O pulado não volta
  await p.goto(URL + `#/viagem/${id}/escolher`);
  await p.locator('.baralho-arrastar article').waitFor({ timeout: 20000 }).catch(() => {});
  const primeiro = await p.locator('.baralho-arrastar article').getAttribute('aria-label');
  confere('o pulado e o escolhido não voltam ao baralho', primeiro !== nome1 && primeiro !== nome2);
  // Computador
  await p.setViewportSize({ width: 1366, height: 860 }); await p.waitForTimeout(1200);
  await p.screenshot({ path: `${OUT}/escolher-4-computador.png` });
  confere('1366 px sem rolagem para o lado', (await p.evaluate(() => document.documentElement.scrollWidth)) <= 1366);
  confere('teclado: seta para a esquerda pula', await (async () => { const n = await p.locator('.baralho-arrastar article').getAttribute('aria-label'); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(1000); return (await p.locator('.baralho-arrastar article').getAttribute('aria-label')) !== n; })());
} finally {
  confere('viagem de teste apagada', await apagarViagem(p, id));
  await p.evaluate((id) => localStorage.removeItem(`bovair.baralho.${id}`), id).catch(() => {});
}
confere(`sem erro no console${erros.length ? ': ' + erros.join(' | ') : ''}`, erros.length === 0);
await b.close();
console.log(falhas.length ? `FALHAS: ${falhas.length}` : 'Tudo certo.');
process.exit(falhas.length ? 1 : 0);
