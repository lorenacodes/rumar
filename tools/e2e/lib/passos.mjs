// Nova viagem (28/12): na barra, 4 passos: 1 Para onde · 2 Orçamento · 3 Quando e passagem · 5 Sua viagem.
// O 4 (Hotel e dia a dia) abre só pelo resumo ("Anotar valores" e depois "Anotar hospedagem"). aria-valuenow traz o número interno.
export async function passo(p, n) {
  for (let i = 0; i < 12; i++) {
    const barra = p.locator('.nv-passos');
    await barra.waitFor({ timeout: 20000 });
    const atual = Number(await barra.getAttribute('aria-valuenow'));
    if (atual === n) return;
    if (n === 4 && atual === 5) {
      // 28/12: os valores ficam atrás de "Anotar valores (opcional)".
      const mais = p.getByRole('button', { name: 'Anotar valores (opcional)' });
      if (await mais.count()) { await mais.click(); await p.waitForTimeout(300); }
      await p.getByRole('button', { name: /^(Anotar|Alterar) hospedagem$/ }).last().click();
    }
    else if (atual < n) await p.getByRole('button', { name: /^(Continuar|Pular|Pronto)$/ }).click();
    else await p.locator('button.voltar').first().click();
    await p.waitForTimeout(400);
  }
  throw new Error(`não chegou ao passo ${n}`);
}
