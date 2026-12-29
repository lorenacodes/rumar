/** Troca rápida de tela com o mesmo tipo de endereço (29/12, auditoria de código).
 *  De um perfil para outro e de um lugar para outro, sem esperar carregar: a tela tem de mostrar só o segundo.
 *  Antes a tela era reaproveitada e uma resposta atrasada do primeiro podia aparecer no segundo. */
import { chromium } from 'playwright';
import { comConta } from './lib/conta.mjs';
const URL = process.env.URL ?? 'http://localhost:8793/';
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
const erros = []; const jsErros = []; const confere = (r, ok) => { console.log(`   ${ok ? '✓' : '✗'} ${r}`); if (!ok) erros.push(r); };
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR' });
await comConta(ctx, 'e2e.tempo');
const p = await ctx.newPage();
p.on('pageerror', (e) => jsErros.push(e.message));

console.log('— Perfil: Ana e logo depois Bia');
await p.goto(URL + '#/pessoa/@e2e.ana'); await p.waitForTimeout(150);
await p.goto(URL + '#/pessoa/@e2e.bia'); await p.waitForTimeout(7000);
const perfil = await p.locator('main').innerText();
if (process.env.DEBUG) console.log(p.url(), perfil.slice(0, 200));
confere('mostra a Bia', /\bBia\b/.test(perfil));
confere('nada da Ana na tela da Bia', !/\bAna\b/.test(perfil));

console.log('— Lugar: um e logo depois outro');
// Dois lugares conhecidos de Salvador direto da base (os mais famosos).
const r = await fetch('https://iunrivtuhwaytmwclmui.supabase.co/rest/v1/lugares?select=id&destino_id=eq.br-2927408&fama=not.is.null&categoria=neq.transporte&order=fama.desc&limit=2', { headers: { apikey: 'sb_publishable_d6lqjjWeuf81otJOT2xKFA_eWPaY0oG' } });
const lugares = (await r.json()).map((x) => x.id);
const [l1, l2] = lugares;
if (process.env.DEBUG) console.log('lugares', l1, l2);
await p.goto(URL + `#/lugar/${l2}`); await p.waitForTimeout(6000);
const titulo2 = (await p.locator('h1').first().innerText()).trim();
await p.goto(URL + `#/lugar/${l1}`); await p.waitForTimeout(6000);
const titulo1 = (await p.locator('h1').first().innerText()).trim();
confere(`os dois lugares têm títulos diferentes (${titulo1} / ${titulo2})`, Boolean(titulo1) && titulo1 !== titulo2 && !/O que viver/.test(titulo1 + titulo2));
await p.goto(URL + `#/lugar/${l1}`); await p.waitForTimeout(150);
await p.goto(URL + `#/lugar/${l2}`); await p.waitForTimeout(6000);
confere(`depois da troca, o título é o do segundo lugar (${titulo2})`, (await p.locator('h1').first().innerText()).trim() === titulo2);

confere(`sem erro de JavaScript${jsErros.length ? ': ' + jsErros[0] : ''}`, jsErros.length === 0);
await b.close();
if (erros.length) { console.log('FALHOU:', erros.join(' | ')); process.exit(1); }
console.log('Troca rápida ok.');
