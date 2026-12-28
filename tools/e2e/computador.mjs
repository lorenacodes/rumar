/**
 * Layout próprio do computador (10/12/2026, pedido da fundadora): barra de navegação no topo (não mais menu lateral),
 * carrosséis viram grades sem nada cortado na borda, Descobrir em mosaico estilo Pinterest (D-094), telas sem abas com a faixa da marca.
 * Confere 1366 px (sem conta e com conta) e que o celular (390 px) continua com as abas embaixo, com o mosaico e a foto grande de boas-vindas (26/12).
 * As fotos da Wikimedia são trocadas por uma foto de teste (este ambiente é bloqueado pela Wikimedia).
 */
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { comConta as logar } from './lib/conta.mjs';
const URL = process.env.URL ?? 'http://localhost:8793/';
const SENHA = process.env.E2E_SENHA;
const jpg = readFileSync('tools/e2e/foto-teste.jpg');
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
const falhas = [];
const confere = (r, ok) => { console.log(`   ${ok ? 'ok' : 'FALHOU'} ${r}`); if (!ok) falhas.push(r); };

async function abrir(largura, comConta) {
  // D-128: sem conta o app não abre; o caminho "sem conta" usa uma conta de teste já entrada.
  const ctx = await b.newContext({ viewport: { width: largura, height: 900 } });
  if (!comConta) await logar(ctx);
  const p = await ctx.newPage();
  await p.route(/wikimedia\.org/, (r) => r.fulfill({ status: 200, contentType: 'image/jpeg', body: jpg }));
  p.erros = [];
  p.on('console', (m) => m.type() === 'error' && !/tiles|glyph|sprite|ERR_|open-meteo|routing/.test(m.text()) && p.erros.push(m.text().slice(0, 140)));
  p.on('pageerror', (e) => p.erros.push(e.message.slice(0, 140)));
  await p.goto(URL + '#/idade'); await p.locator('#nascimento').fill('15/03/1990'); await p.getByRole('button', { name: /Continuar/ }).click(); await p.waitForTimeout(1200);
  if (comConta) {
    await p.goto(URL + '#/entrar'); await p.locator('#email').fill('e2e.cidades@bovair.com.br'); await p.locator('#senha').fill(SENHA);
    await p.getByRole('button', { name: /^Entrar/ }).click(); await p.waitForTimeout(4000);
  }
  return p;
}
// 27/12 (D-148): as contas de teste têm um Salvador em andamento; viajando, o Início troca os destinos por "Perto de você".
const perto = (p) => p.locator('section[aria-label="Perto de você"]').first().waitFor({ timeout: 15000 }).then(() => true).catch(() => false);
const ir = async (p, rota) => { await p.goto(URL + '#' + rota); await p.waitForTimeout(4500); };

async function computador(comConta) {
  console.log(`1366px ${comConta ? 'com conta' : 'sem conta'}`);
  const p = await abrir(1366, comConta);
  await ir(p, '/inicio');
  const barra = await p.evaluate(() => { const r = document.querySelector('nav.abas').getBoundingClientRect(); return { top: r.top, h: r.height, w: r.width }; });
  confere(`barra no topo, larga (top ${barra.top}, ${barra.h}x${Math.round(barra.w)})`, barra.top === 0 && barra.h <= 72 && barra.w >= 1300);
  const cortes = await p.evaluate(() => {
    const col = document.querySelector('.tela > div').getBoundingClientRect();
    return [...document.querySelectorAll('.fileira > [role=listitem] > *')].filter((e) => e.offsetParent && e.getBoundingClientRect().right > col.right + 1).length;
  });
  confere('nenhum cartão cortado na borda do Início', cortes === 0);
  // 27/12 (D-148): quem está viajando vê "Perto de você" no lugar do mosaico de destinos.
  if (await p.locator('.fileira-destaques').count()) {
    const colunas = await p.evaluate(() => getComputedStyle(document.querySelector('.fileira-destaques')).gridTemplateColumns.split(' ').length);
    confere(`destaques em mosaico de 4 colunas (${colunas})`, colunas === 4);
    const mosaico = await p.evaluate(() => {
      const [a, b] = [...document.querySelectorAll('.fileira-destaques > [role=listitem] > *')].map((e) => e.getBoundingClientRect());
      return { largo: a.width / b.width, alto: a.height / b.height };
    });
    confere(`primeiro destino é o grande do mosaico (${mosaico.largo.toFixed(1)}x, ${mosaico.alto.toFixed(1)}x)`, mosaico.largo > 1.9 && mosaico.alto > 1.9);
  } else { await ir(p, '/viagens'); confere('viajando: Perto de você em Viagens', await perto(p)); await ir(p, '/inicio'); } // 28/12: o Início é o perfil; Perto de você mora em Viagens
  if (!comConta) {
    // 26/12: boas-vindas limpa, com uma foto grande só (antes, colagem de 3 em caixa escura).
    const fotoGrande = await p.evaluate(() => { const e = document.querySelector('.oquefaz-limpo-foto'); return e && e.querySelector('img') ? Math.round(e.getBoundingClientRect().width) : 0; });
    // A faixa de boas-vindas agora só aparece para quem ainda não tem viagem (a conta de teste tem).
    if (fotoGrande) confere(`foto grande na faixa de boas-vindas (${fotoGrande}px)`, fotoGrande > 600);
  }
  const coberto = await p.evaluate(() => { const e = document.elementFromPoint(683, 150); return Boolean(e && e.closest('.tela > div')); });
  confere('conteúdo logo abaixo da barra está visível', coberto);
  // 28/12: o coração dos favoritos fica no topo do perfil (Início) e abre um painel.
  const coracao = await p.evaluate(() => { const e = document.querySelector('.botao-favoritos'); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.top < 200; });
  confere('coração dos favoritos no topo do Início', coracao);
  await p.locator('.botao-favoritos > button').first().click(); await p.waitForTimeout(600);
  confere('painel dos favoritos abre', await p.getByRole('dialog', { name: 'Meus favoritos' }).isVisible());
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.keyboard.press('Escape'); await p.locator('.botao-favoritos > button').first().click().catch(() => {});
  await p.screenshot({ path: `tools/e2e/out/computador-inicio${comConta ? '-conta' : ''}.png` });

  await ir(p, '/descobrir');
  const pins = await p.evaluate(() => {
    const cols = [...document.querySelectorAll('.mural-pins > .mural-coluna')];
    const alturas = [...document.querySelectorAll('.mural-pins .postal-frente')].slice(0, 8).map((f) => Math.round(f.getBoundingClientRect().height));
    return { colunas: cols.length, cheias: cols.filter((c) => c.children.length > 0).length, alturas: new Set(alturas).size };
  });
  confere(`Descobrir em mosaico de 4 colunas, estilo Pinterest (${pins.colunas}, ${pins.alturas} alturas)`, pins.colunas === 4 && pins.cheias === 4 && pins.alturas >= 3);
  const sobra = await p.evaluate(() => document.querySelector('.tela').scrollWidth - document.querySelector('.tela').clientWidth);
  confere('Descobrir sem rolagem para o lado', sobra <= 1);
  const repetido = await p.evaluate(() => /Curioso · curios/i.test(document.body.innerText));
  confere('sem "Curioso · curioso" repetido', !repetido);
  await ir(p, '/descobrir?d=br-2611606');
  // D-100: categorias numa fileira só, que desliza (sem quatro linhas de botões) e sem vazar a tela.
  const chips = await p.evaluate(() => { const c = document.querySelector('[role=tablist][aria-label=Categorias]'); return c.getBoundingClientRect().height < 60 && getComputedStyle(c).overflowX === 'auto' && document.querySelector('.tela').scrollWidth <= document.querySelector('.tela').clientWidth + 1; });
  confere('categorias de Recife numa fileira que desliza', chips);

  await ir(p, '/viagens/nova?d=br-2611606');
  const marca = await p.evaluate(() => getComputedStyle(document.querySelector('.tela'), '::before').content);
  confere('Nova viagem com a faixa da marca no topo', /voal/.test(marca));
  if (comConta) {
    // Suas viagens: grade de fotos, a próxima em destaque com o dobro da largura dos outros cartões.
    await ir(p, '/viagens');
    const vs = await p.evaluate(() => {
      // A viagem em andamento fica num bloco só dela ("Acontecendo agora"); compara o destaque com os cartões de qualquer bloco.
      const g = document.querySelector('.viagens-grupo:has(.viagem-cartao)') ?? document.querySelector('.viagens-grupo:has(.embarque-wrap)'); const d = document.querySelector('.viagens-grupo > .embarque-wrap')?.getBoundingClientRect();
      const c = document.querySelector('.viagem-cartao')?.getBoundingClientRect(); const a = [...document.querySelectorAll('.viagens-acoes > *')].map((e) => e.getBoundingClientRect());
      return { colunas: g ? getComputedStyle(g).gridTemplateColumns.split(' ').length : 0, razao: d && c ? d.width / c.width : 0, fotoAlta: c ? c.height > 120 : false, botoesLado: a.length === 2 && Math.abs((a[0].top + a[0].height / 2) - (a[1].top + a[1].height / 2)) < 6 };
    });
    confere(`Suas viagens em grade de 3 com destaque (${vs.colunas}, ${vs.razao.toFixed(1)}x) e ações lado a lado`, vs.colunas === 3 && vs.razao > 1.9 && vs.fotoAlta && vs.botoesLado);
    // Viagem por dentro: resumo fixo à direita, aba à esquerda; capa larga.
    await ir(p, '/viagens'); await p.locator('text=Salvador').first().click(); await p.waitForTimeout(4500);
    const vg = await p.evaluate(() => {
      const lado = document.querySelector('.viagem-lado')?.getBoundingClientRect(); const pr = document.querySelector('.viagem-principal')?.getBoundingClientRect();
      const capa = document.querySelector('.viagem-capa').getBoundingClientRect();
      return { lado: lado && lado.width, ladoDireita: lado && pr && lado.left > pr.right, principal: pr && pr.width, capa: capa.width, sobra: document.querySelector('.tela').scrollWidth - document.querySelector('.tela').clientWidth };
    });
    confere(`Viagem: resumo à direita (${Math.round(vg.lado)} px), aba à esquerda (${Math.round(vg.principal)} px), capa de ${Math.round(vg.capa)} px`, vg.ladoDireita && vg.principal > 600 && vg.capa > 1000 && vg.sobra <= 1);
    await ir(p, '/pessoa/eu');
    // 28/12: o perfil virou uma página só (sem abas); confere a coluna central.
    const pe = await p.evaluate(() => ({ largura: document.querySelector('.perfil-ig > div:not(.perfil-barra)')?.getBoundingClientRect().width ?? 0 }));
    confere(`Perfil: coluna central (${Math.round(pe.largura)} px)`, pe.largura <= 935 && pe.largura > 600);
  }
  confere('sem erro no console', p.erros.length === 0);
  if (p.erros.length) console.log('     ', p.erros.join(' | '));
  await p.context().close();
}

await computador(false);
if (SENHA) await computador(true); else console.log('   (sem E2E_SENHA: caminho com conta não rodou)');

console.log('390px (celular)');
const m = await abrir(390, false);
await ir(m, '/inicio');
const abas = await m.evaluate(() => { const r = document.querySelector('nav.abas').getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; });
confere(`abas embaixo no celular (top ${Math.round(abas.top)})`, abas.top > 700);
await perto(m);
const rola = await m.evaluate(() => { const f = document.querySelector('.fileira:not(.fileira-destaques)'); return f ? getComputedStyle(f).overflowX : 'sem fileira'; });
confere('carrossel continua deslizando no celular', rola === 'auto');
await ir(m, '/descobrir');
const pinsCel = await m.evaluate(() => ({ colunas: document.querySelectorAll('.mural-pins > .mural-coluna').length, sobra: document.querySelector('.tela').scrollWidth - document.querySelector('.tela').clientWidth }));
confere(`Descobrir no celular em 2 colunas, sem rolar para o lado (${pinsCel.colunas})`, pinsCel.colunas === 2 && pinsCel.sobra <= 1);
await ir(m, '/inicio');
const fotoCel = await m.evaluate(() => { const e = document.querySelector('.oquefaz-limpo-foto'); return e && e.querySelector('img') ? Math.round(e.getBoundingClientRect().width) : 0; });
if (fotoCel) confere(`foto grande também no celular (${fotoCel}px)`, fotoCel > 300);
if (await m.locator('.fileira-destaques').count()) {
  const mosaicoCel = await m.evaluate(() => {
    const c = [...document.querySelectorAll('.fileira-destaques > [role=listitem] > *')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect());
    return { n: c.length, largo: c[0].width / c[1].width, dentro: c.every((r) => r.left >= 0 && r.right <= 390) };
  });
  confere(`mosaico no celular: 5 destinos, o 1º com o dobro da largura, nada cortado (${mosaicoCel.n}, ${mosaicoCel.largo.toFixed(1)}x)`, mosaicoCel.n === 5 && mosaicoCel.largo > 1.9 && mosaicoCel.dentro);
} else { await ir(m, '/viagens'); confere('viajando no celular: Perto de você em Viagens', await perto(m)); }
confere('sem erro no console (celular)', m.erros.length === 0);
if (SENHA) {
  // Celular com conta: a viagem continua numa coluna só, na mesma ordem (o "lado" não existe no celular).
  const mc = await abrir(390, true);
  await ir(mc, '/viagens');
  const lista = await mc.evaluate(() => ({ grupo: (() => { const g = document.querySelector('.viagens-grupo'); return g ? getComputedStyle(g).display : 'block'; })(), foto: document.querySelector('.viagem-cartao-foto')?.getBoundingClientRect().width ?? 76 }));
  confere(`Suas viagens no celular continua em lista (${lista.grupo}, foto ${Math.round(lista.foto)} px)`, lista.grupo === 'block' && lista.foto < 90);
  await ir(mc, '/viagens'); await mc.locator('text=Salvador').first().click(); await mc.waitForTimeout(4500);
  const cel = await mc.evaluate(() => ({ lado: getComputedStyle(document.querySelector('.viagem-lado')).display, sobra: document.querySelector('.tela').scrollWidth - document.querySelector('.tela').clientWidth }));
  confere(`viagem no celular numa coluna só (${cel.lado})`, cel.lado === 'contents' && cel.sobra <= 1);
  confere('sem erro no console (celular com conta)', mc.erros.length === 0);
}

console.log(falhas.length ? `FALHAS: ${falhas.join(' | ')}` : 'Tudo certo.');
await b.close(); process.exit(falhas.length ? 1 : 0);
