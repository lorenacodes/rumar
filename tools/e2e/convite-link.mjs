/**
 * Convite por link (26/12/2026): a dona gera o link no Grupo, quem recebe vê a prévia sem conta,
 * entra com a conta e cai direto na viagem; depois sai pelo "Sair da viagem" (limpa sozinho).
 *   URL=http://localhost:8796/ E2E_SENHA=... node tools/e2e/convite-link.mjs
 */
import { chromium } from 'playwright';
const URL = process.env.URL ?? 'http://localhost:8793/';
const SENHA = process.env.E2E_SENHA ?? (() => { throw new Error('Defina E2E_SENHA'); })();
// 28/12: a viagem fixa sumiu; usa uma Paris atual da e2e.ana (ou cria uma).
const SB = 'https://iunrivtuhwaytmwclmui.supabase.co'; const PK = 'sb_publishable_d6lqjjWeuf81otJOT2xKFA_eWPaY0oG';
const loginAna = await (await fetch(`${SB}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: PK, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'e2e.ana@bovair.com.br', password: process.env.E2E_SENHA }) })).json();
const HA = { apikey: PK, Authorization: `Bearer ${loginAna.access_token}`, 'Content-Type': 'application/json', Prefer: 'return=representation' };
let VIAGEM = (await (await fetch(`${SB}/rest/v1/trips?select=id&user_id=eq.${loginAna.user.id}&destino=eq.Paris&order=created_at.asc&limit=1`, { headers: HA })).json())[0]?.id;
if (!VIAGEM) VIAGEM = (await (await fetch(`${SB}/rest/v1/trips`, { method: 'POST', headers: HA, body: JSON.stringify({ user_id: loginAna.user.id, destino: 'Paris', destino_id: 'paris', data_ida: '2027-03-06', noites: 6, viajantes: 1 }) })).json())[0]?.id;
const b = await chromium.launch();
let falhas = 0;
const confere = (nome, ok) => { console.log(`   ${ok ? 'ok' : '✗ '} ${nome}`); if (!ok) falhas++; };
const nova = async () => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR', permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await c.newPage(); p.on('dialog', (d) => d.accept());
  await p.goto(URL + '#/idade'); await p.locator('#nascimento').fill('15/03/1990'); await p.getByRole('button', { name: /Continuar/ }).click(); await p.waitForTimeout(800);
  return p;
};
const entrar = async (p, conta) => { await p.locator('#email').fill(`${conta}@bovair.com.br`); await p.locator('#senha').fill(SENHA); await p.getByRole('button', { name: /^Entrar/ }).click(); await p.waitForTimeout(4500); };

console.log('— Dona gera o link');
const ana = await nova();
await ana.goto(URL + '#/entrar'); await entrar(ana, 'e2e.ana');
await ana.goto(URL + `#/viagem/${VIAGEM}?aba=grupo`); await ana.waitForTimeout(3000);
// 28/12: o convite mora na sub-aba Pessoas do Grupo.
{ const pes = ana.getByRole('tab', { name: /^Pessoas/ }); await pes.first().waitFor({ timeout: 15000 }).catch(() => {}); if (await pes.count()) { await pes.first().click(); await ana.waitForTimeout(800); } }
await ana.getByRole('button', { name: 'Chamar por link' }).click(); await ana.waitForTimeout(2500);
const texto = await ana.evaluate(() => navigator.clipboard.readText());
const link = (texto.match(/https?:\S+/) ?? [''])[0];
confere('texto pronto para o WhatsApp com o link', /Bora planejar Paris/.test(texto) && /#\/convite\/\S{8,}/.test(link));

console.log('— Quem recebe, sem conta');
const novo = await nova();
await novo.goto(link); await novo.waitForTimeout(4000);
const previa = (await novo.locator('main').innerText()).replace(/\s+/g, ' ');
confere('prévia mostra quem chamou e o destino', /Ana chamou você/.test(previa) && /Paris/.test(previa));
confere('oferece criar conta e entrar', (await novo.getByRole('button', { name: 'Criar conta e entrar' }).count()) === 1);

console.log('— Entra com a conta e cai na viagem');
await novo.getByRole('button', { name: /Já tenho conta/ }).click(); await novo.waitForTimeout(1200);
await entrar(novo, 'e2e.tempo'); await novo.waitForTimeout(4000);
confere('depois de entrar, está na viagem', novo.url().includes(`/viagem/${VIAGEM}`));

console.log('— Sai da viagem');
await novo.goto(URL + `#/viagem/${VIAGEM}?aba=grupo`); await novo.waitForTimeout(3000);
await novo.getByRole('button', { name: 'Sair da viagem' }).click(); await novo.waitForTimeout(2500);
confere('saiu e voltou para Viagens', /#\/viagens$/.test(novo.url()));

console.log('— Link inválido');
await novo.goto(URL + '#/convite/naoexiste123'); await novo.waitForTimeout(3000);
confere('link inválido avisa que venceu', (await novo.getByText('Esse convite venceu.').count()) === 1);

await b.close();
console.log(falhas ? `\nFALHOU: ${falhas}` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
