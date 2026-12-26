// Preço de passagem (D-106/D-107): preços ida e volta vistos nos últimos dias no Aviasales (Travelpayouts Data API,
// cache de 2 a 7 dias, não é busca ao vivo). O token fica no Vault e só esta função lê (segredo_travelpayouts).
//
// Entrada (POST JSON): { origem: 'GRU' (aeroporto ou cidade IATA), lat, lon (destino), ida: 'AAAA-MM-DD', noites, pessoas? }
// Saída: { exato: Voo | null, opcoes: Voo[] (até 4, mais barato primeiro) }
//   exato = sai no dia e volta depois das noites pedidas. opcoes = saindo até 3 dias antes/depois, ±1 noite.
//   doMes = sem exato nem opções: o mais barato do mesmo mês (±2 noites), para a pessoa ver que dá.
//   Voo = { preco (centavos, por pessoa), ida, volta, idaHora?, voltaHora? ('HH:MM', quando a fonte diz), escalas,
//           companhia, vistoEm, link (já com o número de pessoas) }
// Modo meses (D-112): { origem, lat, lon, ida (hoje), noites, pessoas, meses: N (1 a 9) } →
//   { meses: [{ mes: 'AAAA-MM', voo: Voo | null }] }: o ida e volta mais barato de cada mês (noites ±1; sem nenhum, ±2), para sugerir
//   quando dá para ir com o dinheiro da pessoa.
// Modo destinos (D-113): { origem, lat, lon (qualquer), ida (hoje), noites, pessoas, destinos: true } →
//   { destinos: [{ cidade (IATA), lat, lon, pais, voo }] }: para onde dá para voar saindo da cidade da pessoa nos
//   próximos meses, o ida e volta mais barato de cada cidade (de preferência noites ±2), do mais barato ao mais caro.
//   alternativa = { cidade, lat, lon, km, destinos } quando a cidade tem poucas passagens e há aeroporto grande a até 450 km.
// Nunca inventamos: sem preço visto, listas vazias. O link leva ao Aviasales com o marcador de afiliado.

const MARCADOR = '829396';
const API = 'https://api.travelpayouts.com';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

/** Aeroportos com muitas rotas, para quem sai de cidade com poucas passagens vistas. */
const HUBS = ['SAO', 'RIO', 'BSB', 'BHZ', 'SSA', 'REC', 'FOR', 'POA', 'CWB', 'FLN', 'BEL', 'MAO', 'GYN', 'NAT', 'VIX', 'CGB', 'CGR', 'SLZ', 'THE'];
const COMPANHIAS: Record<string, string> = { AD: 'Azul', G3: 'Gol', LA: 'Latam', JJ: 'Latam', '2Z': 'Voepass', TP: 'TAP', AR: 'Aerolíneas', CM: 'Copa', AV: 'Avianca' };

interface CidadeTP { code: string; country_code: string; coordinates: { lat: number; lon: number } | null; has_flightable_airport: boolean }
interface Voo { preco: number; ida: string; volta: string; idaHora: string | null; voltaHora: string | null; escalas: number | null; companhia: string | null; /** Código IATA da companhia (para a logo). */ cia?: string | null; vistoEm: string | null; link: string }
let cidades: CidadeTP[] | null = null;
let cidadeDoAeroporto: Map<string, string> | null = null;
let token: string | null = null;

const DIA = 86_400_000;
const dias = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DIA);
const somar = (d: string, n: number) => new Date(Date.parse(d) + n * DIA).toISOString().slice(0, 10);
const km = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};
const ddmm = (d: string) => d.slice(8, 10) + d.slice(5, 7);
const linkBusca = (de: string, para: string, ida: string, volta: string) =>
  `https://www.aviasales.com/search/${de}${ddmm(ida)}${para}${ddmm(volta)}1?marker=${MARCADOR}`;
/** Pede reais e português ao Aviasales (26/12/2026). Ainda não conferido no celular: se ignorar, o link segue igual. */
const emReais = (link: string) => (/[?&]currency=/.test(link) ? link : `${link}${link.includes('?') ? '&' : '?'}currency=brl&locale=pt`);
/** O último dígito do caminho da busca é o número de passageiros (1 a 9). */
const comPessoas = (link: string, n: number) => emReais(link.replace(/(\/search\/[A-Z]{3}\d{4}[A-Z]{3}\d{4})\d/, `$1${n}`));
const hora = (iso?: string) => (iso && /T\d{2}:\d{2}/.test(iso) ? iso.slice(11, 16) : null);

async function lerToken(): Promise<string | null> {
  if (token) return token;
  const chave = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/segredo_travelpayouts`, {
    method: 'POST', headers: { apikey: chave, Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' }, body: '{}',
  });
  token = r.ok ? ((await r.json()) as string | null) : null;
  return token;
}

async function carregarCidades(): Promise<CidadeTP[]> {
  if (!cidades) {
    const r = await fetch(`${API}/data/en/cities.json`);
    cidades = r.ok ? ((await r.json()) as CidadeTP[]).filter((c) => c.has_flightable_airport && c.coordinates) : [];
  }
  return cidades;
}

/** Cidade com aeroporto mais perto do destino (até 150 km). */
async function cidadeDoDestino(lat: number, lon: number): Promise<string | null> {
  const cidades = await carregarCidades();
  let melhor: { code: string; d: number } | null = null;
  for (const c of cidades) {
    const d = km({ lat, lon }, c.coordinates!);
    if (!melhor || d < melhor.d) melhor = { code: c.code, d };
  }
  return melhor && melhor.d <= 150 ? melhor.code : null;
}

/** GRU → SAO: buscar pela cidade junta todos os aeroportos dela (mais opções, mais baratas). */
async function cidadeDe(iata: string): Promise<string> {
  if (!cidadeDoAeroporto) {
    const r = await fetch(`${API}/data/en/airports.json`);
    cidadeDoAeroporto = new Map(r.ok ? ((await r.json()) as { code: string; city_code: string }[]).map((a) => [a.code, a.city_code]) : []);
  }
  return cidadeDoAeroporto.get(iata) ?? iata;
}

type V3 = { destination?: string; price: number; departure_at: string; return_at?: string; airline: string; link: string; transfers?: number; return_transfers?: number };
type V2 = { value: number; depart_date: string; return_date?: string; number_of_changes?: number; found_at?: string };

/** Junta as duas fontes da Data API (v3 por mês e v2 "últimos preços") para os meses que a janela toca. */
async function precosVistos(t: string, de: string, para: string, ida: string): Promise<Voo[]> {
  const meses = [...new Set([somar(ida, -3).slice(0, 7), somar(ida, 3).slice(0, 7)])];
  const h = { headers: { 'X-Access-Token': t } };
  const ler = (url: string) => fetch(url, h).then((r) => (r.ok ? r.json() : { data: [] })).catch(() => ({ data: [] }));
  const pedidos = meses.flatMap((m) => [
    ler(`${API}/aviasales/v3/prices_for_dates?origin=${de}&destination=${para}&departure_at=${m}&one_way=false&currency=brl&sorting=price&limit=1000`)
      .then((d) => ((d.data ?? []) as V3[]).filter((v) => v.return_at).map((v): Voo => {
        const visto = /search_date=(\d{2})(\d{2})(\d{4})/.exec(v.link);
        return {
          preco: Math.round(v.price * 100), ida: v.departure_at.slice(0, 10), volta: v.return_at!.slice(0, 10),
          idaHora: hora(v.departure_at), voltaHora: hora(v.return_at),
          escalas: Math.max(v.transfers ?? 0, v.return_transfers ?? 0), companhia: COMPANHIAS[v.airline] ?? v.airline, cia: v.airline || null,
          vistoEm: visto ? `${visto[3]}-${visto[2]}-${visto[1]}` : null,
          link: `https://www.aviasales.com${v.link}${v.link.includes('?') ? '&' : '?'}marker=${MARCADOR}`,
        };
      })),
    ler(`${API}/v2/prices/latest?origin=${de}&destination=${para}&beginning_of_period=${m}-01&period_type=month&one_way=false&currency=brl&limit=1000`)
      .then((d) => ((d.data ?? []) as V2[]).filter((v) => v.return_date).map((v): Voo => ({
        preco: Math.round(v.value * 100), ida: v.depart_date, volta: v.return_date!, idaHora: null, voltaHora: null, escalas: v.number_of_changes ?? null,
        companhia: null, vistoEm: v.found_at?.slice(0, 10) ?? null, link: linkBusca(de, para, v.depart_date, v.return_date!),
      }))),
  ]);
  const todos = (await Promise.all(pedidos)).flat();
  // Mesmas datas de ida e volta: vale o MAIS BARATO (26/12, regra da fundadora: sempre o menor valor).
  // Só no empate de preço fica o que tem horário e companhia.
  const completo = (v: Voo) => (v.idaHora ? 1 : 0);
  const porDatas = new Map<string, Voo>();
  for (const v of todos) {
    const k = `${v.ida}|${v.volta}`;
    const atual = porDatas.get(k);
    if (!atual || v.preco < atual.preco || (v.preco === atual.preco && completo(v) > completo(atual))) porDatas.set(k, v);
  }
  return [...porDatas.values()].sort((a, b) => a.preco - b.preco);
}

/** O mais barato de cada mês, a partir do mês de "desde". Junta v3 (com horário e companhia) e v2 "últimos preços"
 *  (26/12: o mês mostra o mesmo menor preço que a busca do dia acha, senão o cartão do mês ficava mais caro). */
async function porMes(t: string, de: string, para: string, desde: string, noites: number, n: number): Promise<{ mes: string; voo: Voo | null }[]> {
  const meses = Array.from({ length: n }, (_, i) => {
    const d = new Date(`${desde.slice(0, 7)}-01T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + i); return d.toISOString().slice(0, 7);
  });
  const minimo = somar(desde, 2); // sair daqui a pelo menos 2 dias
  const h = { headers: { 'X-Access-Token': t } };
  const ler = (url: string) => fetch(url, h).then((r) => (r.ok ? r.json() : { data: [] })).catch(() => ({ data: [] }));
  return Promise.all(meses.map(async (mes) => {
    const [d3, d2] = await Promise.all([
      ler(`${API}/aviasales/v3/prices_for_dates?origin=${de}&destination=${para}&departure_at=${mes}&one_way=false&currency=brl&sorting=price&limit=1000`),
      ler(`${API}/v2/prices/latest?origin=${de}&destination=${para}&beginning_of_period=${mes}-01&period_type=month&one_way=false&currency=brl&limit=1000`),
    ]);
    const lista: Voo[] = [
      ...((d3.data ?? []) as V3[]).filter((x) => x.return_at).map((v): Voo => {
        const visto = /search_date=(\d{2})(\d{2})(\d{4})/.exec(v.link);
        return {
          preco: Math.round(v.price * 100), ida: v.departure_at.slice(0, 10), volta: v.return_at!.slice(0, 10),
          idaHora: hora(v.departure_at), voltaHora: hora(v.return_at),
          escalas: Math.max(v.transfers ?? 0, v.return_transfers ?? 0), companhia: COMPANHIAS[v.airline] ?? v.airline, cia: v.airline || null,
          vistoEm: visto ? `${visto[3]}-${visto[2]}-${visto[1]}` : null,
          link: `https://www.aviasales.com${v.link}${v.link.includes('?') ? '&' : '?'}marker=${MARCADOR}`,
        };
      }),
      ...((d2.data ?? []) as V2[]).filter((v) => v.return_date).map((v): Voo => ({
        preco: Math.round(v.value * 100), ida: v.depart_date, volta: v.return_date!, idaHora: null, voltaHora: null, escalas: v.number_of_changes ?? null,
        companhia: null, vistoEm: v.found_at?.slice(0, 10) ?? null, link: linkBusca(de, para, v.depart_date, v.return_date!),
      })),
    ].filter((v) => v.ida.slice(0, 7) === mes && v.ida >= minimo)
      // Mais barato primeiro; no empate, o que tem companhia.
      .sort((a, b) => a.preco - b.preco || (a.companhia ? 0 : 1) - (b.companhia ? 0 : 1));
    // Noites ±1; em rota com poucos voos (ex.: Aracaju → Recife), aceita ±2, como o "doMes" do modo do dia.
    const difer = (v: Voo) => Math.abs(dias(v.ida, v.volta) - noites);
    // 26/12: sem nada perto das noites pedidas, o voo do mês com a duração mais parecida (2 a 21 noites), para o
    // mês não sumir da faixa (ex.: Aracaju → Recife em junho só tinha 7 noites e a pessoa pedia 3).
    const parecido = () => lista.filter((v) => dias(v.ida, v.volta) >= 2 && dias(v.ida, v.volta) <= 21)
      .sort((a, b) => difer(a) - difer(b) || a.preco - b.preco)[0] ?? null;
    const voo = lista.find((v) => difer(v) <= 1) ?? lista.find((v) => difer(v) <= 2) ?? parecido();
    return { mes, voo };
  }));
}

/** Para onde dá (D-113): o mais barato de cada cidade saindo de "de". Cidades menores (Aracaju, Maceió) têm poucas
 *  buscas no cache, então junta 3 fontes da Data API (v3 por mês, 6 meses; v1 "cheap"; v2 "latest" do ano) e aceita
 *  qualquer duração de 2 a 21 noites, preferindo a mais perto do que a pessoa pediu (±2). */
async function paraOndeDa(t: string, de: string, desde: string, noites: number): Promise<{ cidade: string; lat: number; lon: number; pais: string; voo: Voo }[]> {
  const meses = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(`${desde.slice(0, 7)}-01T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + i); return d.toISOString().slice(0, 7);
  });
  const minimo = somar(desde, 2);
  const h = { headers: { 'X-Access-Token': t } };
  const ler = (url: string) => fetch(url, h).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  type C = { destino: string; voo: Voo };
  const voo = (destino: string, preco: number, ida: string, volta: string, extra: Partial<Voo> = {}): C => ({ destino, voo: {
    preco: Math.round(preco * 100), ida: ida.slice(0, 10), volta: volta.slice(0, 10), idaHora: hora(ida), voltaHora: hora(volta),
    escalas: null, companhia: null, vistoEm: null, link: linkBusca(de, destino, ida.slice(0, 10), volta.slice(0, 10)), ...extra,
  } });
  const [v3, cheap, v2] = await Promise.all([
    Promise.all(meses.map((mes) => ler(`${API}/aviasales/v3/prices_for_dates?origin=${de}&departure_at=${mes}&one_way=false&currency=brl&sorting=price&limit=1000`))),
    ler(`${API}/v1/prices/cheap?origin=${de}&currency=brl`),
    ler(`${API}/v2/prices/latest?origin=${de}&period_type=year&one_way=false&currency=brl&limit=1000&sorting=price`),
  ]);
  const todos: C[] = [];
  for (const x of v3.flatMap((d: { data?: V3[] }) => d.data ?? [])) {
    if (!x.destination || !x.return_at) continue;
    const visto = /search_date=(\d{2})(\d{2})(\d{4})/.exec(x.link);
    todos.push(voo(x.destination, x.price, x.departure_at, x.return_at, {
      escalas: Math.max(x.transfers ?? 0, x.return_transfers ?? 0), companhia: COMPANHIAS[x.airline] ?? x.airline, cia: x.airline || null,
      vistoEm: visto ? `${visto[3]}-${visto[2]}-${visto[1]}` : null,
      link: `https://www.aviasales.com${x.link}${x.link.includes('?') ? '&' : '?'}marker=${MARCADOR}`,
    }));
  }
  for (const [destino, porEscala] of Object.entries((cheap as { data?: Record<string, Record<string, { price: number; departure_at: string; return_at?: string; airline?: string; transfers?: number }>> }).data ?? {})) {
    for (const x of Object.values(porEscala)) {
      if (x.return_at) todos.push(voo(destino, x.price, x.departure_at, x.return_at, { escalas: x.transfers ?? null, companhia: x.airline ? COMPANHIAS[x.airline] ?? x.airline : null, cia: x.airline ?? null }));
    }
  }
  for (const x of ((v2 as { data?: (V2 & { destination?: string })[] }).data ?? [])) {
    if (x.destination && x.return_date) todos.push(voo(x.destination, x.value, x.depart_date, x.return_date, { escalas: x.number_of_changes ?? null, vistoEm: x.found_at?.slice(0, 10) ?? null }));
  }
  const nts = (v: Voo) => dias(v.ida, v.volta);
  const perto = (v: Voo) => (Math.abs(nts(v) - noites) <= 2 ? 0 : 1);
  const peso = (v: Voo) => v.preco * 100 + (v.companhia ? 0 : 1); // sempre o mais barato; no empate, o com companhia
  const melhor = new Map<string, Voo>();
  for (const c of todos) {
    if (c.destino === de || c.voo.ida < minimo || nts(c.voo) < 2 || nts(c.voo) > 21) continue;
    const a = melhor.get(c.destino);
    if (!a || perto(c.voo) < perto(a) || (perto(c.voo) === perto(a) && peso(c.voo) < peso(a))) melhor.set(c.destino, c.voo);
  }
  const porCodigo = new Map((await carregarCidades()).map((c) => [c.code, c]));
  return [...melhor.entries()].flatMap(([destino, v]) => {
    const c = porCodigo.get(destino);
    return c?.coordinates ? [{ cidade: c.code, lat: c.coordinates.lat, lon: c.coordinates.lon, pais: c.country_code, voo: v }] : [];
  }).sort((a, b) => a.voo.preco - b.voo.preco).slice(0, 120);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  let p: { origem: string; lat: number; lon: number; ida: string; noites: number; pessoas?: number; meses?: number; destinos?: boolean };
  try { p = await req.json(); } catch { return json({ erro: 'entrada' }, 400); }
  if (!/^[A-Z]{3}$/.test(p.origem ?? '') || typeof p.lat !== 'number' || typeof p.lon !== 'number' || !/^\d{4}-\d{2}-\d{2}$/.test(p.ida ?? '')) {
    return json({ erro: 'entrada' }, 400);
  }
  const noites = Math.min(Math.max(Math.round(p.noites || 1), 1), 60);
  const pessoas = Math.min(Math.max(Math.round(p.pessoas || 1), 1), 9);
  const t = await lerToken();
  if (!t) return json({ erro: 'nao_configurado' }, 503);
  if (p.destinos) {
    const de = await cidadeDe(p.origem);
    const lista = await paraOndeDa(t, de, p.ida, noites);
    const comLink = (l: typeof lista) => l.map((d) => ({ ...d, voo: { ...d.voo, link: comPessoas(d.voo.link, pessoas) } }));
    // Cidade com poucas passagens vistas (Aracaju, Maceió): oferece o aeroporto grande mais perto, até 450 km.
    let alternativa = null;
    if (lista.length < 15) {
      const cs = await carregarCidades();
      const eu = cs.find((c) => c.code === de)?.coordinates;
      const hub = eu ? HUBS.flatMap((code) => {
        const c = cs.find((x) => x.code === code);
        return c?.coordinates ? [{ c, km: km(eu, c.coordinates) }] : [];
      }).filter((x) => x.km > 40 && x.km <= 450).sort((x, y) => x.km - y.km)[0] : undefined;
      if (hub) {
        const outra = await paraOndeDa(t, hub.c.code, p.ida, noites);
        if (outra.length > lista.length) alternativa = { cidade: hub.c.code, lat: hub.c.coordinates!.lat, lon: hub.c.coordinates!.lon, km: Math.round(hub.km), destinos: comLink(outra) };
      }
    }
    return json({ destinos: comLink(lista), alternativa, fonte: 'Aviasales (Travelpayouts)' });
  }
  const [de, para] = await Promise.all([cidadeDe(p.origem), cidadeDoDestino(p.lat, p.lon)]);
  if (!para || para === de) return json({ exato: null, opcoes: [], motivo: 'sem_aeroporto' });

  if (p.meses) {
    const lista = await porMes(t, de, para, p.ida, noites, Math.min(Math.max(Math.round(p.meses), 1), 9));
    return json({ meses: lista.map((m) => ({ mes: m.mes, voo: m.voo ? { ...m.voo, link: comPessoas(m.voo.link, pessoas) } : null })), de, para, fonte: 'Aviasales (Travelpayouts)' });
  }

  // Distância entre as cidades (26/12): sem voo e perto (Aracaju → Salvador), o app sugere ir por terra.
  const cs = await carregarCidades();
  const daqui = cs.find((c) => c.code === de)?.coordinates;
  const distancia = daqui ? Math.round(km(daqui, { lat: p.lat, lon: p.lon })) : null;
  const voos = await precosVistos(t, de, para, p.ida);
  const volta = somar(p.ida, noites);
  const exato = voos.find((v) => v.ida === p.ida && v.volta === volta) ?? null;
  // Sempre o mais barato primeiro (26/12); no empate, o com companhia.
  const comCia = (l: Voo[]) => [...l].sort((a, b) => a.preco - b.preco || (a.companhia ? 0 : 1) - (b.companhia ? 0 : 1));
  const opcoes = comCia(voos
    .filter((v) => v !== exato && Math.abs(dias(p.ida, v.ida)) <= 3 && Math.abs(dias(v.ida, v.volta) - noites) <= 1))
    .slice(0, 4).sort((a, b) => a.preco - b.preco);
  // doMes: o mais barato do mês com noites ±2; sem nenhum, o de duração mais parecida (26/12: antes a pessoa escolhia
  // junho e não via nada, porque junho só tinha voo de 7 noites).
  const doMesmoMes = voos.filter((v) => v.ida.slice(0, 7) === p.ida.slice(0, 7) && v.ida >= somar(new Date().toISOString().slice(0, 10), 2));
  const difN = (v: Voo) => Math.abs(dias(v.ida, v.volta) - noites);
  const doMes = exato || opcoes.length ? null
    : comCia(doMesmoMes.filter((v) => difN(v) <= 2))[0]
      ?? [...doMesmoMes].filter((v) => dias(v.ida, v.volta) >= 2 && dias(v.ida, v.volta) <= 21).sort((a, b) => difN(a) - difN(b) || a.preco - b.preco)[0] ?? null;
  const ajustar = (v: Voo | null) => (v ? { ...v, link: comPessoas(v.link, pessoas) } : null);
  return json({ exato: ajustar(exato), opcoes: opcoes.map(ajustar), doMes: ajustar(doMes), de, para, km: distancia, fonte: 'Aviasales (Travelpayouts)' });
});
