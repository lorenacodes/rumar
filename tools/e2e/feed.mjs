/**
 * Feed de lugares (D-031) no Supabase REAL, sem conta e com conta: destaques por categoria,
 * fotos grandes com crédito, dois toques para salvar, rolagem sem fim, cartão de texto sem foto,
 * "No roteiro" para quem tem viagem na cidade.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { apagarViagem } from './apagar.mjs';
import { comConta as logar } from './lib/conta.mjs';
const todasCidades = async (p) => { await p.waitForURL(/[?&]d=/, { timeout: 10000 }).catch(() => {}); if (/[?&]d=/.test(p.url())) { await p.evaluate(() => { location.hash = '#/descobrir'; }); await p.waitForTimeout(2000); } }; // conta em viagem hoje abre na cidade da viagem; volta ao mural geral
const OUT = process.env.E2E_OUT ?? 'tools/e2e/out/feed';
mkdirSync(OUT, { recursive: true });
const URL = process.env.URL ?? 'http://localhost:8793/';
const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
const erros = [];
const confere = (rotulo, ok) => { console.log(`   ${ok ? '✓' : '✗'} ${rotulo}`); if (!ok) erros.push(`FALHOU: ${rotulo}`); };
async function pagina() {
  const p = await (await logar(await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }))).newPage();
  // A Wikimedia recusa este ambiente (429): por padrão troca as fotos por uma de teste. FOTO_REAL=1 usa as reais.
  if (!process.env.FOTO_REAL) { const jpg = (await import('node:fs')).readFileSync('tools/e2e/foto-teste.jpg'); await p.route(/wikimedia\.org/, (r) => r.fulfill({ status: 200, contentType: 'image/jpeg', body: jpg })); }
  p.on('response', (r) => r.url().includes('supabase.co') && r.status() >= 400 && !r.url().includes('/functions/') && erros.push(`${r.status()} ${r.url().split('?')[0].split('.co')[1]}`));
  p.on('pageerror', (e) => erros.push(`JS: ${e.message.slice(0, 160)}`));
  await p.goto(URL + '#/idade'); await p.locator('#nascimento').fill('15/03/1990'); await p.getByRole('button', { name: /Continuar/ }).click();
  return p;
}

console.log('— Sem conta');
let p = await pagina();
// Descobrir sem escolher cidade (D-036): mural de várias cidades.
// 28/12 (fundadora): o mural geral virou cartas de arrastar. Direita: Quero ir; esquerda: pula; Desfazer volta.
await p.evaluate(() => localStorage.setItem('bovair.descobrir.dica', '1'));
// 29/12 (fundadora): o Descobrir é um feed (avaliações públicas e fileiras); as cartas abrem pelo botão ao lado da busca.
await p.goto(URL + '#/descobrir'); await todasCidades(p);
await p.locator('.vit-fileira').nth(1).waitFor({ timeout: 30000 }).catch(() => {});
confere('Descobrir mostra o feed com fileiras', (await p.locator('.vit-fileira').count()) >= 2);
await p.getByRole('button', { name: 'Escolher lugares arrastando' }).click();
await p.locator('.cartas-arrastar article.carta').first().waitFor({ timeout: 30000 }).catch(() => {}); await p.waitForTimeout(800);
const carta = () => p.locator('.cartas-arrastar article.carta').first();
const primeira = await carta().getAttribute('aria-label').catch(() => null);
confere(`O botão abre as cartas, com foto (${primeira})`, Boolean(primeira) && (await carta().locator('img').count()) === 1);
await p.getByRole('button', { name: `Quero ir: ${primeira}` }).evaluate((e) => e.click()); await p.waitForTimeout(900);
confere('direita salva em Quero ir e passa para a próxima', (await p.locator('.cartas-aviso').innerText()).includes('Quero ir') && (await carta().getAttribute('aria-label')) !== primeira);
await p.getByRole('button', { name: 'Desfazer o último' }).click(); await p.waitForTimeout(600);
confere('Desfazer volta a carta', (await carta().getAttribute('aria-label')) === primeira);
const segunda = primeira;
await p.getByRole('button', { name: `Pular ${segunda}` }).evaluate((e) => e.click()); await p.waitForTimeout(900);
confere('esquerda pula', (await carta().getAttribute('aria-label')) !== segunda);
await p.getByRole('button', { name: 'Desfazer o último' }).click(); await p.waitForTimeout(600);
await p.screenshot({ path: `${OUT}/00-descobrir-geral.png` });
// D-100: o mural geral não tem mais fileira de selos; as curiosidades abrem pela faixa com foto.
confere('mural geral sem fileira de selos', (await p.locator('.mural-selo').count()) === 0);
// A faixa some se a foto da Wikimedia falhar (429 em teste): aí não há o que clicar.
const faixaCur = p.getByRole('button', { name: /^Curiosidades do mundo:/ });
await faixaCur.first().waitFor({ timeout: 15000 }).catch(() => {});
if (await faixaCur.count()) {
  await faixaCur.first().click(); await p.waitForTimeout(2500);
  confere('no mural geral, a faixa abre as Curiosidades do mundo', /#\/curiosos/.test(p.url()));
  await p.goBack(); await p.waitForTimeout(1500);
} else console.log('   (faixa de curiosidades sem foto agora: Wikimedia recusou; passo pulado)');
await p.goto(URL + '#/descobrir?d=fr-paris'); await p.getByRole('heading', { name: /O que viver em Paris/ }).waitFor({ timeout: 20000 }); await p.waitForTimeout(3000);
await p.getByRole('tab', { name: 'Curiosos' }).click(); await p.waitForTimeout(4000);
const curiosos = await p.locator('article.postal').evaluateAll((a) => a.map((x) => x.getAttribute('aria-label')));
confere(`em Paris, selo Curiosos filtra (${curiosos.slice(0, 3).join(', ')})`, curiosos.length >= 4 && curiosos.some((n) => /Catacomb|Lachaise|Crypt/i.test(n ?? '')));
await p.screenshot({ path: `${OUT}/00b-curiosos.png` });
await p.goto(URL + '#/inicio'); await p.waitForTimeout(4000);
// 28/12: a faixa "Lugares curiosos" saiu do Início (os curiosos ficam no Descobrir, conferidos acima).
await p.goto(URL + '#/descobrir'); await todasCidades(p); await p.locator('article.carta').first().waitFor({ timeout: 20000 }).catch(() => {}); await p.waitForTimeout(1000);
// Fundadora (10/12): sem cidades aleatórias no topo; só as da pessoa (viagens, favoritas, a última aberta).
// D-100: no topo, uma busca só ("Para onde você vai?"); sem fileira de cidades nem filtros antes das fotos.
confere('topo com uma busca só', (await p.getByRole('button', { name: 'Escolher cidade' }).count()) === 1 && (await p.getByRole('group', { name: 'Cidades' }).count()) === 0 && (await p.locator('#estado-cidade').count()) === 0);
await p.goto(URL + '#/descobrir?d=br-2927408'); await p.getByRole('heading', { name: /Salvador/ }).waitFor({ timeout: 20000 }); await p.waitForTimeout(1500);
await p.getByRole('button', { name: /Todas as cidades/ }).click(); await p.waitForTimeout(2500);
confere('"Todas as cidades" volta ao mural geral', !/d=/.test(p.url()) && (await p.getByRole('heading', { name: 'Lugares para conhecer.' }).count()) === 1);
await p.getByRole('button', { name: 'Escolher cidade' }).click(); await p.waitForTimeout(800);
// 31/12: a busca aberta é a busca geral (cidades e lugares), no mesmo lugar da fechada.
confere('tocar na busca abre o campo e os filtros de cidade', await p.locator('#busca-geral').isVisible() && await p.locator('#estado-cidade').isVisible());
await p.goto(URL + '#/descobrir?d=br-3304557'); await p.getByRole('heading', { name: /O que viver em Rio/ }).waitFor({ timeout: 20000 }); await p.waitForTimeout(4000);
const posts = p.locator('article.postal');
confere(`feed aparece por padrão (${await posts.count()} posts)`, (await posts.count()) >= 8);
confere('uma fileira de categorias no topo', (await p.getByRole('tablist', { name: 'Categorias' }).getByRole('tab').count()) >= 6 && (await p.locator('.mural-selo').count()) === 0);
confere('primeiros posts têm foto e o crédito fica em Fonte das fotos', (await posts.first().locator('.postal-frente img').count()) === 1 && (await p.getByRole('button', { name: 'Fonte das fotos' }).count()) >= 1);
await p.screenshot({ path: `${OUT}/01-feed-sem-conta.png` });
const nome = await posts.nth(1).getAttribute('aria-label');
await posts.nth(1).locator('.postal-frente').dblclick(); await p.waitForTimeout(400);
confere('dois toques carimbam "Quero ir"', (await posts.nth(1).locator('.postal-carimbo').count()) === 1 && (await posts.nth(1).getByRole('button', { name: /do Quero ir$/ }).count()) === 1);
await p.screenshot({ path: `${OUT}/02-dois-toques.png` });
await p.waitForTimeout(800);
confere('dois toques não abriram o lugar', /descobrir/.test(p.url()));
const antes = await posts.count();
for (let i = 0; i < 6; i++) { await p.mouse.wheel(0, 4000); await p.waitForTimeout(900); }
confere(`rolagem carrega mais (${antes} → ${await posts.count()})`, (await posts.count()) > antes);
await p.getByRole('tab', { name: /^Restaurantes/ }).click(); await p.waitForTimeout(3500);
confere('categoria filtra o mural (Restaurantes)', /restaurante/i.test(await posts.first().innerText()));
await p.screenshot({ path: `${OUT}/03-restaurantes.png` });
for (let i = 0; i < 10; i++) { await p.mouse.wheel(0, 5000); await p.waitForTimeout(700); }
// 26/12 (fundadora): fotos ilustrativas desligadas; no mural só foto real do lugar.
confere('mural sem foto ilustrativa', (await p.locator('.postal-legenda small', { hasText: /foto ilustrativa/ }).count()) === 0);
await posts.first().locator('.postal-frente').click(); await p.waitForTimeout(1500);
confere('um toque abre o lugar', /#\/lugar\//.test(p.url()));
await p.goto(URL + '#/descobrir?d=br-3304557&modo=lista'); await p.waitForTimeout(3000);
confere('"Ver em lista" continua existindo', (await posts.count()) === 0 && (await p.getByRole('button', { name: 'Ver feed' }).count()) === 1);

console.log('— Com conta (tem viagem para o Rio)');
p = await pagina();
await p.goto(URL + '#/entrar'); await p.locator('#email').fill('e2e.tempo@bovair.com.br'); await p.locator('#senha').fill((process.env.E2E_SENHA ?? (() => { throw new Error('Defina E2E_SENHA (senha das contas de teste)'); })()));
await p.getByRole('button', { name: /^Entrar/ }).click(); await p.waitForTimeout(4000);
// Prepara (e apaga no fim) uma viagem futura para o Rio, com a sessão da própria página.
const rioId = await p.evaluate(async () => {
  const k = Object.keys(localStorage).find((x) => x.startsWith('sb-') && x.endsWith('-auth-token'));
  const s = JSON.parse(localStorage.getItem(k));
  const r = await fetch(`https://${k.slice(3, -11)}.supabase.co/rest/v1/trips`, { method: 'POST', headers: { apikey: 'sb_publishable_d6lqjjWeuf81otJOT2xKFA_eWPaY0oG', Authorization: `Bearer ${s.access_token}`, 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: JSON.stringify({ user_id: s.user.id, destino: 'Rio de Janeiro', destino_id: 'br-3304557', data_ida: '2027-03-10', noites: 3, viajantes: 1 }) });
  return (await r.json())[0]?.id;
});
await p.goto(URL + `#/descobrir?d=br-3304557&viagem=${rioId}`); await p.getByRole('button', { name: /No roteiro/ }).first().waitFor({ timeout: 20000 }).catch(() => {}); await p.waitForTimeout(500); // D-100: "No roteiro" só quando veio da viagem
confere('menu com 3 abas (Início é o perfil)', (await p.locator('nav[aria-label="Abas"] button').allInnerTexts()).map((t) => t.split('\n').pop()).join('|') === 'Início|Descobrir|Viagens');
// D-100: o verso do postal (motivos "Combina") saiu da tela limpa; a ordem por afinidade continua.
confere('botão "No roteiro" (já tem viagem para o Rio)', (await p.getByRole('button', { name: /No roteiro/ }).count()) > 0);
await p.screenshot({ path: `${OUT}/05-feed-com-conta.png` });
await p.getByRole('button', { name: /No roteiro/ }).first().click(); await p.waitForTimeout(2000);
// 02/01 (05bf55e): "Adicionar à viagem" abre pelo botão + no alto da página do lugar.
await p.getByRole('button', { name: /^Adicionar .+ à viagem$/ }).first().click().catch(() => {}); await p.waitForTimeout(800);
confere('"No roteiro" abre o lugar com a viagem escolhida', /viagem=/.test(p.url()) && (await p.getByRole('dialog', { name: 'Adicionar à viagem' }).count()) > 0);

await apagarViagem(p, rioId);
console.log('— Amigos dentro do Perfil');
await p.goto(URL + '#/perfil'); await p.waitForTimeout(3000);
const linhaAmigos = p.getByRole('button', { name: /^Amigos/ });
confere('Perfil tem a linha Amigos', (await linhaAmigos.count()) === 1);
await p.screenshot({ path: `${OUT}/06-perfil-amigos.png` });
await linhaAmigos.click(); await p.waitForTimeout(2500);
confere('Amigos abre a busca de pessoas, com Início (perfil) ativo no menu', /#\/perfil\/amigos/.test(p.url()) && (await p.locator('#busca-pessoa').count()) === 1 && (await p.locator('nav[aria-label="Abas"] [aria-current="page"]').innerText()).split('\n').pop() === 'Início');
await p.screenshot({ path: `${OUT}/07-amigos.png` });
await p.goto(URL + '#/social'); await p.waitForTimeout(1500);
confere('endereço antigo /social leva para Amigos', /#\/perfil\/amigos/.test(p.url()));

await b.close();
console.log(erros.length ? `\nERROS:\n${erros.join('\n')}` : '\nTudo certo.');
process.exit(erros.length ? 1 : 0);
