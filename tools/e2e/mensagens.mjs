/**
 * Mensagens diretas (29/12/2026), no Supabase REAL. Regras do banco e telas.
 * Ana e Bia são amigas; Tempo não é amigo da Ana. Limpa as mensagens que cria.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const URL = process.env.URL ?? 'http://localhost:8793/';
const OUT = 'tools/e2e/out/mensagens'; mkdirSync(OUT, { recursive: true });
const SENHA = process.env.E2E_SENHA ?? (() => { throw new Error('Defina E2E_SENHA'); })();
const SB = 'https://iunrivtuhwaytmwclmui.supabase.co'; const PK = 'sb_publishable_d6lqjjWeuf81otJOT2xKFA_eWPaY0oG';
const entrar = async (email) => (await (await fetch(`${SB}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: PK, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: SENHA }) })).json());
const ana = await entrar('e2e.ana@bovair.com.br'); const bia = await entrar('e2e.bia@bovair.com.br'); const tempo = await entrar('e2e.tempo@bovair.com.br');
const H = (l) => ({ apikey: PK, Authorization: `Bearer ${l.access_token}`, 'Content-Type': 'application/json' });
const rpc = (l, f, corpo = {}) => fetch(`${SB}/rest/v1/rpc/${f}`, { method: 'POST', headers: l ? H(l) : { apikey: PK, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
const json = async (r) => { try { return await r.json(); } catch { return null; } };
const erros = []; const confere = (r, ok) => { console.log(`   ${ok ? '✓' : '✗'} ${r}`); if (!ok) erros.push(r); };
const criadas = []; // [login, id]
const manda = async (de, para, texto) => { const r = await rpc(de, 'enviar_mensagem_direta', { alvo: para.user.id, texto }); const id = r.ok ? await json(r) : null; if (id) criadas.push([de, id]); return { ok: r.ok, id }; };
const quem = (l, v) => fetch(`${SB}/rest/v1/profiles?user_id=eq.${l.user.id}`, { method: 'PATCH', headers: H(l), body: JSON.stringify({ quem_manda_mensagem: v }) });
const bloquear = (l, alvo, sim) => rpc(l, 'bloquear', { alvo: alvo.user.id, sim });

try {
  await quem(ana, 'amigos');
  // Sem login: nada aberto.
  const anon = await fetch(`${SB}/rest/v1/dm_mensagens?select=id`, { headers: { apikey: PK } });
  confere('sem login: não lê mensagens', anon.status >= 400 || ((await json(anon)) ?? []).length === 0);
  confere('sem login: não manda mensagem', !(await rpc(null, 'enviar_mensagem_direta', { alvo: ana.user.id, texto: 'oi' })).ok);

  // Amigas conversam.
  const m1 = await manda(bia, ana, 'Oi Ana, teste e2e (apagar)');
  confere('amiga manda mensagem', m1.ok && Boolean(m1.id));
  const nao = await json(await rpc(ana, 'mensagens_nao_lidas'));
  confere('Ana tem não lida', Number(nao) >= 1);
  const lista = (await json(await rpc(ana, 'minhas_conversas'))) ?? [];
  const conv = lista.find((c) => c.outro === bia.user.id);
  confere('conversa aparece na lista da Ana', Boolean(conv) && conv.ultima_texto.includes('teste e2e'));
  await rpc(ana, 'marcar_mensagens_lidas', { conversa: conv?.conversa_id });
  confere('marcar como lidas zera a conversa', ((await json(await rpc(ana, 'minhas_conversas'))) ?? []).find((c) => c.outro === bia.user.id)?.nao_lidas === 0);
  confere('texto vazio é recusado', !(await manda(ana, bia, '   ')).ok);
  confere('texto acima de 2000 letras é recusado', !(await manda(ana, bia, 'x'.repeat(2001))).ok);

  // Quem não é amigo: só se a Ana aceitar qualquer pessoa.
  confere('não amigo não manda (Ana: só amigos)', !(await manda(tempo, ana, 'Oi, teste e2e (apagar)')).ok);
  confere('Tempo não lê a conversa das duas', ((await json(await fetch(`${SB}/rest/v1/dm_mensagens?select=id&conversa_id=eq.${conv?.conversa_id}`, { headers: H(tempo) }))) ?? []).length === 0);
  await quem(ana, 'todos');
  const m2 = await manda(tempo, ana, 'Oi Ana, teste e2e (apagar)');
  confere('com "qualquer pessoa", não amigo manda', m2.ok);
  await quem(ana, 'amigos');
  const m3 = await manda(ana, tempo, 'Resposta teste e2e (apagar)');
  confere('Ana responde mesmo voltando a "só amigos"', m3.ok);
  confere('Tempo responde em conversa que a Ana já escreveu', (await manda(tempo, ana, 'De novo, teste e2e (apagar)')).ok);

  // Bloqueio corta tudo.
  await bloquear(ana, tempo, true);
  confere('bloqueado não manda', !(await manda(tempo, ana, 'bloqueado teste e2e (apagar)')).ok);
  confere('bloqueado não vê a conversa', !((await json(await rpc(tempo, 'minhas_conversas'))) ?? []).some((c) => c.outro === ana.user.id));
  await bloquear(ana, tempo, false);
  confere('apagar mensagem dos outros é recusado', (await json(await rpc(tempo, 'apagar_minha_mensagem', { mensagem: m1.id }))) === false);

  // --- Telas ---
  const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
  const sessao = async (email) => {
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
    p.on('pageerror', (e) => erros.push(`${email}: ${e.message}`));
    await p.goto(URL + '#/idade'); await p.locator('#nascimento').fill('15/03/1990'); await p.getByRole('button', { name: /Continuar/ }).click(); await p.waitForTimeout(1200);
    await p.goto(URL + '#/entrar'); await p.locator('#email').fill(email); await p.locator('#senha').fill(SENHA); await p.getByRole('button', { name: /^Entrar/ }).click(); await p.waitForTimeout(4000);
    return p;
  };
  const pb = await sessao('e2e.bia@bovair.com.br');
  await pb.goto(URL + `#/pessoa/${ana.user.id}`); await pb.waitForTimeout(5000);
  confere('perfil da amiga tem botão Mensagem', await pb.getByRole('button', { name: 'Mensagem', exact: true }).isVisible());
  await pb.getByRole('button', { name: 'Mensagem', exact: true }).click(); await pb.waitForTimeout(3500);
  confere('conversa mostra a mensagem anterior', (await pb.getByText('Oi Ana, teste e2e (apagar)').count()) >= 1);
  await pb.getByLabel('Escreva sua mensagem').fill('Pela tela, teste e2e (apagar)');
  await pb.getByRole('button', { name: 'Enviar' }).click(); await pb.waitForTimeout(2500);
  confere('mensagem enviada aparece na conversa', (await pb.getByText('Pela tela, teste e2e (apagar)').count()) === 1);
  await pb.screenshot({ path: `${OUT}/01-conversa.png` });
  const pa = await sessao('e2e.ana@bovair.com.br');
  await pa.goto(URL + '#/pessoa/eu'); await pa.waitForTimeout(5000);
  confere('topo do perfil tem Mensagens com não lidas', (await pa.getByRole('button', { name: /^Mensagens \(\d+ não lidas\)/ }).count()) === 1);
  await pa.getByRole('button', { name: /^Mensagens/ }).click(); await pa.waitForTimeout(3500);
  confere('lista mostra a conversa com a Bia', (await pa.locator('.dm-lista li').count()) >= 1);
  await pa.screenshot({ path: `${OUT}/02-lista.png` });
  const larg = await pa.evaluate(() => document.documentElement.scrollWidth);
  confere('390 px: sem rolagem para o lado', larg <= 390);
  const pt = await sessao('e2e.tempo@bovair.com.br');
  await pt.goto(URL + `#/pessoa/${bia.user.id}`); await pt.waitForTimeout(5000);
  const biaQuem = await json(await fetch(`${SB}/rest/v1/profiles?select=quem_manda_mensagem&user_id=eq.${bia.user.id}`, { headers: H(bia) }));
  if (biaQuem?.[0]?.quem_manda_mensagem === 'amigos') confere('não amigo não vê botão Mensagem (só amigos)', (await pt.getByRole('button', { name: 'Mensagem', exact: true }).count()) === 0);
  // Mensagens que a tela criou entram na limpeza.
  for (const [l, quemL] of [[bia, 'bia']]) {
    const c = await json(await rpc(l, 'conversa_com', { alvo: ana.user.id }));
    const ms = (await json(await fetch(`${SB}/rest/v1/dm_mensagens?select=id,autor,texto&conversa_id=eq.${c}`, { headers: H(l) }))) ?? [];
    for (const m of ms) if (m.autor === l.user.id && m.texto.includes('teste e2e')) criadas.push([l, m.id]);
    void quemL;
  }
  await b.close();
} finally {
  await quem(ana, 'amigos');
  await bloquear(ana, tempo, false);
  for (const [l, id] of criadas) await rpc(l, 'apagar_minha_mensagem', { mensagem: id });
}
console.log(erros.length ? `ERROS:\n${erros.join('\n')}` : 'Tudo certo.');
process.exit(erros.length ? 1 : 0);
