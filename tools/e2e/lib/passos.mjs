// Nova viagem em 5 passos (D-121): leva a tela até o passo pedido.
// 1 Para onde · 2 Seu dinheiro · 3 Quando e passagem · 4 Hotel e dia a dia · 5 Sua viagem
export async function passo(p, n) {
  for (let i = 0; i < 10; i++) {
    const barra = p.locator('.nv-passos');
    await barra.waitFor({ timeout: 20000 });
    const atual = Number(await barra.getAttribute('aria-valuenow'));
    if (atual === n) return;
    if (atual < n) await p.getByRole('button', { name: /^(Continuar|Pular)$/ }).click();
    else await p.locator('button.voltar').first().click();
    await p.waitForTimeout(400);
  }
  throw new Error(`não chegou ao passo ${n}`);
}
