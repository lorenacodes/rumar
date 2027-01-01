// Recebe da coleta agendada (GitHub Actions) os destinos e os lugares e grava no banco.
//
// Segurança: só aceita um token OIDC emitido pelo GitHub para o repositório lorenacodes/rumar
// (assinado pelo GitHub e conferido aqui pela chave pública dele). Não há chave guardada em
// lugar nenhum. A gravação usa a chave de serviço que o próprio Supabase injeta na função.
//
// Ações (POST JSON):
//   { acao: 'destinos', itens: Destino[] }                       → atualiza a tabela destinos
//   { acao: 'fila', limite }                                     → cidades pedidas e ainda não buscadas
//   { acao: 'destino', ids: string[] }                           → dados de destinos
//   { acao: 'gravar', destino_id, categoria, lugares, inicio, final, raio_km, limite_atingido, dados_de, manter_dono? }
//   { acao: 'concluir', destino_id, erro? }
//   { acao: 'fama_pendentes', limite }                         → lugares com Wikidata sem fama recente (30 dias)
//   { acao: 'fama_gravar', itens: [{ id, fama, curioso? }] }   → grava a fama (nº de Wikipédias) e se é curioso
//   { acao: 'curiosidades_gravar', itens: Curiosidade[] }      → curiosidades do mundo (D-039)
//   { acao: 'coletadas' }                                      → cidades com lugares (para as opções de dieta)
//   { acao: 'dieta_gravar', itens: [{ id, dieta_opcoes }] }    → opções de dieta informadas no mapa (D-042)
//   { acao: 'fotos_pendentes', destinos?, prefixo?, ufs?: [de, ate], turisticos?, visitados?, limite } → lugares sem foto ainda não procurados (D-057)
//   { acao: 'fotos_gravar', itens: [{ id, foto?, foto_pagina? }] } → foto do Commons achada por perto (ou só "procurado")
//   { acao: 'fotos_gravar_livres', itens: [{ id, foto?, foto_pagina?, foto_credito? }] } → foto livre achada pelo nome (Commons ou Flickr via Openverse, D-088)
//   { acao: 'fotos_revisar', depois?, limite }                 → fotos achadas pela busca (para revisar com a regra atual)
//   { acao: 'fotos_limpar', ids }                              → tira fotos achadas que não passam na regra (volta para a busca)
//   { acao: 'sem_bairro', destino_id, limite }                 → lugares sem bairro (id, lat, lon)
//   { acao: 'bairro_gravar', itens: [{ id, bairro }] }         → bairro pelo contorno oficial do mapa (só onde estava vazio)
//   { acao: 'descobertas_pendentes', limite }                  → descobertas da pesquisa ainda sem lugar no mapa
//   { acao: 'descoberta_localizar', id, lat, lon }             → vira lugar (fonte "pesquisa") com a fonte da descoberta
//   { acao: 'lugares_da_cidade', destino_id, de }              → id, nome, lat, lon, wikidata (1.000 por vez; para não duplicar)
//   { acao: 'porque_pendentes', limite }                      → lugares turísticos com Wikidata e foto sem "por que vale" procurado
//   { acao: 'porque_gravar', itens: [{ id, porque?, porque_url? }] } → trecho do artigo em português (ou só "procurado")
//   { acao: 'osm_pendentes', limite }                         → cidades do Brasil sem coleta turística do OpenStreetMap
//   { acao: 'wikidata_pendentes', limite }                    → cidades do Brasil (mais procuradas primeiro) sem passada no Wikidata há 60 dias
//   { acao: 'wikidata_gravar', destino_id, itens, duplicados } → lugares turísticos com foto livre do Wikidata (novos ou completa foto e fama)
import { createRemoteJWKSet, jwtVerify } from 'npm:jose@5.9.6';
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const JWKS = createRemoteJWKSet(new URL('https://token.actions.githubusercontent.com/.well-known/jwks'));
const REPO = 'lorenacodes/rumar';
const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
const CATEGORIAS = new Set(['restaurantes', 'bares', 'cafes', 'hospedagem', 'museus', 'parques', 'praias', 'atracoes', 'historico', 'cultura', 'compras', 'mercados', 'vida-noturna', 'lazer', 'transporte', 'trabalho']);

async function autorizado(req: Request): Promise<boolean> {
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, JWKS, { issuer: 'https://token.actions.githubusercontent.com', audience: 'bovair-importar' });
    return payload.repository === REPO;
  } catch {
    return false;
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ erro: 'metodo' }, 405);
  if (!(await autorizado(req))) return json({ erro: 'nao_autorizado' }, 401);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const p = await req.json().catch(() => ({}));

  if (p.acao === 'destinos') {
    const itens = (p.itens ?? []) as Record<string, unknown>[];
    for (let i = 0; i < itens.length; i += 1000) {
      const { error } = await db.from('destinos').upsert(itens.slice(i, i + 1000), { onConflict: 'id' });
      if (error) return json({ erro: error.message, em: i }, 400);
    }
    return json({ ok: true, gravados: itens.length });
  }

  if (p.acao === 'fila') {
    const { data, error } = await db.from('cidades_pedidas').select('destino_id, pedidos, ultimo_pedido, processada_em').order('pedidos', { ascending: false }).limit(200);
    if (error) return json({ erro: error.message }, 400);
    const pendentes = (data ?? []).filter((c) => !c.processada_em || c.processada_em < c.ultimo_pedido).slice(0, Math.min(20, Number(p.limite) || 5));
    const ids = pendentes.map((c) => c.destino_id);
    const { data: dest } = ids.length ? await db.from('destinos').select('*').in('id', ids) : { data: [] };
    return json({ destinos: dest ?? [] });
  }

  if (p.acao === 'pendentes') {
    // Capitais e destinos turísticos (peso ≥ 2) que ainda não têm nenhuma coleta.
    const { data: feitos } = await db.from('cobertura').select('destino_id').eq('categoria', 'restaurantes').limit(5000); // uma linha por cidade coletada
    const ja = new Set((feitos ?? []).map((c) => c.destino_id));
    const { data, error } = await db.from('destinos').select('*').gte('peso', 2).order('peso', { ascending: false }).order('nome').limit(400);
    if (error) return json({ erro: error.message }, 400);
    return json({ destinos: (data ?? []).filter((d) => !ja.has(d.id)).slice(0, Math.min(80, Number(p.limite) || 40)) });
  }

  if (p.acao === 'destino') {
    const { data, error } = await db.from('destinos').select('*').in('id', (p.ids ?? []).slice(0, 200));
    return error ? json({ erro: error.message }, 400) : json({ destinos: data });
  }

  if (p.acao === 'gravar') {
    if (!CATEGORIAS.has(p.categoria) || typeof p.destino_id !== 'string') return json({ erro: 'parametros' }, 400);
    let lugares: Record<string, unknown>[] = ((p.lugares ?? []) as Record<string, unknown>[]).map((l) => ({ ...l, destino_id: p.destino_id, categoria: p.categoria, ativo: true, atualizado_em: new Date().toISOString() }));
    // 29/12: na coleta do interior, o raio de uma cidade pequena pode alcançar a vizinha: o que já é de outra cidade fica com ela.
    if (p.manter_dono === true && lugares.length) {
      const deOutra = new Set<string>();
      for (let k = 0; k < lugares.length; k += 300) {
        const { data } = await db.from('lugares').select('id').in('id', lugares.slice(k, k + 300).map((l) => String(l.id))).neq('destino_id', p.destino_id);
        for (const e of data ?? []) deOutra.add(e.id);
      }
      lugares = lugares.filter((l) => !deOutra.has(String(l.id)));
    }
    for (let i = 0; i < lugares.length; i += 500) {
      const { error } = await db.from('lugares').upsert(lugares.slice(i, i + 500), { onConflict: 'id' });
      if (error) return json({ erro: error.message, em: i }, 400);
    }
    if (p.final) {
      // O que não veio nesta coleta saiu da fonte: fica inativo (não apaga, pode estar numa viagem).
      // 01/01/2027: só os ainda ativos (usa o índice parcial e não regrava os já inativos; era a consulta mais pesada do banco).
      await db.from('lugares').update({ ativo: false }).eq('destino_id', p.destino_id).eq('categoria', p.categoria).eq('ativo', true).eq('fonte', 'osm').lt('atualizado_em', p.inicio);
      const { count } = await db.from('lugares').select('id', { count: 'exact', head: true }).eq('destino_id', p.destino_id).eq('categoria', p.categoria).eq('ativo', true);
      await db.from('cobertura').upsert({ destino_id: p.destino_id, categoria: p.categoria, quantidade: count ?? 0, limite_atingido: Boolean(p.limite_atingido), raio_km: p.raio_km ?? null, fonte: 'OpenStreetMap', dados_de: p.dados_de ?? null, atualizado_em: new Date().toISOString() });
    }
    return json({ ok: true, gravados: lugares.length });
  }

  if (p.acao === 'concluir') {
    await db.from('cidades_pedidas').update({ processada_em: new Date().toISOString(), erro: p.erro ? String(p.erro).slice(0, 300) : null }).eq('destino_id', p.destino_id);
    return json({ ok: true });
  }
  if (p.acao === 'fama_pendentes') {
    const limite = Math.min(Math.max(Number(p.limite) || 500, 1), 2000);
    const antes = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const { data, error } = await db.from('lugares').select('id, wikidata').not('wikidata', 'is', null).or(`fama_em.is.null,fama_em.lt.${antes},curioso_em.is.null`).order('fama_em', { ascending: true, nullsFirst: true }).limit(limite);
    if (error) return json({ erro: error.message }, 500);
    return json({ itens: data ?? [] });
  }
  if (p.acao === 'fama_gravar') {
    const itens = ((p.itens ?? []) as { id: string; fama: number; curioso?: string | null }[]).filter((i) => typeof i.id === 'string' && Number.isInteger(i.fama) && i.fama >= 0).slice(0, 2000);
    const agora = new Date().toISOString();
    let ok = 0;
    for (const i of itens) {
      const { error } = await db.from('lugares').update({ fama: i.fama, fama_em: agora, curioso: typeof i.curioso === 'string' ? i.curioso.slice(0, 60) : null, curioso_em: agora }).eq('id', i.id);
      if (!error) ok++;
    }
    return json({ ok });
  }
  if (p.acao === 'curiosidades_gravar') {
    const itens = ((p.itens ?? []) as Record<string, unknown>[]).slice(0, 1000).map((c) => ({ ...c, atualizado_em: new Date().toISOString() }));
    for (let i = 0; i < itens.length; i += 500) {
      const { error } = await db.from('curiosidades').upsert(itens.slice(i, i + 500), { onConflict: 'id' });
      if (error) return json({ erro: error.message, em: i }, 400);
    }
    return json({ ok: true, gravados: itens.length });
  }
  if (p.acao === 'coletadas') {
    const { data: cob } = await db.from('cobertura').select('destino_id').eq('categoria', 'restaurantes').limit(5000);
    const ids = [...new Set((cob ?? []).map((c) => c.destino_id))];
    const destinos: unknown[] = [];
    for (let i = 0; i < ids.length; i += 200) {
      const { data } = await db.from('destinos').select('id, nome, regiao, pais, lat, lon, raio_km').in('id', ids.slice(i, i + 200));
      destinos.push(...(data ?? []));
    }
    return json({ destinos });
  }
  if (p.acao === 'dieta_gravar') {
    const OK = new Set(['vegetariano', 'vegano', 'so_vegetariano', 'so_vegano', 'sem_gluten']);
    const itens = ((p.itens ?? []) as { id: string; dieta_opcoes: string[] }[]).slice(0, 1000)
      .map((i) => ({ id: String(i.id), dieta_opcoes: (i.dieta_opcoes ?? []).filter((o) => OK.has(o)) })).filter((i) => i.dieta_opcoes.length);
    let ok = 0;
    for (const i of itens) {
      const { data } = await db.from('lugares').update({ dieta_opcoes: i.dieta_opcoes }).eq('id', i.id).select('id');
      if (data?.length) ok++;
    }
    return json({ ok });
  }
  if (p.acao === 'fotos_pendentes') {
    const limite = Math.min(Math.max(Number(p.limite) || 500, 1), 3000);
    // Lugares onde alguém disse que foi (roteiro, viagem registrada ou avaliação) vêm primeiro e são tentados de novo a cada 7 dias (D-072).
    const visitados = p.visitados === true;
    const antes = new Date(Date.now() - (visitados ? 7 : 90) * 86_400_000).toISOString();
    let ids: string[] = [];
    if (visitados) {
      const [itens, avals] = await Promise.all([
        db.from('trip_items').select('place_id').not('place_id', 'like', 'livre-%').limit(20000),
        db.from('avaliacoes').select('place_id').limit(20000),
      ]);
      ids = [...new Set([...(itens.data ?? []), ...(avals.data ?? [])].map((r) => String(r.place_id)))].filter((i) => /^[a-z0-9_-]{2,90}$/.test(i)).slice(0, 3000);
      if (!ids.length) return json({ itens: [] });
    }
    const consulta = () => {
      let q = db.from('lugares').select('id, nome, categoria, tipo, lat, lon, destino_id').eq('ativo', true).is('foto', null).not('lat', 'is', null)
        .or(`foto_tentada_em.is.null,foto_tentada_em.lt.${antes}`).not('categoria', 'in', '(transporte)');
      const destinos = Array.isArray(p.destinos) ? (p.destinos as unknown[]).filter((d): d is string => typeof d === 'string').slice(0, 50) : [];
      if (destinos.length) q = q.in('destino_id', destinos);
      // País (prefixo do id, ex.: "br-") e só os turísticos primeiro (praias, atrações, centro histórico, museus, parques).
      if (typeof p.prefixo === 'string' && /^[a-z]{2}-$/.test(p.prefixo)) q = q.like('destino_id', `${p.prefixo}%`);
      // Região do Brasil pela faixa do código IBGE do estado (ex.: Nordeste = 21 a 29), contígua em cada região.
      if (Array.isArray(p.ufs) && p.ufs.length === 2 && p.ufs.every((u: unknown) => typeof u === 'number' && u >= 11 && u <= 53)) {
        q = q.gte('destino_id', `br-${p.ufs[0]}`).lt('destino_id', `br-${p.ufs[1] + 1}`);
      }
      if (p.turisticos === true) q = q.in('categoria', ['praias', 'atracoes', 'historico', 'museus', 'parques', 'cultura', 'mercados']);
      return q;
    };
    if (visitados) {
      // Em blocos de 200 ids (endereço da consulta não pode ficar enorme).
      const todos: unknown[] = [];
      for (let k = 0; k < ids.length && todos.length < limite; k += 200) {
        const { data, error } = await consulta().in('id', ids.slice(k, k + 200)).limit(limite);
        if (error) return json({ erro: error.message }, 500);
        todos.push(...(data ?? []));
      }
      return json({ itens: todos.slice(0, limite) });
    }
    const { data, error } = await consulta().order('fama', { ascending: false, nullsFirst: false }).order('relevancia', { ascending: false }).limit(limite);
    if (error) return json({ erro: error.message }, 500);
    return json({ itens: data ?? [] });
  }
  if (p.acao === 'fotos_gravar') {
    const FOTO = /^https:\/\/(upload|commons)\.wikimedia\.org\//;
    const PAGINA = /^https:\/\/commons\.wikimedia\.org\//;
    const itens = ((p.itens ?? []) as { id: string; foto?: string; foto_pagina?: string }[]).slice(0, 1000);
    const agora = new Date().toISOString();
    const sem = itens.filter((i) => !(typeof i.foto === 'string' && FOTO.test(i.foto))).map((i) => String(i.id));
    for (let k = 0; k < sem.length; k += 200) await db.from('lugares').update({ foto_tentada_em: agora }).in('id', sem.slice(k, k + 200));
    let ok = 0;
    for (const i of itens.filter((x) => typeof x.foto === 'string' && FOTO.test(x.foto))) {
      const pagina = typeof i.foto_pagina === 'string' && PAGINA.test(i.foto_pagina) ? i.foto_pagina.slice(0, 400) : null;
      const { data } = await db.from('lugares').update({ foto: i.foto!.slice(0, 400), foto_pagina: pagina, foto_busca: true, foto_tentada_em: agora }).eq('id', String(i.id)).is('foto', null).select('id');
      if (data?.length) ok++;
    }
    return json({ ok, procurados: itens.length });
  }
  if (p.acao === 'fotos_gravar_livres') {
    // D-088: fotos livres do Openverse (Flickr ou Commons) achadas pelo nome, com crédito de autor e licença.
    const FOTO = /^https:\/\/((live|farm\d+)\.staticflickr\.com|(upload|commons)\.wikimedia\.org)\//;
    const PAGINA = /^https:\/\/((www\.)?flickr\.com|commons\.wikimedia\.org)\//;
    const itens = ((p.itens ?? []) as { id: string; foto?: string; foto_pagina?: string; foto_credito?: string }[]).slice(0, 500);
    const agora = new Date().toISOString();
    const valida = (i: { foto?: string; foto_pagina?: string; foto_credito?: string }) => typeof i.foto === 'string' && FOTO.test(i.foto) && typeof i.foto_pagina === 'string' && PAGINA.test(i.foto_pagina) && typeof i.foto_credito === 'string' && i.foto_credito.length > 0;
    const sem = itens.filter((i) => !valida(i)).map((i) => String(i.id));
    for (let k = 0; k < sem.length; k += 200) await db.from('lugares').update({ foto_ov_tentada_em: agora }).in('id', sem.slice(k, k + 200));
    let ok = 0;
    for (const i of itens.filter(valida)) {
      const { data } = await db.from('lugares').update({ foto: i.foto!.slice(0, 400), foto_pagina: i.foto_pagina!.slice(0, 400), foto_credito: i.foto_credito!.slice(0, 160), foto_busca: true, foto_ov_tentada_em: agora }).eq('id', String(i.id)).is('foto', null).select('id');
      if (data?.length) ok++;
    }
    return json({ ok, procurados: itens.length });
  }
  if (p.acao === 'fotos_revisar') {
    const limite = Math.min(Math.max(Number(p.limite) || 1000, 1), 1000);
    // Só as do Commons (a revisão confere o nome do arquivo); as do Openverse são conferidas na busca.
    let q = db.from('lugares').select('id, nome, foto').eq('foto_busca', true).like('foto', 'https://commons.wikimedia.org/%').order('id').limit(limite);
    if (typeof p.depois === 'string') q = q.gt('id', p.depois);
    const { data, error } = await q;
    if (error) return json({ erro: error.message }, 500);
    return json({ itens: data ?? [] });
  }
  if (p.acao === 'fotos_limpar') {
    const ids = ((p.ids ?? []) as unknown[]).filter((i): i is string => typeof i === 'string').slice(0, 1000);
    let ok = 0;
    for (let k = 0; k < ids.length; k += 200) {
      const { data } = await db.from('lugares').update({ foto: null, foto_pagina: null, foto_credito: null, foto_busca: false, foto_tentada_em: null }).eq('foto_busca', true).in('id', ids.slice(k, k + 200)).select('id');
      ok += data?.length ?? 0;
    }
    return json({ ok });
  }
  if (p.acao === 'sem_bairro') {
    // O banco devolve no máximo 1.000 linhas por vez: busca em páginas.
    const limite = Math.min(Number(p.limite) || 5000, 20000);
    const lugares: unknown[] = [];
    for (let de = 0; de < limite; de += 1000) {
      const { data, error } = await db.from('lugares').select('id, lat, lon').eq('destino_id', String(p.destino_id ?? '')).is('bairro', null)
        .not('lat', 'is', null).order('id').range(de, Math.min(de + 999, limite - 1));
      if (error) return json({ erro: error.message }, 400);
      lugares.push(...(data ?? []));
      if ((data ?? []).length < 1000) break;
    }
    return json({ lugares });
  }
  if (p.acao === 'bairro_gravar') {
    const itens = ((p.itens ?? []) as { id: string; bairro: string }[]).slice(0, 2000)
      .map((i) => ({ id: String(i.id), bairro: String(i.bairro ?? '').trim().slice(0, 120) })).filter((i) => i.bairro);
    const porBairro = new Map<string, string[]>();
    for (const i of itens) porBairro.set(i.bairro, [...(porBairro.get(i.bairro) ?? []), i.id]);
    let ok = 0;
    for (const [bairro, ids] of porBairro) {
      for (let k = 0; k < ids.length; k += 200) {
        const { data } = await db.from('lugares').update({ bairro }).in('id', ids.slice(k, k + 200)).is('bairro', null).select('id');
        ok += data?.length ?? 0;
      }
    }
    return json({ ok });
  }
  if (p.acao === 'descobertas_pendentes') {
    const { data, error } = await db.from('descobertas').select('id, destino_id, nome, categoria, bairro, endereco').eq('situacao', 'a_localizar')
      .order('id').limit(Math.min(Number(p.limite) || 200, 1000));
    if (error) return json({ erro: error.message }, 400);
    const ids = [...new Set((data ?? []).map((d) => d.destino_id.replace(/^(br-\d{7}).*/, '$1')))];
    const { data: dest } = ids.length ? await db.from('destinos').select('id, nome, regiao, lat, lon, raio_km').in('id', ids) : { data: [] };
    return json({ itens: data ?? [], destinos: dest ?? [] });
  }
  if (p.acao === 'descoberta_localizar') {
    const lat = Number(p.lat); const lon = Number(p.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return json({ erro: 'coordenada' }, 400);
    const { data: d } = await db.from('descobertas').select('*').eq('id', Number(p.id)).eq('situacao', 'a_localizar').maybeSingle();
    if (!d || !CATEGORIAS.has(d.categoria)) return json({ erro: 'descoberta' }, 400);
    const id = `pesq-${d.id}`;
    const busca = String(d.nome).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const { error } = await db.from('lugares').upsert({
      id, destino_id: d.destino_id, fonte: 'pesquisa', fonte_id: String(d.id), nome: d.nome, busca, categoria: d.categoria, tipo: 'pesquisa',
      lat, lon, bairro: d.bairro, endereco: d.endereco, destaque: d.destaque, popularidade: d.popularidade, confiabilidade: 'parcial',
      pesquisado_em: new Date().toISOString(), ativo: true, atualizado_em: new Date().toISOString(),
    }, { onConflict: 'id' });
    if (error) return json({ erro: error.message }, 400);
    await db.from('lugar_fontes').upsert({ lugar_id: id, url: d.fonte_url, tipo: d.fonte_tipo }, { onConflict: 'lugar_id,url' });
    await db.from('descobertas').update({ situacao: 'localizado', lugar_id: id }).eq('id', d.id);
    return json({ ok: true, id });
  }
  // 29/12: cidades do Brasil ainda sem coleta dos lugares turísticos no OpenStreetMap (marca: linha "praias" na cobertura).
  if (p.acao === 'osm_pendentes') {
    const limite = Math.min(Number(p.limite) || 100, 6000);
    const ja = new Set<string>();
    for (let de = 0; de < 10000; de += 1000) {
      const { data } = await db.from('cobertura').select('destino_id').eq('categoria', 'praias').like('destino_id', 'br-%').order('destino_id').range(de, de + 999);
      for (const f of data ?? []) ja.add(f.destino_id);
      if ((data ?? []).length < 1000) break;
    }
    const fila: unknown[] = [];
    for (let de = 0; de < 7000; de += 1000) {
      const { data, error } = await db.from('destinos').select('*').eq('pais', 'BR').not('ibge', 'is', null)
        .order('peso', { ascending: false, nullsFirst: false }).order('id').range(de, de + 999);
      if (error) return json({ erro: error.message }, 400);
      fila.push(...(data ?? []).filter((d) => !ja.has(d.id)));
      if ((data ?? []).length < 1000) break;
    }
    // Mais procuradas primeiro; entre as sem procura, as que têm mais lugares conhecidos no Wikidata (mais turísticas).
    const wd = new Map<string, number>();
    for (let de = 0; de < 10000; de += 1000) {
      const { data } = await db.from('cobertura').select('destino_id, quantidade').eq('categoria', 'wikidata').order('destino_id').range(de, de + 999);
      for (const c of data ?? []) wd.set(c.destino_id, c.quantidade ?? 0);
      if ((data ?? []).length < 1000) break;
    }
    const f = fila as { id: string; peso: number | null }[];
    f.sort((a, b) => (b.peso ?? 0) - (a.peso ?? 0) || (wd.get(b.id) ?? 0) - (wd.get(a.id) ?? 0));
    return json({ destinos: f.slice(0, limite) });
  }
  // 29/12: cidades por ordem de procura que ainda não passaram pelo Wikidata (ou há mais de 60 dias).
  if (p.acao === 'wikidata_pendentes') {
    const limite = Math.min(Number(p.limite) || 50, 6000);
    // Versão 2 (29/12): busca ampliada; cidades vistas só na versão 1 entram de novo.
    const ja = new Set<string>();
    for (let de = 0; de < 10000; de += 1000) {
      const { data: feitos } = await db.from('cobertura').select('destino_id').eq('categoria', 'wikidata').eq('fonte', 'Wikidata 2')
        .gte('atualizado_em', new Date(Date.now() - 60 * 864e5).toISOString()).order('destino_id').range(de, de + 999);
      for (const f of feitos ?? []) ja.add(f.destino_id);
      if ((feitos ?? []).length < 1000) break;
    }
    // O banco devolve no máximo 1.000 linhas por vez: busca em páginas até completar o pedido.
    const fila: { id: string }[] = [];
    for (let de = 0; de < 7000 && fila.length < limite; de += 1000) {
      const { data, error } = await db.from('destinos').select('id, nome, ibge, lat, lon').eq('pais', 'BR').not('ibge', 'is', null)
        .order('peso', { ascending: false, nullsFirst: false }).order('id').range(de, de + 999);
      if (error) return json({ erro: error.message }, 400);
      fila.push(...(data ?? []).filter((d) => !ja.has(d.id)));
      if ((data ?? []).length < 1000) break;
    }
    return json({ destinos: fila.slice(0, limite) });
  }
  // 29/12: grava lugares turísticos do Wikidata (com foto livre do Commons e fama = número de Wikipédias).
  // Se o lugar já existe (mesmo item do Wikidata), só completa foto e fama; nunca apaga nem troca o que existe.
  if (p.acao === 'wikidata_gravar') {
    const destino = String(p.destino_id ?? '');
    const FOTO = /^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\//;
    const itens = ((p.itens ?? []) as { qid: string; nome: string; lat: number; lon: number; categoria: string; tipo: string; foto: string; pagina: string; fama: number }[])
      .filter((i) => /^Q\d+$/.test(i.qid) && CATEGORIAS.has(i.categoria) && FOTO.test(i.foto) && Number.isFinite(i.lat) && Number.isFinite(i.lon) && i.nome && i.nome.length <= 200).slice(0, 600);
    const agora = new Date().toISOString();
    const { data: existentes } = itens.length ? await db.from('lugares').select('id, wikidata, foto').in('wikidata', itens.map((i) => i.qid)) : { data: [] };
    const porQ = new Map((existentes ?? []).map((e) => [e.wikidata as string, e]));
    let novos = 0; let completados = 0;
    for (const i of itens) {
      const e = porQ.get(i.qid);
      if (e) {
        const { data } = await db.from('lugares').update({ foto: i.foto.slice(0, 400), foto_pagina: i.pagina.slice(0, 400), foto_busca: true }).eq('id', e.id).is('foto', null).select('id');
        await db.from('lugares').update({ fama: i.fama }).eq('id', e.id).or(`fama.is.null,fama.lt.${i.fama}`);
        if (data?.length) completados++;
        continue;
      }
      if (Array.isArray(p.duplicados) && (p.duplicados as string[]).includes(i.qid)) continue;
      const busca = i.nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const { error } = await db.from('lugares').insert({
        id: `wd-${i.qid.toLowerCase()}`, destino_id: destino, fonte: 'wikidata', fonte_id: i.qid, nome: i.nome, busca, categoria: i.categoria, tipo: String(i.tipo).slice(0, 40),
        lat: i.lat, lon: i.lon, wikidata: i.qid, fama: i.fama, foto: i.foto.slice(0, 400), foto_pagina: i.pagina.slice(0, 400), foto_busca: true,
        confiabilidade: 'parcial', ativo: true, atualizado_em: agora,
      });
      if (!error) novos++;
    }
    await db.from('cobertura').upsert({ destino_id: destino, categoria: 'wikidata', quantidade: novos + completados, limite_atingido: false, fonte: 'Wikidata 2', atualizado_em: agora }, { onConflict: 'destino_id,categoria' });
    return json({ ok: true, novos, completados });
  }
  if (p.acao === 'lugares_da_cidade') {
    const de = Math.max(0, Number(p.de) || 0);
    const { data, error } = await db.from('lugares').select('id, nome, lat, lon, wikidata').eq('destino_id', String(p.destino_id ?? '')).order('id').range(de, de + 999);
    return error ? json({ erro: error.message }, 400) : json({ lugares: data ?? [] });
  }
  if (p.acao === 'porque_pendentes') {
    const limite = Math.min(Math.max(Number(p.limite) || 500, 1), 2000);
    const { data, error } = await db.from('lugares').select('id, nome, wikidata').eq('ativo', true).not('wikidata', 'is', null).not('foto', 'is', null).is('porque_tentada_em', null)
      .in('categoria', ['praias', 'museus', 'parques', 'atracoes', 'historico', 'cultura', 'mercados', 'lazer', 'compras']).order('fama', { ascending: false, nullsFirst: false }).limit(limite);
    return error ? json({ erro: error.message }, 500) : json({ itens: data ?? [] });
  }
  if (p.acao === 'porque_gravar') {
    const itens = ((p.itens ?? []) as { id: string; porque?: string | null; porque_url?: string | null }[]).filter((i) => typeof i.id === 'string').slice(0, 2000);
    const agora = new Date().toISOString();
    let ok = 0;
    for (const i of itens) {
      const url = typeof i.porque_url === 'string' && /^https:\/\/pt\.(wikipedia|wikivoyage)\.org\//.test(i.porque_url) ? i.porque_url : null;
      const frase = typeof i.porque === 'string' && url ? i.porque.trim().slice(0, 160) : null;
      const { error } = await db.from('lugares').update(frase ? { porque: frase, porque_url: url, porque_tentada_em: agora } : { porque_tentada_em: agora }).eq('id', i.id);
      if (!error) ok++;
    }
    return json({ ok });
  }
  return json({ erro: 'acao_desconhecida' }, 400);
});
