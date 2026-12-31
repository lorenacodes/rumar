/**
 * Conferência de idade (tela 1.1 e cadastro). Até 30/12 a data ficava só no aparelho; desde 31/12 (D-184,
 * pedido da fundadora) a data exata vai para profiles.birth_date (só o dono lê) para adaptar o app à idade.
 */

/** Aplica a máscara "dd / mm / aaaa" enquanto a pessoa digita. */
export function mascararData(texto: string): string {
  const d = texto.replace(/\D/g, '').slice(0, 8);
  const partes = [d.slice(0, 2), d.slice(2, 4), d.slice(4, 8)].filter(Boolean);
  return partes.join(' / ');
}

/** Converte "dd / mm / aaaa" em data válida, ou `null`. */
export function lerData(texto: string): { dia: number; mes: number; ano: number } | null {
  const d = texto.replace(/\D/g, '');
  if (d.length !== 8) return null;
  const dia = Number(d.slice(0, 2));
  const mes = Number(d.slice(2, 4));
  const ano = Number(d.slice(4, 8));
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  if (data.getUTCFullYear() !== ano || data.getUTCMonth() !== mes - 1 || data.getUTCDate() !== dia) return null;
  return { dia, mes, ano };
}

type Data = { dia: number; mes: number; ano: number };

/** Idade completa em `hoje`. */
export function idadeEm(nascimento: Data, hoje: Date): number {
  const mes = hoje.getMonth() + 1;
  const dia = hoje.getDate();
  let idade = hoje.getFullYear() - nascimento.ano;
  if (mes < nascimento.mes || (mes === nascimento.mes && dia < nascimento.dia)) idade -= 1;
  return idade;
}

/** Tem 18 anos ou mais em `hoje`? */
export function maiorDe18(nascimento: Data, hoje: Date): boolean {
  return idadeEm(nascimento, hoje) >= 18;
}

/** Data para o banco: "aaaa-mm-dd". */
export function paraIso(n: Data): string {
  return `${n.ano}-${String(n.mes).padStart(2, '0')}-${String(n.dia).padStart(2, '0')}`;
}

/** "aaaa-mm-dd" do banco para a data, ou null. */
export function deIso(iso: string | null | undefined): Data | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  return m ? { ano: Number(m[1]), mes: Number(m[2]), dia: Number(m[3]) } : null;
}

/** Data plausível de nascimento (não no futuro, não antes de 1900). */
export function dataPlausivel(n: Data, hoje: Date): boolean {
  return n.ano >= 1900 && idadeEm(n, hoje) >= 0 && idadeEm(n, hoje) <= 120;
}
