#!/usr/bin/env node
/**
 * Avaliação de capacidade do Supabase (01/01/2027). SÓ DEPOIS DA COLETA DE LUGARES.
 *
 *   node tools/capacidade/concorrencia.mjs --depois-da-coleta [--niveis 1,5,10,20,40] [--segundos 45]
 *
 * Como funciona
 * - Grava os pedidos de aberturas reais do app (Playwright, build local em URL): Descobrir sem conta, Perfil e
 *   Descobrir com a conta de teste e2e.ana. Só leituras são repetidas: GET e funções da lista SO_LEITURA do app
 *   (lib/emVoo.ts). Nada de funções do servidor (voos chama serviço externo), nada que grave.
 * - Em cada nível, N "pessoas" abrem o app sem parar durante `--segundos` (cada abertura = os pedidos gravados, em
 *   paralelo, como o navegador faz). Mede a abertura (p50, p95) e os erros (timeout 57014, 5xx, 429).
 * - Para sozinho se um nível passar de 2% de erro ou de 8 s no p95, e descansa 20 s entre níveis.
 * - O token da conta de teste fica só na memória (vale 1 h); nada é gravado em disco além do resultado.
 *
 * Travas
 * - Sem --depois-da-coleta, não roda. Com ele, confere no GitHub se "Lugares do interior" está rodando e recusa.
 * - Nível máximo padrão: 40 pessoas ao mesmo tempo (`--niveis` muda). Custo: dentro da cota do plano atual
 *   (alguns milhares de leituras pequenas); não contrata nada.
 *
 * Saída: tools/capacidade/resultado-<data>.md (tabela por nível + horário de início e fim de cada nível, para cruzar
 * com o retrato do banco: tools/capacidade/retrato.sql antes, durante e depois).
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

import { comConta } from '../e2e/lib/conta.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const arg = (n, padrao) => (args.includes(n) ? args[args.indexOf(n) + 1] : padrao);
const NIVEIS = arg('--niveis', '1,5,10,20,40').split(',').map(Number);
const SEGUNDOS = Number(arg('--segundos', '45'));
const URL_APP = process.env.URL ?? 'http://localhost:8814/';

if (!args.includes('--depois-da-coleta')) {
  console.error('Só depois da coleta de lugares. Rode com --depois-da-coleta quando ela tiver terminado.');
  process.exit(2);
}
try {
  const emCurso = JSON.parse(execFileSync('gh', ['api', 'repos/lorenacodes/rumar/actions/workflows/lugares-interior.yml/runs?status=in_progress&per_page=1'], { encoding: 'utf8' })).total_count;
  const naFila = JSON.parse(execFileSync('gh', ['api', 'repos/lorenacodes/rumar/actions/workflows/lugares-interior.yml/runs?status=queued&per_page=1'], { encoding: 'utf8' })).total_count;
  if (emCurso || naFila) { console.error('"Lugares do interior" está rodando no GitHub. Não rodo para não atrapalhar a coleta.'); process.exit(2); }
} catch (e) {
  console.error('Não consegui conferir a coleta no GitHub (gh api). Não rodo sem conferir.', String(e).slice(0, 200));
  process.exit(2);
}

// Leituras que o app considera seguras para repetir (a mesma lista do app, lida do código).
const emVoo = readFileSync(join(ROOT, 'apps/app/src/lib/emVoo.ts'), 'utf8');
const SO_LEITURA = new Set([...emVoo.slice(emVoo.indexOf('SO_LEITURA'), emVoo.indexOf(']);')).matchAll(/'([a-z_0-9]+)'/g)].map((m) => m[1]));
const leitura = (metodo, url) => {
  const u = new URL(url);
  if (!u.pathname.startsWith('/rest/v1/')) return false;
  if (metodo === 'GET' || metodo === 'HEAD') return true;
  const rpc = u.pathname.match(/^\/rest\/v1\/rpc\/([a-z_0-9]+)$/);
  return metodo === 'POST' && !!rpc && SO_LEITURA.has(rpc[1]);
};

async function gravar() {
  const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
  const aberturas = {};
  for (const [nome, conta, rota] of [['descobrir-sem-conta', null, '#/descobrir'], ['perfil-com-conta', 'e2e.ana', ''], ['descobrir-com-conta', 'e2e.ana', '#/descobrir']]) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    if (conta) await comConta(ctx, conta);
    const p = await ctx.newPage();
    const pedidos = [];
    p.on('request', (r) => {
      if (!r.url().includes('.supabase.co') || !leitura(r.method(), r.url())) return;
      const h = r.headers();
      pedidos.push({ metodo: r.method(), url: r.url(), corpo: r.postData() ?? undefined,
        cab: Object.fromEntries(Object.entries(h).filter(([k]) => ['apikey', 'authorization', 'content-type', 'accept', 'prefer', 'range', 'accept-profile', 'content-profile', 'x-client-info'].includes(k))) });
    });
    await p.goto(URL_APP + rota);
    await p.waitForTimeout(8000);
    aberturas[nome] = pedidos;
    console.log(`gravada: ${nome} (${pedidos.length} leituras)`);
    await ctx.close();
  }
  await b.close();
  return aberturas;
}

async function abrir(pedidos) {
  const t0 = performance.now();
  const rs = await Promise.all(pedidos.map(async (q) => {
    try {
      const r = await fetch(q.url, { method: q.metodo, headers: q.cab, body: q.corpo, signal: AbortSignal.timeout(20000) });
      const corpo = await r.text();
      return { status: r.status, cancelada: corpo.includes('57014') };
    } catch { return { status: 0, cancelada: false }; }
  }));
  return { ms: performance.now() - t0, erros: rs.filter((r) => r.status === 0 || r.status === 429 || r.status >= 500 || r.cancelada).length, total: rs.length };
}

const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0; };

const aberturas = await gravar();
const tipos = Object.values(aberturas).filter((x) => x.length);
const linhas = ['| Pessoas ao mesmo tempo | Aberturas | p50 (s) | p95 (s) | Pedidos com erro | Início | Fim |', '|---|---|---|---|---|---|---|'];
for (const n of NIVEIS) {
  const inicio = new Date().toISOString().slice(11, 19);
  const fim = Date.now() + SEGUNDOS * 1000;
  const tempos = []; let erros = 0; let total = 0;
  await Promise.all(Array.from({ length: n }, async (_, i) => {
    for (let k = i; Date.now() < fim; k++) {
      const r = await abrir(tipos[k % tipos.length]);
      tempos.push(r.ms); erros += r.erros; total += r.total;
    }
  }));
  const taxa = total ? erros / total : 0;
  const linha = `| ${n} | ${tempos.length} | ${(pct(tempos, 0.5) / 1000).toFixed(2)} | ${(pct(tempos, 0.95) / 1000).toFixed(2)} | ${erros} de ${total} (${(taxa * 100).toFixed(1)}%) | ${inicio} | ${new Date().toISOString().slice(11, 19)} |`;
  linhas.push(linha); console.log(linha);
  if (taxa > 0.02 || pct(tempos, 0.95) > 8000) { linhas.push(`\nParou em ${n}: passou de 2% de erro ou de 8 s no p95.`); break; }
  await new Promise((ok) => setTimeout(ok, 20000));
}
const saida = join(ROOT, `tools/capacidade/resultado-${new Date().toISOString().slice(0, 10)}.md`);
writeFileSync(saida, `# Capacidade (UTC ${new Date().toISOString()})\n\nAberturas gravadas: ${Object.entries(aberturas).map(([k, v]) => `${k} ${v.length}`).join(', ')}.\n\n${linhas.join('\n')}\n`);
console.log('resultado:', saida);
