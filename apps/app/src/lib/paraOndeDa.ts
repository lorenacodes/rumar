/**
 * Para onde dá (D-113): saindo da cidade da pessoa, para onde há passagem ida e volta nos próximos 4 meses
 * (preço visto no Aviasales, função "voos"), ligada aos nossos destinos (nome em português, fotos, roteiro).
 * Com o valor que ela tem, mostra o que cabe e quanto sobra para hotel e passeios. Nunca inventamos o resto.
 */
import { hojeLocal } from './datas';
import { guardado } from './guardado';
import { supabase } from './supabase';
import type { Voo } from './voos';

export interface DestinoVoo { destino: { id: string; nome: string; regiao: string | null; pais: string }; voo: Voo }

export interface ParaOndeDaResposta {
  lista: DestinoVoo[];
  /** Cidade com poucas passagens vistas: o aeroporto grande mais perto (até 450 km) e o que sai de lá. */
  alternativa: { iata: string; nome: string; km: number; lista: DestinoVoo[] } | null;
}

type Bruto = { lat: number; lon: number; voo: Voo };
type Perto = { i: number; id: string; nome: string; regiao: string | null; pais: string };

async function ligar(lista: Bruto[], extra: { lat: number; lon: number }[] = []): Promise<{ lista: DestinoVoo[]; extras: Perto[] }> {
  const pontos = [...lista, ...extra].map((d, i) => ({ i, lat: d.lat, lon: d.lon }));
  if (!pontos.length) return { lista: [], extras: [] };
  const { data: perto } = await supabase.rpc('destinos_perto', { pontos });
  const porI = new Map(((perto ?? []) as Perto[]).map((d) => [d.i, d]));
  const vistos = new Set<string>();
  const saida: DestinoVoo[] = [];
  lista.forEach((d, i) => { // já vem do mais barato: o primeiro de cada destino fica
    const destino = porI.get(i);
    if (!destino || vistos.has(destino.id)) return;
    vistos.add(destino.id);
    saida.push({ destino: { id: destino.id, nome: destino.nome, regiao: destino.regiao, pais: destino.pais }, voo: d.voo });
  });
  return { lista: saida, extras: extra.map((_, k) => porI.get(lista.length + k)!).filter(Boolean) };
}

// Uma busca por origem na sessão (Descobrir e a ficha do lugar usam a mesma).
const memoria = new Map<string, Promise<ParaOndeDaResposta | null>>();
export function buscarParaOndeDa(origem: string, noites: number, pessoas: number): Promise<ParaOndeDaResposta | null> {
  const k = `${origem}|${noites}|${pessoas}|${hojeLocal()}`;
  if (!memoria.has(k)) memoria.set(k, comCopia(k, () => buscarSemMemoria(origem, noites, pessoas)).then((r) => { if (!r) memoria.delete(k); return r; }));
  return memoria.get(k)!;
}

/**
 * 01/01/2027, desempenho: a resposta do dia fica no aparelho. A próxima abertura mostra na hora a lista já vista hoje
 * (os preços já são "o menor visto" nos últimos dias, não ao vivo) e busca a nova por trás, para a abertura seguinte.
 * Lista vazia ou erro não ficam guardados.
 */
async function comCopia(k: string, buscar: () => Promise<ParaOndeDaResposta | null>): Promise<ParaOndeDaResposta | null> {
  let semVoo: ParaOndeDaResposta | null = null;
  const r = await guardado(`paraondeda|${k}`, 3 * 3600e3, async () => {
    const x = await buscar();
    if (x && !x.lista.length) { semVoo = x; return null; }
    return x;
  });
  return r ?? semVoo;
}
async function buscarSemMemoria(origem: string, noites: number, pessoas: number): Promise<ParaOndeDaResposta | null> {
  const { data, error } = await supabase.functions.invoke('voos', { body: { origem, lat: 0, lon: 0, ida: hojeLocal(), noites, pessoas, destinos: true } });
  if (error || !data || !Array.isArray(data.destinos)) return null;
  const alt = data.alternativa as { cidade: string; lat: number; lon: number; km: number; destinos: Bruto[] } | null;
  const [principal, outra] = await Promise.all([
    ligar(data.destinos as Bruto[]),
    alt ? ligar(alt.destinos, [{ lat: alt.lat, lon: alt.lon }]) : Promise.resolve(null),
  ]);
  return {
    lista: principal.lista,
    alternativa: alt && outra && outra.extras[0] ? { iata: alt.cidade, nome: outra.extras[0].nome, km: alt.km, lista: outra.lista } : null,
  };
}

/**
 * 01/01/2027 (integração): endereço da cidade levando a passagem que a pessoa viu (ida e noites). A cidade passa isso
 * ao "Planejar", e a viagem já nasce com a data dessa passagem (a pessoa pode mudar no resumo). Preço não vai junto:
 * é "o menor visto", e o preço da data é buscado de novo no planejamento.
 */
export function rotaCidadeComVoo(destinoId: string, voo: Pick<Voo, 'ida' | 'volta'>): string {
  const noites = Math.round((Date.parse(voo.volta) - Date.parse(voo.ida)) / 86_400_000);
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(voo.ida) && noites >= 1 && noites <= 60;
  return ok ? `/cidade/${destinoId}?ida=${voo.ida}&noites=${noites}` : `/cidade/${destinoId}`;
}

export interface Cabe extends DestinoVoo { passagem: number; sobra: number; noites: number; sobraPorDia: number }

/** O que cabe no valor (centavos): passagem de todos ≤ valor. Sobra = o que fica para hotel e passeios. */
export function cabeNoBolso(lista: DestinoVoo[], e: { valor: number; pessoas: number }): Cabe[] {
  return lista
    .map((d) => {
      const passagem = d.voo.preco * e.pessoas;
      // 26/12: divide pelas noites do voo, a mesma medida que a pessoa escolhe e que o cartão mostra.
      const noites = Math.max(1, Math.round((Date.parse(d.voo.volta) - Date.parse(d.voo.ida)) / 86_400_000));
      const sobra = e.valor - passagem;
      return { ...d, passagem, sobra, noites, sobraPorDia: Math.floor(sobra / noites / 100) * 100 };
    })
    .filter((d) => d.sobra >= 0)
    .sort((a, b) => a.passagem - b.passagem);
}

/** Quais destinos têm foto de lugar (para o cartão grande com foto; os outros ficam compactos). Uma consulta só. */
export async function comFoto(ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const { data } = await supabase.from('lugares').select('destino_id').in('destino_id', ids).eq('ativo', true).not('foto', 'is', null)
    .in('categoria', ['praias', 'atracoes', 'historico', 'museus', 'parques', 'cultura', 'mercados']).limit(2000);
  return new Set(((data ?? []) as { destino_id: string }[]).map((d) => d.destino_id));
}
