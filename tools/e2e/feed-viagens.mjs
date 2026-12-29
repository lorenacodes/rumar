/** Feed de viagens (D-071): Tempo registra uma viagem "Todos" com foto; Bia vê no feed, abre e vê o álbum. Depois apaga. */
import { chromium } from 'playwright';
const URL = process.env.URL ?? 'http://localhost:8793/';
const senha = process.env.E2E_SENHA ?? (() => { throw new Error('Defina E2E_SENHA'); })();
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
const erros = []; const confere = (r, ok) => { console.log(`   ${ok ? '✓' : '✗'} ${r}`); if (!ok) erros.push(r); };
const entrar = async (email) => {
  const p = await (await b.newContext({ viewport: { width: 390, height: 1400 } })).newPage();
  p.on('pageerror', (e) => erros.push(e.message)); p.on('dialog', (d) => d.accept());
  await p.goto(URL + '#/idade'); await p.locator('#nascimento').fill('15/03/1990'); await p.getByRole('button', { name: /Continuar/ }).click(); await p.waitForTimeout(1500);
  await p.goto(URL + '#/entrar'); await p.locator('#email').fill(email); await p.locator('#senha').fill(senha); await p.getByRole('button', { name: /^Entrar/ }).click(); await p.waitForTimeout(4000);
  return p;
};
const t = await entrar('e2e.tempo@bovair.com.br');
await t.goto(URL + '#/viagens/ja-fiz'); await t.waitForTimeout(2000);
await t.locator('#busca-destino-geral').fill('Olinda'); await t.waitForTimeout(2500);
await t.locator('ul[aria-label="Cidades encontradas"] button').first().click(); await t.waitForTimeout(500);
await t.getByRole('radio', { name: 'Evento' }).click(); await t.getByLabel('Qual evento?').fill('Carnaval teste');
await t.getByRole('radio', { name: 'Todos' }).click();
await t.getByRole('button', { name: 'Salvar viagem' }).click(); await t.waitForTimeout(5000);
// 29/12: foto da viagem entra pela avaliação do lugar.
await t.getByRole('button', { name: 'Postar fotos' }).click();
await t.getByLabel('Procure o lugar da foto').fill('Olinda Art'); await t.waitForTimeout(2500);
await t.locator('li button').filter({ hasText: /Olinda Art/ }).first().click(); await t.waitForTimeout(4000);
const lugarDoTeste = t.url();
const viagemDoTempo = await t.evaluate(() => new URLSearchParams(location.hash.split('?')[1]?.split('#')[0] ?? '').get('viagem'));
await t.getByRole('radio', { name: '5 de 5' }).click();
await t.getByLabel('Escolher fotos ou vídeos').setInputFiles(['tools/e2e/foto-teste.jpg', 'tools/e2e/foto-teste.jpg']);
await t.getByLabel(/São minhas/).check();
await t.getByRole('button', { name: 'Publicar' }).click(); await t.waitForTimeout(8000);
confere('foto postada pela avaliação', (await t.getByRole('region', { name: 'Avaliações' }).locator('li img').count()) >= 2);
await t.goto(URL + `#/viagem/${viagemDoTempo}`); await t.waitForTimeout(5000);

const bia = await entrar('e2e.bia@bovair.com.br');
await bia.goto(URL + '#/descobrir'); await bia.waitForTimeout(6000);
confere('Descobrir mostra "Viagens da galera"', await bia.getByRole('list', { name: 'Viagens da galera' }).isVisible().catch(() => false));
await bia.goto(URL + '#/viagens/galera'); await bia.waitForTimeout(5000);
const card = bia.locator('article', { hasText: 'Olinda' }).first();
confere('feed mostra a viagem de Olinda', await card.isVisible().catch(() => false));
confere('feed mostra o evento', await card.getByText('Evento: Carnaval teste').isVisible().catch(() => false));
confere('cartão tem foto', (await card.locator('img').count()) > 0);
await bia.waitForTimeout(2000);
confere('cartão desliza entre as fotos da viagem (2)', (await card.locator('img').count()) === 2);
// Perfil do Tempo: grade com as fotos que a Bia pode ver (D-082).
await card.getByRole('button').first().click(); await bia.waitForTimeout(5000);
// 28/12: o perfil virou uma página só; as fotos têm seção própria (sem aba).
// 28/12: as fotos da viagem aparecem no carimbo da cidade (seção Carimbos).
const carimbos = bia.locator('section[aria-label="Viagens feitas"]');
await carimbos.scrollIntoViewIfNeeded().catch(() => {}); await bia.waitForTimeout(2000);
confere('perfil mostra o carimbo de Olinda com foto', (await carimbos.locator('li', { hasText: 'Olinda' }).locator('img').count()) >= 1);
await bia.goBack(); await bia.waitForTimeout(4000);
await card.getByRole('button', { name: /Ver a viagem/ }).click(); await bia.waitForTimeout(5000);
confere('abre a viagem', /#\/viagem\//.test(bia.url()));
confere('vê as fotos do álbum', (await bia.locator('section[aria-label="Fotos da viagem"] img').count()) > 0);
confere('não vê gastos', !(await bia.getByRole('tab', { name: /Dinheiro/ }).count()));

// Denúncia (D-073): com 2 denúncias a foto some para os outros; quem postou continua vendo.
const viagemUrl = bia.url();
const denuncia = async (p) => {
  if (p.url() !== viagemUrl) await p.goto(viagemUrl); await p.waitForTimeout(5000);
  await p.locator('section[aria-label="Fotos da viagem"] button').last().click(); await p.waitForTimeout(800);
  await p.getByRole('dialog', { name: 'Foto' }).getByRole('button', { name: 'Denunciar' }).click(); await p.waitForTimeout(2000);
};
await denuncia(bia);
const ana = await entrar('e2e.ana@bovair.com.br');
await denuncia(ana);
await bia.reload(); await bia.waitForTimeout(5000);
confere('2 denúncias: a foto denunciada some para os outros', (await bia.locator('section[aria-label="Fotos da viagem"] img').count()) === 1);
await t.reload(); await t.waitForTimeout(5000);
confere('quem postou ainda vê a foto', (await t.locator('section[aria-label="Fotos da viagem"] img').count()) > 0);
await t.getByRole('button', { name: 'Apagar viagem' }).click(); await t.waitForTimeout(4000);
confere('viagem apagada', /#\/viagens$/.test(t.url()));
await bia.goto(URL + '#/viagens/galera'); await bia.waitForTimeout(4000);
confere('sumiu do feed', !(await bia.locator('article', { hasText: 'Carnaval teste' }).count()));
// Limpa a avaliação de teste e as fotos dela (direto, sem depender da tela).
const lugarId = lugarDoTeste.match(/#\/lugar\/([^?#]+)/)?.[1];
const limpou = await t.evaluate(async (lugar) => {
  const k = Object.keys(localStorage).find((x) => x.includes('auth-token'));
  const s = k ? JSON.parse(localStorage.getItem(k)) : null;
  if (!s || !lugar) return false;
  const SB = 'https://iunrivtuhwaytmwclmui.supabase.co'; const H = { apikey: 'sb_publishable_d6lqjjWeuf81otJOT2xKFA_eWPaY0oG', Authorization: `Bearer ${s.access_token}`, 'Content-Type': 'application/json' };
  const fotos = await (await fetch(`${SB}/rest/v1/fotos_enviadas?select=caminho&user_id=eq.${s.user.id}&place_id=eq.${lugar}`, { headers: H })).json();
  if (fotos.length) await fetch(`${SB}/storage/v1/object/fotos-enviadas`, { method: 'DELETE', headers: H, body: JSON.stringify({ prefixes: fotos.map((f) => f.caminho) }) });
  await fetch(`${SB}/rest/v1/fotos_enviadas?user_id=eq.${s.user.id}&place_id=eq.${lugar}`, { method: 'DELETE', headers: H });
  return (await fetch(`${SB}/rest/v1/avaliacoes?user_id=eq.${s.user.id}&place_id=eq.${lugar}`, { method: 'DELETE', headers: H })).ok;
}, lugarId);
confere('avaliação de teste apagada', limpou);
console.log(erros.length ? `ERROS: ${erros.join(' | ')}` : 'Tudo certo.');
await b.close(); process.exit(erros.length ? 1 : 0);
