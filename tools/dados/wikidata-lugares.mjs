#!/usr/bin/env node
/**
 * Lugares que valem a viagem, para todas as cidades do Brasil (29/12, fundadora: "todas com lugares bem pesquisados").
 * Para cada município (código IBGE, propriedade P1585 do Wikidata) busca praias, cachoeiras, ilhas, mirantes, parques,
 * museus, igrejas, fortes, mercados e monumentos que têm FOTO LIVRE (P18, Wikimedia Commons) e coordenada.
 * Fama = em quantas Wikipédias o lugar tem artigo. Já existente (mesmo item ou mesmo nome a menos de 300 m): só completa.
 * Ordem: cidades mais procuradas primeiro; cada uma é revista a cada 60 dias. Roda no GitHub Actions (OIDC, sem chave).
 *   node tools/dados/wikidata-lugares.mjs [--cidades 50] [--ids br-2800308,br-...]
 */
const FUNCAO = 'https://iunrivtuhwaytmwclmui.supabase.co/functions/v1/importar-lugares';
const UA = 'voalar/1.0 (lugares turisticos de dados abertos; github.com/lorenacodes)';
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function oidc() {
  const url = process.env.ACTIONS_ID_TOKEN_REQUEST_URL;
  if (!url) throw new Error('Sem token OIDC: rode no GitHub Actions.');
  const r = await fetch(`${url}&audience=bovair-importar`, { headers: { Authorization: `Bearer ${process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}` } });
  return (await r.json()).value;
}
async function api(corpo) {
  const r = await fetch(FUNCAO, { method: 'POST', headers: { Authorization: `Bearer ${await oidc()}`, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  if (!r.ok) throw new Error(`importar-lugares ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

// Classe do Wikidata -> categoria do app (também pega subclasses diretas: "igreja matriz", "praia urbana", "museu de história").
export const CLASSES = {
  Q40080: 'praias', Q1068031: 'praias', Q23442: 'praias', Q1500350: 'praias', Q34763: 'praias', Q184358: 'praias', Q25391: 'praias', // praia, banco de areia, ilha, baía, península, recife, duna
  Q34038: 'parques', Q22698: 'parques', Q22746: 'parques', Q46169: 'parques', Q473972: 'parques', Q35509: 'parques', Q150784: 'parques', Q8502: 'parques', Q187223: 'parques', Q23397: 'parques', Q167346: 'parques', Q54050: 'parques', Q46831: 'parques', Q207326: 'parques', // cachoeira, parque, parque urbano, nacional, área protegida, caverna, cânion, montanha, lagoa, lago, jardim botânico, morro, serra, pico
  Q570116: 'atracoes', Q6017969: 'atracoes', Q39715: 'atracoes', Q4989906: 'atracoes', Q179700: 'atracoes', Q12280: 'atracoes', Q11303: 'atracoes', Q2319498: 'atracoes', Q860861: 'atracoes', Q483453: 'atracoes', Q174782: 'atracoes', // atração, mirante, farol, monumento, estátua, ponte, arranha-céu, marco, escultura, chafariz, praça
  Q33506: 'museus', Q207694: 'museus', Q17431399: 'museus', // museu, museu de arte, museu nacional
  Q2977: 'historico', Q163687: 'historico', Q1088552: 'historico', Q57821: 'historico', Q1785071: 'historico', Q16560: 'historico', Q44613: 'historico', Q2065736: 'historico', Q16970: 'historico', Q108325: 'historico', Q839954: 'historico', Q15243209: 'historico', // catedral, basílica, santuário, forte, fortaleza, palácio, mosteiro, patrimônio, igreja, capela, sítio arqueológico, bairro histórico
  Q24354: 'cultura', Q153562: 'cultura', Q1329623: 'cultura', Q7075: 'cultura', // teatro, casa de ópera, centro cultural, biblioteca
  Q37654: 'mercados', Q330284: 'mercados', // mercado, feira
  Q43501: 'lazer', Q2087181: 'lazer', Q194195: 'lazer', Q483110: 'lazer', // zoológico, aquário, parque de diversões, estádio
};
// Tipos comuns (toda cidade tem): só entram se tiverem artigo em alguma Wikipédia, para não virar lista sem graça.
const COMUNS = new Set(['Q16970', 'Q108325', 'Q174782', 'Q7075', 'Q483110', 'Q860861', 'Q483453', 'Q4989906', 'Q12280']);
const VALUES = Object.keys(CLASSES).map((q) => `wd:${q}`).join(' ');

async function sparql(ibge) {
  const q = `SELECT ?item ?nome ?coord ?img ?classe ?n WHERE {
    ?muni wdt:P1585 "${ibge}".
    ?item wdt:P131/wdt:P131? ?muni; wdt:P625 ?coord; wdt:P18 ?img; wdt:P31/wdt:P279? ?classe; wikibase:sitelinks ?n.
    VALUES ?classe { ${VALUES} }
    ?item rdfs:label ?nome. FILTER(LANG(?nome) = "pt")
  } LIMIT 600`;
  for (let t = 0; t < 4; t++) {
    const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), { headers: { 'User-Agent': UA, Accept: 'application/sparql-results+json' } });
    if (r.ok) return (await r.json()).results.bindings;
    await espera(5000 * (t + 1));
  }
  return [];
}
const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const km = (a, b) => 111 * Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos((a.lat * Math.PI) / 180));

if (import.meta.url === `file://${process.argv[1]}`) {
  const ids = arg('--ids');
  // --fatia k/n: várias buscas em paralelo, cada uma com uma parte da fila (k = 0..n-1).
  const [k, n] = (arg('--fatia') ?? '0/1').split('/').map(Number);
  const fila = ids ? (await api({ acao: 'destino', ids: ids.split(',') })).destinos : (await api({ acao: 'wikidata_pendentes', limite: (Number(arg('--cidades')) || 50) * n })).destinos;
  const destinos = fila.filter((_, i) => i % n === k);
  let total = 0;
  for (const d of destinos) {
    if (!d.ibge) continue;
    const linhas = await sparql(String(d.ibge));
    const porQ = new Map();
    for (const l of linhas) {
      const qid = l.item.value.split('/').pop();
      const m = /Point\(([-\d.]+) ([-\d.]+)\)/.exec(l.coord.value);
      const classe = l.classe.value.split('/').pop();
      if (!m || porQ.has(qid) || (COMUNS.has(classe) && Number(l.n.value) < 1)) continue;
      const arquivo = decodeURIComponent(l.img.value.split('/').pop());
      porQ.set(qid, { qid, nome: l.nome.value, lon: Number(m[1]), lat: Number(m[2]), categoria: CLASSES[classe], tipo: `wikidata_${classe}`,
        foto: `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(arquivo)}?width=900`, pagina: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(arquivo)}`, fama: Number(l.n.value) });
    }
    // Mesmo lugar já na base com outro id (ex.: veio do OpenStreetMap sem o Wikidata): mesmo nome a menos de 300 m.
    const existentes = [];
    for (let de = 0; ; de += 1000) { const { lugares } = await api({ acao: 'lugares_da_cidade', destino_id: d.id, de }); existentes.push(...lugares); if (lugares.length < 1000) break; }
    const temQ = new Set(existentes.map((e) => e.wikidata).filter(Boolean));
    const duplicados = [...porQ.values()].filter((i) => !temQ.has(i.qid) && existentes.some((e) => norm(e.nome) === norm(i.nome) && km(e, i) < 0.3)).map((i) => i.qid);
    const itens = [...porQ.values()];
    const r = itens.length ? await api({ acao: 'wikidata_gravar', destino_id: d.id, itens, duplicados }) : await api({ acao: 'wikidata_gravar', destino_id: d.id, itens: [] });
    total += r.novos ?? 0;
    console.log(`${d.nome}: ${itens.length} no Wikidata, ${r.novos} novos, ${r.completados} completados${itens.length ? ' · ' + itens.sort((a, b) => b.fama - a.fama).slice(0, 4).map((i) => i.nome).join(', ') : ''}`);
    await espera(1200);
  }
  console.log(`Fim: ${destinos.length} cidades, ${total} lugares novos.`);
}
