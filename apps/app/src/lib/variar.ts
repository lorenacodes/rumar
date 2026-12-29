/**
 * Variedade no mural (29/12, fundadora: cinco fontes seguidas cansam). Reordena sem tirar nada: o mesmo tipo de
 * lugar (primeira palavra do nome ou tipo do OSM: "Fonte", "Igreja", "Praça") não se repete dentro de `janela`
 * cartões, e a mesma categoria não aparece mais de 2 vezes seguidas, se houver outra opção. Vale para qualquer cidade.
 */
const VAZIAS = new Set(['de', 'da', 'do', 'das', 'dos', 'a', 'o', 'e', 'the']);
export function tipoDoNome(nome: string, tipo?: string | null): string {
  const p = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter((x) => x && !VAZIAS.has(x))[0] ?? '';
  return tipo ? `${tipo}|${p}` : p;
}

export function variar<T>(novos: T[], antes: T[], chaves: (t: T) => { tipo: string; categoria: string | null }, janela = 4): T[] {
  const resto = [...novos];
  const saida: T[] = [];
  const recente = antes.slice(-janela).map(chaves);
  while (resto.length) {
    const ult = recente.slice(-janela);
    const tipos = new Set(ult.flatMap((k) => k.tipo.split('|')).filter(Boolean));
    const cat2 = ult.length >= 2 && ult.at(-1)!.categoria && ult.at(-1)!.categoria === ult.at(-2)!.categoria ? ult.at(-1)!.categoria : null;
    const ok = (t: T) => { const k = chaves(t); return !k.tipo.split('|').some((x) => x && tipos.has(x)) && (!cat2 || k.categoria !== cat2); };
    // Olha só os próximos 12 para não puxar lá do fim o que tem pouca afinidade.
    let i = resto.slice(0, 12).findIndex(ok);
    if (i < 0) i = resto.slice(0, 12).findIndex((t) => !chaves(t).tipo.split('|').some((x) => x && tipos.has(x)));
    if (i < 0) i = 0;
    const [t] = resto.splice(i, 1);
    saida.push(t!);
    recente.push(chaves(t!));
  }
  return saida;
}
