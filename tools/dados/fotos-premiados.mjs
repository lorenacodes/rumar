/**
 * Fotos dos premiados para comer e beber pelo NOME (29/12, fundadora: "se procurar direitinho encontra as imagens").
 * A busca por localização (fotos-commons) exige foto a até 150 m, e muita foto de restaurante no Commons não tem
 * coordenada. Aqui procuramos pelo nome em duas fontes livres:
 * - Wikidata: item com o nome do restaurante e imagem (P18), cuja descrição diga restaurante/bar/café;
 * - Wikimedia Commons: arquivo cujo nome cite o restaurante E a cidade (ou "restaurante"), ou com coordenada a até 2 km.
 * Só licença livre (CC0, CC BY, CC BY-SA, domínio público). Nunca Google, nunca site do restaurante.
 * Roda no GitHub Actions (OIDC, sem chave). --amostra 1 só lista o que acharia, sem gravar.
 * Uso: node tools/dados/fotos-premiados.mjs [--amostra 1]
 */
import { cita } from './fotos-regras.mjs';

const SB = 'https://iunrivtuhwaytmwclmui.supabase.co';
const PK = 'sb_publishable_d6lqjjWeuf81otJOT2xKFA_eWPaY0oG';
const FUNCAO = `${SB}/functions/v1/importar-lugares`;
const UA = 'VoalarBot/0.1 (app de viagem; fotos livres de restaurantes premiados; https://github.com/lorenacodes/rumar)';
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const amostra = process.argv.includes('--amostra') && process.argv[process.argv.indexOf('--amostra') + 1] !== '0';
const LIVRE = /^(cc0|cc[- ]by(-sa)?( \d\.\d)?|cc[- ]by[- ]sa( \d\.\d)?|public domain|pd\b|pdm|no restrictions)/i;
const RUIM = /\b(map|mapa|logo|bandeira|flag|diagram|sign|placa|menu|card[aá]pio|screenshot|document|selo|stamp)\b/i;
const EXT = /\.(jpe?g|png|webp)$/i;
const sem = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

async function rest(q) {
  const r = await fetch(`${SB}/rest/v1/${q}`, { headers: { apikey: PK, Authorization: `Bearer ${PK}` } });
  if (!r.ok) throw new Error(`rest ${r.status}`);
  return r.json();
}
async function json(url) {
  for (let t = 0; t < 4; t++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30_000) });
      if (r.ok) return r.json();
      await espera(r.status === 429 ? 30_000 : 4000);
    } catch { await espera(4000); }
  }
  return null;
}
const commons = (p) => json(`https://commons.wikimedia.org/w/api.php?${new URLSearchParams({ format: 'json', formatversion: '2', ...p })}`);
const wikidata = (p) => json(`https://www.wikidata.org/w/api.php?${new URLSearchParams({ format: 'json', formatversion: '2', ...p })}`);
let token = null;
async function banco(corpo) {
  if (!token) {
    const u = process.env.ACTIONS_ID_TOKEN_REQUEST_URL;
    if (!u) throw new Error('Sem OIDC: rode no GitHub Actions.');
    token = (await (await fetch(`${u}&audience=bovair-importar`, { headers: { Authorization: `Bearer ${process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}` } })).json()).value;
  }
  const r = await fetch(FUNCAO, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  if (!r.ok) throw new Error(`banco ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}
function distM(a, b, c, d) {
  const r = (g) => (g * Math.PI) / 180;
  const h = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(h));
}

/** Licença, autor e página do arquivo; null se não for livre. */
async function licenca(titulo) {
  const r = await commons({ action: 'query', prop: 'imageinfo', iiprop: 'url|extmetadata', iiextmetadatafilter: 'LicenseShortName|Artist', titles: titulo });
  const ii = r?.query?.pages?.[0]?.imageinfo?.[0];
  const lic = (ii?.extmetadata?.LicenseShortName?.value ?? '').trim();
  if (!ii || !LIVRE.test(lic) || /nc|nd/i.test(lic)) return null;
  const autor = (ii.extmetadata?.Artist?.value ?? '').replace(/<[^>]+>/g, '').trim().slice(0, 80) || 'Wikimedia Commons';
  return { pagina: ii.descriptionurl, credito: `${autor}, ${lic}` };
}

async function porWikidata(l, cidade) {
  const r = await wikidata({ action: 'wbsearchentities', search: l.nome, language: 'pt', uselang: 'pt', limit: '7' });
  if (process.env.DEPURAR) console.log(`    wikidata ${l.nome}: ${r === null ? 'ERRO' : (r.search ?? []).map((e) => `${e.label} (${e.description ?? '-'})`).join(' | ') || 'nada'}`);
  for (const e of r?.search ?? []) {
    const desc = sem(`${e.description ?? ''}`);
    if (!/restaura|bar\b|cafe|cafeteria|bistr|confeitaria|padaria|cervejaria|food|eatery/.test(desc)) continue;
    if (sem(e.label ?? '') !== sem(l.nome) && !cita(e.label ?? '', l.nome, l.categoria)) continue;
    const c = await wikidata({ action: 'wbgetclaims', entity: e.id, property: 'P18' });
    const arq = c?.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
    if (!arq) continue;
    // Se o item diz o lugar (P131/P625), confere que é na mesma cidade/região.
    const g = await wikidata({ action: 'wbgetclaims', entity: e.id, property: 'P625' });
    const co = g?.claims?.P625?.[0]?.mainsnak?.datavalue?.value;
    if (co && distM(l.lat, l.lon, co.latitude, co.longitude) > 3000) continue;
    if (!co && cidade && !sem(desc).includes(sem(cidade)) && !/brasil|brazil/.test(desc)) continue;
    return `File:${arq}`;
  }
  return null;
}

async function porCommons(l, cidade) {
  const s = await commons({ action: 'query', generator: 'search', gsrsearch: `"${l.nome}" ${cidade ?? ''}`.trim(), gsrnamespace: '6', gsrlimit: '15', prop: 'coordinates' });
  const cid = cidade ? sem(cidade) : null;
  if (process.env.DEPURAR) console.log(`    commons ${l.nome}: ${s === null ? 'ERRO' : (s.query?.pages ?? []).map((x) => x.title).slice(0, 5).join(' | ') || 'nada'}`);
  for (const x of s?.query?.pages ?? []) {
    if (!EXT.test(x.title) || RUIM.test(x.title) || !cita(x.title, l.nome, l.categoria)) continue;
    const t = sem(x.title);
    const co = x.coordinates?.[0];
    const perto = co && distM(l.lat, l.lon, co.lat, co.lon) <= 2000;
    if (perto || (cid && t.includes(cid)) || /restaura/.test(t)) return x.title;
  }
  return null;
}

const itens = await rest('lugares?select=id,nome,categoria,destino_id,lat,lon,selo&ativo=eq.true&foto=is.null&selo=not.is.null'
  + '&categoria=in.(restaurantes,cafes,bares,mercados)&destino_id=like.br-*&limit=500');
const ids = [...new Set(itens.map((i) => i.destino_id))];
const cidades = new Map((await rest(`destinos?select=id,nome&id=in.(${ids.join(',')})`)).map((d) => [d.id, d.nome]));
console.log(`${itens.length} premiados sem foto`);
const achados = [];
for (const l of itens) {
  const cidade = cidades.get(l.destino_id) ?? null;
  const titulo = (await porWikidata(l, cidade)) ?? (await porCommons(l, cidade));
  await espera(300);
  if (!titulo) continue;
  const lic = await licenca(titulo);
  if (!lic) continue;
  const arquivo = titulo.replace(/^File:/, '');
  achados.push({ id: l.id, foto: `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(arquivo)}?width=640`, foto_pagina: lic.pagina, foto_credito: lic.credito });
  console.log(`  ${l.nome} (${cidade}): ${arquivo} [${lic.credito}]`);
}
console.log(`Achadas: ${achados.length} de ${itens.length}`);
// Só grava as achadas (não marca os outros como "tentados": a busca do Openverse ainda vai procurar por eles).
if (!amostra && achados.length) console.log('Gravadas:', (await banco({ acao: 'fotos_gravar_livres', itens: achados })).ok);
