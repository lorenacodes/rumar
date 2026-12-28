/** Início: coração dos favoritos no topo (menu com destinos e lugares) e fotos passando na próxima viagem. */
import { chromium } from 'playwright';
const URL = process.env.URL ?? 'http://localhost:8793/';
const SENHA = process.env.E2E_SENHA ?? (() => { throw new Error('Defina E2E_SENHA'); })();
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
const erros = []; const confere = (r, ok) => { console.log(`   ${ok ? '✓' : '✗'} ${r}`); if (!ok) erros.push(r); };
for (const largura of [390, 320]) {
  const p = await (await b.newContext({ viewport: { width: largura, height: 844 } })).newPage();
  p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(URL + '#/idade'); await p.locator('#nascimento').fill('15/03/1990'); await p.getByRole('button', { name: /Continuar/ }).click(); await p.waitForTimeout(1000);
  await p.goto(URL + '#/entrar'); await p.locator('#email').fill('e2e.ana@bovair.com.br'); await p.locator('#senha').fill(SENHA); await p.getByRole('button', { name: /^Entrar/ }).click(); await p.waitForTimeout(4000);
  await p.goto(URL + '#/inicio'); await p.waitForTimeout(6000);
  const coracao = p.getByRole('button', { name: /^Meus favoritos/ });
  confere(`${largura}px: coração no topo`, (await coracao.count()) === 1 && ((await coracao.boundingBox())?.y ?? 999) < 120);
  await coracao.click();
  // 28/12: o coração abre um painel com os destinos curtidos e o atalho dos lugares salvos.
  const painel = p.getByRole('dialog', { name: 'Meus favoritos' });
  await painel.waitFor({ timeout: 8000 }).catch(() => {});
  confere(`${largura}px: painel com destinos e lugares`, (await painel.getByText('Destinos que curti').count()) >= 1 && (await painel.getByRole('button', { name: /Lugares que quero ir/ }).count()) === 1);
  await painel.getByRole('button', { name: /Lugares que quero ir/ }).click(); await p.waitForTimeout(1500);
  confere(`${largura}px: abre os lugares salvos`, /#\/descobrir\?ver=salvos/.test(p.url()));
  await p.goto(URL + '#/inicio'); await p.waitForTimeout(6000);
  // 28/12 (fundadora): as próximas viagens saíram do perfil (ficam na aba Viagens), salvo a que está acontecendo agora.
  confere(`${largura}px: perfil sem "Suas próximas viagens"`, (await p.getByText(/^Suas? próximas? viage/).count()) === 0);
  await p.goto(URL + '#/viagens'); await p.waitForTimeout(5000);
  const n = await p.locator('.vg-alto img').count();
  confere(`${largura}px: a próxima viagem aparece com foto na aba Viagens (${n})`, n >= 1);
  await p.goto(URL + '#/inicio'); await p.waitForTimeout(3000);
  confere(`${largura}px: link antigo de favoritos saiu`, (await p.getByText('Mudar meus destinos favoritos').count()) === 0);
  confere(`${largura}px: sem rolagem para o lado`, (await p.evaluate(() => document.documentElement.scrollWidth)) <= largura);
}
console.log(erros.length ? `ERROS: ${erros.join(' | ')}` : 'Tudo certo.');
await b.close(); process.exit(erros.length ? 1 : 0);
