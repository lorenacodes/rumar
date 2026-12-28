// Abre o link CURTO do Google Maps que a pessoa colou (dado dela) e devolve o endereço longo,
// que traz nome e coordenadas. Só segue redirecionamentos (não lê página, não usa API do Google).
// Aceita só maps.app.goo.gl e goo.gl/maps; segue no máximo 4 saltos e só para domínios do Google.
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const CURTO = /^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\/[A-Za-z0-9_?=&.-]{1,120}$/;
const GOOGLE = /^https:\/\/([a-z0-9-]+\.)*(google\.[a-z.]+|goo\.gl|app\.goo\.gl)\//i;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  let link = '';
  try { link = String((await req.json()).link ?? '').trim(); } catch { return json({ erro: 'entrada' }, 400); }
  if (!CURTO.test(link)) return json({ erro: 'entrada' }, 400);
  let atual = link;
  for (let i = 0; i < 4; i++) {
    const r = await fetch(atual, { redirect: 'manual', headers: { 'User-Agent': 'Mozilla/5.0 (link-expander)' } });
    await r.body?.cancel();
    const prox = r.headers.get('location');
    if (!prox || r.status < 300 || r.status >= 400) break;
    const abs = new URL(prox, atual).toString();
    if (!GOOGLE.test(abs)) break;
    atual = abs;
    if (/\/maps\/(place|search)\/|[@=]-?\d+\.\d+,-?\d+\.\d+|!3d-?\d/.test(atual)) break;
  }
  return json({ url: atual === link ? null : atual.slice(0, 2000) });
});
