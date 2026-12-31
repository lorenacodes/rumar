/** Para onde dá (D-113): o Início pergunta quanto a pessoa tem; a resposta são destinos com passagem real que cabe.
 *  Sem conta saindo de Aracaju (poucas passagens: oferece Salvador) e com conta (atalho no Início, cidade do perfil).
 *  Tocar num destino abre a Nova viagem com a data do voo, o valor e o aeroporto escolhido. */
import { chromium } from 'playwright';
import { passo } from './lib/passos.mjs';
import { comConta as logar, sessaoDe } from './lib/conta.mjs';
const URL = process.env.URL ?? 'http://localhost:8793/';
const senha = process.env.E2E_SENHA ?? (() => { throw new Error('Defina E2E_SENHA'); })();
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
const erros = []; const confere = (r, ok) => { console.log(`   ${ok ? '✓' : '✗'} ${r}`); if (!ok) erros.push(r); };
const reais = (t) => Number((t.match(/R\$\s?([\d.]+)/)?.[1] ?? 'NaN').replace(/\./g, ''));
const nova = async (w, conta) => { const ctx = await b.newContext({ viewport: { width: w, height: 844 }, locale: 'pt-BR' }); if (conta) await logar(ctx, conta); const p = await ctx.newPage(); p.on('pageerror', (e) => erros.push(e.message)); return p; };
const idade = async (p) => { await p.goto(URL + '#/idade'); await p.locator('#nascimento').fill('15/03/1990'); await p.getByRole('button', { name: /Continuar/ }).click(); await p.waitForTimeout(2500); };

// D-128: sem conta o app não abre. Conta sem cidade no perfil (e2e.bia) chega com o valor pelo link.
// 29/12: a cidade do perfil é obrigatória (conta sem cidade não existe mais). A saída de Aracaju vem do "Trocar",
// que grava a cidade no perfil: guarda a da e2e.bia e devolve no fim.
console.log('— Conta trocando a saída para Aracaju');
const SB = 'https://iunrivtuhwaytmwclmui.supabase.co'; const PK = 'sb_publishable_d6lqjjWeuf81otJOT2xKFA_eWPaY0oG';
const sBia = await sessaoDe('e2e.bia'); const hBia = { apikey: PK, Authorization: `Bearer ${sBia.access_token}`, 'Content-Type': 'application/json' };
const cidadeBia = (await (await fetch(`${SB}/rest/v1/profiles?user_id=eq.${sBia.user.id}&select=origin,origin_city`, { headers: hBia })).json())[0];
const devolverCidade = () => fetch(`${SB}/rest/v1/profiles?user_id=eq.${sBia.user.id}`, { method: 'PATCH', headers: hBia, body: JSON.stringify(cidadeBia) });
let p = await nova(390, 'e2e.bia');
await idade(p);
await p.goto(URL + '#/para-onde-da?v=1500'); await p.waitForTimeout(1500);
confere('abre "Para onde dá" com o valor', p.url().includes('#/para-onde-da?v=1500') && (await p.locator('#valor').inputValue()) === '1.500,00');
await p.getByRole('button', { name: 'Trocar' }).click(); await p.waitForTimeout(500);
await p.locator('#saida').fill('Aracaju'); await p.waitForTimeout(1500); await p.getByRole('option').first().click(); await p.waitForTimeout(14000);
const status = await p.locator('main').innerText();
const cartoes = p.locator('.pod-cartao');
const n = await cartoes.count();
confere(`responde para Aracaju (${n} destinos ou "ainda não dá")`, n > 0 || /ainda não dá|Sem passagens vistas/.test(status));
if (n) {
  const textos = await cartoes.allInnerTexts();
  confere('cada destino diz passagem e quanto sobra, sem passar do valor', textos.every((t) => reais(t.split('Passagem')[1] ?? '') <= 1500 && /Sobram R\$/.test(t)));
  const precos = textos.map((t) => reais(t.split('Passagem')[1] ?? ''));
  confere('do mais barato ao mais caro', precos.every((x, i) => !i || x >= precos[i - 1]));
}
const outra = p.getByRole('button', { name: /Ver saindo de/ });
if (await outra.count()) {
  const nome = (await outra.innerText()).replace('Ver saindo de ', '');
  await outra.click(); await p.waitForTimeout(800);
  confere(`troca para ${nome} e mostra mais destinos`, (await p.locator('.pod-saida').innerText()).includes(`Saindo de ${nome}`) && (await cartoes.count()) > n);
  await p.getByText('Como calculamos').click(); await p.waitForTimeout(300);
  confere('Como calculamos avisa que a ida até lá não está na conta', await p.getByText(`A ida até ${nome} também não está.`).isVisible());
  await p.keyboard.press('Escape');
  await cartoes.first().click(); await p.waitForTimeout(9000);
  const u = new globalThis.URL(p.url().replace('#/', ''));
  confere('abre a Nova viagem com data do voo, valor e aeroporto', u.pathname.endsWith('/viagens/nova') && /^\d{4}-\d{2}-\d{2}$/.test(u.searchParams.get('ida') ?? '') && u.searchParams.get('g') === '1500' && /^[A-Z]{3}$/.test(u.searchParams.get('sai') ?? ''));
  await passo(p, 2); { const an = p.getByRole('button', { name: /Anote quanto tem/ }); if (await an.count()) { await an.click(); await p.waitForTimeout(300); } } const guardadoCampo = await p.locator('#guardado').inputValue();
  await passo(p, 3); const idaCampo = await p.locator('#ida').inputValue();
  confere('Nova viagem com a data e o valor preenchidos', idaCampo === u.searchParams.get('ida') && guardadoCampo === '1.500,00');
} else console.log('   - Aracaju com passagens suficientes hoje; alternativa não conferida');
await p.context().close();
await devolverCidade();

console.log('— Com conta (cidade do perfil), 1366 px');
p = await nova(1366);
await idade(p);
await p.goto(URL + '#/entrar'); await p.locator('#email').fill('e2e.tempo@bovair.com.br'); await p.locator('#senha').fill(senha); await p.getByRole('button', { name: /^Entrar/ }).click(); await p.waitForTimeout(4500);
// 28/12: o atalho mora no Descobrir (mural geral). Conta em viagem abre na cidade: volta ao mural.
await p.goto(URL + '#/descobrir'); await p.waitForTimeout(3000);
if (/[?&]d=/.test(p.url())) { await p.evaluate(() => { location.hash = '#/descobrir'; }); await p.waitForTimeout(2000); }
await p.getByRole('button', { name: 'Escolher cidade' }).click(); await p.waitForTimeout(800); // 28/12: o atalho mora dentro da busca
const atalho = p.getByRole('button', { name: /Não sabe para onde\?/ });
confere('na busca do Descobrir, atalho "Não sabe para onde?"', await atalho.isVisible());
await atalho.click(); await p.waitForTimeout(1000);
confere('cidade de saída vem do perfil (não pergunta)', !(await p.locator('#saida').count()) && /Saindo de /.test(await p.locator('.pod-saida').innerText()));
const cartoes2 = p.locator('.pod-cartao');
await p.locator('#valor').fill('3000'); await p.waitForTimeout(14000);
const m = await cartoes2.count();
confere(`com R$ 3.000 há destinos (${m})`, m > 0);
if (m) {
  confere('em 3 colunas no computador', await p.locator('.pod-lista').evaluate((e) => getComputedStyle(e).gridTemplateColumns.split(' ').length === 3));
  await p.getByRole('button', { name: 'Mais uma pessoa' }).click(); await p.waitForTimeout(14000);
  const t = await cartoes2.first().innerText();
  confere('com 2 pessoas, passagem "para 2"', /para 2/.test(t));
}
await b.close();
if (erros.length) { console.log(`\n${erros.length} falha(s)`); for (const e of erros) console.log('   FALHOU', e); process.exit(1); }
console.log('\nTudo certo.');
