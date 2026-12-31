/** "Onde você já foi?" (31/12): marcar cidades sem foto e sem data vira carimbo no perfil; Bia (amiga) vê; tirar some. */
import { chromium } from 'playwright';
import { comConta, sessaoDe } from './lib/conta.mjs';
const URL = process.env.URL ?? 'http://localhost:8793/';
const SB = 'https://iunrivtuhwaytmwclmui.supabase.co'; const PK = 'sb_publishable_d6lqjjWeuf81otJOT2xKFA_eWPaY0oG';
const OUT = process.env.OUT;
const erros = []; const confere = (r, ok) => { console.log(`   ${ok ? '✓' : '✗'} ${r}`); if (!ok) erros.push(r); };
const ana = await sessaoDe('e2e.ana');
const H = { apikey: PK, Authorization: `Bearer ${ana.access_token}`, 'Content-Type': 'application/json' };
const limpar = () => fetch(`${SB}/rest/v1/cidades_visitadas?user_id=eq.${ana.user.id}`, { method: 'DELETE', headers: H });
await limpar();

// Banco: ninguém marca cidade em nome de outra pessoa.
const bia = await sessaoDe('e2e.bia');
const alheio = await fetch(`${SB}/rest/v1/cidades_visitadas`, { method: 'POST', headers: { ...H, Authorization: `Bearer ${bia.access_token}` }, body: JSON.stringify({ user_id: ana.user.id, destino_id: 'br-4309100' }) });
confere('não marca cidade por outra pessoa', !alheio.ok);

const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await comConta(ctx, 'e2e.ana');
const p = await ctx.newPage();
await p.goto(URL + '#/bem-vindo/ja-fui'); await p.waitForTimeout(6000);
confere('pergunta "Onde você já foi?"', await p.getByRole('heading', { name: 'Onde você já foi?' }).isVisible());
const primeira = p.getByRole('group', { name: 'Cidades mais visitadas' }).getByRole('checkbox').first();
const nomeGrade = await primeira.getAttribute('aria-label');
await primeira.click(); await p.waitForTimeout(800);
await p.locator('#busca-geral').fill('gramdo'); await p.waitForTimeout(3000);
await p.getByRole('list', { name: 'Resultados' }).getByRole('button').first().click(); await p.waitForTimeout(1500);
confere('a busca acha e marca Gramado', /Gramado/.test(await p.getByRole('group', { name: 'Outras cidades marcadas' }).innerText().catch(() => '')));
if (OUT) await p.screenshot({ path: `${OUT}/ja-fui.png` });
await p.getByRole('button', { name: 'Continuar' }).click(); await p.waitForTimeout(2500);
confere('continua para o mapinha', /#\/mapinha/.test(p.url()));
await p.goto(URL + '#/pessoa/eu'); await p.waitForTimeout(7000);
const carimbos = await p.locator('.perfil-carimbos').innerText().catch(() => '');
confere(`viram carimbos no perfil (${nomeGrade} e Gramado)`, carimbos.includes('Gramado') && carimbos.includes(nomeGrade));

// Bia é amiga de Ana: vê os carimbos.
const ctx2 = await b.newContext({ viewport: { width: 390, height: 844 } }); await comConta(ctx2, 'e2e.bia');
const p2 = await ctx2.newPage();
await p2.goto(URL + `#/pessoa/${ana.user.id}`); await p2.waitForTimeout(7000);
confere('a amiga vê o carimbo de Gramado', (await p2.locator('.perfil-carimbos').innerText().catch(() => '')).includes('Gramado'));

// Tirar: some do perfil.
await p.goto(URL + '#/ja-fui'); await p.waitForTimeout(5000);
await p.getByRole('button', { name: 'Tirar Gramado' }).click(); await p.waitForTimeout(1500);
const resto = await (await fetch(`${SB}/rest/v1/cidades_visitadas?select=destino_id&user_id=eq.${ana.user.id}`, { headers: H })).json();
confere('tirar Gramado apaga no banco', Array.isArray(resto) && !resto.some((x) => x.destino_id === 'br-4309100'));
await limpar();
console.log(erros.length ? `ERROS: ${erros.join(' | ')}` : 'Tudo certo.');
await b.close(); process.exit(erros.length ? 1 : 0);
