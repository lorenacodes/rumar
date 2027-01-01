#!/usr/bin/env node
/**
 * Teste visual do Rumar: compara cada tela implementada com o design, pixel a pixel.
 *
 *   npm run build --workspace @rumar/app -- --mode dev-telas   (ou build:dev-telas)
 *   node tools/visual/compare.mjs [--ids 1.1,1.2] [--tema escuro]
 *
 * - O design (design/Rumar Fluxo Unificado.dc.html) é aberto sem internet; as fontes
 *   do Google são trocadas pelas mesmas fontes embutidas no app (@fontsource).
 * - O app é servido a partir de apps/app/dist-dev-telas, na rota #/dev/telas/<id>.
 * - Limite: 2% de pixels diferentes por tela (docs/ESPECIFICACAO.md, seção 1).
 * - Saída: tools/visual/out/<id>-design.png, -app.png, -diff.png e resumo.md.
 *
 * 01/01/2027 (U.4): tela que mudou por decisão da fundadora depois do design (ex.: linha acima do título tirada
 * pelo "pouco texto") pode ser comparada com uma referência aprovada, tela por tela:
 *   - tools/visual/aprovadas.json lista o id, a decisão e a data (só entra com o "pode" dela);
 *   - node tools/visual/compare.mjs --ids <id> --gravar-aprovadas grava a tela atual como referência;
 *   - as demais continuam comparadas com o design. Mesmo limite de 2% para todas.
 */
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import pixelmatch from 'pixelmatch';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DESIGN = join(ROOT, 'design', 'Rumar Fluxo Unificado.dc.html');
const DIST = join(ROOT, 'apps/app/dist-dev-telas');
const OUT = join(ROOT, 'tools/visual/out');
const FONTSOURCE = join(ROOT, 'node_modules/@fontsource');
const LIMITE = 0.02;
const W = 390;
const H = 844;

const args = process.argv.slice(2);
const argIds = args.includes('--ids') ? args[args.indexOf('--ids') + 1]?.split(',') : null;
const GRAVAR = args.includes('--gravar-aprovadas');
const DIR_APROVADAS = join(ROOT, 'tools/visual/aprovadas');
const LISTA_APROVADAS = join(ROOT, 'tools/visual/aprovadas.json');
/** id -> motivo (decisão da fundadora). */
const APROVADAS = new Map(existsSync(LISTA_APROVADAS) ? JSON.parse(readFileSync(LISTA_APROVADAS, 'utf8')).telas.map((t) => [t.id, t]) : []);

if (!existsSync(DIST)) {
  console.error(`Build não encontrado em ${DIST}. Rode: npm run build:dev-telas --workspace @rumar/app`);
  process.exit(2);
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png', '.svg': 'image/svg+xml' };

/** Servidor local: /fonts/* → @fontsource; o resto → build do app. */
function serve() {
  return new Promise((ok) => {
    const server = createServer((req, res) => {
      const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const file = url.startsWith('/fonts/') ? join(FONTSOURCE, url.slice(7)) : join(DIST, url === '/' ? 'index.html' : url);
      if (!existsSync(file) || !statSync(file).isFile()) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'access-control-allow-origin': '*' });
      createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => ok(server));
  });
}

/** CSS @font-face equivalente ao link do Google Fonts, apontando para os arquivos locais. */
function fontCss(base) {
  // D-173 (28/12, fundadora): o app é todo em Inter. O design é comparado na mesma fonte, como já acontece com os
  // nomes trocados (D-013/D-156/D-172) e os emojis (D-037): igual com igual, mesmo limite de 2%.
  const files = ['inter/400.css', 'inter/500.css', 'inter/600.css', 'inter/700.css'];
  return files
    .map((f) => {
      const pkg = f.split('/')[0];
      return readFileSync(join(FONTSOURCE, f), 'utf8').replaceAll('url(./files/', `url(${base}/fonts/${pkg}/files/`);
    })
    .join('\n');
}

function diffRatio(a, b, diffPath) {
  const imgA = PNG.sync.read(a);
  const imgB = PNG.sync.read(b);
  const diff = new PNG({ width: W, height: H });
  const n = pixelmatch(imgA.data, imgB.data, diff.data, W, H, { threshold: 0.1 });
  writeFileSync(diffPath, PNG.sync.write(diff));
  // Onde estão as diferenças (faixas de 40 px com pixels diferentes): ajuda a achar a causa pelo log do CI.
  const faixas = [];
  for (let y0 = 0; y0 < H; y0 += 40) {
    let c = 0;
    for (let y = y0; y < Math.min(H, y0 + 40); y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (diff.data[i] === 255 && diff.data[i + 1] === 0 && diff.data[i + 2] === 0) c++; }
    if (c > 50) faixas.push(`${y0}-${y0 + 40}:${c}`);
  }
  diffRatio.faixas = faixas.join(' ');
  return n / (W * H);
}

const server = await serve();
const base = `http://127.0.0.1:${server.address().port}`;
mkdirSync(OUT, { recursive: true });

// Letras desenhadas do mesmo jeito em qualquer máquina (sem "hinting"): antes, o CI desenhava o texto um pouco
// diferente deste ambiente e telas iguais davam 2 a 3% (7.3, 28.7, 5.9, 5.10; e as aprovadas, gravadas fora do CI).
const browser = await chromium.launch({ args: ['--font-render-hinting=none', '--disable-lcd-text', '--disable-font-subpixel-positioning'] });
const ctxDesign = await browser.newContext({ deviceScaleFactor: 1, viewport: { width: 1968, height: 1200 } });
const ctxApp = await browser.newContext({ deviceScaleFactor: 1, viewport: { width: W, height: H } });

// Lista de telas implementadas (exposta pela página /dev/telas).
const indice = await ctxApp.newPage();
await indice.goto(`${base}/#/dev/telas`);
const implementadas = JSON.parse(await indice.locator('[data-telas]').getAttribute('data-telas'));
await indice.close();
const ids = argIds ?? implementadas;

// Design: sem internet, fontes locais.
const design = await ctxDesign.newPage();
const css = fontCss(base);
await design.route('**/*', (route) => {
  const url = route.request().url();
  if (url.startsWith('file:') || url.startsWith(base)) return route.continue();
  if (url.startsWith('https://fonts.googleapis.com/')) return route.fulfill({ contentType: 'text/css', body: css });
  return route.abort();
});
await design.goto('file://' + DESIGN);
await design.addStyleTag({ content: "*:not(svg):not(path) { font-family: 'Inter', sans-serif !important; }" });
await design.evaluate(() => document.fonts.ready);
// Nomes trocados com aprovação da fundadora (D-013, D-156 e D-172 voalar, D-016 aba Perfil): o design
// é comparado já com os nomes novos, para a troca não contar como diferença.
await design.evaluate(() => {
  const andar = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = andar.nextNode(); n; n = andar.nextNode()) {
    n.nodeValue = n.nodeValue
      // D-172 (28/12): o nome passou a ser voalar (antes Voalá, D-156).
      .replace(/\bRumar\b/g, 'Voalar')
      .replace(/\brumar\b/g, 'voalar')
      // Aba "Passaporte" virou "Perfil" (D-016): só na barra de abas e nas trilhas.
      .replace(/^Passaporte · /, 'Perfil · ')
      .replace('ficam no seu Passaporte', 'ficam no seu Perfil');
    const barra = n.parentElement?.parentElement;
    const trilha = n.nodeValue.trim() === 'Passaporte' && getComputedStyle(n.parentElement).color === 'rgb(31, 79, 216)';
    if (trilha || (n.nodeValue.trim() === 'Passaporte' && barra && getComputedStyle(barra).gridTemplateColumns.split(' ').length === 4)) {
      n.nodeValue = 'Perfil';
    }
  }
});
await design.evaluate(() => document.fonts.ready);

const app = await ctxApp.newPage();
const linhas = [];
let falhas = 0;

for (const id of ids) {
  const frame = await design.evaluateHandle((id) => {
    const frames = [...document.querySelectorAll('div')].filter((el) => {
      const r = el.getBoundingClientRect();
      return Math.round(r.width) === 390 && Math.round(r.height) === 844;
    });
    for (const f of frames) {
      const label = f.previousElementSibling?.textContent?.trim() ?? '';
      if (label.startsWith(id + ' ')) {
        f.style.boxShadow = 'none';
        return f;
      }
    }
    return null;
  }, id);
  const el = frame.asElement();
  if (!el) {
    linhas.push(`| ${id} | — | tela não encontrada no design |`);
    falhas++;
    continue;
  }
  // D-037 (sem emojis no app): o design passa pela mesma regra antes da comparação, para comparar
  // igual com igual sem afrouxar o limite.
  await el.evaluate((raiz) => {
    const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const t = n.nodeValue ?? '';
      // ↗ (\u2197) saiu de todas as telas a pedido da fundadora em 22/11 (vira emoji em alguns aparelhos).
      if (/[\u2713\u2708\u2661\u2715\u2315\u2197]/.test(t)) n.nodeValue = t.replace(/\u2713 ?/g, '').replace(/\u2708/g, '→').replace(/\u2661 ?/g, '').replace(/\u2315/g, '').replace(/\u2715/g, '×').replace(/ ?\u2197/g, '');
    }
  });
  const aprovada = APROVADAS.has(id);
  const pngDesignAntigo = aprovada || GRAVAR ? null : await el.screenshot();

  await app.goto(`${base}/#/dev/telas/${id}`);
  await app.locator(`[data-dev-tela="${id}"]`).waitFor();
  await app.evaluate(() => document.fonts.ready);
  const pngApp = await app.screenshot({ clip: { x: 0, y: 0, width: W, height: H } });

  if (GRAVAR) {
    if (!aprovada) {
      linhas.push(`| ${id} | — | não está em aprovadas.json (precisa do "pode" da fundadora) |`);
      falhas++;
      continue;
    }
    mkdirSync(DIR_APROVADAS, { recursive: true });
    writeFileSync(join(DIR_APROVADAS, `${id}.png`), pngApp);
    linhas.push(`| ${id} | — | referência gravada |`);
    continue;
  }
  const arqAprovada = join(DIR_APROVADAS, `${id}.png`);
  if (aprovada && !existsSync(arqAprovada)) {
    linhas.push(`| ${id} | — | sem referência aprovada |`);
    falhas++;
    continue;
  }
  const pngDesign = aprovada ? readFileSync(arqAprovada) : pngDesignAntigo;
  writeFileSync(join(OUT, `${id}-design.png`), pngDesign);
  writeFileSync(join(OUT, `${id}-app.png`), pngApp);
  const ratio = diffRatio(pngDesign, pngApp, join(OUT, `${id}-diff.png`));
  const ok = ratio <= LIMITE;
  if (!ok) { falhas++; console.error(`${id} diferenças por faixa (y: pixels): ${diffRatio.faixas}`); }
  linhas.push(`| ${id} | ${(ratio * 100).toFixed(2)}% | ${ok ? 'ok' : 'acima do limite'}${aprovada ? ' (referência aprovada)' : ''} |`);
}

await browser.close();
server.close();

const resumo = ['| Tela | Diferença | Situação |', '|---|---|---|', ...linhas].join('\n');
writeFileSync(join(OUT, 'resumo.md'), `# Teste visual\n\nLimite: ${LIMITE * 100}% de pixels diferentes.\n\n${resumo}\n`);
console.log(resumo);
process.exit(falhas > 0 ? 1 : 0);
