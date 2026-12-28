/**
 * Cidades vizinhas no baralho (28/12): quem vai a uma cidade vê também lugares das cidades até 30 km, com o nome
 * da cidade no cartão. Genérico por DESTINO (padrão: Aracaju, que tem Barra dos Coqueiros do outro lado do rio).
 * PROCURAR (opcional): nome de um lugar que deve aparecer. Pula cartões só no aparelho e apaga a viagem no fim.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { apagarViagem } from './apagar.mjs';
import { passo } from './lib/passos.mjs';
const OUT = process.env.E2E_OUT ?? 'tools/e2e/out';
mkdirSync(OUT, { recursive: true });
const URL = process.env.URL ?? 'http://localhost:8793/';
const SENHA = process.env.E2E_SENHA ?? (() => { throw new Error('Defina E2E_SENHA (senha das contas de teste)'); })();
const DESTINO = process.env.DESTINO ?? 'br-2800308'; // genérico por destino_id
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
  await p.goto(URL + `#/viagem/${id}/escolher`);
  await p.locator('.baralho-arrastar article').waitFor({ timeout: 25000 }).catch(() => {});
  const vistos = [];
  for (let i = 0; i < 90; i++) {
    const a = p.locator('.baralho-arrastar article');
    if (!(await a.count())) break;
    const nome = await a.getAttribute('aria-label');
    const viz = await a.getAttribute('data-vizinha');
    const sub = await a.locator('.baralho-sub').innerText().catch(() => '');
    vistos.push({ nome, viz, sub });
    if (viz && !vistos.some((v) => v.foto)) { await p.screenshot({ path: `${OUT}/vizinha-cartao.png` }); vistos.at(-1).foto = true; }
    await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(450);
    await p.locator('.baralho-arrastar article').waitFor({ timeout: 8000 }).catch(() => {});
  }
  const viz = vistos.filter((v) => v.viz);
  console.log(`   ${vistos.length} cartões, ${viz.length} de cidade vizinha: ${[...new Set(viz.map((v) => v.viz))].join(', ')}`);
  confere('aparecem lugares de cidade vizinha', viz.length > 0);
  confere('cartão de vizinha mostra o nome da cidade', viz.every((v) => v.sub.includes(v.viz)));
  confere('baralho não fica vazio', vistos.length > 0);
  if (process.env.PROCURAR) confere(`${process.env.PROCURAR} aparece`, vistos.some((v) => v.nome === process.env.PROCURAR));
} finally {
  confere('viagem de teste apagada', await apagarViagem(p, id));
  await p.evaluate((id) => localStorage.removeItem(`bovair.baralho.${id}`), id).catch(() => {});
}
confere(`sem erro no console${erros.length ? ': ' + erros.join(' | ') : ''}`, erros.length === 0);
await b.close();
console.log(falhas.length ? `FALHAS: ${falhas.length}` : 'Tudo certo.');
process.exit(falhas.length ? 1 : 0);
