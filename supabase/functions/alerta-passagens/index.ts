// Alerta de passagem barata (D-129). Chamada 1x por dia pelo pg_cron (cabeçalho x-cron com o segredo do Vault).
// Para cada pessoa de viagem futura: a função voos diz o voo para a viagem e as cidades (de/para); aqui se calcula o
// preço comum da rota no mês (mediana dos ida e volta vistos no Aviasales, noites parecidas).
// Grava aviso se o voo estiver pelo menos 20% abaixo do comum (com 8+ preços vistos) e, se já avisou, só se caiu mais 5%.
// Nunca inventa: sem preço visto ou com poucos preços, não avisa.
const URL_BASE = Deno.env.get('SUPABASE_URL') ?? '';
const CHAVE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const h = { apikey: CHAVE, Authorization: `Bearer ${CHAVE}`, 'Content-Type': 'application/json' };
const rpc = (nome: string, corpo: unknown = {}) =>
  fetch(`${URL_BASE}/rest/v1/rpc/${nome}`, { method: 'POST', headers: h, body: JSON.stringify(corpo) }).then((r) => (r.ok ? r.json() : null)).catch(() => null);

const ABAIXO = 0.8, CAIU_MAIS = 0.95, MIN_AMOSTRAS = 8, MAX_VIAGENS = 300;
const DIA = 86_400_000;
const dias = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DIA);

type Linha = { trip_id: string; user_id: string; origem: string; lat: number; lon: number; data_ida: string; noites: number; data_definida: boolean; viajantes: number; ultimo_centavos: number | null };
type Voo = { preco: number; ida: string; volta: string; companhia: string | null; link: string };
type Resp = { exato: Voo | null; opcoes: Voo[]; doMes?: Voo | null; de?: string; para?: string };

/** Mediana dos ida e volta vistos no mês (noites ±2). */
async function comumDoMes(token: string, de: string, para: string, mes: string, noites: number) {
  const r = await fetch(`https://api.travelpayouts.com/aviasales/v3/prices_for_dates?origin=${de}&destination=${para}&departure_at=${mes}&one_way=false&currency=brl&sorting=price&limit=1000`,
    { headers: { 'X-Access-Token': token } }).then((x) => (x.ok ? x.json() : { data: [] })).catch(() => ({ data: [] }));
  const precos = ((r.data ?? []) as { price: number; departure_at: string; return_at?: string }[])
    .filter((v) => v.return_at && Math.abs(dias(v.departure_at.slice(0, 10), v.return_at.slice(0, 10)) - noites) <= 2)
    .map((v) => Math.round(v.price * 100)).sort((a, b) => a - b);
  return { comum: precos.length ? precos[Math.floor(precos.length / 2)] : null, amostras: precos.length };
}

Deno.serve(async (req) => {
  const segredo = await rpc('segredo_cron');
  if (!segredo || req.headers.get('x-cron') !== segredo) return new Response('nao', { status: 401 });
  const token = await rpc('segredo_travelpayouts');
  const lista = await rpc('viagens_para_alerta');
  if (!token || !Array.isArray(lista)) return new Response('sem configuração', { status: 500 });
  const linhas = (lista as Linha[]).slice(0, MAX_VIAGENS);
  const cacheVoo = new Map<string, Promise<Resp | null>>();
  const cacheComum = new Map<string, Promise<{ comum: number | null; amostras: number }>>();
  let avisos = 0;
  for (const l of linhas) {
    const corpo = JSON.stringify({ origem: l.origem, lat: l.lat, lon: l.lon, ida: l.data_ida, noites: l.noites, pessoas: Math.min(Math.max(l.viajantes, 1), 9) });
    if (!cacheVoo.has(corpo)) cacheVoo.set(corpo, fetch(`${URL_BASE}/functions/v1/voos`, { method: 'POST', headers: h, body: corpo }).then((x) => (x.ok ? x.json() : null)).catch(() => null));
    const v = await cacheVoo.get(corpo);
    if (!v?.de || !v.para) continue;
    // Data marcada: o voo do dia ou até 3 dias perto. Sem data: o mais barato do mês.
    const candidatos = [v.exato, ...(v.opcoes ?? []), ...(l.data_definida ? [] : [v.doMes])].filter((x): x is Voo => Boolean(x));
    const melhor = candidatos.sort((a, b) => a.preco - b.preco)[0];
    if (!melhor) continue;
    const kc = `${v.de}|${v.para}|${l.data_ida.slice(0, 7)}|${l.noites}`;
    if (!cacheComum.has(kc)) cacheComum.set(kc, comumDoMes(token, v.de, v.para, l.data_ida.slice(0, 7), l.noites));
    const { comum, amostras } = await cacheComum.get(kc)!;
    if (!comum || amostras < MIN_AMOSTRAS || melhor.preco > comum * ABAIXO) continue;
    if (l.ultimo_centavos && melhor.preco > l.ultimo_centavos * CAIU_MAIS) continue;
    const ins = await fetch(`${URL_BASE}/rest/v1/aviso_passagem`, {
      method: 'POST', headers: { ...h, Prefer: 'return=minimal' },
      body: JSON.stringify({ trip_id: l.trip_id, user_id: l.user_id, preco_centavos: melhor.preco, comum_centavos: comum, amostras,
        ida: melhor.ida, volta: melhor.volta, companhia: melhor.companhia, link: melhor.link }),
    });
    if (ins.ok) avisos++;
  }
  return new Response(JSON.stringify({ viagens: linhas.length, avisos }), { headers: { 'Content-Type': 'application/json' } });
});
