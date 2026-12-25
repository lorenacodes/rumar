// Preço de passagem (D-106): o menor preço ida e volta visto nos últimos dias no Aviasales (Travelpayouts Data API,
// cache de 2 a 7 dias). O token fica no Vault do Supabase e só esta função lê (segredo_travelpayouts, service_role).
//
// Entrada (POST JSON): { origem: 'GRU' (aeroporto ou cidade IATA), lat, lon (destino), mes: 'AAAA-MM', ida?: 'AAAA-MM-DD', noites? }
// Com `ida`, só vale voo saindo até 3 dias antes ou depois; fora disso, { preco: null } (não mostramos outra data).
// Saída: { preco (centavos, por pessoa, ida e volta), moeda: 'BRL', de, para, ida, volta, companhia, vistoEm, link }
//   ou { preco: null } quando não há preço visto (nunca inventamos).
// O link leva ao Aviasales com o marcador de afiliado (comissão para o Bo Vair).

const MARCADOR = '829396';
const API = 'https://api.travelpayouts.com';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

interface CidadeTP { code: string; coordinates: { lat: number; lon: number } | null; has_flightable_airport: boolean }
let cidades: CidadeTP[] | null = null;
let token: string | null = null;

const km = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

async function lerToken(): Promise<string | null> {
  if (token) return token;
  const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/segredo_travelpayouts`, {
    method: 'POST',
    headers: { apikey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', Authorization: `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  token = r.ok ? ((await r.json()) as string | null) : null;
  return token;
}

/** Cidade com aeroporto mais perto do destino (até 150 km). */
async function cidadeDoDestino(lat: number, lon: number): Promise<string | null> {
  if (!cidades) {
    const r = await fetch(`${API}/data/en/cities.json`);
    cidades = r.ok ? ((await r.json()) as CidadeTP[]).filter((c) => c.has_flightable_airport && c.coordinates) : [];
  }
  let melhor: { code: string; d: number } | null = null;
  for (const c of cidades) {
    const d = km({ lat, lon }, c.coordinates!);
    if (!melhor || d < melhor.d) melhor = { code: c.code, d };
  }
  return melhor && melhor.d <= 150 ? melhor.code : null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  let p: { origem: string; lat: number; lon: number; mes: string; ida?: string; noites?: number };
  try { p = await req.json(); } catch { return json({ erro: 'entrada' }, 400); }
  if (!/^[A-Z]{3}$/.test(p.origem ?? '') || typeof p.lat !== 'number' || typeof p.lon !== 'number' || !/^\d{4}-\d{2}$/.test(p.mes ?? '')) {
    return json({ erro: 'entrada' }, 400);
  }
  const t = await lerToken();
  if (!t) return json({ erro: 'nao_configurado' }, 503);
  const para = await cidadeDoDestino(p.lat, p.lon);
  if (!para || para === p.origem) return json({ preco: null, motivo: 'sem_aeroporto' });

  const url = `${API}/aviasales/v3/prices_for_dates?origin=${p.origem}&destination=${para}&departure_at=${p.mes}&one_way=false&currency=brl&sorting=price&limit=${p.ida ? 1000 : 30}`;
  const r = await fetch(url, { headers: { 'X-Access-Token': t } });
  if (!r.ok) return json({ erro: 'fornecedor' }, 502);
  type Voo = { price: number; departure_at: string; return_at?: string; airline: string; link: string; origin_airport: string; destination_airport: string };
  let voos = ((await r.json()).data ?? []) as Voo[];
  // Só voos saindo perto da data da viagem (±3 dias).
  if (p.ida && /^\d{4}-\d{2}-\d{2}$/.test(p.ida)) {
    const alvo = Date.parse(p.ida);
    voos = voos.filter((v) => Math.abs(Date.parse(v.departure_at.slice(0, 10)) - alvo) <= 3 * 86_400_000);
  }
  // Com o número de noites, prefere voltas que batem (±2 dias).
  if (p.noites) {
    const perto = voos.filter((v) => v.return_at && Math.abs((Date.parse(v.return_at) - Date.parse(v.departure_at)) / 86_400_000 - p.noites!) <= 2);
    if (perto.length) voos = perto;
  }
  const v = voos[0];
  if (!v) return json({ preco: null, motivo: 'sem_preco', para });
  const visto = /search_date=(\d{2})(\d{2})(\d{4})/.exec(v.link);
  const link = `https://www.aviasales.com${v.link}${v.link.includes('?') ? '&' : '?'}marker=${MARCADOR}`;
  return json({
    preco: Math.round(v.price * 100), moeda: 'BRL', de: v.origin_airport, para: v.destination_airport,
    ida: v.departure_at.slice(0, 10), volta: v.return_at?.slice(0, 10) ?? null, companhia: v.airline,
    vistoEm: visto ? `${visto[3]}-${visto[2]}-${visto[1]}` : null, link, fonte: 'Aviasales (Travelpayouts)',
  });
});
