/** Passagem automática (D-111): o voo do dia entra sozinho na conta, sem e com conta; o valor que a pessoa digita
 *  nunca é trocado; resposta antiga não sobrescreve a nova. Preços vêm do cache do Aviasales: se a fonte não tiver
 *  voo no dia escolhido, o teste diz e confere só o resto. */
import { chromium } from 'playwright';
import { passo } from './lib/passos.mjs';
import { comConta as logar, semCidade } from './lib/conta.mjs';
const URL = process.env.URL ?? 'http://localhost:8793/';
const senha = process.env.E2E_SENHA ?? (() => { throw new Error('Defina E2E_SENHA'); })();
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
const erros = []; const confere = (r, ok) => { console.log(`   ${ok ? '✓' : '✗'} ${r}`); if (!ok) erros.push(r); };
const preco = (t) => (t.match(/R\$\s?([\d.]+)/)?.[1] ?? '').replace(/\./g, '');
// Data a uns 55 dias, num dia de semana fixo, para cair em meses que a fonte costuma ter.
const ida = (d) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);

for (const logado of [true, false]) {
  const nome = logado ? 'com conta' : 'sem conta';
  console.log(`— ${nome}`);
  // D-128: "sem conta" agora é uma conta de teste sem cidade no perfil (e2e.ana), já entrada.
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR' });
  if (!logado) { await semCidade('e2e.ana'); await logar(ctx, 'e2e.ana'); }
  const p = await ctx.newPage();
  p.on('pageerror', (e) => erros.push(`${nome}: ${e.message}`));
  await p.goto(URL + '#/idade'); await p.locator('#nascimento').fill('15/03/1990'); await p.getByRole('button', { name: /Continuar/ }).click(); await p.waitForTimeout(1000);
  if (logado) {
    await p.goto(URL + '#/entrar'); await p.locator('#email').fill('e2e.tempo@bovair.com.br'); await p.locator('#senha').fill(senha);
    await p.getByRole('button', { name: /^Entrar/ }).click(); await p.waitForTimeout(4500);
  }
  await p.goto(URL + '#/viagens/nova?d=br-2927408'); await p.waitForTimeout(3000); // Salvador
  if (await p.locator('#saida').count()) { await p.locator('#saida').fill('São Paulo'); await p.waitForTimeout(1500); await p.getByRole('option').first().click(); await p.waitForTimeout(500); }
  for (let i = 0; i < 2; i++) await p.getByRole('button', { name: 'Mais uma noite' }).click(); // 7 noites: a duração com mais preços na fonte
  await passo(p, 3);
  confere(`${nome}: campo sem "0" (vazio ou com o voo visto)`, (await p.locator('#passagem').inputValue()) !== '0' && (await p.locator('#passagem').getAttribute('placeholder')) !== '0');

  // Procura um dia com voo na fonte (até 6 tentativas), trocando a data depressa para provocar respostas fora de ordem.
  let achou = false;
  for (const d of [54, 53, 52, 55, 56, 57]) {
    await p.locator('#ida').fill(ida(d - 20)); await p.waitForTimeout(150); await p.locator('#ida').fill(ida(d)); await p.waitForTimeout(8000);
    const quadro = p.locator('section.voos');
    if (await quadro.count() && /No seu dia/.test(await quadro.innerText())) {
      const valor = preco(await quadro.locator('.voo-destaque').innerText());
      confere(`${nome}: voo do dia ${ida(d)} entrou sozinho na conta (R$ ${valor})`, Math.round(Number((await p.locator('#passagem').inputValue()).replace(/\./g, '').replace(',', '.'))) === Number(valor));
      confere(`${nome}: marcado "Na conta"`, await quadro.locator('.voo-destaque').getByText('Na conta').isVisible());
      const logo = quadro.locator('.voo-destaque .logo-cia img');
      confere(`${nome}: companhia com logo ou nome`, (await logo.count()) ? await logo.evaluate((e) => e.complete && e.naturalWidth > 0 && !!e.alt) : /Azul|Gol|Latam|Voepass|TAP|direto|parada/.test(await quadro.locator('.voo-companhia').first().innerText()));
      achou = true; break;
    }
  }
  if (!achou) console.log(`   - ${nome}: a fonte não tem voo no dia nessas datas; preenchimento automático não conferido`);

  await p.locator('#passagem').fill('999'); await p.locator('#ida').fill(ida(60)); await p.waitForTimeout(8000);
  confere(`${nome}: valor digitado não é trocado ao mudar a data`, (await p.locator('#passagem').inputValue()) === '999,00');
  await p.context().close();
}
await b.close();
if (erros.length) { console.log(`\n${erros.length} falha(s)`); for (const e of erros) console.log('   FALHOU', e); process.exit(1); }
console.log('\nTudo certo.');
