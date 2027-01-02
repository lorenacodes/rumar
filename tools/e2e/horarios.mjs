/**
 * Horários no planejamento (D-186, D-187). Caso real: Teatro Santa Isabel (Recife), visitas só aos domingos, 14h às
 * 17h (Prefeitura do Recife, gravado com fonte, data e tipo "visitacao"). Cria viagens de teste na conta e2e.ana e
 * apaga no fim; põe o teatro nos salvos dela só durante o teste.
 * Confere:
 * - Roteiro: conflito vira um bloco curto ("Sem visita na sexta") com a saída em um toque ("Ir no domingo, 14h") e
 *   "Manter"; o motivo abre fonte e nota; sem botão "Trocar" repetido.
 * - "Manter" é gravado na parada (horario_ciente), some o aviso e não volta ao recarregar.
 * - Mudar de dia: o menu marca os dias fechados e o aviso volta (a decisão antiga não vale para o dia novo).
 * - "Ir no domingo, 14h" leva a parada para o dia 3 às 14h.
 * - Planejador ("Seus salvos" -> "Pôr no roteiro"): viagem sem domingo não põe o teatro (fica nos salvos, desmarcado,
 *   com o motivo); lugares sem horário entram; marcar o teatro põe mesmo assim, como escolha consciente.
 *   Viagem de sexta a segunda: o teatro entra no domingo à tarde.
 * - Ficha do lugar: dias e períodos fechados marcados; botão principal já é a alternativa; "mesmo assim" grava ciente.
 * - Sem conta: ficha mostra "Visitas: dom 14:00–17:00" e o toque mostra a fonte; nada de viagem.
 *   URL=http://localhost:5173/ E2E_SENHA=... node tools/e2e/horarios.mjs
 */
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { comConta, sessaoDe } from './lib/conta.mjs';

const URL = process.env.URL ?? 'http://localhost:5173/';
const cfg = readFileSync(new globalThis.URL('../../apps/app/src/config.ts', import.meta.url), 'utf8');
const SB = /https:\/\/[a-z0-9]+\.supabase\.co/.exec(cfg)?.[0];
const CHAVE = /sb_publishable_[A-Za-z0-9_-]+/.exec(cfg)?.[0];
const RECIFE = 'br-2611606';
const TEATRO = 'osm-w372260331';
const MERCADO = 'osm-r11377204'; // Mercado da Boa Vista
const REGRAS = /REGRAS_ROTEIRO = '([^']+)'/.exec(readFileSync(new globalThis.URL('../../apps/app/src/lib/planejador.ts', import.meta.url), 'utf8'))?.[1];
const erros = [];
const OUT = process.env.E2E_OUT ?? 'tools/e2e/out';
const DSF = Number(process.env.DSF ?? 1);
const confere = (rotulo, ok) => { console.log(`   ${ok ? 'ok' : 'FALHOU'} ${rotulo}`); if (!ok) erros.push(rotulo); };
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined;
const b = await chromium.launch({ proxy });
const espera = (loc, timeout = 30000) => loc.waitFor({ timeout }).then(() => true, () => false);

async function api(metodo, caminho, corpo) {
  const s = await sessaoDe('e2e.ana');
  const r = await fetch(`${SB}/rest/v1/${caminho}`, { method: metodo, headers: { apikey: CHAVE, Authorization: `Bearer ${s.access_token}`, 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: corpo ? JSON.stringify(corpo) : undefined });
  return r.ok ? r.json().catch(() => null) : null;
}
let poseiTeatroNosSalvos = false;
async function limpar() {
  const s = await sessaoDe('e2e.ana');
  const trips = (await api('GET', `trips?select=id&user_id=eq.${s.user.id}&destino_id=eq.${RECIFE}`)) ?? [];
  for (const t of trips) await api('DELETE', `trips?id=eq.${t.id}`);
  if (poseiTeatroNosSalvos) { await api('DELETE', `saved_places?user_id=eq.${s.user.id}&place_id=eq.${TEATRO}`); poseiTeatroNosSalvos = false; }
}
async function viagem(dataIda, noites, itens = []) {
  const s = await sessaoDe('e2e.ana');
  // regras_roteiro atual: a viagem não se remonta sozinha ao abrir (o teste controla o que está no roteiro).
  const [t] = await api('POST', 'trips', { user_id: s.user.id, destino: 'Recife', destino_id: RECIFE, data_ida: dataIda, noites, regras_roteiro: REGRAS }) ?? [];
  if (!t) throw new Error('não criou a viagem de teste');
  if (itens.length) await api('POST', 'trip_items', itens.map((x) => ({ trip_id: t.id, ...x })));
  return t.id;
}
const itensDe = async (id) => (await api('GET', `trip_items?select=id,place_id,hora,dia,periodo,horario_ciente&trip_id=eq.${id}`)) ?? [];
const teatroEm = async (id) => (await itensDe(id)).find((i) => i.place_id === TEATRO);

try {
  await limpar();
  const s = await sessaoDe('e2e.ana');
  // Sexta, 18/06/2027. Mercado à tarde; o teatro às 23h40 (como ficou no roteiro da fundadora).
  const tA = await viagem('2027-06-18', 4, [
    { place_id: MERCADO, dia: 1, ordem: 0, periodo: 'afternoon', hora: '16:30' },
    { place_id: TEATRO, dia: 1, ordem: 1, periodo: 'night', hora: '23:40' },
  ]);

  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: DSF });
  await comConta(ctx, 'e2e.ana');
  const p = await ctx.newPage();

  console.log('— Com conta: conflito no roteiro');
  await p.goto(URL + `#/viagem/${tA}`);
  const bloco = p.locator('.horario-conflito');
  confere('bloco curto com o motivo "Sem visita na sexta"', await espera(bloco.getByRole('button', { name: 'Sem visita na sexta' })));
  confere('saída em um toque e Manter; sem "Trocar" repetido', await bloco.getByRole('button', { name: 'Ir no domingo, 14h' }).isVisible()
    && await bloco.getByRole('button', { name: 'Manter' }).isVisible() && (await bloco.getByRole('button', { name: 'Trocar' }).count()) === 0);
  await bloco.getByRole('button', { name: 'Sem visita na sexta' }).click();
  confere('o motivo abre a fonte oficial, a data e a nota', await bloco.getByRole('link', { name: 'Prefeitura do Recife' }).isVisible() && await bloco.getByText(/Visitas guiadas grátis aos domingos/).isVisible());
  await bloco.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await p.screenshot({ path: `${OUT}/horarios-aviso.png` });
  await bloco.getByRole('button', { name: 'Manter' }).click();
  confere('"Manter" some com o aviso', await bloco.waitFor({ state: 'detached', timeout: 5000 }).then(() => true, () => false));
  await p.waitForTimeout(1500);
  let te = await teatroEm(tA);
  confere('"Manter" fica gravado na parada e não muda dia nem hora', te?.horario_ciente === true && te.dia === 1 && te.hora?.startsWith('23:40'));
  await p.reload();
  confere('depois de recarregar: sem aviso, só "fora do horário" sob a hora', await espera(p.getByText('fora do horário')) && (await p.locator('.horario-conflito').count()) === 0);

  console.log('— Com conta: mudar de dia (reordenar) respeita o horário');
  const cartao = p.locator('article', { hasText: 'Teatro Santa Isabel' }).first();
  await cartao.getByRole('button', { name: 'Mais' }).click();
  const selDia = cartao.getByLabel('Mudar de dia');
  const opcoes = await selDia.locator('option').allTextContents();
  // A parada é à noite: o teatro também não abre no domingo à noite, então todos os outros dias vêm marcados.
  confere('menu de dias marca os fechados nesse período', opcoes.includes('Dia 2 · fechado') && opcoes.includes('Dia 3 · fechado') && opcoes.includes('Dia 1'));
  await selDia.selectOption('2');
  await p.waitForTimeout(2500);
  te = await teatroEm(tA);
  confere('mudou de dia: a decisão antiga deixa de valer', te?.dia === 2 && te.horario_ciente === false);
  await p.reload();
  await p.getByRole('tab', { name: /^Dia 2,/ }).click();
  confere('o aviso volta no dia novo ("Sem visita no sábado")', await espera(p.locator('.horario-conflito').getByRole('button', { name: 'Sem visita no sábado' })));
  await p.locator('.horario-conflito').getByRole('button', { name: 'Ir no domingo, 14h' }).click();
  await p.waitForTimeout(2500);
  te = await teatroEm(tA);
  confere('"Ir no domingo, 14h" leva para o dia 3 às 14h', te?.dia === 3 && te.hora?.startsWith('14:00') && te.horario_ciente === false);

  console.log('— Com conta: planejador (salvos -> roteiro)');
  const ja = (await api('GET', `saved_places?select=place_id&user_id=eq.${s.user.id}&place_id=eq.${TEATRO}`)) ?? [];
  if (!ja.length) { await api('POST', 'saved_places', { user_id: s.user.id, place_id: TEATRO }); poseiTeatroNosSalvos = true; }
  const tB = await viagem('2027-06-21', 2); // segunda a quarta: sem domingo
  await p.goto(URL + `#/viagem/${tB}`);
  const salvos = p.locator('.salvos-cidade');
  const itemTeatro = salvos.locator('.salvos-cidade-item', { hasText: 'Teatro Santa Isabel' });
  confere('segunda a quarta: o teatro aparece nos salvos com "Não abre nos dias da viagem"', await espera(itemTeatro) && await itemTeatro.getByText('Não abre nos dias da viagem').isVisible());
  confere('e começa desmarcado', (await itemTeatro.getAttribute('aria-checked')) === 'false');
  await itemTeatro.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await p.screenshot({ path: `${OUT}/horarios-salvos.png` });
  const outros = await salvos.locator('.salvos-cidade-item.sim').count();
  if (outros) {
    await salvos.locator('.salvos-cidade-acao').click();
    await p.waitForTimeout(3000);
    const its = await itensDe(tB);
    confere('"Pôr no roteiro": o teatro não entra; os outros (com ou sem horário) entram', !its.some((i) => i.place_id === TEATRO) && its.length >= outros);
    await p.reload();
  } else confere('há outros salvos da e2e.ana em Recife para o teste', false);
  const itemDeNovo = p.locator('.salvos-cidade .salvos-cidade-item', { hasText: 'Teatro Santa Isabel' });
  confere('o teatro continua nos salvos para ela decidir', await espera(itemDeNovo));
  await itemDeNovo.click();
  await p.locator('.salvos-cidade .salvos-cidade-acao').click();
  await p.waitForTimeout(3000);
  te = await teatroEm(tB);
  confere('marcado por ela: entra mesmo assim, gravado como escolha consciente', te?.horario_ciente === true);

  const tC = await viagem('2027-06-18', 3); // sexta a segunda
  await p.goto(URL + `#/viagem/${tC}`);
  const itemC = p.locator('.salvos-cidade .salvos-cidade-item', { hasText: 'Teatro Santa Isabel' });
  confere('sexta a segunda: o teatro vem marcado, sem aviso', await espera(itemC) && (await itemC.getByText('Não abre nos dias da viagem').count()) === 0);
  await p.locator('.salvos-cidade .salvos-cidade-acao').click();
  await p.waitForTimeout(3000);
  te = await teatroEm(tC);
  confere('entra no domingo (dia 3) à tarde, não no dia que cabia na divisão', te?.dia === 3 && te.periodo === 'afternoon' && te.horario_ciente === false);

  console.log('— Com conta: ficha do lugar');
  const tD = await viagem('2027-06-18', 4);
  await p.goto(URL + `#/lugar/${TEATRO}?viagem=${tD}&dia=1`);
  // Desde a ficha em blocos (D-195), "adicionar à viagem" abre pelo botão + no alto.
  const abrirAdicionar = async () => { const mais = p.getByRole('button', { name: /^Adicionar .* à viagem$/ }); if (await espera(mais)) await mais.click(); };
  await abrirAdicionar();
  const principal = p.getByRole('button', { name: 'Adicionar no dia 3 (domingo)' });
  confere('dia 1 (sexta): botão principal já é o domingo', await espera(principal));
  const dias = await p.getByRole('dialog').locator('select').nth(1).locator('option').allTextContents();
  confere('dias fechados marcados na escolha', dias.includes('Dia 1 · fechado') && dias.includes('Dia 3'));
  await principal.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await p.screenshot({ path: `${OUT}/horarios-lugar.png` });
  await p.getByRole('button', { name: 'Pôr no dia 1 mesmo assim' }).click();
  await p.waitForTimeout(2500);
  te = await teatroEm(tD);
  confere('"mesmo assim" põe no dia 1 como escolha consciente', te?.dia === 1 && te.horario_ciente === true);
  await p.goto(URL + `#/lugar/${TEATRO}?viagem=${tB}&dia=1`);
  await p.reload(); // só o hash muda: recarrega para fechar o painel da viagem anterior
  await abrirAdicionar();
  confere('viagem sem domingo: diz que não abre e deixa pôr mesmo assim', await espera(p.getByText('Não abre nos dias dessa viagem.')) && await p.getByRole('button', { name: 'Adicionar mesmo assim' }).isVisible());
  await ctx.close();

  console.log('— Sem conta: ficha do lugar');
  {
    const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: DSF });
    const q = await c2.newPage();
    await q.goto(URL + `#/lugar/${TEATRO}`);
    const linha = q.getByRole('button', { name: 'Visitas: dom 14:00–17:00' });
    confere('mostra o horário de visita', await espera(linha));
    await linha.click();
    confere('o toque mostra a fonte oficial', await q.getByRole('link', { name: 'Prefeitura do Recife' }).isVisible());
    confere('sem escolha de viagem (pede conta)', (await q.getByText('Adicionar à viagem').count()) === 0 && await q.getByRole('button', { name: 'Criar conta' }).isVisible());
    await q.screenshot({ path: `${OUT}/horarios-sem-conta.png` });
    await c2.close();
  }
} catch (e) {
  erros.push(`erro: ${e.message}`);
  console.log(e);
} finally {
  await limpar();
  await b.close();
}
console.log(erros.length ? `\n${erros.length} falha(s): ${erros.join(' | ')}` : '\nTudo certo.');
process.exit(erros.length ? 1 : 0);
