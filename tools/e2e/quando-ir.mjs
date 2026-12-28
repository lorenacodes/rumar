/** Quando dá para ir (D-112): sem a pergunta "data fechada?"; com o dinheiro da pessoa, o app mostra o mês em que a
 *  viagem cabe (passagem real de cada mês) e tocar num mês escolhe a data e põe a passagem na conta.
 *  Sem e com conta. Se a fonte não tiver preço para a rota, diz e confere só o resto. */
import { chromium } from 'playwright';
import { passo } from './lib/passos.mjs';
import { comConta as logar, semCidade } from './lib/conta.mjs';
const URL = process.env.URL ?? 'http://localhost:8793/';
const senha = process.env.E2E_SENHA ?? (() => { throw new Error('Defina E2E_SENHA'); })();
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
const erros = []; const confere = (r, ok) => { console.log(`   ${ok ? '✓' : '✗'} ${r}`); if (!ok) erros.push(r); };
const reais = (t) => Number((t.match(/R\$\s?([\d.]+)/)?.[1] ?? '0').replace(/\./g, ''));

for (const logado of [false, true]) {
  const nome = logado ? 'com conta' : 'sem conta';
  console.log(`— ${nome}`);
  // D-128: "sem conta" agora é uma conta de teste sem cidade no perfil (e2e.cidades), já entrada.
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR' });
  if (!logado) { await semCidade('e2e.cidades'); await logar(ctx, 'e2e.cidades'); }
  const p = await ctx.newPage();
  p.on('pageerror', (e) => erros.push(`${nome}: ${e.message}`));
  await p.goto(URL + '#/idade'); await p.locator('#nascimento').fill('15/03/1990'); await p.getByRole('button', { name: /Continuar/ }).click(); await p.waitForTimeout(1000);
  if (logado) {
    await p.goto(URL + '#/entrar'); await p.locator('#email').fill('e2e.tempo@bovair.com.br'); await p.locator('#senha').fill(senha);
    await p.getByRole('button', { name: /^Entrar/ }).click(); await p.waitForTimeout(4500);
  }
  await p.goto(URL + '#/viagens/nova?d=br-2927408'); await p.waitForTimeout(3000); // Salvador
  confere(`${nome}: não pergunta mais "data fechada?"`, !(await p.getByText('A data já está fechada?').count()));
  for (let i = 0; i < 2; i++) await p.getByRole('button', { name: 'Mais uma noite' }).click();
  if (await p.locator('#saida').count()) { await p.locator('#saida').fill('São Paulo'); await p.waitForTimeout(1500); await p.getByRole('option').first().click(); }
  await passo(p, 3);
  confere(`${nome}: passo da passagem só tem data e passagem (D-115)`, !(await p.getByText('Quanto você tem?').count()) && await p.getByText('Data de ida').isVisible());
  await p.waitForTimeout(9000);
  // D-121 (ajuste 26/12): sem dinheiro informado, a data vai para o mês de passagem mais barata.
  const meses0 = await p.locator('.quando-ir-mes').evaluateAll((bs) => bs.map((b) => ({ v: Number((b.textContent.match(/R\$\s?([\d.]+)/)?.[1] ?? '0').replace(/\./g, '')), esc: b.className.includes('escolhido') })));
  const menor = Math.min(...meses0.map((m) => m.v));
  confere(`${nome}: sem dinheiro informado, a data começa no mês mais barato (R$ ${menor})`, meses0.length > 0 && meses0.some((m) => m.esc && m.v === menor));
  const q = p.locator('section.quando-ir');
  if (!(await q.count())) { console.log(`   - ${nome}: a fonte não tem preço por mês para a rota; sugestão não conferida`); await p.context().close(); continue; }
  confere(`${nome}: sem dinheiro informado, só a faixa de meses (o voo vem logo abaixo)`, (await q.getAttribute('class')).includes('so-meses') && !(await q.locator('.quando-ir-titulo').count()));
  const precos = await q.locator('.quando-ir-mes').allInnerTexts();
  confere(`${nome}: meses com preço (${precos.length})`, precos.length >= 1 && precos.every((t) => reais(t) > 0));

  await passo(p, 2); { const an = p.getByRole('button', { name: /Anote quanto tem/ }); if (await an.count()) { await an.click(); await p.waitForTimeout(300); } } await p.locator('#guardado').fill('100000'); await passo(p, 3); await p.waitForTimeout(600);
  confere(`${nome}: sem hotel anotado, não diz "dá para ir": diz quanto sobra por dia (D-122)`, /^Em \w+, sobram R\$\s?[\d.]+ por dia\./.test(await q.locator('.quando-ir-titulo').innerText()));
  confere(`${nome}: barra divide o dinheiro entre passagem e sobra`, /Passagem R\$\s?[\d.]+\s+Sobra R\$\s?[\d.]+/.test(await q.locator('.quando-ir-legenda').innerText()) && await q.getByText(/^Você terá R\$/).isVisible());
  confere(`${nome}: cada mês mostra quanto sobra por dia`, (await q.locator('.quando-ir-mes small').count()) === (await q.locator('.quando-ir-mes').count()));
  confere(`${nome}: com dinheiro, a data já é a do mês sugerido (sem botão "Ir em")`, !(await q.getByRole('button', { name: /^Ir em/ }).count()));
  await passo(p, 4); await p.locator('#diaria').fill('200'); await passo(p, 3); await p.waitForTimeout(600);
  confere(`${nome}: com hotel anotado, volta a dizer "Dá para ir em"`, /^Dá para ir em \w+\./.test(await q.locator('.quando-ir-titulo').innerText()) && !(await q.locator('.quando-ir-barra').count()));
  await passo(p, 4); await p.locator('#diaria').fill(''); await passo(p, 3); await p.waitForTimeout(300);
  await passo(p, 2); { const an = p.getByRole('button', { name: /Anote quanto tem/ }); if (await an.count()) { await an.click(); await p.waitForTimeout(300); } } await p.locator('#guardado').fill('1,00'); await p.locator('#mensal').fill('1,00'); await passo(p, 3); await p.waitForTimeout(600);
  confere(`${nome}: com pouco dinheiro, diz que ainda não dá e quanto guardar`, /Ainda não dá/.test(await q.innerText()) && /Guardando R\$\s?[\d.]+ por mês, dá em \w+/.test(await q.innerText()));

  const ultimo = q.locator('.quando-ir-mes').last();
  const valor = reais(await ultimo.innerText());
  await ultimo.click(); await p.waitForTimeout(9000);
  const data = await p.locator('#ida').inputValue();
  confere(`${nome}: tocar no mês escolhe a data (${data})`, (await ultimo.getAttribute('aria-label')).includes(`saindo ${data.slice(8, 10)}/${data.slice(5, 7)}`));
  confere(`${nome}: mês escolhido fica marcado`, (await ultimo.getAttribute('class')).includes('escolhido'));
  confere(`${nome}: a passagem do mês entra na conta (R$ ${valor})`, Math.round(Number((await p.locator('#passagem').inputValue()).replace(/\./g, '').replace(',', '.'))) === valor);
  await p.context().close();
}
await b.close();
if (erros.length) { console.log(`\n${erros.length} falha(s)`); for (const e of erros) console.log('   FALHOU', e); process.exit(1); }
console.log('\nTudo certo.');
