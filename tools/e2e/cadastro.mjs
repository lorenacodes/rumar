/**
 * Teste de ponta a ponta do cadastro contra o Supabase REAL (não usa dados de exemplo).
 *
 * Antes: recriar (SQL em docs/produto/SENHA_TESTE.md) o usuário de teste "e2e.teste@bovair.com.br" com e-mail não
 * confirmado e o código 48213976 (resumo sha224 de e-mail + código em
 * auth.users.confirmation_token e auth.one_time_tokens) — assim o teste confere o código
 * de verdade no Supabase sem mandar e-mail para ninguém. Depois: apagar esse usuário.
 *
 *   npm run build --workspace @rumar/app && npx vite preview --outDir apps/app/dist --port 8793
 *   node tools/e2e/cadastro.mjs
 */
import { chromium } from 'playwright';
const OUT = process.env.E2E_OUT ?? 'tools/e2e/out';
import { mkdirSync } from 'node:fs';
mkdirSync(OUT, { recursive: true });
const URL = process.env.URL ?? 'http://localhost:8793/';
const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 } });
const p = await ctx.newPage();
const erros = [];
p.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
p.on('response', (r) => r.url().includes('supabase.co') && r.status() >= 400 && erros.push(`${r.status()} ${r.request().method()} ${r.url().split('?')[0].split('.co')[1]}`));
let n = 0;
const texto = async (max = 200) => (await p.locator('main').first().innerText()).replace(/\s+/g, ' ').slice(0, max);
const passo = async (nome) => { await p.waitForTimeout(700); n++; await p.screenshot({ path: `${OUT}/${String(n).padStart(2, '0')}-${nome}.png` }); console.log(`${n}. ${nome} → tela ${await p.locator('main').first().getAttribute('data-tela').catch(() => '?')}`); };

console.log('— 1. Abrir sem conta');
await p.goto(URL); await passo('abrir-app');
console.log('— 2. Idade → Início com destinos (onboarding curto, D-028)');
await p.goto(URL + '#/idade'); await p.locator('#nascimento').fill('15/03/1990'); await p.getByRole('button', { name: /Continuar/ }).click(); await p.waitForTimeout(2000); await passo('inicio-sem-conta');
console.log('    vai direto ao Início:', p.url().endsWith('#/inicio'), '|', await texto(120));
console.log('— 4. Preencher dados');
// 31/12 (D-185): o Início sem conta é o baralho; o formulário abre no fim dele ou direto pela rota.
await p.goto(URL + '#/conta/criar'); await p.waitForTimeout(1500); await passo('formulario');
await p.locator('#nome').fill('Teste E2E'); await p.locator('#senha').fill((process.env.E2E_SENHA ?? (() => { throw new Error('Defina E2E_SENHA (senha das contas de teste)'); })()));
// 26/12: o aceite é o próprio toque em Criar conta (sem caixinha).
await p.locator('#email').fill('e2e.teste@dominio-que-nao-existe-bovair.com.br');
// 01/01/2027: antes o cadastro ia de verdade ao Supabase, que reenviava a confirmação para esse domínio inexistente a
// cada rodada (e-mail que volta com erro prejudica o envio do projeto) e a mensagem nem aparecia. Agora a recusa do
// Supabase é simulada só neste navegador: testa a tela do app sem mandar e-mail, e a mensagem passa a ser conferida.
let pedidoCadastro = 0;
await p.route('**/auth/v1/signup**', (rota) => { pedidoCadastro++; return rota.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: 400, error_code: 'email_address_invalid', msg: 'Email address is invalid' }) }); });
await p.getByRole('button', { name: /^Criar conta/ }).click(); await p.waitForTimeout(2500); await passo('email-inexistente');
const msgEmail = await p.getByText(/Esse e-mail não existe/).first().innerText().catch(() => undefined); // o formulário fica fora do <main>
console.log('    mensagem:', msgEmail);
if (!pedidoCadastro) erros.push('e-mail inexistente: o app não tentou cadastrar');
if (!msgEmail) erros.push('e-mail inexistente: o app não disse que o e-mail não existe');
await p.unroute('**/auth/v1/signup**');
// A recusa simulada aparece como 400 na lista de respostas; tira só ela (é esperada).
erros.splice(0, erros.length, ...erros.filter((e) => !/^400 POST \/auth\/v1\/signup$/.test(e) && e !== 'Failed to load resource: the server responded with a status of 400 (Bad Request)'));
console.log('— 5. Código (usuário de teste com código conhecido no banco; nenhum e-mail enviado)');
await p.evaluate(() => localStorage.setItem('bovair.cadastro', JSON.stringify({ state: { email: 'e2e.teste@bovair.com.br', tipoCodigo: 'signup', enviadoEm: Date.now(), erros: 0 }, version: 1 })));
await p.goto(URL + '#/conta/codigo'); await p.reload(); await passo('tela-codigo');
console.log('    ', (await texto(400)).match(/Enviamos[^.]*\./)?.[0]);
await p.locator('#codigo').fill('123'); await p.getByRole('button', { name: /Confirmar/ }).click(); await passo('codigo-curto');
console.log('    mensagem:', (await texto(2000)).match(/Digite os \d+ números do código\./)?.[0]);
await p.locator('#codigo').fill('11112222'); await p.getByRole('button', { name: /Confirmar/ }).click(); await p.waitForTimeout(2500); await passo('codigo-errado');
console.log('    mensagem:', (await texto(2000)).match(/Código incorreto[^.]*\./)?.[0]);
console.log('— 6. Finalizar → escolher o @');
await p.locator('#codigo').fill('48213976'); await p.getByRole('button', { name: /Confirmar/ }).click(); await p.waitForTimeout(4500); await passo('nome-de-usuario');
console.log('    tela do @:', p.url().includes('bem-vindo/usuario'), '|', await texto(160));
await p.locator('#usuario').fill('admin'); await p.waitForTimeout(1500); console.log('    @admin:', (await texto(600)).match(/@admin [^.]*\./)?.[0]);
await p.locator('#usuario').fill('teste.e2e.bovair'); await p.waitForTimeout(1800); console.log('    @teste.e2e.bovair:', (await texto(600)).match(/@teste\.e2e\.bovair [^.]*/)?.[0]);
// 29/12 (fundadora): @ e cidade de onde sai são obrigatórios; sem "Agora não".
if (await p.getByRole('button', { name: 'Agora não' }).count()) erros.push('tela do @ ainda deixa pular');
if (await p.getByRole('button', { name: /Continuar/ }).isEnabled()) erros.push('Continuar liberado sem a cidade');
await p.locator('#cidade-saida').fill('Aracaju'); await p.getByRole('option').first().waitFor({ timeout: 15000 }); await p.getByRole('option').first().locator('button').click(); await p.waitForTimeout(400);
if (!(await p.getByRole('button', { name: /Continuar/ }).isEnabled())) { await p.locator('#usuario').fill(`e2e.novo${Date.now() % 100000}`); await p.waitForTimeout(1800); }
await p.getByRole('button', { name: /Continuar/ }).click();
// Espera a troca de tela (antes, 2,5 s fixos: falhava quando o banco demorava a gravar o @).
await p.waitForURL(/bem-vindo\/perfil/, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(800); await passo('jeito-de-viajar');
// 31/12 (D-184): depois do @ vem o perfil (data de nascimento, gênero e as perguntas do jeito de viajar).
// A data já informada antes (tela de idade) não é pedida de novo.
const naEtapaPerfil = p.url().includes('bem-vindo/perfil');
console.log('    etapa perfil:', naEtapaPerfil, '| pede a data:', (await p.locator('#jeito-nascimento').count()) > 0);
if (!naEtapaPerfil) erros.push('etapa de perfil (data de nascimento) não apareceu depois do @');
if (await p.locator('#jeito-nascimento').count()) { await p.locator('#jeito-nascimento').fill('15031990'); await p.getByRole('button', { name: 'Continuar' }).click(); await p.waitForTimeout(800); }
for (let k = 0; k < 14 && !(await p.locator('.jeito-fim').count()); k++) {
  if (await p.locator('.jeito-foto').count()) { await p.locator('.jeito-foto').first().click(); await p.waitForTimeout(300); await p.getByRole('button', { name: 'Continuar' }).click(); }
  else await p.getByRole('radio').first().click();
  await p.waitForTimeout(900);
}
if (!(await p.locator('.jeito-fim').count())) erros.push('perguntas do perfil não chegaram ao fim');
await p.getByRole('button', { name: 'Começar a explorar' }).click(); await p.waitForTimeout(2500); await passo('cadastro-concluido');
console.log('    seguiu para', p.url().split('#')[1], '|', await texto(160));
if (!p.url().endsWith('#/bem-vindo')) erros.push('Começar a explorar não levou a /bem-vindo');
console.log('— 7. Perfil');
await p.getByRole('button', { name: /Pular por agora|Continuar/ }).click(); await p.waitForTimeout(2500);
// 31/12: depois dos lugares que quer conhecer, "Onde você já foi?" (sem foto).
if (!(await p.getByRole('heading', { name: 'Onde você já foi?' }).isVisible().catch(() => false))) erros.push('não perguntou "Onde você já foi?"');
await p.getByRole('button', { name: /Pular por agora|Continuar/ }).click(); await p.waitForTimeout(1500);
await p.goto(URL + '#/perfil'); await p.waitForTimeout(3000); await passo('perfil');
console.log('   ', await texto(150));
console.log('— 8. Atualizar a página');
await p.reload(); await p.waitForTimeout(3500); await passo('perfil-apos-atualizar');
console.log('   ', await texto(150));
console.log('— 9. Sair e entrar de novo');
await p.getByText('Sair da conta').click(); await p.waitForTimeout(800);
await p.getByRole('button', { name: /^Sair/ }).last().click(); await p.waitForTimeout(2000); await passo('saiu');
if (!(await texto(300)).includes('Até a próxima')) erros.push('depois de sair não mostrou "Até a próxima"');
await p.goto(URL + '#/inicio'); await p.waitForTimeout(1500); console.log('    início depois de sair:', await texto(120));
await p.goto(URL + '#/entrar'); await p.locator('#email').fill('e2e.teste@bovair.com.br'); await p.locator('#senha').fill((process.env.E2E_SENHA ?? (() => { throw new Error('Defina E2E_SENHA (senha das contas de teste)'); })()));
await p.getByRole('button', { name: /^Entrar/ }).click(); await p.waitForTimeout(4500); await passo('entrou-de-novo');
if (p.url().includes('/perfil/sair') || (await texto(400)).includes('Sair do Voalar?')) erros.push('entrou de novo e caiu no "Sair do Voalar?"');
console.log('   ', await texto(160));
console.log('— 10. Fotos dos destinos no Início');
for (const rota of ['#/inicio']) {
  await p.goto(URL + rota); await p.waitForTimeout(4000); await passo('fotos-' + rota.split('/').pop());
  const imgs = await p.locator('img').evaluateAll((l) => l.map((i) => `${i.alt}:${i.complete && i.naturalWidth > 0 ? 'ok' : 'FALHOU'}`));
  console.log('    imagens:', imgs.join(', ') || 'nenhuma');
}
// O 403 do código errado é esperado (passo 5): não conta como erro.
const esperado = (e) => e === '403 POST /auth/v1/verify' || /status of 403/.test(e);
const reais = erros.filter((e) => !esperado(e)); erros.length = 0; erros.push(...reais);
console.log('ERROS:', erros.length ? '\n  ' + erros.join('\n  ') : 'nenhum');
await b.close(); process.exit(erros.length ? 1 : 0);
