/**
 * Responde o cadastro (POST /auth/v1/signup) sem chegar ao Supabase.
 *
 * 01/01/2027: cada cadastro de verdade manda o e-mail do código pela conta de envio do app
 * (Gmail da Buovai). Endereços de teste em domínios que não existem voltavam como
 * "Endereço não encontrado" (cerca de 200 desde 25/12) e criavam contas falsas no banco.
 * Com isto, o teste confere só a tela e a mensagem do app, sem e-mail e sem conta nova.
 *
 * Uso: const soltar = await cadastroSemEmail(page, 422, { code: 'weak_password', msg: '...' });
 *      ...clique em Criar conta... ; await soltar();
 */
export async function cadastroSemEmail(page, status, corpo) {
  const padrao = /\/auth\/v1\/signup(\?|$)/;
  const handler = (route) => route.request().method() === 'POST'
    ? route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ code: corpo.code, error_code: corpo.code, msg: corpo.msg, message: corpo.msg }) })
    : route.continue();
  await page.route(padrao, handler);
  return () => page.unroute(padrao, handler);
}
