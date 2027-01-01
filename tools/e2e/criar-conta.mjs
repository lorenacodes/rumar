/** Criar conta (app): um aceite só, mostrar senha, exemplo claro na senha e erro que diz o que falta. Não cria conta. */
import { chromium } from 'playwright';
const URL = process.env.URL ?? 'http://localhost:8793/';
const b = await chromium.launch();
const erros = []; const confere = (r, ok) => { console.log(`   ${ok ? '✓' : '✗'} ${r}`); if (!ok) erros.push(r); };
for (const largura of [390, 320]) {
  const p = await (await b.newContext({ viewport: { width: largura, height: 844 } })).newPage();
  p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(URL + '#/idade'); await p.locator('#nascimento').fill('15/03/1990'); await p.getByRole('button', { name: /Continuar/ }).click(); await p.waitForTimeout(1000);
  await p.goto(URL + '#/conta/criar'); await p.waitForTimeout(1500);
  // 26/12: limpo como Instagram. Sem caixinhas: o aceite é o texto sob o botão, com links para ler.
  confere(`${largura}px: aceite em uma linha sob o botão, sem caixinhas`, (await p.getByText(/Ao criar a conta, você aceita os/).count()) === 1 && (await p.getByRole('checkbox').count()) === 0
    && (await p.getByRole('button', { name: 'Termos' }).count()) === 1 && (await p.getByRole('button', { name: 'Política de Privacidade' }).count()) === 1);
  // 31/12 (fundadora: "não parece uma tela de criação de conta"): rótulo à vista sobre cada campo, exemplo dentro.
  confere(`${largura}px: rótulo à vista em cada campo`, await p.getByText('Nome', { exact: true }).isVisible() && await p.getByText('Senha', { exact: true }).isVisible() && (await p.locator('#email').getAttribute('placeholder')) === 'nome@email.com');
  confere(`${largura}px: rota com avião (andamento do cadastro)`, (await p.getByRole('progressbar', { name: 'Cadastro' }).count()) === 1);
  confere(`${largura}px: "Já tem conta? Entrar"`, (await p.getByText(/Já tem conta\?/).count()) === 1);
  await p.locator('#senha').fill('abc12345');
  await p.getByRole('button', { name: 'Mostrar senha' }).click();
  confere(`${largura}px: mostrar senha`, (await p.locator('#senha').getAttribute('type')) === 'text');
  await p.getByRole('button', { name: /Criar conta/ }).click(); await p.waitForTimeout(500);
  confere(`${largura}px: erro diz o que falta (nome)`, (await p.locator('main').innerText()).includes('Escreva seu nome.'));
  // E-mail incompleto: para antes de enviar (este teste nunca cria conta).
  await p.locator('#nome').fill('Teste'); await p.locator('#email').fill('teste@exemplo');
  await p.getByRole('button', { name: /Criar conta/ }).click(); await p.waitForTimeout(500);
  confere(`${largura}px: erro diz o que falta (e-mail)`, (await p.locator('main').innerText()).includes('Confira o e-mail.'));
  confere(`${largura}px: sem rolagem para o lado`, (await p.evaluate(() => document.documentElement.scrollWidth)) <= largura);
}
// Sem passar pela idade: o app abre direto no Início; a data aparece só no cadastro; menor de 18 para.
{
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await p.goto(URL); await p.waitForTimeout(2500);
  // Sem conta: abre a porta de entrada (D-157) com Criar conta grátis e Já tenho conta, sem pedir idade.
  confere('porta de entrada com Criar conta e Já tenho conta, sem pedir idade', /#\/comecar/.test(p.url()) && (await p.locator('#nascimento').count()) === 0
    && await p.getByRole('button', { name: 'Criar conta', exact: true }).isVisible() && await p.getByRole('button', { name: 'Já tenho conta' }).isVisible());
  // 28/12 (D-128 revisto): sem conta dá para navegar; perfil pede conta.
  // 31/12 (D-185): Criar conta abre primeiro o baralho de destinos; o fim do baralho leva ao cadastro.
  await p.getByRole('button', { name: 'Criar conta', exact: true }).click(); await p.waitForTimeout(3000);
  confere('Criar conta abre o baralho de destinos', /#\/inicio/.test(p.url()) && (await p.locator('.bd-cartao').count()) > 0);
  await p.goto(URL + '#/perfil/amigos'); await p.waitForTimeout(2500);
  confere('sem conta, amigos pede conta (volta para a porta)', /#\/comecar/.test(p.url()));
  await p.goto(URL + '#/conta/criar'); await p.waitForTimeout(1500);
  // 31/12 (D-184): o cadastro pede a data de nascimento (confere os 18 anos e adapta o app).
  confere('cadastro pede a data de nascimento', await p.locator('#nascimento').isVisible());
  await p.locator('#nome').fill('Teste'); await p.locator('#email').fill('teste@exemplo.com'); await p.locator('#senha').fill('abc12345');
  await p.getByRole('button', { name: /^Criar conta$/ }).click(); await p.waitForTimeout(800);
  confere('sem a data não cria conta', /#\/conta\/criar/.test(p.url()) && await p.getByText('Confira a data de nascimento.').isVisible());
  await p.locator('#nascimento').fill('01012015'); await p.getByRole('button', { name: /^Criar conta$/ }).click(); await p.waitForTimeout(1200);
  confere('menor de 18 não cria conta', /#\/menor-de-18/.test(p.url()));
}
// 01/01/2027 (auditoria): no baralho, "Amei" e "Não amei" pareciam botões mas não respondiam ao toque (só arrastar).
// Agora respondem; arrastar continua valendo; as pílulas ficam para quem toca.
{
  const bv = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
  const p = await (await bv.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
  await p.goto(URL + '#/inicio'); await p.locator('.bd-ensina-sim').waitFor({ timeout: 30000 });
  const nome = async () => (await p.locator('.bd-cartao:not(.bd-cartao--atras) .bd-info').first().innerText().catch(() => '')).trim();
  const toca = async (sel) => { const bx = await p.locator(sel).boundingBox(); await p.touchscreen.tap(bx.x + bx.width / 2, bx.y + bx.height / 2); await p.waitForTimeout(1200); };
  let antes = await nome(); await toca('.bd-ensina-sim');
  confere('baralho: tocar em "Amei" passa o cartão e guarda no aparelho', antes !== await nome() && JSON.parse(await p.evaluate(() => localStorage.getItem('voalar.quero-ir') ?? '[]')).length === 1);
  antes = await nome(); await toca('.bd-ensina-nao');
  confere('baralho: tocar em "Não amei" passa o cartão sem guardar', antes !== await nome() && JSON.parse(await p.evaluate(() => localStorage.getItem('voalar.quero-ir') ?? '[]')).length === 1);
  confere('baralho: as pílulas continuam para quem toca', (await p.locator('.bd-ensina-sim').count()) === 1);
  const c = await p.locator('.bd-cartao:not(.bd-cartao--atras)').first().boundingBox(); antes = await nome();
  await p.mouse.move(c.x + c.width / 2, c.y + c.height / 2); await p.mouse.down(); await p.mouse.move(c.x + c.width / 2 + 260, c.y + c.height / 2, { steps: 10 }); await p.mouse.up(); await p.waitForTimeout(1200);
  confere('baralho: arrastar para o lado ainda passa o cartão', antes !== await nome());
  await bv.close();
}
// Senha que já vazou na internet: o Supabase recusa (nenhuma conta é criada) e o app diz o motivo em português.
// 01/01/2027: com a proteção desligada (U.2, painel do Supabase), cada rodada criava uma conta real não confirmada
// e mandava e-mail para domínio inexistente (retornos prejudicam o envio de e-mails do projeto). Até U.2 ser ligado,
// a verificação continua reprovando, mas sem criar conta. Depois de ligar: rodar com U2_ATIVO=1.
if (!process.env.U2_ATIVO) confere('senha vazada: PENDENTE U.2 (proteção de senhas vazadas desligada no Supabase; rode com U2_ATIVO=1 depois de ligar)', false);
else {
  const bv = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
  const p = await (await bv.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await p.goto(URL + '#/idade'); await p.locator('#nascimento').fill('15/03/1990'); await p.getByRole('button', { name: /Continuar/ }).click(); await p.waitForTimeout(1000);
  await p.goto(URL + '#/conta/criar'); await p.waitForTimeout(1500);
  await p.locator('#nome').fill('Teste Senha'); await p.locator('#email').fill(`teste.vazada.${Date.now()}@exemplo-inexistente-bovair.com.br`);
  await p.locator('#senha').fill('password123');
  await p.getByRole('button', { name: /^Criar conta/ }).click(); await p.waitForTimeout(4000);
  confere('senha vazada: diz que vazou e pede outra', await p.getByText('Essa senha já vazou na internet. Escolha outra.').isVisible());
  await bv.close();
}
console.log(erros.length ? `ERROS: ${erros.join(' | ')}` : 'Tudo certo.');
await b.close(); process.exit(erros.length ? 1 : 0);
