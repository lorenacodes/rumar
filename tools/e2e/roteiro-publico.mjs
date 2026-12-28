/**
 * Roteiro por link (D-145/146): abre sem conta, sem nenhuma data; salvar pede conta; story com as fotos da dona;
 * com conta, salvar e tirar. Base: viagem pública de teste da e2e.ana (4df68c01-…, Salvador, 7 lugares, 3 fotos).
 */
import { chromium } from 'playwright';
import { comConta } from './lib/conta.mjs';

const URL = process.env.URL ?? 'http://localhost:8797/';
// 28/12: a viagem fixa sumiu. Usa (ou cria) um roteiro público de 3 dias em Salvador da e2e.tempo.
const SB0 = 'https://iunrivtuhwaytmwclmui.supabase.co'; const K0 = 'sb_publishable_d6lqjjWeuf81otJOT2xKFA_eWPaY0oG';
const loginT = await (await fetch(`${SB0}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: K0, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'e2e.tempo@bovair.com.br', password: process.env.E2E_SENHA }) })).json();
const HT = { apikey: K0, Authorization: `Bearer ${loginT.access_token}`, 'Content-Type': 'application/json', Prefer: 'return=representation' };
let ID = (await (await fetch(`${SB0}/rest/v1/trips?select=id&user_id=eq.${loginT.user.id}&destino=eq.Salvador&visibilidade=eq.publica&noites=eq.2&limit=1`, { headers: HT })).json())[0]?.id;
if (!ID) {
  ID = (await (await fetch(`${SB0}/rest/v1/trips`, { method: 'POST', headers: HT, body: JSON.stringify({ user_id: loginT.user.id, destino: 'Salvador', destino_id: 'br-2927408', data_ida: '2027-06-10', noites: 2, viajantes: 1, visibilidade: 'publica' }) })).json())[0]?.id;
}
if (!(await (await fetch(`${SB0}/rest/v1/trip_items?select=id&trip_id=eq.${ID}&limit=1`, { headers: HT })).json()).length) {
  const lugares = await (await fetch(`${SB0}/rest/v1/lugares?select=id&destino_id=eq.br-2927408&foto=not.is.null&limit=6`, { headers: HT })).json();
  const itens = lugares.map((l, i) => ({ trip_id: ID, dia: (i % 3) + 1, periodo: 'afternoon', ordem: Math.floor(i / 3), place_id: l.id, adicionado_por: loginT.user.id, situacao: 'confirmado' }));
  const r = await fetch(`${SB0}/rest/v1/trip_items`, { method: 'POST', headers: HT, body: JSON.stringify(itens) });
  if (!r.ok) console.log('itens:', r.status, (await r.text()).slice(0, 200));
}
console.log('ROTEIRO', ID);
const SB = 'https://iunrivtuhwaytmwclmui.supabase.co';
const K = 'sb_publishable_d6lqjjWeuf81otJOT2xKFA_eWPaY0oG';
const erros = [];
const confere = (rotulo, ok) => { console.log(`   ${ok ? 'ok' : 'FALHOU'} ${rotulo}`); if (!ok) erros.push(rotulo); };
const MES = /\b\d{1,2} (de )?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)/i;
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
try {
  // Sem conta.
  const c1 = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR' });
  const p = await c1.newPage();
  await p.goto(`${URL}#/r/${ID}`); await p.waitForTimeout(6000);
  const t = (await p.locator('main').innerText()).replace(/\s+/g, ' ');
  confere('abre sem conta (sem ir para /site)', p.url().includes(`/r/${ID}`));
  confere('título "3 dias em Salvador"', /3 dias em Salvador/.test(t));
  confere('lista os dias', /Dia 1/.test(t) && /Dia 3/.test(t));
  confere('nenhuma data da viagem na tela', !MES.test(t) && !/2027/.test(t));
  confere('sem menu de baixo sem conta', (await p.locator('nav.abas, .abas').count()) === 0);
  await p.getByRole('button', { name: 'Compartilhar este roteiro' }).click(); await p.waitForTimeout(8000);
  confere('story gerado', (await p.locator('.story-previa img').count()) === 1);
  confere('dica do adesivo de link', await p.getByText('cole no adesivo de link').count() > 0);
  await p.getByRole('button', { name: 'Fechar' }).click();
  await p.getByRole('button', { name: 'Salvar roteiro' }).click(); await p.waitForTimeout(1500);
  confere('salvar sem conta leva a criar conta', p.url().includes('/conta/criar'));
  // Banco: sem conta não lê a viagem (datas) direto; lê só o roteiro.
  const direto = await fetch(`${SB}/rest/v1/trips?select=data_ida&id=eq.${ID}`, { headers: { apikey: K } });
  confere('sem conta não lê a tabela de viagens', direto.status === 401 || direto.status === 403 || (await direto.json()).length === 0);
  const fn = await (await fetch(`${SB}/rest/v1/rpc/roteiro_publico`, { method: 'POST', headers: { apikey: K, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_trip: ID }) })).json();
  confere('função pública não devolve datas', Array.isArray(fn) && fn.length === 1 && !('data_ida' in fn[0]));
  await c1.close();

  // Com conta (e2e.bia): salvar, ver em Viagens, tirar.
  const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR' });
  await comConta(c2, 'e2e.bia');
  const q = await c2.newPage();
  await q.goto(`${URL}#/r/${ID}`); await q.waitForTimeout(6000);
  const botao = q.getByRole('button', { name: /^(Salvar roteiro|Salvo)$/ });
  if ((await botao.innerText()) === 'Salvo') { await botao.click(); await q.waitForTimeout(1500); }
  await botao.click(); await q.waitForTimeout(2000);
  confere('salvou', (await botao.innerText()) === 'Salvo');
  // 28/12: Viagens tem a aba "Salvas" (roteiros de outras pessoas).
  await q.goto(`${URL}#/viagens`); await q.waitForTimeout(5000);
  await q.getByRole('tab', { name: /^Salvas/ }).click(); await q.waitForTimeout(2000);
  confere('aparece em "Salvas"', /Salvador/.test(await q.locator('main').innerText()));
  await q.goto(`${URL}#/r/${ID}`); await q.waitForTimeout(5000);
  await botao.click(); await q.waitForTimeout(1500);
  confere('tirou dos salvos', (await botao.innerText()) === 'Salvar roteiro');
  // Deixa salvo, como estava (o desenho de Viagens usa).
  await botao.click(); await q.waitForTimeout(1500);
} catch (e) { erros.push(String(e)); console.log(e); }
await b.close();
console.log(erros.length ? `roteiro-publico: ${erros.length} falha(s)` : 'roteiro-publico: tudo certo');
process.exit(erros.length ? 1 : 0);
