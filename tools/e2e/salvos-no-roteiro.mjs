/**
 * 01/01/2027: descoberta, lugares salvos e roteiro trabalhando juntos (Supabase REAL, conta e2e.ana, Belo Horizonte).
 * - Coração nos cartões de passagem do Descobrir: marca, recarrega, aparece marcado também na cidade; desmarca.
 * - Sem conta: o coração não grava e mostra "Crie uma conta para guardar destinos".
 * - Lugares salvos na cidade aparecem no resumo da nova viagem; só os marcados entram no roteiro.
 * - Na aba Roteiro, o salvo que ficou de fora aparece com "Pôr 1 no roteiro"; depois some e não repete.
 * Limpa no fim o que criou (viagem, salvos e o destino favorito), pela API com a sessão da própria conta.
 *   URL=http://localhost:5173/ E2E_SENHA=... node tools/e2e/salvos-no-roteiro.mjs
 */
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { comConta, sessaoDe } from './lib/conta.mjs';

const URL = process.env.URL ?? 'http://localhost:5173/';
const cfg = readFileSync(new globalThis.URL('../../apps/app/src/config.ts', import.meta.url), 'utf8');
const SB = /https:\/\/[a-z0-9]+\.supabase\.co/.exec(cfg)?.[0];
const CHAVE = /sb_publishable_[A-Za-z0-9_-]+/.exec(cfg)?.[0];
const CIDADE = 'br-3106200';
const A = 'wd-q16497093'; // Basílica de Nossa Senhora de Lourdes
const B = 'osm-w115658334'; // Centro Cultural UFMG
const erros = [];
const OUT = process.env.E2E_OUT ?? 'tools/e2e/out';
const DSF = Number(process.env.DSF ?? 1);
const confere = (rotulo, ok) => { console.log(`   ${ok ? '✓' : '✗'} ${rotulo}`); if (!ok) erros.push(rotulo); };
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined;
const b = await chromium.launch({ proxy });

async function api(metodo, caminho, corpo) {
  const s = await sessaoDe('e2e.ana');
  const r = await fetch(`${SB}/rest/v1/${caminho}`, { method: metodo, headers: { apikey: CHAVE, Authorization: `Bearer ${s.access_token}`, 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: corpo ? JSON.stringify(corpo) : undefined });
  return r.ok ? r.json().catch(() => null) : null;
}
async function limpar() {
  const s = await sessaoDe('e2e.ana');
  const trips = (await api('GET', `trips?select=id&user_id=eq.${s.user.id}&destino_id=eq.${CIDADE}`)) ?? [];
  for (const t of trips) await api('DELETE', `trips?id=eq.${t.id}`);
  await api('DELETE', `saved_places?user_id=eq.${s.user.id}&place_id=in.(${A},${B})`);
  await api('DELETE', `favorite_destinations?user_id=eq.${s.user.id}&destino_id=eq.${CIDADE}`);
}

try {
  console.log('— Sem conta: o coração do cartão pede conta');
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: DSF });
    const p = await ctx.newPage();
    await p.goto(URL + '#/descobrir');
    // 01/01/2027: sem conta o Descobrir pergunta de onde a pessoa sai; a cidade fica só no aparelho e as passagens aparecem.
    await p.locator('#vit-saida').fill('Recif'); await p.getByRole('option', { name: /^Recife/ }).first().click();
    confere('sem conta: "De onde você sai?" some depois de escolher', await p.locator('#vit-saida').waitFor({ state: 'detached', timeout: 15000 }).then(() => true, () => false));
    confere('sem conta: a cidade fica só no aparelho (plano)', (await p.evaluate(() => localStorage.getItem('bovair.plano') ?? '')).includes('REC'));
    const fil = p.locator('section.vit-fileira[aria-label^="Passagens"], section.vit-fileira[aria-label^="Para onde voar"]').first();
    const tem = await fil.waitFor({ state: 'attached', timeout: 40000 }).then(() => true, () => false);
    if (tem) {
      await fil.scrollIntoViewIfNeeded();
      await fil.locator('.coracao-no-cartao .coracao-quero').first().click();
      confere('aparece "Crie uma conta para guardar destinos"', await p.getByText('Crie uma conta para guardar destinos.').isVisible());
      confere('coração continua desmarcado', (await fil.locator('.coracao-no-cartao .coracao-quero').first().getAttribute('aria-pressed')) === 'false');
      await p.getByRole('button', { name: 'Criar conta' }).click(); await p.waitForTimeout(800);
      confere('"Criar conta" leva ao cadastro', /#\/conta\/criar/.test(p.url()));
    } else {
      // Sem conta o Descobrir não sabe de onde a pessoa sai (sem passagens): o mesmo coração fica na cidade.
      await p.goto(URL + `#/cidade/${CIDADE}`); await p.locator('.cidade-rodape .coracao-quero').waitFor({ timeout: 20000 });
      await p.locator('.cidade-rodape .coracao-quero').click();
      confere('cidade: aparece "Crie uma conta para guardar destinos"', await p.getByText('Crie uma conta para guardar destinos.').isVisible());
      confere('cidade: coração continua desmarcado', (await p.locator('.cidade-rodape .coracao-quero').getAttribute('aria-pressed')) === 'false');
      await p.screenshot({ path: `${OUT}/salvos-sem-conta.png` });
      await p.getByRole('button', { name: 'Entrar', exact: true }).click(); await p.waitForTimeout(800);
      confere('"Entrar" leva ao login', /#\/entrar/.test(p.url()));
    }
    await ctx.close();
  }

  await limpar();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: DSF });
  await comConta(ctx, 'e2e.ana');
  const p = await ctx.newPage();

  console.log('— Coração no cartão de passagem (com conta)');
  await p.goto(URL + '#/descobrir');
  const fil = p.locator('section.vit-fileira[aria-label^="Passagens"]').first();
  await fil.waitFor({ state: 'attached', timeout: 40000 }); await fil.scrollIntoViewIfNeeded();
  const cartao = fil.locator('.cartao-com-coracao', { has: p.locator('[aria-label^="Belo Horizonte"]') }).first();
  const haBH = await cartao.count();
  const alvo = haBH ? cartao : fil.locator('.cartao-com-coracao').first();
  const nomeCidade = (await alvo.locator('.perto-cartao b').textContent())?.trim();
  const coracao = alvo.locator('.coracao-quero');
  await p.waitForTimeout(1500);
  const antes = await coracao.getAttribute('aria-pressed');
  await coracao.click(); await p.waitForTimeout(1500);
  confere(`marcou ${nomeCidade} pelo cartão`, (await coracao.getAttribute('aria-pressed')) !== antes);
  await coracao.click(); await coracao.click(); await p.waitForTimeout(2500); // dois toques seguidos: vale o último (marcado)
  confere('dois toques seguidos: vale o último', (await coracao.getAttribute('aria-pressed')) !== antes);
  await p.reload(); await fil.waitFor({ state: 'attached', timeout: 40000 }); await fil.scrollIntoViewIfNeeded(); await p.waitForTimeout(2500);
  confere('continua marcado depois de recarregar', (await coracao.getAttribute('aria-pressed')) !== antes);
  await alvo.scrollIntoViewIfNeeded(); await p.screenshot({ path: `${OUT}/salvos-cartao.png` });
  if (haBH) {
    const favs = (await api('GET', `favorite_destinations?select=chave&destino_id=eq.${CIDADE}`)) ?? [];
    confere('uma linha só no banco (sem duplicar)', favs.length === 1);
    await p.goto(URL + `#/cidade/${CIDADE}`); await p.locator('.cidade-rodape .coracao-quero').waitFor(); await p.waitForTimeout(1500);
    confere('a cidade mostra o mesmo coração marcado', (await p.locator('.cidade-rodape .coracao-quero').getAttribute('aria-pressed')) === 'true');
    await p.locator('.cidade-rodape .coracao-quero').click(); await p.waitForTimeout(1500);
    await p.goto(URL + '#/descobrir'); await fil.waitFor({ state: 'attached', timeout: 40000 }); await fil.scrollIntoViewIfNeeded(); await p.waitForTimeout(1500);
    confere('desmarcado na cidade, desmarcado no cartão', (await coracao.getAttribute('aria-pressed')) === 'false');
  } else {
    await coracao.click(); await p.waitForTimeout(1500);
    console.log('   (Belo Horizonte não estava na fileira hoje: sincronia com a cidade pulada)');
  }

  console.log('— Lugares salvos entram no planejamento');
  for (const id of [A, B]) {
    await p.goto(URL + `#/lugar/${id}`);
    const q = p.getByRole('button', { name: /Quero ir/ }).first(); await q.waitFor({ timeout: 20000 });
    if ((await q.getAttribute('aria-pressed')) !== 'true') await q.click();
    await p.waitForTimeout(800);
  }
  const ida = new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10);
  await p.goto(URL + `#/cidade/${CIDADE}?ida=${ida}&noites=3`); await p.locator('.cidade-rodape').waitFor();
  // Marca a cidade como "quero conhecer" (para conferir depois que o Início mostra a viagem marcada).
  { const c = p.locator('.cidade-rodape .coracao-quero'); await c.waitFor(); await p.waitForTimeout(1500); if ((await c.getAttribute('aria-pressed')) !== 'true') { await c.click(); await p.waitForTimeout(1500); } }
  await p.locator('.cidade-rodape .mapinha-acao').click(); await p.waitForTimeout(3000);
  const lista = p.locator('.salvos-cidade');
  confere('resumo mostra "Seus salvos em Belo Horizonte"', await lista.getByText('Seus salvos em Belo Horizonte').isVisible());
  const itens = lista.locator('.salvos-cidade-item');
  confere('os 2 salvos aparecem, marcados', (await itens.count()) >= 2 && (await lista.locator('.salvos-cidade-item[aria-checked="true"]').count()) === await itens.count());
  await lista.locator('.salvos-cidade-item', { hasText: 'Centro Cultural UFMG' }).click();
  confere('um toque tira um deles', (await lista.locator('.salvos-cidade-item', { hasText: 'Centro Cultural UFMG' }).getAttribute('aria-checked')) === 'false');
  await lista.scrollIntoViewIfNeeded(); await p.waitForTimeout(400);
  await p.screenshot({ path: `${OUT}/salvos-resumo.png` });
  await p.getByRole('button', { name: /^Criar viagem$/ }).click();
  await p.waitForURL(/#\/viagem\//, { timeout: 30000 }); await p.waitForTimeout(3500);
  const tripId = p.url().split('/viagem/')[1]?.split('?')[0];
  const noRoteiro = async () => ((await api('GET', `trip_items?select=place_id&trip_id=eq.${tripId}`)) ?? []).map((x) => x.place_id);
  let r = await noRoteiro();
  confere('o marcado entrou no roteiro', r.includes(A));
  confere('o desmarcado não entrou', !r.includes(B));

  console.log('— Aba Roteiro: o salvo que ficou de fora');
  await p.goto(URL + `#/viagem/${tripId}?aba=roteiro`); await p.waitForTimeout(3500);
  const fora = p.locator('.salvos-cidade');
  confere('mostra o que ficou fora do roteiro', await fora.getByText('Centro Cultural UFMG').isVisible() && !(await fora.getByText('Basílica de Nossa Senhora de Lourdes').count()));
  await fora.scrollIntoViewIfNeeded(); await p.waitForTimeout(400);
  await p.screenshot({ path: `${OUT}/salvos-roteiro.png` });
  await fora.getByRole('button', { name: 'Pôr 1 no roteiro' }).click(); await p.waitForTimeout(3000);
  confere('mostra "Entrou no roteiro."', await p.getByText('Entrou no roteiro.').isVisible());
  r = await noRoteiro();
  confere('entrou, sem repetir nenhum', r.includes(B) && r.filter((x) => x === A).length === 1 && r.filter((x) => x === B).length === 1);
  await p.reload(); await p.waitForTimeout(3500);
  confere('depois de recarregar, a lista some (todos já estão no roteiro)', !(await p.locator('.salvos-cidade').count()));

  console.log('— Destino desejado que virou viagem (perfil, "Destinos que curti")');
  await p.goto(URL + '#/pessoa/eu'); await p.waitForTimeout(2500); await p.getByRole('button', { name: /^Meus favoritos/ }).first().click();
  const bh = p.locator('.fav-cartao', { hasText: 'Belo Horizonte' });
  await bh.waitFor({ timeout: 15000 }); await p.waitForTimeout(2000);
  const dd = `${ida.slice(8, 10)}/${ida.slice(5, 7)}`;
  confere(`"Destinos que curti" diz "Viagem em ${dd}"`, (await bh.textContent()).includes(`Viagem em ${dd}`));
  await bh.click(); await p.waitForTimeout(1500);
  confere('tocar abre a viagem, não a cidade', p.url().includes(`/viagem/${tripId}`));
  await ctx.close();
} finally {
  await limpar().catch(() => undefined);
  await b.close();
}
if (erros.length) { console.log(`\n${erros.length} falha(s).`); process.exit(1); }
console.log('\nTudo certo.');
