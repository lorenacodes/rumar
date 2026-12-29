/**
 * "Por que vale a pena" de cada lugar (29/12, fundadora: "precisam ser verídicos"). Roda no GitHub Actions.
 * 1) Pega os lugares turísticos com Wikidata e foto, dos mais famosos para os menos (função importar-lugares).
 * 2) No Wikidata, acha o artigo em português (Wikipédia e Wikivoyage).
 * 3) Tira do artigo o trecho que explica a fama (porQueVisitam, D-043). Sem trecho, não grava frase.
 * Texto CC BY-SA, com o link guardado. Nada é escrito pelo app. Autenticação por OIDC; nenhuma chave.
 */
import { GANCHO, SOMBRIO } from './porque.mjs';

const FUNCAO = 'https://iunrivtuhwaytmwclmui.supabase.co/functions/v1/importar-lugares';
const UA = 'BoVairBot/0.1 (app de viagem; coleta de dados abertos)';
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const arg = (n, d) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : d);
const META = Number(arg('--meta', 3000));
const AMOSTRA = process.argv.includes('--amostra');

async function oidc() {
  const url = process.env.ACTIONS_ID_TOKEN_REQUEST_URL;
  if (!url) throw new Error('Sem token OIDC: rode no GitHub Actions (id-token: write).');
  const r = await fetch(`${url}&audience=bovair-importar`, { headers: { Authorization: `Bearer ${process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}` } });
  return (await r.json()).value;
}
async function api(corpo) {
  const r = await fetch(FUNCAO, { method: 'POST', headers: { Authorization: `Bearer ${await oidc()}`, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  if (!r.ok) throw new Error(`importar-lugares ${r.status}: ${await r.text()}`);
  return r.json();
}
async function pegar(url) {
  for (let t = 0; t < 4; t++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA } }).catch(() => null);
    if (r?.ok) return r.json();
    await espera(4000 * (t + 1));
  }
  return null;
}
// Regra mais rígida que a das curiosidades (29/12, fundadora: "precisam ser verídicos"): o trecho só vale se
// fala do presente (nada de "foi o maior", "até 1938", "por quase 40 anos"), não é só outro nome ("conhecido
// como…") e diz algo concreto (não só "é atração turística").
const PASSADO_ANTES = /\b(foi|era|foram|eram|já|seria|tornou-se|chegou a ser|deixou de ser|antes)\s+(?:\S+\s+){0,2}$/i;
const PASSADO_DEPOIS = /\b(até (?:à|a|o|ao|\d)|por (?:quase |cerca de |mais de )?\d+ anos|desde a sua conclusão|quando|na época|naquela|durante (?:o|a) século|\b1[0-9]{3}\b)/i;
const VAGO = /^(é )?(atração turística|ponto turístico|destino turístico)\.?$/i;
// "É a maior do mundo" sem dizer o quê engana (St Paul's não é a maior catedral do mundo): exige o substantivo.
const SEM_SUJEITO = /^(?:é )?(?:o|a|um|uma)(?: d[oa]s)? (?:maior(?:es)?|menor(?:es)?|mais \S+|principais|melhores|únic[oa])(?: e (?:a|o)? ?mais \S+)? (?:d[oa]s? |em |no |na )\S+(?: \S+)?$/i;
const QUEBRADO = /(\s[A-ZÁÉ]\.?$|\s(?:Maior|Mais)\b|\bé (?:a|o) [A-Z])/;
function porQueVisitam(texto) {
  const frases = texto.replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ])/);
  for (const f of frases.slice(0, 6)) {
    for (const m of f.matchAll(new RegExp(GANCHO.source, 'gi'))) {
      if (/^conhecid[oa]s? como/i.test(m[0])) continue;
      if (PASSADO_ANTES.test(f.slice(Math.max(0, m.index - 40), m.index))) continue;
      let trecho = f.slice(m.index).replace(/[;:].*$/, '').trim();
      if (trecho.length > 70) {
        const corte = trecho.slice(40).search(/,\s| e (?:foi|é|são|está|estão|tem|fica|recebe)(?=\s)/);
        if (corte >= 0) trecho = trecho.slice(0, 40 + corte);
      }
      trecho = trecho.replace(/[.,\s]+$/, '');
      if (SOMBRIO.test(trecho) || PASSADO_DEPOIS.test(trecho) || /^(a|o) maior parte/i.test(trecho)) continue;
      if (trecho.length < 24 || trecho.length > 125 || VAGO.test(trecho) || SEM_SUJEITO.test(trecho) || QUEBRADO.test(trecho)) continue;
      return `${trecho[0].toUpperCase()}${trecho.slice(1)}.`;
    }
  }
  return null;
}
// "O mais visitado…" vira "É o mais visitado…": a frase aparece logo abaixo do nome do lugar.
function comoFrase(t) {
  if (/^(o|a|os|as|um|uma|considerad|patrimônio|ponto|atração|destino)\b/i.test(t)) return `É ${t[0].toLowerCase()}${t.slice(1)}`;
  return t;
}
async function extratos(site, titulos) {
  const r = new Map();
  for (let k = 0; k < titulos.length; k += 20) {
    const lote = titulos.slice(k, k + 20);
    const d = await pegar(`https://pt.${site}.org/w/api.php?action=query&format=json&formatversion=2&prop=extracts|pageprops&exintro=1&explaintext=1&exlimit=20&redirects=1&titles=${encodeURIComponent(lote.join('|'))}`);
    if (!d) continue;
    const volta = new Map();
    for (const n of d.query?.normalized ?? []) volta.set(n.to, n.from);
    for (const x of d.query?.redirects ?? []) volta.set(x.to, volta.get(x.from) ?? x.from);
    for (const pg of d.query?.pages ?? []) {
      if (!pg.extract || pg.pageprops?.disambiguation !== undefined) continue;
      r.set(volta.get(pg.title) ?? pg.title, { texto: pg.extract, url: `https://pt.${site}.org/wiki/${encodeURIComponent(pg.title.replace(/ /g, '_'))}` });
    }
    await espera(800);
  }
  return r;
}

let feitos = 0, comFrase = 0;
while (feitos < META) {
  const { itens } = await api({ acao: 'porque_pendentes', limite: Math.min(500, META - feitos) });
  if (!itens.length) break;
  // Artigos em português pelo Wikidata (50 por pedido).
  const links = new Map();
  for (let k = 0; k < itens.length; k += 50) {
    const ids = [...new Set(itens.slice(k, k + 50).map((i) => i.wikidata))];
    const d = await pegar(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=sitelinks&sitefilter=ptwiki|ptwikivoyage&ids=${ids.join('|')}`);
    for (const [q, e] of Object.entries(d?.entities ?? {})) links.set(q, { wiki: e.sitelinks?.ptwiki?.title ?? null, guia: e.sitelinks?.ptwikivoyage?.title ?? null });
    await espera(800);
  }
  const titulos = (c) => [...new Set(itens.map((i) => links.get(i.wikidata)?.[c]).filter(Boolean))];
  const [wiki, guia] = [await extratos('wikipedia', titulos('wiki')), await extratos('wikivoyage', titulos('guia'))];
  const saida = itens.map((i) => {
    const l = links.get(i.wikidata) ?? {};
    // O guia de viagem fala da experiência: vem primeiro; depois a Wikipédia.
    for (const a of [guia.get(l.guia), wiki.get(l.wiki)]) {
      const f = a ? porQueVisitam(a.texto) : null;
      if (f) return { id: i.id, porque: comoFrase(f), porque_url: a.url };
    }
    return { id: i.id };
  });
  comFrase += saida.filter((s) => s.porque).length;
  if (AMOSTRA) { for (const s of saida.filter((x) => x.porque).slice(0, 40)) console.log(itens.find((i) => i.id === s.id).nome, '→', s.porque); break; }
  await api({ acao: 'porque_gravar', itens: saida });
  feitos += itens.length;
  console.log(`${feitos} procurados; ${comFrase} com frase`);
}
console.log(`Fim: ${feitos} procurados, ${comFrase} com "por que vale a pena".`);
