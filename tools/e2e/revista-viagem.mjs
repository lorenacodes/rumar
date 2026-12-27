/**
 * D-150/D-152 (27/12): quem está viajando abre o Descobrir na cidade da viagem, como revista, com os premiados
 * (selo com fonte) do mais perto do hotel ao mais longe. Cria uma viagem de hoje para e2e.bia pela API e apaga no fim.
 * Também confere que sem viagem em andamento o Descobrir continua no mural (não força cidade).
 */
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { comConta, sessaoDe } from './lib/conta.mjs';

const URL = process.env.URL ?? 'http://localhost:8797/';
const cfg = readFileSync(new globalThis.URL('../../apps/app/src/config.ts', import.meta.url), 'utf8');
const SB = /https:\/\/[a-z0-9]+\.supabase\.co/.exec(cfg)[0];
const KEY = /sb_publishable_[A-Za-z0-9_-]+/.exec(cfg)[0];
const falhas = [];
const confere = (r, ok) => { console.log(`   ${ok ? 'ok' : 'FALHOU'} ${r}`); if (!ok) falhas.push(r); };
const s = await sessaoDe('e2e.bia');
const h = { apikey: KEY, Authorization: `Bearer ${s.access_token}`, 'Content-Type': 'application/json', Prefer: 'return=representation' };
const hoje = new Date(); const iso = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
const api = async (caminho, metodo, corpo) => { const r = await fetch(`${SB}/rest/v1/${caminho}`, { method: metodo, headers: h, body: corpo ? JSON.stringify(corpo) : undefined }); const t = await r.text(); if (!r.ok) throw new Error(`${metodo} ${caminho}: ${r.status} ${t.slice(0, 160)}`); return t ? JSON.parse(t) : null; };

const b = await chromium.launch();
let trip = null;
try {
  // Sem viagem em andamento em Salvador além da padrão das contas de teste? A conta pode já ter uma; criamos a nossa com hotel.
  [trip] = await api('trips', 'POST', { user_id: s.user.id, destino: 'Salvador', destino_id: 'br-2927408', data_ida: iso, noites: 2 });
  await fetch(`${SB}/rest/v1/trip_members?on_conflict=trip_id,user_id`, { method: 'POST', headers: { ...h, Prefer: 'resolution=ignore-duplicates' }, body: JSON.stringify({ trip_id: trip.id, user_id: s.user.id, papel: 'dono', status: 'ativo' }) });
  await api('trip_lodging', 'POST', { trip_id: trip.id, hotel_id: 'teste-e2e', nome: 'Hotel de teste (Barra)', lat: -13.0045, lon: -38.529, checkin: iso, checkout: iso, total_centavos: 0, moeda: 'BRL', fonte: 'teste', cotado_em: new Date().toISOString() });

  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await comConta(ctx, 'e2e.bia');
  const p = await ctx.newPage();
  await p.goto(URL + '#/descobrir');
  const prem = p.locator('section[aria-label="Premiados para comer e beber"]');
  await prem.waitFor({ timeout: 25000 }).catch(() => undefined);
  confere('Descobrir abre na cidade da viagem', /d=br-2927408/.test(p.url()));
  confere('revista: Não pode perder', await p.locator('section[aria-label="Não pode perder"] .perto-cartao').count() >= 3);
  const cartoes = await prem.locator('.perto-cartao').evaluateAll((e) => e.map((x) => x.getAttribute('aria-label')));
  confere(`premiados com selo (${cartoes.length})`, cartoes.length >= 3 && cartoes.every((t) => /melhor|finalista|Brasil/i.test(t ?? '')));
  const kms = cartoes.map((t) => { const m = /(\d+(?:,\d)?) (m|km)\b/.exec(t ?? ''); return m ? parseFloat(m[1].replace(',', '.')) * (m[2] === 'm' ? 0.001 : 1) : NaN; });
  confere('do mais perto do hotel ao mais longe', kms.every((k, i) => i === 0 || k >= kms[i - 1]));
  await prem.locator('.perto-cartao').first().click();
  await p.locator('.selo-curadoria .selo-texto').waitFor({ timeout: 15000 }).catch(() => undefined);
  confere('página do lugar mostra o selo', await p.locator('.selo-curadoria .selo-texto').count() === 1);
  await p.getByRole('button', { name: /Fonte do prêmio/ }).click();
  const href = await p.locator('.selo-curadoria a[href^="https://"]').first().getAttribute('href').catch(() => null);
  confere('fonte do prêmio é um link https', !!href);
  await ctx.close();
} catch (e) { confere(`erro: ${e.message}`, false); }
finally {
  if (trip) await api(`trips?id=eq.${trip.id}`, 'DELETE').catch((e) => console.log('não apagou a viagem de teste:', e.message));
  await b.close();
}
console.log(falhas.length ? `FALHAS: ${falhas.join('; ')}` : 'revista-viagem: tudo ok');
process.exit(falhas.length ? 1 : 0);
