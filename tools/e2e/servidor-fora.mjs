/**
 * Servidor fora do ar (31/12, Supabase pausado por fatura). Simula o banco sem responder (sem depender dele cair de
 * verdade): nenhuma tela fica em branco ou com vazio falso, o aviso aparece e tudo volta quando o servidor volta.
 */
import { chromium } from 'playwright';
import { comConta } from './lib/conta.mjs';
const URL = process.env.URL ?? 'http://localhost:8793/';
const erros = [];
const confere = (r, ok) => { console.log(`   ${ok ? '✓' : '✗'} ${r}`); if (!ok) erros.push(r); };
const b = await chromium.launch();
try {
  console.log('— Sem conta (conexão recusada)');
  {
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(); let fora = true;
    await p.route(/supabase\.co\/(rest|storage)/, (r) => (fora ? r.abort('connectionrefused') : r.continue()));
    await p.goto(URL); await p.waitForTimeout(2500); await p.goto(URL + '#/inicio');
    const tentar = p.getByRole('button', { name: 'Tentar de novo' });
    await tentar.waitFor({ timeout: 30000 }).catch(() => {});
    confere('baralho avisa sem conexão (não fica vazio)', await tentar.isVisible());
    fora = false; await tentar.click().catch(() => {}); await p.waitForTimeout(6000);
    confere('baralho carrega quando o servidor volta', (await p.locator('.bd-cartao:not(.bd-cartao--vazio)').count()) > 0);
  }
  console.log('— Com conta (projeto pausado: 540)');
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await comConta(ctx);
    const p = await ctx.newPage(); let fora = false;
    await p.route(/supabase\.co\/(rest|storage)/, (r) => (fora ? r.fulfill({ status: 540, body: 'paused' }) : r.continue()));
    await p.goto(URL + '#/inicio'); await p.waitForTimeout(4000);
    fora = true; await p.evaluate(() => { location.hash = '#/viagens'; }); await p.waitForTimeout(6000);
    const faixa = p.locator('.aviso-servidor');
    confere('faixa "Sem conexão agora."', /Sem conexão agora/.test(await faixa.innerText().catch(() => '')));
    confere('Viagens não diz "Nenhuma viagem marcada" com o servidor fora', !/Nenhuma viagem marcada/.test(await p.locator('main').innerText()));
    const topo = await p.evaluate(() => { const f = document.querySelector('.aviso-servidor')?.getBoundingClientRect(); const h = document.querySelector('main h1')?.getBoundingClientRect(); return f && h ? h.top >= f.bottom - 1 : true; });
    confere('a faixa não cobre o título', topo);
    fora = false; await p.waitForTimeout(17000);
    confere('faixa muda para "Conexão de volta."', /Conexão de volta/.test(await faixa.innerText().catch(() => '')));
    await p.getByRole('button', { name: 'Atualizar' }).click(); await p.waitForTimeout(5000);
    confere('depois de atualizar, as viagens aparecem', (await p.locator('.aviso-servidor').count()) === 0 && !/aparecem quando a conexão voltar/.test(await p.locator('main').innerText()));
  }
} catch (e) { erros.push(`parou: ${String(e.message).split('\n')[0]}`); }
finally {
  console.log('— Erros:', erros.length ? erros : 'nenhum');
  await b.close(); process.exit(erros.length ? 1 : 0);
}
