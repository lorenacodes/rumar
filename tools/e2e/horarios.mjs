/**
 * 01/01/2027 (auditoria de horários): o roteiro avisa quando o lugar está fechado na hora marcada, sem tirar nada sozinho.
 * Caso real: Teatro Santa Isabel (Recife) às 23h40 de uma sexta. Horário oficial: visitas só aos domingos, 14h às 17h
 * (Prefeitura do Recife, gravado em lugares.horario com fonte e data).
 * - Com conta: o aviso diz "Não abre na sexta. Abre no domingo, 14h.", mostra a fonte no "Horário" e oferece
 *   Mudar horário / Trocar / Manter. "Manter" esconde o aviso, e ele continua escondido depois de recarregar.
 * - Página do lugar vinda da viagem: no dia 1 (sexta) avisa "Fechado nesse dia." e sugere o dia 3 (domingo).
 * - Sem conta: a página do lugar mostra o horário com a fonte e não mostra o aviso de viagem.
 * Cria a viagem de teste na conta e2e.ana e apaga no fim.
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
const erros = [];
const OUT = process.env.E2E_OUT ?? 'tools/e2e/out';
const DSF = Number(process.env.DSF ?? 1);
const confere = (rotulo, ok) => { console.log(`   ${ok ? 'ok' : 'FALHOU'} ${rotulo}`); if (!ok) erros.push(rotulo); };
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined;
const b = await chromium.launch({ proxy });

async function api(metodo, caminho, corpo) {
  const s = await sessaoDe('e2e.ana');
  const r = await fetch(`${SB}/rest/v1/${caminho}`, { method: metodo, headers: { apikey: CHAVE, Authorization: `Bearer ${s.access_token}`, 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: corpo ? JSON.stringify(corpo) : undefined });
  return r.ok ? r.json().catch(() => null) : null;
}
async function limpar() {
  const s = await sessaoDe('e2e.ana');
  const trips = (await api('GET', `trips?select=id&user_id=eq.${s.user.id}&destino_id=eq.${RECIFE}`)) ?? [];
  for (const t of trips) await api('DELETE', `trips?id=eq.${t.id}`);
}

try {
  await limpar();
  const s = await sessaoDe('e2e.ana');
  // Sexta, 18/06/2027. Mercado à tarde; o teatro às 23h40 (como ficou no roteiro da fundadora).
  const [t] = await api('POST', 'trips', { user_id: s.user.id, destino: 'Recife', destino_id: RECIFE, data_ida: '2027-06-18', noites: 4 }) ?? [];
  if (!t) throw new Error('não criou a viagem de teste');
  await api('POST', 'trip_items', [
    { trip_id: t.id, place_id: MERCADO, dia: 1, ordem: 0, periodo: 'afternoon', hora: '16:30' },
    { trip_id: t.id, place_id: TEATRO, dia: 1, ordem: 1, periodo: 'night', hora: '23:40' },
  ]);

  console.log('— Com conta: aviso no roteiro');
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: DSF });
    await comConta(ctx, 'e2e.ana');
    const p = await ctx.newPage();
    await p.goto(URL + `#/viagem/${t.id}`);
    const aviso = p.getByText('Não abre na sexta. Abre no domingo, 14h.');
    confere('aviso com o dia e a hora em que abre', await aviso.waitFor({ timeout: 30000 }).then(() => true, () => false));
    const bloco = p.locator('.parada-fechada').first();
    confere('oferece Mudar horário, Trocar e Manter', (await bloco.getByRole('button', { name: 'Mudar horário' }).count()) === 1
      && (await bloco.getByRole('button', { name: 'Trocar' }).count()) === 1 && (await bloco.getByRole('button', { name: 'Manter' }).count()) === 1);
    await bloco.scrollIntoViewIfNeeded();
    await bloco.getByRole('button', { name: 'Horário', exact: true }).click();
    confere('"Horário" mostra a fonte oficial e a data', await p.getByText(/Prefeitura do Recife/).first().isVisible() && await p.getByText(/dado de \d{2}\/\d{2}\/\d{4}/).first().isVisible());
    await p.screenshot({ path: `${OUT}/horarios-aviso.png` });
    confere('nada foi tirado do roteiro', (await p.getByText('Teatro Santa Isabel').count()) > 0);
    await bloco.getByRole('button', { name: 'Manter' }).click();
    confere('"Manter" esconde o aviso', await aviso.waitFor({ state: 'detached', timeout: 5000 }).then(() => true, () => false));
    await p.reload(); await p.waitForTimeout(6000);
    confere('continua escondido depois de recarregar', (await p.getByText('Não abre na sexta').count()) === 0);
    const itens = (await api('GET', `trip_items?select=place_id,hora,dia,ordem&trip_id=eq.${t.id}`)) ?? [];
    // Ao abrir, o app completa os dias vazios (comportamento de antes); o que importa: o teatro segue onde a pessoa pôs.
    confere('"Manter" não mudou o roteiro salvo', itens.some((i) => i.place_id === TEATRO && i.dia === 1 && i.hora?.startsWith('23:40')) && itens.some((i) => i.place_id === MERCADO));

    console.log('— Com conta: página do lugar vinda da viagem');
    await p.goto(URL + `#/lugar/${TEATRO}?viagem=${t.id}&dia=1`);
    const sugestao = p.getByRole('button', { name: 'Pôr no dia 3 (domingo)' });
    confere('dia 1 (sexta): sugere o dia 3 (domingo)', await sugestao.waitFor({ timeout: 30000 }).then(() => true, () => false) && await p.getByText('Fechado nesse dia.').isVisible());
    await sugestao.scrollIntoViewIfNeeded();
    await p.screenshot({ path: `${OUT}/horarios-lugar.png` });
    await sugestao.click();
    confere('o toque escolhe o dia 3', await p.getByRole('button', { name: 'Adicionar no dia 3' }).isVisible());
    await ctx.close();
  }

  console.log('— Sem conta: página do lugar');
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: DSF });
    const p = await ctx.newPage();
    await p.goto(URL + `#/lugar/${TEATRO}`);
    confere('mostra o horário oficial', await p.getByText('dom 14:00–17:00').waitFor({ timeout: 30000 }).then(() => true, () => false));
    confere('sem aviso de viagem (pede conta)', (await p.getByText('Fechado nesse dia.').count()) === 0 && await p.getByRole('button', { name: 'Criar conta' }).isVisible());
    await ctx.close();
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
