/**
 * D-200 (02/01/2027): "Você está aqui?" durante a viagem, só com o app aberto (Supabase REAL, conta e2e.tempo).
 * Viagem de teste em Salvador em andamento (9037e8c5, 30/12 a 04/01). Localização simulada no navegador.
 * - Com a permissão já dada e a pessoa a poucos metros do Forte de Santo Antônio: pergunta, "Sim" marca como feito.
 * - Longe de tudo: nada aparece.
 * - Sem permissão: um convite discreto; "Agora não" some e não volta.
 * Desfaz no fim o "feito" que marcou.
 *   URL=http://localhost:5173/ E2E_SENHA=... node tools/e2e/voce-esta-aqui.mjs
 */
import { readFileSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { comConta, sessaoDe } from './lib/conta.mjs';

const URL = process.env.URL ?? 'http://localhost:5173/';
const cfg = readFileSync(new globalThis.URL('../../apps/app/src/config.ts', import.meta.url), 'utf8');
const SB = /https:\/\/[a-z0-9]+\.supabase\.co/.exec(cfg)?.[0];
const CHAVE = /sb_publishable_[A-Za-z0-9_-]+/.exec(cfg)?.[0];
const VIAGEM = '9037e8c5-ed6d-4754-bc07-de253c7561c2';
const FORTE = { latitude: -13.01035, longitude: -38.53270 }; // ~10 m do Forte de Santo Antônio da Barra
const LONGE = { latitude: -12.90, longitude: -38.40 };
const OUT = process.env.E2E_OUT ?? 'tools/e2e/out';
const DSF = Number(process.env.DSF ?? 1);
mkdirSync(OUT, { recursive: true });
const erros = [];
const confere = (rotulo, ok) => { console.log(`   ${ok ? '✓' : '✗'} ${rotulo}`); if (!ok) erros.push(rotulo); };
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined;
const b = await chromium.launch({ proxy });

async function api(metodo, caminho, corpo) {
  const s = await sessaoDe('e2e.tempo');
  const r = await fetch(`${SB}/rest/v1/${caminho}`, { method: metodo, headers: { apikey: CHAVE, Authorization: `Bearer ${s.access_token}`, 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: corpo ? JSON.stringify(corpo) : undefined });
  return r.ok ? r.json().catch(() => null) : null;
}
const itensDoForte = async () => (await api('GET', `trip_items?select=id,feito&trip_id=eq.${VIAGEM}&place_id=eq.wd-q10283940`)) ?? [];
const desfazer = async () => { await api('PATCH', `trip_items?trip_id=eq.${VIAGEM}&place_id=eq.wd-q10283940`, { feito: false }); };

async function abrir({ geo, permitir }) {
  // Sem permissão não passa a posição: no Playwright, posição sem permissão vira "negado" (no celular é "perguntar").
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: DSF, ...(permitir ? { geolocation: geo, permissions: ['geolocation'] } : {}) });
  await comConta(ctx, 'e2e.tempo');
  const p = await ctx.newPage();
  await p.goto(`${URL}#/viagem/${VIAGEM}`);
  await p.locator('[data-tela="viagem"]').waitFor({ timeout: 30000 });
  await p.waitForTimeout(4000);
  return { ctx, p };
}

try {
  await desfazer();
  const fora = await itensDoForte();
  confere('viagem de teste com o Forte no roteiro', fora.length >= 1);

  console.log('— Perto de uma parada, com permissão');
  {
    const { ctx, p } = await abrir({ geo: FORTE, permitir: true });
    const cartao = p.getByRole('region', { name: 'Você está aqui?' });
    const viu = await cartao.waitFor({ timeout: 15000 }).then(() => true, () => false);
    confere('pergunta "Você está aqui?"', viu);
    confere('com o nome do Forte', /Forte de Santo Ant/.test(await cartao.textContent().catch(() => '')));
    await p.screenshot({ path: `${OUT}/voce-esta-aqui.png` });
    await cartao.getByRole('button', { name: 'Sim' }).click();
    const marcado = await p.getByRole('region', { name: 'Parada marcada' }).waitFor({ timeout: 15000 }).then(() => true, () => false);
    confere('"Sim" mostra Marcado e Avaliar', marcado);
    await p.screenshot({ path: `${OUT}/voce-esta-aqui-marcado.png` });
    await p.waitForTimeout(1500);
    confere('parada gravada como feita', (await itensDoForte()).every((i) => i.feito));
    await ctx.close();
  }
  await desfazer();

  console.log('— "Não" esconde aquela parada');
  {
    const { ctx, p } = await abrir({ geo: FORTE, permitir: true });
    const cartao = p.getByRole('region', { name: 'Você está aqui?' });
    await cartao.waitFor({ timeout: 15000 }).catch(() => undefined);
    await cartao.getByRole('button', { name: 'Não' }).click().catch(() => undefined);
    confere('"Não" some com o cartão', await cartao.waitFor({ state: 'detached', timeout: 5000 }).then(() => true, () => false));
    confere('"Não" não marca como feito', (await itensDoForte()).every((i) => !i.feito));
    await p.reload(); await p.locator('[data-tela="viagem"]').waitFor(); await p.waitForTimeout(4000);
    confere('depois do "Não", não pergunta de novo', !(await p.getByRole('region', { name: 'Você está aqui?' }).isVisible()));
    await ctx.close();
  }

  console.log('— Longe de tudo');
  {
    const { ctx, p } = await abrir({ geo: LONGE, permitir: true });
    confere('longe das paradas, nada aparece', !(await p.getByRole('region', { name: /Você está aqui|Avisar quando chegar/ }).isVisible()));
    await ctx.close();
  }

  console.log('— Sem permissão');
  {
    const { ctx, p } = await abrir({ geo: FORTE, permitir: false });
    const convite = p.getByRole('region', { name: 'Avisar quando chegar' });
    confere('convite discreto para ligar', await convite.waitFor({ timeout: 15000 }).then(() => true, () => false));
    await p.screenshot({ path: `${OUT}/voce-esta-aqui-convite.png` });
    await convite.getByRole('button', { name: 'Agora não' }).click();
    await p.reload(); await p.locator('[data-tela="viagem"]').waitFor(); await p.waitForTimeout(4000);
    confere('"Agora não" não volta', !(await p.getByRole('region', { name: 'Avisar quando chegar' }).isVisible()));
    await ctx.close();
  }
} catch (e) {
  erros.push(String(e));
  console.error(e);
} finally {
  await desfazer();
  await b.close();
}
if (erros.length) { console.log('— Erros:', erros); process.exit(1); }
console.log('— Tudo certo.');
