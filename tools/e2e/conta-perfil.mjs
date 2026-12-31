/**
 * Fluxos sem teste até 31/12: recuperar a senha, editar o nome do perfil (grava, relê e desfaz) e moderação
 * fechada para quem não é moderador (tela e API). A recuperação usa um e-mail que não existe: o Supabase responde
 * igual (não revela quem tem conta) e nenhum e-mail sai, então não gasta o limite de envios.
 * A checagem pela API só mira fotos aprovadas da conta de teste e2e.tempo (a e2e.ana tenta) e grava o mesmo valor que já está lá: mesmo se a
 * regra falhasse, nada mudaria (nunca toca em fotos de pessoas reais).
 */
import { chromium } from 'playwright';
import { comConta, sessaoDe } from './lib/conta.mjs';
const URL = process.env.URL ?? 'http://localhost:8793/';
const SB = 'https://iunrivtuhwaytmwclmui.supabase.co', KEY = 'sb_publishable_d6lqjjWeuf81otJOT2xKFA_eWPaY0oG';
const erros = [];
const confere = (r, ok) => { console.log(`   ${ok ? '✓' : '✗'} ${r}`); if (!ok) erros.push(r); };
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
let original = null, p = null;
try {
  console.log('— Recuperar a senha');
  {
    const q = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    q.on('pageerror', (e) => erros.push(`JS: ${e.message.slice(0, 120)}`));
    await q.goto(URL + '#/conta/esqueci'); await q.waitForTimeout(1500);
    await q.locator('#email').fill('abc'); await q.getByRole('button', { name: 'Enviar link' }).click(); await q.waitForTimeout(800);
    confere('e-mail inválido não avança', /#\/conta\/esqueci/.test(q.url()));
    await q.locator('#email').fill(`ninguem.${Date.now()}@exemplo-inexistente-bovair.com.br`);
    await q.getByRole('button', { name: 'Enviar link' }).click(); await q.waitForTimeout(4000);
    confere('pedido aceito leva para "confira o e-mail"', /#\/conta\/confira-email/.test(q.url()));
  }
  console.log('— Editar o nome (com conta)');
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await comConta(ctx);
    p = await ctx.newPage(); p.on('pageerror', (e) => erros.push(`JS: ${e.message.slice(0, 120)}`));
    await p.goto(URL + '#/perfil/nome'); await p.locator('#nome').waitFor(); await p.waitForTimeout(2500);
    original = await p.locator('#nome').inputValue();
    const novo = `${original} E2E`;
    await p.locator('#nome').fill(novo); await p.getByRole('button', { name: 'Salvar' }).click(); await p.waitForTimeout(2500);
    confere('Salvar volta para o Perfil', /#\/perfil$/.test(p.url()));
    await p.reload(); await p.goto(URL + '#/perfil/nome'); await p.waitForTimeout(3000);
    confere('o nome novo fica gravado (relido do banco)', (await p.locator('#nome').inputValue()) === novo);
    await p.locator('#nome').fill(''); await p.getByRole('button', { name: 'Salvar' }).click(); await p.waitForTimeout(1000);
    confere('nome vazio não é aceito', /#\/perfil\/nome/.test(p.url()));
  }
  console.log('— Moderação fechada para quem não é moderador');
  {
    await p.goto(URL + '#/perfil'); await p.waitForTimeout(2500);
    confere('Perfil não mostra "Moderação de fotos"', (await p.getByText('Moderação de fotos').count()) === 0);
    await p.goto(URL + '#/perfil/moderar'); await p.waitForTimeout(3000);
    confere('abrir /perfil/moderar volta para o Perfil', /#\/perfil$/.test(p.url()));
    const tempo = await sessaoDe(), ana = await sessaoDe('e2e.ana');
    const alvo = await (await fetch(`${SB}/rest/v1/fotos_enviadas?user_id=eq.${tempo.user.id}&status=eq.aprovada&select=id`, { headers: { apikey: KEY, Authorization: `Bearer ${tempo.access_token}` } })).json();
    confere(`há foto aprovada da e2e.tempo para testar (${alvo.length})`, alvo.length > 0);
    const r = await fetch(`${SB}/rest/v1/fotos_enviadas?user_id=eq.${tempo.user.id}&status=eq.aprovada`, { method: 'PATCH', headers: { apikey: KEY, Authorization: `Bearer ${ana.access_token}`, 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: JSON.stringify({ status: 'aprovada' }) });
    const linhas = await r.json().catch(() => []);
    confere('pela API, não consegue moderar foto de outra pessoa', !(Array.isArray(linhas) && linhas.length));
  }
} catch (e) { erros.push(`parou: ${String(e.message).split('\n')[0].slice(0, 200)}`); }
finally {
  // Sempre devolve o nome original da conta de teste.
  if (original && p) {
    try {
      await p.goto(URL + '#/perfil/nome'); await p.locator('#nome').waitFor(); await p.waitForTimeout(2000);
      await p.locator('#nome').fill(original); await p.getByRole('button', { name: 'Salvar' }).click(); await p.waitForTimeout(2500);
      await p.goto(URL + '#/perfil/nome'); await p.waitForTimeout(2500);
      confere('nome original devolvido', (await p.locator('#nome').inputValue()) === original);
    } catch (e) { erros.push(`não devolveu o nome: ${e.message.slice(0, 120)}`); }
  }
  console.log('— Erros:', erros.length ? erros : 'nenhum');
  await b.close(); process.exit(erros.length ? 1 : 0);
}
