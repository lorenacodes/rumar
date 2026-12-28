// Abre o link CURTO do Google Maps que a pessoa colou (dado dela) e devolve o endereço longo.
// Só segue redirecionamentos (não lê página, não usa API do Google). Quando o link longo traz
// "Nome - Endereço" em vez de coordenadas, devolve nome e endereço (por extenso) para o app achar o ponto.
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const CURTO = /^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\/[A-Za-z0-9_?=&.-]{1,120}$/;
const LONGO = /^https:\/\/(www\.)?(google\.[a-z.]+\/maps|maps\.google\.[a-z.]+)/i;
const GOOGLE = /^https:\/\/([a-z0-9-]+\.)*(google\.[a-z.]+|goo\.gl|app\.goo\.gl)\//i;
const ABREV: [RegExp, string][] = [[/\bR\.\s*/g, 'Rua '], [/\bAv\.\s*/g, 'Avenida '], [/\bBpo\.\s*/g, 'Bispo '], [/\bDr\.\s*/g, 'Doutor '], [/\bP(ç|c)a\.?\s+/g, 'Praça '], [/\bTrav\.\s*/g, 'Travessa '], [/\bEst\.\s*/g, 'Estrada '], [/\bRod\.\s*/g, 'Rodovia '], [/\bProf\.\s*/g, 'Professor '], [/\bSen\.\s*/g, 'Senador '], [/\bGov\.\s*/g, 'Governador '], [/\bDes\.\s*/g, 'Desembargador '], [/\bCel\.\s*/g, 'Coronel '], [/\bAl\.\s*/g, 'Alameda '], [/\bSta\.\s*/g, 'Santa '], [/\bSto\.\s*/g, 'Santo '], [/\bS\.\s*/g, 'São '], [/\bN\.\s*S(ra)?\.\s*/g, 'Nossa Senhora ']];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  let link = '';
  try { link = String((await req.json()).link ?? '').trim(); } catch { return json({ erro: 'entrada' }, 400); }
  if (!CURTO.test(link) && !LONGO.test(link)) return json({ erro: 'entrada' }, 400);
  let atual = link;
  if (CURTO.test(link)) {
    for (let i = 0; i < 4; i++) {
      const r = await fetch(atual, { redirect: 'manual', headers: { 'User-Agent': 'Mozilla/5.0 (link-expander)' } });
      await r.body?.cancel();
      const prox = r.headers.get('location');
      if (!prox || r.status < 300 || r.status >= 400) break;
      const abs = new URL(prox, atual).toString();
      if (!GOOGLE.test(abs)) break;
      atual = abs;
      if (/\/maps\/(place|search)\/|[@=]-?\d+\.\d+,-?\d+\.\d+|!3d-?\d|[?&]q=/.test(atual)) break;
    }
  }
  const saida: { url: string | null; nome?: string; endereco?: string; busca?: string } = { url: atual === link ? null : atual.slice(0, 2000) };
  // "?q=Nome - Rua, 35 - Bairro, Cidade - UF, CEP"
  let q = '';
  try { q = new URL(atual).searchParams.get('q') ?? ''; } catch { /* sem q */ }
  if (q && !/^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(q)) {
    const partes = q.split(' - ');
    if (partes.length >= 2) { saida.nome = partes[0]!.trim().slice(0, 120); saida.endereco = partes.slice(1).join(' - ').trim().slice(0, 200); }
    else saida.endereco = q.trim().slice(0, 200);
    // O ponto do endereço é achado no aparelho (Nominatim recusa servidores de nuvem).
    let end = saida.endereco ?? '';
    for (const [re, por] of ABREV) end = end.replace(re, por);
    saida.busca = end.replace(/,?\s*\d{5}-?\d{3}\s*$/, '').replace(/ - /g, ', ');
  }
  return json(saida);
});
