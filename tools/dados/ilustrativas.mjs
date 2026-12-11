#!/usr/bin/env node
/**
 * Fotos ilustrativas por tipo de comida e bebida (D-093), para restaurantes, cafés e bares sem foto
 * conferida. A foto mostra o tipo (pizza, sushi, café…), nunca o lugar; o app marca "Foto ilustrativa".
 *
 * Roda no GitHub Actions (workflow "Fotos ilustrativas"): este ambiente não alcança a Wikimedia.
 * Como escolhe, para cada tipo:
 *  - busca no Wikimedia Commons, primeiro em "Featured pictures", depois em "Quality images";
 *  - só jpg, horizontal (largura ≥ 1,2 × altura), com 1.200 px ou mais e licença livre (CC ou domínio público);
 *  - por fim, qualquer foto da busca com 1.600 px ou mais;
 *  - o título precisa nomear o prato; recusa marca, cardápio, placa ou pessoas; não repete foto entre tipos.
 * Baixa 720 px para apps/app/public/fotos/tipo-<chave>.jpg e guarda autor, licença e página em
 * apps/app/src/dados/fotos-tipos.json. Tipo sem foto aprovada fica sem (o app volta ao aviso de hoje).
 * Argumentos opcionais: chaves a refazer (ex.: pizza cafe) ou --todas; "-sem File:X.jpg" recusa um arquivo.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const UA = 'BoVairApp/0.1 (https://instagram.com/bovair.app) fotos-ilustrativas';
const API = 'https://commons.wikimedia.org/w/api.php';
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const semHtml = (s) => (s ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

/** Chave → buscas, da preferida para a mais genérica. As chaves batem com `lib/ilustrativa.ts`. */
const BUSCAS = {
  pizza: ['pizza margherita', 'pizza'],
  hamburguer: ['cheeseburger', 'hamburger'],
  cafe: ['cappuccino', 'latte art', 'espresso coffee cup'],
  sanduiche: ['club sandwich', 'sandwich'],
  italiana: ['spaghetti', 'pasta carbonara', 'tagliatelle'],
  japonesa: ['sushi', 'nigiri sushi', 'sashimi'],
  brasileira: ['feijoada', 'prato feito'],
  regional: ['moqueca', 'acarajé', 'baião de dois', 'carne de sol'],
  chinesa: ['dim sum', 'Peking duck', 'fried rice'],
  churrasco: ['picanha', 'churrasco', 'grilled steak'],
  frango: ['roast chicken', 'grilled chicken'],
  francesa: ['boeuf bourguignon', 'steak frites', 'French cuisine'],
  'frutos-do-mar': ['seafood platter', 'grilled prawns', 'grilled fish'],
  portuguesa: ['pastéis de nata', 'bacalhau à brás', 'francesinha'],
  sorvete: ['ice cream cone', 'scoops of gelato', 'ice cream sundae', 'ice cream bowl'],
  'cafe-da-manha': ['breakfast', 'brunch'],
  mexicana: ['tacos', 'tacos al pastor'],
  espanhola: ['paella', 'tapas'],
  asiatica: ['ramen', 'pho', 'pad thai'],
  americana: ['stack of pancakes', 'pancakes with syrup', 'hot dog'],
  indiana: ['thali', 'Indian curry'],
  kebab: ['doner kebab', 'kebab'],
  arabe: ['hummus', 'falafel', 'mezze'],
  doces: ['cake slice', 'chocolate cake', 'pastries'],
  padaria: ['croissant', 'bread bakery'],
  acai: ['açaí bowl', 'acai'],
  suco: ['glass of orange juice', 'fruit juice glass', 'orange juice'],
  cha: ['cup of tea', 'teacup', 'mint tea'],
  salada: ['salad'],
  argentina: ['empanadas', 'asado'],
  peruana: ['ceviche'],
  fritas: ['fish and chips', 'french fries'],
  pastel: ['pastel de feira', 'pastel brazilian'],
  alema: ['bratwurst sauerkraut', 'currywurst', 'pretzel'],
  prato: ['grilled salmon dish', 'steak with vegetables', 'risotto', 'gourmet dish'],
  bar: ['caipirinha', 'cocktail'],
  // Variantes dos tipos mais comuns: a lista não repete a mesma foto em todo cartão.
  'cafe-2': ['espresso', 'latte art'], 'cafe-3': ['coffee and cake', 'flat white'],
  'prato-2': ['grilled fish dish', 'steak dinner'], 'prato-3': ['pasta dish', 'roast dish'],
  'bar-2': ['caipirinha', 'mojito'], 'bar-3': ['negroni', 'margarita cocktail'],
  'cerveja-2': ['craft beer', 'beer flight'], 'pizza-2': ['pepperoni pizza', 'pizza margherita'],
  'hamburguer-2': ['hamburger and fries', 'burger'], 'doces-2': ['brigadeiro', 'pastries'],
  'sorvete-2': ['gelato', 'ice cream sundae'], 'padaria-2': ['baguette', 'croissant'],
  'regional-2': ['acarajé', 'tapioca', 'cuscuz'], 'japonesa-2': ['sushi rolls', 'nigiri'],
  'italiana-2': ['lasagna', 'ravioli', 'tagliatelle'], 'brasileira-2': ['picanha', 'prato feito'],
  cerveja: ['glass of beer', 'draught beer'],
};
/** O título do arquivo precisa nomear o prato: a busca do Commons sozinha traz lagos e campings. */
const TITULO = {
  pizza: /pizza/i, hamburguer: /burger|hamb[uú]rguer/i, cafe: /cappuccino|latte|espresso|coffee|caf[eé]\b/i,
  sanduiche: /sandwich|sandu[ií]che/i, italiana: /spaghetti|pasta|tagliatelle|lasagn|carbonara|ravioli|risotto/i,
  japonesa: /sushi|sashimi|nigiri/i, brasileira: /feijoada|prato feito|brazilian (food|cuisine|dish)/i,
  regional: /moqueca|acaraj|bai[aã]o|carne de sol|tapioca|cuscuz|vatap/i, chinesa: /dim sum|dumpling|peking duck|fried rice|baozi|jiaozi|wonton/i,
  churrasco: /churrasc|picanha|steak|asado|barbecue/i, frango: /chicken|frango/i, francesa: /bourguignon|steak frites|ratatouille|croque|escargot|coq au vin|french cuisine/i,
  'frutos-do-mar': /seafood|prawn|shrimp|camar|grilled fish|fish dish|oyster|lobster|mussel/i, portuguesa: /bacalhau|nata|francesinha|sardinha|sardine/i,
  sorvete: /ice cream (cone|scoop|sundae|bowl|cup)|gelato|sorvete|ice-cream/i, 'cafe-da-manha': /breakfast|brunch/i, mexicana: /tacos?\b|burrito|nacho|quesadilla|enchilada/i,
  espanhola: /paella|tapas|tortilla/i, asiatica: /ramen|\bph[oở]\b|pad thai|bibimbap|noodle/i, americana: /pancakes|hot dog|waffle/i,
  indiana: /curry|thali|biryani|masala|tandoori|dosa/i, kebab: /kebab|d[oö]ner|shawarma|gyro/i, arabe: /hummus|falafel|mezze|meze|tabbouleh|kibbeh/i,
  doces: /cake|dessert|torta|tart\b|brigadeiro|chocolate/i, padaria: /croissant|bread|baguette|bakery|padaria/i, acai: /a[cç]a[ií] bowl|bowl of a[cç]a[ií]/i,
  suco: /juice|suco/i, cha: /cup of tea|teacup|tea cup|teapot|tea pot|mint tea|green tea|black tea/i, salada: /salad/i, argentina: /empanada|asado/i, peruana: /ceviche|cebiche/i,
  fritas: /fries|fish and chips|batata frita/i, pastel: /pastel (de feira|frito|de carne|de queijo)|brazilian pastel/i, alema: /bratwurst|wurst|pretzel|brezel|sausage/i,
  prato: /salmon|steak|risotto|gourmet|plated|\bdish\b/i, bar: /cocktail|caipirinha|mojito|negroni|margarita|martini/i, cerveja: /beer|cerveja|\bbier\b|\bpint\b/i,
};
const CATEGORIAS = ['Featured_pictures_on_Wikimedia_Commons', 'Quality_images', null];
/** Fora: marcas, cardápios, placas, gente em primeiro plano, mercados e cozinhas industriais. */
const REJEITAR = /logo|\bsign\b|placa|menu|card[aá]pio|advert|mcdonald|burger king|\bkfc\b|starbucks|subway|coca|pepsi|heineken|portrait|retrato|woman|man\b|girl|boy|child|people|eating|festival|market|stall|factory|f[aá]brica|packag|label|bottle|garrafa|can\b|lata|\bdog\b|cat\b|raw meat|slaughter|map\b|mhnt|specimen|herbarium|taco bell|popeyes|crate|rocks?\b|\bsem\b|lake|mountain|painting|debret|range\b|house\b|trailer|cover\b|store|shop\b|station|\bbar\b|mrt|gallery|jewel|lounge|band\b|concert|panoramio|street|avenue|crumble|\bpie\b|\bcake\b(?=.*ice)/i;
const LIVRE = /^(cc|public domain|cc0|pd)/i;

async function pedir(params) {
  const url = `${API}?${new URLSearchParams({ format: 'json', ...params })}`;
  for (let t = 0; t < 5; t++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA } }).catch(() => null);
    if (r && r.ok) return r.json();
    await esperar(3000 * (t + 1));
  }
  return null;
}

async function candidatos(chave, busca, categoria) {
  const d = await pedir({ action: 'query', generator: 'search', gsrsearch: `${busca} filetype:bitmap${categoria ? ` incategory:${categoria}` : ''}`, gsrnamespace: '6', gsrlimit: '30', prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '720' });
  return Object.values(d?.query?.pages ?? {})
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .map((p) => ({ titulo: p.title, ii: p.imageinfo?.[0] }))
    .filter(({ ii, titulo }) => ii && ii.mime === 'image/jpeg' && ii.width >= (categoria ? 1200 : 1600) && ii.width >= ii.height * 1.2 && ii.thumburl && !REJEITAR.test(titulo) && TITULO[chave.replace(/-\d$/, '')].test(titulo))
    .filter(({ ii }) => LIVRE.test(semHtml(ii.extmetadata?.LicenseShortName?.value)));
}

const jsonPath = join(ROOT, 'apps/app/src/dados/fotos-tipos.json');
const fotos = existsSync(jsonPath) ? JSON.parse(readFileSync(jsonPath, 'utf8')) : {};
mkdirSync(join(ROOT, 'apps/app/public/fotos'), { recursive: true });
const args = process.argv.slice(2);
const recusados = new Set(args.filter((a, i) => args[i - 1] === '-sem'));
const so0 = args.filter((a, i) => a !== '-sem' && args[i - 1] !== '-sem');
const so = so0.includes('--todas') ? Object.keys(BUSCAS) : so0;
const usados = new Set(Object.entries(fotos).filter(([k]) => !so.includes(k)).map(([, f]) => f.titulo));
let feitas = 0;

for (const [chave, buscas] of Object.entries(BUSCAS)) {
  if (so.length ? !so.includes(chave) : fotos[chave]) continue;
  let escolha = null;
  fora: for (const categoria of CATEGORIAS) {
    for (const busca of buscas) {
      const c = (await candidatos(chave, busca, categoria)).filter((x) => !usados.has(x.titulo) && !recusados.has(x.titulo));
      await esperar(1200);
      if (c.length) { escolha = { ...c[0], busca, categoria }; break fora; }
    }
  }
  if (!escolha) { if (so.includes(chave) && fotos[chave]) { rmSync(join(ROOT, 'apps/app/public', fotos[chave].arquivo), { force: true }); delete fotos[chave]; } console.log(`${chave}: nenhuma foto passou`); continue; }
  const r = await fetch(escolha.ii.thumburl, { headers: { 'User-Agent': UA } }).catch(() => null);
  const bytes = r && r.ok ? Buffer.from(await r.arrayBuffer()) : null;
  if (!bytes || bytes.length < 15_000) { console.log(`${chave}: download falhou`); continue; }
  const arquivo = `fotos/tipo-${chave}.jpg`;
  writeFileSync(join(ROOT, 'apps/app/public', arquivo), bytes);
  const m = escolha.ii.extmetadata ?? {};
  fotos[chave] = {
    arquivo,
    titulo: escolha.titulo,
    autor: semHtml(m.Artist?.value).slice(0, 120) || 'Autor no Wikimedia Commons',
    licenca: semHtml(m.LicenseShortName?.value),
    licencaUrl: m.LicenseUrl?.value ?? null,
    pagina: escolha.ii.descriptionurl,
  };
  usados.add(escolha.titulo);
  feitas++;
  console.log(`${chave}: ${escolha.titulo} (${escolha.categoria ? escolha.categoria.replace(/_/g, ' ') : 'busca, ≥ 1.600 px'}; "${escolha.busca}"; ${Math.round(bytes.length / 1024)} KB; ${fotos[chave].licenca})`);
  await esperar(800);
}
writeFileSync(jsonPath, `${JSON.stringify(Object.fromEntries(Object.entries(fotos).sort(([a], [b]) => a.localeCompare(b))), null, 1)}\n`);
console.log(`${feitas} fotos ilustrativas novas; ${Object.keys(fotos).length} no total`);
