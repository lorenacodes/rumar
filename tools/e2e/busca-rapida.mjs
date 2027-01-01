/**
 * Busca do app rápida e certa para quem não tem conta (D-191, 01/01/2027).
 * A busca_geral passava do limite de 3 s do anônimo (o RLS impedia o índice e o banco lia 153 mil lugares) e o app
 * dizia "Nada com esse nome ainda". Confere: cada busca responde 200 (o banco devolve 500 ao passar de 3 s) e a
 * requisição inteira, com a rede, fica em até 2,5 s; acha a cidade certa, tolera erro de digitação e nunca devolve
 * lugar inativo.
 */
import { readFileSync } from 'node:fs';
const cfg = readFileSync(new URL('../../apps/app/src/config.ts', import.meta.url), 'utf8');
const SB = /https:\/\/[a-z0-9]+\.supabase\.co/.exec(cfg)[0];
const K = /sb_publishable_[A-Za-z0-9_-]+/.exec(cfg)[0];
const erros = []; const confere = (r, ok) => { console.log(`   ${ok ? '✓' : '✗'} ${r}`); if (!ok) erros.push(r); };
const buscar = async (termo) => {
  const t0 = Date.now();
  const r = await fetch(`${SB}/rest/v1/rpc/busca_geral`, { method: 'POST', headers: { apikey: K, Authorization: `Bearer ${K}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ termo, limite: 8 }) });
  const total = Date.now() - t0;
  return { status: r.status, lista: r.ok ? await r.json() : [], total };
};
await buscar('x'); // abre a conexão antes de medir
for (const [termo, cidade] of [['Gramado', 'Gramado'], ['Florianópolis', 'Florianópolis'], ['Florianopolis', 'Florianópolis'], ['gramdo', 'Gramado'], ['São Luís', 'São Luís'], ['Ouro Preto', 'Ouro Preto']]) {
  const r = await buscar(termo);
  confere(`"${termo}": responde (${r.status}) em ${r.total} ms`, r.status === 200 && r.total <= 2500);
  confere(`"${termo}": acha a cidade ${cidade}`, r.lista.some((x) => x.tipo === 'cidade' && x.nome === cidade));
}
for (const termo of ['museu', 'praia', 'Pelourinho']) {
  const r = await buscar(termo);
  confere(`"${termo}": acha lugares`, r.status === 200 && r.lista.some((x) => x.tipo === 'lugar'));
}
// Nenhum lugar inativo: confere os ids devolvidos contra a leitura pública (que só vê ativos).
const ids = [...new Set((await Promise.all(['museu', 'praia', 'igreja', 'mercado'].map(buscar))).flatMap((r) => r.lista.filter((x) => x.tipo === 'lugar').map((x) => x.id)))];
const vis = await fetch(`${SB}/rest/v1/lugares?select=id&id=in.(${ids.map((i) => `"${i}"`).join(',')})`, { headers: { apikey: K, Authorization: `Bearer ${K}` } }).then((r) => r.json());
confere(`os ${ids.length} lugares achados são todos visíveis ao público (ativos)`, ids.length > 0 && vis.length === ids.length);
console.log(erros.length ? `\nERROS: ${erros.join('; ')}` : '\nTudo certo.');
process.exit(erros.length ? 1 : 0);
