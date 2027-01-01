/**
 * "Quando dá para ir" (01/01/2027): no Início, uma cidade que a pessoa quer conhecer com a passagem real mais barata
 * dos próximos meses, saindo da cidade dela. Preço visto no Aviasales pela função "voos" (D-106); sem preço, nada.
 * Guardado no aparelho por 12 h (o preço da fonte muda devagar; evita pedido a cada abertura do Início).
 */
import { guardado } from './guardado';
import { hojeLocal } from './datas';
import { buscarMeses, type MesVoo, type Voo } from './voos';

export interface Candidata { destinoId: string; nome: string }
export interface Ideia extends Candidata { voo: Voo | null }

const sem = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Favoritas que ainda não têm viagem nem foram visitadas, na ordem em que a pessoa marcou. */
export function candidatas(
  favoritas: { nome: string; destino_id?: string | null }[],
  viagens: { destino: string; destino_id?: string | null }[],
  visitadas: { id: string }[],
): Candidata[] {
  const fora = new Set([...viagens.map((v) => v.destino_id).filter(Boolean), ...visitadas.map((c) => c.id)] as string[]);
  const nomesFora = new Set(viagens.map((v) => sem(v.destino)));
  const vistas = new Set<string>();
  return favoritas
    .filter((f): f is { nome: string; destino_id: string } => Boolean(f.destino_id))
    .filter((f) => !fora.has(f.destino_id) && !nomesFora.has(sem(f.nome)))
    .filter((f) => (vistas.has(f.destino_id) ? false : (vistas.add(f.destino_id), true)))
    .map((f) => ({ destinoId: f.destino_id, nome: f.nome }));
}

/** O ida e volta mais barato entre os meses (empate: o que sai antes). */
export function maisBarato(meses: MesVoo[] | null): Voo | null {
  const voos = (meses ?? []).map((m) => m.voo).filter((v): v is Voo => Boolean(v));
  return voos.sort((a, b) => a.preco - b.preco || a.ida.localeCompare(b.ida))[0] ?? null;
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
/** "em março" (ou "em março de 2028" quando não é o ano de hoje). */
export function emQueMes(iso: string, hoje = hojeLocal()): string {
  const nome = MESES[Number(iso.slice(5, 7)) - 1] ?? '';
  return iso.slice(0, 4) === hoje.slice(0, 4) ? `em ${nome}` : `em ${nome} de ${iso.slice(0, 4)}`;
}

/**
 * Das 3 primeiras candidatas (pedidas juntas), a de passagem vista mais barata; sem nenhuma, a primeira sem preço.
 * `coordenadas` vem de fora para o teste não depender do banco.
 */
export async function ideiaComPassagem(
  origem: string | null,
  lista: Candidata[],
  coordenadas: (id: string) => Promise<{ lat: number; lon: number } | null>,
): Promise<Ideia | null> {
  if (!lista.length) return null;
  if (!origem) return { ...lista[0]!, voo: null };
  const primeiras = lista.slice(0, 3);
  const voos = await Promise.all(primeiras.map(async (c) => {
    const onde = await coordenadas(c.destinoId).catch(() => null);
    if (!onde) return null;
    const meses = await guardado(`quando|${origem}|${c.destinoId}|${hojeLocal().slice(0, 7)}`, 12 * 3600_000,
      () => buscarMeses(origem, onde, hojeLocal(), 4, 1, 6).then((m) => m ?? [])).catch(() => [] as MesVoo[]);
    return maisBarato(meses);
  }));
  // A mais barata das consultadas ("dá para ir"); empate fica com a que a pessoa marcou antes.
  let k = -1;
  voos.forEach((v, i) => { if (v && (k < 0 || v.preco < voos[k]!.preco)) k = i; });
  return k >= 0 ? { ...primeiras[k]!, voo: voos[k]! } : { ...lista[0]!, voo: null };
}
