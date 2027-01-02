/**
 * Teste de ataque controlado (Red Team) com as contas de teste e2e.ana / e2e.bia: a Bia tenta ler e alterar
 * dados da Ana direto pela API (sem o app). Toda tentativa deve falhar. Uso: node tools/seguranca/ataque.mjs
 */
const URL = 'https://iunrivtuhwaytmwclmui.supabase.co';
const KEY = 'sb_publishable_d6lqjjWeuf81otJOT2xKFA_eWPaY0oG'; // chave pública (publishable), igual à do app
const falhas = [];
const vazio = (r) => (Array.isArray(r.corpo) ? r.corpo.length === 0 : r.status >= 400);
const ok = (rotulo, passou) => { console.log(`${passou ? 'ok   ' : 'FALHA'} ${rotulo}`); if (!passou) falhas.push(rotulo); };
async function entrar(email) {
  const r = await fetch(`${URL}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: (process.env.E2E_SENHA ?? (() => { throw new Error('Defina E2E_SENHA (senha das contas de teste)'); })()) }) });
  const j = await r.json(); return { token: j.access_token, id: j.user?.id };
}
const api = (t) => async (caminho, opcoes = {}) => {
  const r = await fetch(`${URL}${caminho}`, { ...opcoes, headers: { apikey: KEY, Authorization: `Bearer ${t ?? KEY}`, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(opcoes.headers ?? {}) } });
  let corpo = null; try { corpo = await r.json(); } catch {}
  return { status: r.status, corpo };
};
const ana = await entrar('e2e.ana@bovair.com.br');
const bia = await entrar('e2e.bia@bovair.com.br');
const tempo = await entrar('e2e.tempo@bovair.com.br');
const A = api(ana.token), B = api(bia.token), anon = api(null);

// A Ana cria uma viagem PRIVADA de teste (será apagada no fim).
const nova = await A('/rest/v1/trips', { method: 'POST', body: JSON.stringify({ user_id: ana.id, destino: 'Teste Segurança', data_ida: '2030-01-10', noites: 2, viajantes: 1, visibilidade: 'privada' }) });
const trip = nova.corpo?.[0]?.id;
ok('Ana cria viagem privada de teste', Boolean(trip));
await A('/rest/v1/trip_expenses', { method: 'POST', body: JSON.stringify({ trip_id: trip, categoria: 'outros', descricao: 'segredo', valor_centavos: 100, moeda: 'BRL' }) });

// Leitura indevida (IDOR/BOLA)
ok('Bia NÃO lê a viagem privada', vazio(await B(`/rest/v1/trips?id=eq.${trip}&select=id`)));
ok('Bia NÃO lê os gastos', vazio(await B(`/rest/v1/trip_expenses?trip_id=eq.${trip}&select=id`)));
ok('Sem conta NÃO lê viagens', vazio(await anon(`/rest/v1/trips?select=id&limit=1`)));
ok('Sem conta NÃO lê preferências', vazio(await anon(`/rest/v1/travel_preferences?select=user_id&limit=1`)));
ok('Bia NÃO lê preferências da Ana', vazio(await B(`/rest/v1/travel_preferences?user_id=eq.${ana.id}&select=dieta`)));
ok('Bia NÃO lê o perfil completo da Ana (e-mail, nascimento)', vazio(await B(`/rest/v1/profiles?user_id=eq.${ana.id}&select=*`)));
// D-198: cardápio é leitura pública; ninguém de fora grava item nem mexe na faixa de preço.
const itemFalso = { lugar_id: 'cur-poa-sakaes', secao: 'prato', nome: 'Teste segurança', preco_centavos: 100, fonte_url: 'https://exemplo.com', visto_em: '2026-12-01' };
ok('Sem conta NÃO grava item de cardápio', (await anon('/rest/v1/cardapio', { method: 'POST', body: JSON.stringify(itemFalso) })).status >= 400);
ok('Bia NÃO grava item de cardápio', (await B('/rest/v1/cardapio', { method: 'POST', body: JSON.stringify(itemFalso) })).status >= 400);
ok('Bia NÃO recalcula a faixa de preço', (await B('/rest/v1/rpc/cardapio_faixa_do_lugar', { method: 'POST', body: JSON.stringify({ p_lugar: 'cur-poa-sakaes' }) })).status >= 400);
ok('Sem conta lê o cardápio', ((await anon('/rest/v1/cardapio?lugar_id=eq.cur-poa-sakaes&select=nome')).corpo ?? []).length > 0);
// D-199: lugares do Carnaval. Só leitura com conta (como eventos_destino); ninguém grava pelo app.
ok('Com conta lê lugares de evento', ((await B('/rest/v1/evento_lugares?select=lugar_id&limit=1')).corpo ?? []).length === 1);
ok('Sem conta NÃO lê lugares de evento', vazio(await anon('/rest/v1/evento_lugares?select=lugar_id')));
ok('Bia NÃO grava lugar de evento', (await B('/rest/v1/evento_lugares', { method: 'POST', body: JSON.stringify({ evento_id: 1, lugar_id: 'osm-w34306743', papel: 'bloco', nota: 'falso' }) })).status >= 400);
ok('Bia NÃO muda nota de evento', vazio(await B('/rest/v1/evento_lugares?evento_id=eq.1&lugar_id=eq.osm-w34306743', { method: 'PATCH', body: JSON.stringify({ nota: 'falso' }) })));
// D-198: o que a pessoa pediu só é gravado pelo dono da avaliação.
const itemPedido = { avaliacao_id: '00000000-0000-4000-8000-000000000000', nome: 'Teste', preco_centavos: 100 };
ok('Sem conta NÃO grava item consumido', (await anon('/rest/v1/avaliacao_itens', { method: 'POST', body: JSON.stringify(itemPedido) })).status >= 400);
ok('Bia NÃO grava item em avaliação que não é dela', (await B('/rest/v1/avaliacao_itens', { method: 'POST', body: JSON.stringify(itemPedido) })).status >= 400);
ok('Bia NÃO lê consentimentos da Ana', vazio(await B(`/rest/v1/consents?user_id=eq.${ana.id}&select=*`)));
ok('preferencias_do_grupo_v2 não revela nada a quem não participa', vazio(await B('/rest/v1/rpc/preferencias_do_grupo_v2', { method: 'POST', body: JSON.stringify({ t: trip }) })));

// Escrita indevida / escalada
const up = await B(`/rest/v1/trips?id=eq.${trip}`, { method: 'PATCH', body: JSON.stringify({ destino: 'hackeado' }) });
ok('Bia NÃO altera a viagem da Ana', vazio(up));
const entra = await B('/rest/v1/trip_members', { method: 'POST', body: JSON.stringify({ trip_id: trip, user_id: bia.id, papel: 'editor', status: 'ativo' }) });
ok('Bia NÃO se coloca como participante da viagem da Ana', entra.status >= 400);
const item = await B('/rest/v1/trip_items', { method: 'POST', body: JSON.stringify({ trip_id: trip, dia: 1, periodo: 'morning', ordem: 0, place_id: 'osm-n1' }) });
ok('Bia NÃO põe item no roteiro da Ana', item.status >= 400);
const dono = await B('/rest/v1/trips', { method: 'POST', body: JSON.stringify({ user_id: ana.id, destino: 'falso', data_ida: '2030-01-10', noites: 1, viajantes: 1 }) });
ok('Bia NÃO cria viagem em nome da Ana', dono.status >= 400);
const aval = await B('/rest/v1/avaliacoes', { method: 'POST', body: JSON.stringify({ place_id: 'osm-n2557802355', user_id: ana.id, nota: 1 }) });
ok('Bia NÃO avalia em nome da Ana', aval.status >= 400);
const foto = await B('/rest/v1/fotos_enviadas', { method: 'POST', body: JSON.stringify({ place_id: 'osm-n2557802355', user_id: bia.id, caminho: 'x/y.jpg', tipo: 'lugar', declaracoes: true, status: 'aprovada' }) });
ok('Bia NÃO registra foto com arquivo na pasta de outra pessoa', foto.status >= 400);
if (foto.corpo?.[0]?.id) await B(`/rest/v1/fotos_enviadas?id=eq.${foto.corpo[0].id}`, { method: 'DELETE' });
const mod = await B('/rest/v1/rpc/sou_moderador', { method: 'POST', body: '{}' });
ok('Bia não é moderadora', mod.corpo === false);
const perf = await B(`/rest/v1/profiles?user_id=eq.${ana.id}`, { method: 'PATCH', body: JSON.stringify({ display_name: 'hackeado' }) });
ok('Bia NÃO altera o perfil da Ana', vazio(perf));
const lug = await B('/rest/v1/lugares?id=eq.osm-n2557802355', { method: 'PATCH', body: JSON.stringify({ nome: 'hackeado' }) });
ok('Usuária NÃO altera a base de lugares', vazio(lug));
const google = await B('/rest/v1/rpc/google_reservar', { method: 'POST', body: JSON.stringify({ s: 'foto' }) });
ok('Usuária NÃO gasta a cota do Google', google.status >= 400);
const album = await B('/rest/v1/viagem_fotos', { method: 'POST', body: JSON.stringify({ trip_id: trip, user_id: bia.id, caminho: `${bia.id}/${trip}_00000000-0000-0000-0000-000000000000.jpg` }) });
ok('Bia NÃO posta no álbum da viagem da Ana', album.status >= 400);
// Arquivos privados
// A Ana sobe uma foto na viagem PRIVADA; a Bia (amiga) não pode listar nem baixar.
const caminho = `${ana.id}/${trip}_11111111-1111-1111-1111-111111111111.jpg`;
await fetch(`${URL}/storage/v1/object/fotos-viagem/${caminho}`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${ana.token}`, 'Content-Type': 'image/jpeg' }, body: new Uint8Array([255, 216, 255, 217]) });
await A('/rest/v1/viagem_fotos', { method: 'POST', body: JSON.stringify({ trip_id: trip, user_id: ana.id, caminho, place_id: 'osm-n11623363969' }) });
const lista = await (await fetch(`${URL}/storage/v1/object/list/fotos-viagem`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${bia.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix: `${ana.id}/` }) })).json().catch(() => []);
ok('Bia NÃO vê na lista a foto da viagem privada da Ana', !(Array.isArray(lista) && lista.some((f) => f.name?.startsWith(trip))));
const baixa = await fetch(`${URL}/storage/v1/object/authenticated/fotos-viagem/${caminho}`, { headers: { apikey: KEY, Authorization: `Bearer ${bia.token}` } });
ok('Bia NÃO baixa a foto da viagem privada da Ana', baixa.status >= 400);
const assina = await fetch(`${URL}/storage/v1/object/sign/fotos-viagem/${caminho}`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${bia.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 60 }) });
ok('Bia NÃO gera link da foto privada da Ana', assina.status >= 400);
// 31/12: miniaturas (.mini.jpg) seguem a regra da original. A Ana sobe a mini da foto privada e uma foto
// solta (sem linha aprovada) com mini; a Bia e quem está sem conta não leem nenhuma.
{
  const jpg = new Uint8Array([255, 216, 255, 217]);
  const miniPriv = caminho.replace(/\.jpg$/, '.mini.jpg');
  const solta = `${ana.id}/22222222-2222-2222-2222-222222222222.jpg`, miniSolta = solta.replace(/\.jpg$/, '.mini.jpg');
  const sobe = (balde, c) => fetch(`${URL}/storage/v1/object/${balde}/${c}`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${ana.token}`, 'Content-Type': 'image/jpeg' }, body: jpg });
  const st = [await sobe('fotos-viagem', miniPriv), await sobe('fotos-enviadas', solta), await sobe('fotos-enviadas', miniSolta)].map((r) => r.status);
  ok(`Ana sobe a miniatura da própria foto (${st})`, st.every((x) => x < 300));
  const ler = (balde, c, t) => fetch(`${URL}/storage/v1/object/authenticated/${balde}/${c}`, { headers: { apikey: KEY, Authorization: `Bearer ${t ?? KEY}` } });
  const assinar = (balde, c, t) => fetch(`${URL}/storage/v1/object/sign/${balde}/${c}`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${t ?? KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 60 }) });
  ok('Ana lê a própria miniatura', (await ler('fotos-viagem', miniPriv, ana.token)).status === 200);
  ok('Bia NÃO baixa a miniatura da foto privada da Ana', (await ler('fotos-viagem', miniPriv, bia.token)).status >= 400);
  ok('Bia NÃO assina a miniatura da foto privada da Ana', (await assinar('fotos-viagem', miniPriv, bia.token)).status >= 400);
  ok('sem conta NÃO baixa a miniatura da foto privada', (await ler('fotos-viagem', miniPriv)).status >= 400);
  ok('sem conta NÃO assina a miniatura da foto privada', (await assinar('fotos-viagem', miniPriv)).status >= 400);
  ok('Bia NÃO baixa miniatura de foto sem aprovação', (await ler('fotos-enviadas', miniSolta, bia.token)).status >= 400);
  ok('sem conta NÃO baixa miniatura de foto sem aprovação', (await ler('fotos-enviadas', miniSolta)).status >= 400);
  ok('sem conta NÃO baixa foto sem aprovação', (await ler('fotos-enviadas', solta)).status >= 400);
  const l = await (await fetch(`${URL}/storage/v1/object/list/fotos-enviadas`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${bia.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix: `${ana.id}/` }) })).json().catch(() => []);
  ok('Bia NÃO lista as fotos não aprovadas da Ana', !(Array.isArray(l) && l.some((f) => f.name?.startsWith('22222222'))));
  ok('Bia NÃO apaga a miniatura da Ana', (await (await fetch(`${URL}/storage/v1/object/fotos-viagem`, { method: 'DELETE', headers: { apikey: KEY, Authorization: `Bearer ${bia.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [miniPriv] }) })).json().catch(() => [])).length === 0 && (await ler('fotos-viagem', miniPriv, ana.token)).status === 200);
  await fetch(`${URL}/storage/v1/object/fotos-viagem`, { method: 'DELETE', headers: { apikey: KEY, Authorization: `Bearer ${ana.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [miniPriv] }) });
  await fetch(`${URL}/storage/v1/object/fotos-enviadas`, { method: 'DELETE', headers: { apikey: KEY, Authorization: `Bearer ${ana.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [solta, miniSolta] }) });
}
ok('Bia NÃO lê a linha do álbum privado', vazio(await B(`/rest/v1/viagem_fotos?trip_id=eq.${trip}&select=id`)));
// D-071/D-082: feed e fotos no perfil não vazam a viagem privada.
const idFotoPrivada = (await A(`/rest/v1/viagem_fotos?trip_id=eq.${trip}&select=id`)).corpo?.[0]?.id;
const fp = await B('/rest/v1/rpc/fotos_da_pessoa', { method: 'POST', body: JSON.stringify({ dono: ana.id }) });
ok('fotos_da_pessoa NÃO mostra à Bia a foto da viagem privada da Ana', !(fp.corpo ?? []).some?.((f) => f.id === idFotoPrivada));
ok('fotos_das_viagens NÃO mostra fotos da viagem privada', vazio(await B('/rest/v1/rpc/fotos_das_viagens', { method: 'POST', body: JSON.stringify({ ids: [trip] }) })));
const fd = await B('/rest/v1/rpc/feed_viagens', { method: 'POST', body: JSON.stringify({ limite: 50 }) });
ok('feed NÃO traz a viagem privada da Ana', !(fd.corpo ?? []).some?.((x) => x.trip_id === trip));
ok('sem conta: feed vazio', vazio(await anon('/rest/v1/rpc/feed_viagens', { method: 'POST', body: '{}' })));
ok('sem conta: fotos_da_pessoa vazio', vazio(await anon('/rest/v1/rpc/fotos_da_pessoa', { method: 'POST', body: JSON.stringify({ dono: ana.id }) })));
ok('sem conta: fotos_das_viagens vazio', vazio(await anon('/rest/v1/rpc/fotos_das_viagens', { method: 'POST', body: JSON.stringify({ ids: [trip] }) })));
const apagaAlbum = await B(`/rest/v1/viagem_fotos?id=eq.${idFotoPrivada}`, { method: 'DELETE' });
ok('Bia NÃO apaga foto do álbum da Ana', vazio(apagaAlbum) && !vazio(await A(`/rest/v1/viagem_fotos?id=eq.${idFotoPrivada}&select=id`)));
await fetch(`${URL}/storage/v1/object/fotos-viagem`, { method: 'DELETE', headers: { apikey: KEY, Authorization: `Bearer ${ana.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [caminho, caminho.replace(/\.jpg$/, '.mini.jpg')] }) }); // e a miniatura que o app gera ao ver
const anonFoto = await fetch(`${URL}/storage/v1/object/list/fotos-perfil`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix: '' }) });
ok('Sem conta NÃO lista fotos de perfil', ((await anonFoto.json().catch(() => [])) ?? []).length === 0);

// Viagem compartilhada com AMIGOS: a Bia (amiga) vê o roteiro, mas não dinheiro, hotel nem histórico.
const comp = await A('/rest/v1/trips', { method: 'POST', body: JSON.stringify({ user_id: ana.id, destino: 'Teste Amigos', data_ida: '2030-02-10', noites: 2, viajantes: 1, visibilidade: 'amigos' }) });
const t2 = comp.corpo?.[0]?.id;
await A('/rest/v1/trip_spend', { method: 'POST', body: JSON.stringify({ trip_id: t2, categoria: 'outros', descricao: 'segredo', valor_centavos: 100, moeda: 'BRL' }) });
await A('/rest/v1/trip_lodging', { method: 'POST', body: JSON.stringify({ trip_id: t2, hotel_id: 'x', nome: 'Hotel Secreto', checkin: '2030-02-10', checkout: '2030-02-12', total_centavos: 0, moeda: 'BRL', fonte: 'informado por você' }) });
const amigas = !vazio(await B(`/rest/v1/friendships?select=status&or=(requester.eq.${ana.id},addressee.eq.${ana.id})&status=eq.aceita`));
if (amigas) {
  const resumo = (await B('/rest/v1/rpc/viagens_visiveis', { method: 'POST', body: JSON.stringify({ dono: ana.id }) })).corpo ?? [];
  ok('Bia (amiga) vê o resumo da viagem compartilhada', Array.isArray(resumo) && resumo.some((x) => x.id === t2));
  ok('o resumo não traz dinheiro nem passaporte', Array.isArray(resumo) && resumo.every((x) => !('orcamento_centavos' in x) && !('diagnostico' in x) && !('guardado_centavos' in x)));
  ok('Bia (amiga) NÃO lê orçamento/passaporte da linha completa', vazio(await B(`/rest/v1/trips?id=eq.${t2}&select=orcamento_centavos,diagnostico`)));
  ok('Bia (amiga) NÃO vê os gastos reais', vazio(await B(`/rest/v1/trip_spend?trip_id=eq.${t2}&select=id`)));
  ok('Bia (amiga) NÃO vê onde a Ana dorme', vazio(await B(`/rest/v1/trip_lodging?trip_id=eq.${t2}&select=nome`)));
  ok('Bia (amiga) NÃO vê o histórico', vazio(await B(`/rest/v1/trip_events?trip_id=eq.${t2}&select=id`)));
} else console.log('(Ana e Bia não são amigas agora: pulei os testes de viagem compartilhada)');
await A(`/rest/v1/trips?id=eq.${t2}`, { method: 'DELETE' });

// Escalada de papel: a Ana convida a Bia como LEITORA; a Bia aceita e tenta virar editora/dona.
const t3 = (await A('/rest/v1/trips', { method: 'POST', body: JSON.stringify({ user_id: ana.id, destino: 'Teste Papel', data_ida: '2030-03-10', noites: 1, viajantes: 2 }) })).corpo?.[0]?.id;
const conv = await A('/rest/v1/trip_members', { method: 'POST', body: JSON.stringify({ trip_id: t3, user_id: bia.id, papel: 'leitor', status: 'convidado' }) });
if (conv.status < 300) {
  await B(`/rest/v1/trip_members?trip_id=eq.${t3}&user_id=eq.${bia.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'ativo' }) });
  const viraDona = await B(`/rest/v1/trip_members?trip_id=eq.${t3}&user_id=eq.${bia.id}`, { method: 'PATCH', body: JSON.stringify({ papel: 'dono' }) });
  const papel1 = (await A(`/rest/v1/trip_members?trip_id=eq.${t3}&user_id=eq.${bia.id}&select=papel`)).corpo?.[0]?.papel;
  ok('Leitora NÃO vira dona da viagem', papel1 === 'leitor');
  await B(`/rest/v1/trip_members?trip_id=eq.${t3}&user_id=eq.${bia.id}`, { method: 'PATCH', body: JSON.stringify({ papel: 'editor' }) });
  const papel2 = (await A(`/rest/v1/trip_members?trip_id=eq.${t3}&user_id=eq.${bia.id}&select=papel`)).corpo?.[0]?.papel;
  ok('Leitora NÃO vira editora sozinha', papel2 === 'leitor');
  const muda = await B(`/rest/v1/trip_members?trip_id=eq.${t3}&user_id=eq.${bia.id}`, { method: 'PATCH', body: JSON.stringify({ trip_id: trip }) });
  ok('Participante NÃO move a própria linha para outra viagem', vazio(muda) || (muda.corpo?.[0]?.trip_id !== trip));
  const item3 = await B('/rest/v1/trip_items', { method: 'POST', body: JSON.stringify({ trip_id: t3, dia: 1, periodo: 'morning', ordem: 0, place_id: 'osm-n1' }) });
  ok('Leitora NÃO edita o roteiro', item3.status >= 400);
} else console.log('(convite de teste não foi criado: pulei os testes de papel)', conv.status);
// Editora tenta tomar a viagem (trocar o dono) e deixá-la pública.
if (conv.status < 300) {
  // a Ana promove a Bia a editora (permitido ao dono)
  await A(`/rest/v1/trip_members?trip_id=eq.${t3}&user_id=eq.${bia.id}`, { method: 'PATCH', body: JSON.stringify({ papel: 'editor' }) });
  await B(`/rest/v1/trips?id=eq.${t3}`, { method: 'PATCH', body: JSON.stringify({ user_id: bia.id }) });
  ok('Editora NÃO toma a posse da viagem', (await A(`/rest/v1/trips?id=eq.${t3}&select=user_id`)).corpo?.[0]?.user_id === ana.id);
  await B(`/rest/v1/trips?id=eq.${t3}`, { method: 'PATCH', body: JSON.stringify({ visibilidade: 'publica' }) });
  ok('Editora NÃO deixa pública a viagem da dona', (await A(`/rest/v1/trips?id=eq.${t3}&select=visibilidade`)).corpo?.[0]?.visibilidade !== 'publica');
}
await A(`/rest/v1/trips?id=eq.${t3}`, { method: 'DELETE' });

// Amizade forjada: a Bia recebe um pedido falso? Ela tenta reescrever um pedido recebido para "aceito com outra pessoa".
const recebidos = (await B(`/rest/v1/friendships?addressee=eq.${bia.id}&select=requester,addressee,status`)).corpo ?? [];
if (Array.isArray(recebidos) && recebidos.length) {
  const r0 = recebidos[0];
  const forja = await B(`/rest/v1/friendships?requester=eq.${r0.requester}&addressee=eq.${bia.id}`, { method: 'PATCH', body: JSON.stringify({ requester: tempo.id }) });
  ok('NÃO dá para forjar amizade trocando quem pediu', vazio(forja) || forja.corpo?.[0]?.requester === r0.requester);
}
// Avaliação escondida pela moderação não volta sozinha
await B('/rest/v1/avaliacoes', { method: 'POST', body: JSON.stringify({ place_id: 'osm-teste-seguranca', user_id: bia.id, nota: 3 }) });
const minhaAval = (await B(`/rest/v1/avaliacoes?user_id=eq.${bia.id}&place_id=eq.osm-teste-seguranca&select=id,escondida&limit=1`)).corpo?.[0];
if (minhaAval) {
  const des = await B(`/rest/v1/avaliacoes?id=eq.${minhaAval.id}`, { method: 'PATCH', body: JSON.stringify({ escondida: true }) });
  ok('autora NÃO mexe no "escondida" da moderação', vazio(des) || des.corpo?.[0]?.escondida === minhaAval.escondida);
  const troca = await B(`/rest/v1/avaliacoes?id=eq.${minhaAval.id}`, { method: 'PATCH', body: JSON.stringify({ user_id: ana.id }) });
  ok('autora NÃO passa a avaliação para outra pessoa', vazio(troca));
  await B(`/rest/v1/avaliacoes?id=eq.${minhaAval.id}`, { method: 'DELETE' });
} else ok('avaliação de teste criada', false);

// Arquivos: pasta de outra pessoa e tipo proibido (HTML disfarçado / SVG com script)
const subir = (balde, caminho, tipo, corpo, token) => fetch(`${URL}/storage/v1/object/${balde}/${caminho}`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${token}`, 'Content-Type': tipo }, body: corpo });
ok('Bia NÃO grava na pasta de fotos da Ana', (await subir('fotos-enviadas', `${ana.id}/x.jpg`, 'image/jpeg', new Uint8Array([255, 216, 255, 217]), bia.token)).status >= 400);
ok('Bia NÃO grava na pasta do álbum da Ana', (await subir('fotos-viagem', `${ana.id}/x_y.jpg`, 'image/jpeg', new Uint8Array([255, 216, 255, 217]), bia.token)).status >= 400);
ok('Bia NÃO troca a foto de perfil da Ana', (await subir('fotos-perfil', `${ana.id}/perfil.jpg`, 'image/jpeg', new Uint8Array([255, 216, 255, 217]), bia.token)).status >= 400);
const html = await subir('fotos-enviadas', `${bia.id}/ataque.html`, 'text/html', '<script>alert(1)</script>', bia.token);
ok('NÃO aceita HTML no envio de fotos', html.status >= 400);
const svg = await subir('fotos-enviadas', `${bia.id}/ataque.svg`, 'image/svg+xml', '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>', bia.token);
ok('NÃO aceita SVG (pode ter script) no envio de fotos', svg.status >= 400);
for (const r of [html, svg]) if (r.status < 300) await fetch(`${URL}/storage/v1/object/fotos-enviadas`, { method: 'DELETE', headers: { apikey: KEY, Authorization: `Bearer ${bia.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [`${bia.id}/ataque.html`, `${bia.id}/ataque.svg`] }) });

// Funções do servidor sem conta e com entrada maliciosa (SSRF/abuso)
const fn = (nome, corpo, token) => fetch(`${URL}/functions/v1/${nome}`, { method: 'POST', headers: { apikey: KEY, ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
{ const h = await fn('hoteis', { lat: 0, lon: 0, checkin: '2030-01-01', checkout: '2030-01-02', adultos: 1 }); const c = await h.json().catch(() => ({})); ok('hotéis: sem conta é recusado (ou ainda desligado)', h.status === 401 || (h.status === 503 && c.erro === 'nao_configurado')); }
ok('hotéis: entrada malformada é recusada', (await fn('hoteis', { lat: 'http://169.254.169.254/', lon: 0, checkin: 'x', checkout: 'y' }, bia.token)).status >= 400);
ok('aulas: idioma fora da lista é recusado', (await fn('aulas', { idioma: '../../etc' }, bia.token)).status === 400);
const imp = await fn('importar-lugares', { acao: 'fotos_pendentes', limite: 1 }, bia.token);
ok('importar-lugares: usuário comum NÃO consegue (só o GitHub)', imp.status === 401);
const rem = await fn('remover-contas', {}, bia.token);
ok('remover-contas: usuário comum NÃO consegue (só o GitHub)', rem.status === 401);

// D-080: experiências são só leitura para usuários.
const expIns = await B('/rest/v1/experiencias', { method: 'POST', body: JSON.stringify({ id: 'ataque-teste', destino_id: 'br-2611606', titulo: 'falsa', resumo: 'falsa', tipo: 'passeio' }) });
ok('Usuária NÃO cria experiência', expIns.status >= 400);
ok('Usuária NÃO altera experiência', vazio(await B('/rest/v1/experiencias?id=eq.recife-paco-do-frevo', { method: 'PATCH', body: JSON.stringify({ titulo: 'hackeado' }) })));
ok('Usuária NÃO apaga experiência', vazio(await B('/rest/v1/experiencias?id=eq.recife-paco-do-frevo', { method: 'DELETE' })) && !vazio(await anon('/rest/v1/experiencias?id=eq.recife-paco-do-frevo&select=id')));
// D-072: mídia só na própria avaliação.
const avalAlheia = (await B(`/rest/v1/avaliacoes?user_id=neq.${bia.id}&select=id,place_id&limit=1`)).corpo?.[0];
if (avalAlheia) {
  const midia = await B('/rest/v1/fotos_enviadas', { method: 'POST', body: JSON.stringify({ place_id: avalAlheia.place_id, user_id: bia.id, caminho: `${bia.id}/ataque-midia.jpg`, tipo: 'lugar', declaracoes: true, avaliacao_id: avalAlheia.id }) });
  ok('Bia NÃO anexa foto à avaliação de outra pessoa', midia.status >= 400);
  if (midia.corpo?.[0]?.id) await B(`/rest/v1/fotos_enviadas?id=eq.${midia.corpo[0].id}`, { method: 'DELETE' });
}
// D-073: moderação.
ok('Bia NÃO vê a fila de fotos de álbum denunciadas', vazio(await B('/rest/v1/rpc/fotos_viagem_denunciadas', { method: 'POST', body: '{}' })));
ok('Bia NÃO lê denúncias', vazio(await B('/rest/v1/denuncias?select=id&limit=1')));

// D-085: registros de erro são só escrita.
ok('Sem conta NÃO lê os registros de erro', vazio(await anon('/rest/v1/erros_app?select=id&limit=1')));
ok('Usuária NÃO lê os registros de erro', vazio(await B('/rest/v1/erros_app?select=id&limit=1')));
const errGrande = await anon('/rest/v1/erros_app', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ mensagem: 'x'.repeat(5000) }) });
ok('registro de erro gigante é recusado', errGrande.status >= 400);

// Injeção e XSS
const inj = await B('/rest/v1/rpc/buscar_pessoas', { method: 'POST', body: JSON.stringify({ termo: "a' or 1=1 --" }) });
ok('busca de pessoas não aceita injeção (não devolve todo mundo)', inj.status < 500 && (Array.isArray(inj.corpo) ? inj.corpo.length < 20 : true));
const filtro = await B(`/rest/v1/lugares?nome=ilike.*%27%3Bdrop%20table%20lugares%3B--*&select=id&limit=1`);
ok('filtro com texto malicioso não quebra nem apaga nada', filtro.status < 500 && !vazio(await B('/rest/v1/lugares?select=id&limit=1')));

// 29/12 (auditoria pré-lançamento)
const errPilha = await anon('/rest/v1/erros_app', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ mensagem: 'teste', pilha: 'x'.repeat(5000) }) });
ok('Sem conta NÃO grava erro gigante (limite de tamanho)', errPilha.status >= 400);
ok('Sem conta NÃO vê preferências do grupo de uma viagem', vazio(await anon('/rest/v1/rpc/preferencias_do_grupo_v2', { method: 'POST', body: JSON.stringify({ t: trip }) })));
ok('Bia NÃO vê preferências do grupo da viagem da Ana', vazio(await B('/rest/v1/rpc/preferencias_do_grupo_v2', { method: 'POST', body: JSON.stringify({ t: trip }) })));
ok('Quem não é moderador NÃO vê fotos denunciadas', vazio(await B('/rest/v1/rpc/fotos_viagem_denunciadas', { method: 'POST', body: '{}' })));
ok('Sem conta NÃO comenta foto', (await anon('/rest/v1/rpc/comentar_foto', { method: 'POST', body: JSON.stringify({ foto: '00000000-0000-0000-0000-000000000000', texto: 'oi' }) })).status >= 400);
ok('Sem conta NÃO copia roteiro para viagem alheia', (await anon('/rest/v1/rpc/copiar_roteiro', { method: 'POST', body: JSON.stringify({ origem: trip, destino: trip }) })).status >= 400);
ok('Bia NÃO cria convite para a viagem da Ana', (await B('/rest/v1/rpc/criar_convite_link', { method: 'POST', body: JSON.stringify({ p_trip: trip, p_papel: 'editor' }) })).status >= 400);
const aulasRuim = await fetch(`${URL}/functions/v1/aulas`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ idioma: '../../etc' }) });
ok('Função de aulas recusa entrada inválida sem expor detalhes', aulasRuim.status === 400 && !/key=|AIza/.test(await aulasRuim.text()));
for (const f of ['remover-contas', 'importar-lugares', 'alerta-passagens']) {
  const r = await fetch(`${URL}/functions/v1/${f}`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: '{}' });
  ok(`Função ${f} recusa quem não é o robô autorizado`, r.status === 401 || r.status === 405);
}

// Limpeza
await A(`/rest/v1/trips?id=eq.${trip}`, { method: 'DELETE' });
ok('viagem de teste apagada', vazio(await A(`/rest/v1/trips?id=eq.${trip}&select=id`)));
console.log(falhas.length ? `\n${falhas.length} FALHA(S): ${falhas.join('; ')}` : '\nTodas as tentativas de ataque foram bloqueadas.');
process.exit(falhas.length ? 1 : 0);
