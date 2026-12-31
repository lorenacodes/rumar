import perfis from '../dados/perfilDestinos.json';

/**
 * "Cidades com a sua cara" (31/12, fundadora: "tem que fazer sentido, pesquise quem viaja para cada lugar").
 * Genérico por destino_id: tipo da cidade (curadoria em destinos.tipos), quem costuma ir (pesquisa com fonte,
 * dados/perfilDestinos.json), idade, ladeiras para quem pediu menos subida e orçamento. Nada de lista fixa.
 */
export type Viagem = 'praia' | 'historia' | 'natureza' | 'comida';
export type Companhia = 'sozinho' | 'casal' | 'amigos' | 'criancas' | 'idosos';
export type DestinoCurado = { id: string; nome: string; pais: string | null; tipos: string[] | null; peso: number | null };
type Perfil = { publico?: Partial<Record<'casal' | 'familia' | 'amigos' | 'sozinho' | 'criancas', number>>; idade?: [number, number]; relevo?: string; fonte: string; url: string };
export type Sugestao = { id: string; nome: string; motivo: string; fonte: string | null };

const PERFIS = perfis as unknown as Record<string, Perfil>;
const TIPOS: Record<Viagem, string[]> = { praia: ['praia'], historia: ['historica', 'cultural'], natureza: ['natureza', 'aventura', 'rural'], comida: ['gastronomia'] };
const NOME_TIPO: Record<Viagem, string> = { praia: 'Praia', historia: 'História', natureza: 'Natureza', comida: 'Comida' };
const PUBLICO: Record<Companhia, ('casal' | 'familia' | 'amigos' | 'sozinho' | 'criancas')[]> = {
  sozinho: ['sozinho'], casal: ['casal'], amigos: ['amigos'], criancas: ['criancas', 'familia'], idosos: ['familia'],
};
const FRASE: Record<string, string> = { casal: 'vão em casal', familia: 'vão em família', amigos: 'vão com amigos', sozinho: 'vão sozinhos', criancas: 'levam crianças' };

export function cidadesComSuaCara(
  lista: DestinoCurado[],
  r: { viagem?: Viagem[]; companhia?: Companhia; gasto?: string; escadas?: string },
  idade: number | null,
  temFoto: (nome: string) => boolean,
  quantas = 3,
): Sugestao[] {
  const viagens = r.viagem?.length ? r.viagem : (['praia', 'historia', 'natureza', 'comida'] as Viagem[]);
  const menosSubida = (r.escadas && r.escadas !== 'sem_problema') || r.companhia === 'idosos' || (idade != null && idade >= 60);
  const soBrasil = r.gasto === 'ate100' || r.gasto === 'ate250';
  const pontuadas = lista.flatMap((d) => {
    if (!temFoto(d.nome)) return [];
    if (soBrasil && d.pais && d.pais !== 'BR') return [];
    const p = PERFIS[d.id];
    if (menosSubida && p?.relevo === 'ladeiras') return [];
    const casam = viagens.filter((v) => TIPOS[v].some((t) => d.tipos?.includes(t)));
    if (!casam.length) return [];
    let nota = casam.length * 3 + (d.peso ?? 1) * 0.5;
    let motivo = casam.map((v) => NOME_TIPO[v]).slice(0, 2).join(' e ');
    let fonte: string | null = null;
    const chave = r.companhia ? PUBLICO[r.companhia].find((k) => p?.publico?.[k] != null) : undefined;
    if (chave && p?.publico?.[chave] != null) {
      const pct = p.publico[chave]!;
      nota += pct / 12;
      if (pct >= 25) { motivo = `${pct}% ${FRASE[chave]}`; fonte = p.fonte; }
    }
    if (idade != null && p?.idade && idade >= p.idade[0] - 3 && idade <= p.idade[1] + 3) {
      nota += 1;
      if (!fonte) { motivo = `Mais gente de ${p.idade[0]} a ${p.idade[1]} anos`; fonte = p.fonte; }
    }
    return [{ id: d.id, nome: d.nome, motivo, fonte, nota }];
  });
  pontuadas.sort((a, b) => b.nota - a.nota || a.nome.localeCompare(b.nome));
  // Uma de cada tipo escolhido primeiro, para não vir só praia quando a pessoa marcou praia e comida.
  const saida: typeof pontuadas = [];
  for (const v of viagens) {
    const c = pontuadas.find((x) => !saida.includes(x) && TIPOS[v].some((t) => lista.find((d) => d.id === x.id)?.tipos?.includes(t)));
    if (c && saida.length < quantas) saida.push(c);
  }
  for (const c of pontuadas) if (saida.length < quantas && !saida.includes(c)) saida.push(c);
  return saida.sort((a, b) => b.nota - a.nota).map(({ nota: _n, ...s }) => s);
}
