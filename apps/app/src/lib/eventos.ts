import { supabase } from './supabase';

/** Grande evento no destino (D-130): lista curada com fonte. 'mes' = acontece no período, datas oficiais a confirmar. */
export interface EventoDestino { id: number; nome: string; inicio: string; fim: string; precisao: 'exata' | 'mes'; resumo: string; fonte_url: string }

/** Eventos que cruzam as datas da viagem (ida até a volta). */
export async function eventosNasDatas(destinoId: string, ida: string, volta: string): Promise<EventoDestino[]> {
  const { data, error } = await supabase.from('eventos_destino').select('id, nome, inicio, fim, precisao, resumo, fonte_url')
    .eq('destino_id', destinoId).lte('inicio', volta).gte('fim', ida).order('inicio');
  return error ? [] : ((data ?? []) as EventoDestino[]);
}

/** D-199: um lugar ligado a um grande evento da cidade (ensaio, museu, bloco...), com nota curta e fonte. */
export interface LugarDaFesta {
  papel: 'ensaio' | 'camarote' | 'bloco' | 'museu' | 'comer' | 'fugir'; nota: string; fonte_url: string | null;
  lugar: { id: string; nome: string; foto: string | null; preco_min_centavos: number | null; preco_moeda: string | null; gratuito: boolean | null };
}
export interface FestaDaCidade { evento: EventoDestino; lugares: LugarDaFesta[] }

/** Evento da cidade que ainda não acabou e começa em até `dias`, com os lugares dele (D-199). Só com conta. */
export async function festaDaCidade(destinoId: string, hoje: string, dias = 75): Promise<FestaDaCidade | null> {
  const limite = new Date(hoje + 'T12:00:00'); limite.setDate(limite.getDate() + dias);
  const { data: evs } = await supabase.from('eventos_destino').select('id, nome, inicio, fim, precisao, resumo, fonte_url')
    .eq('destino_id', destinoId).gte('fim', hoje).lte('inicio', limite.toISOString().slice(0, 10)).order('inicio');
  const ids = ((evs ?? []) as EventoDestino[]).map((e) => e.id);
  if (!ids.length) return null;
  const { data } = await supabase.from('evento_lugares')
    .select('evento_id, papel, nota, fonte_url, ordem, lugar:lugares!inner(id, nome, foto, preco_min_centavos, preco_moeda, gratuito, ativo)')
    .in('evento_id', ids).eq('lugar.ativo', true).order('ordem');
  const linhas = (data ?? []) as unknown as (LugarDaFesta & { evento_id: number })[];
  // O evento com lugares vem primeiro (ex.: Carnaval antes do Galo da Madrugada, que não tem lista própria).
  const evento = ((evs ?? []) as EventoDestino[]).find((e) => linhas.some((l) => l.evento_id === e.id));
  return evento ? { evento, lugares: linhas.filter((l) => l.evento_id === evento.id) } : null;
}
