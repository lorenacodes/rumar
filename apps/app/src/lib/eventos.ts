import { supabase } from './supabase';

/** Grande evento no destino (D-130): lista curada com fonte. 'mes' = acontece no período, datas oficiais a confirmar. */
export interface EventoDestino { id: number; nome: string; inicio: string; fim: string; precisao: 'exata' | 'mes'; resumo: string; fonte_url: string }

/** Eventos que cruzam as datas da viagem (ida até a volta). */
export async function eventosNasDatas(destinoId: string, ida: string, volta: string): Promise<EventoDestino[]> {
  const { data, error } = await supabase.from('eventos_destino').select('id, nome, inicio, fim, precisao, resumo, fonte_url')
    .eq('destino_id', destinoId).lte('inicio', volta).gte('fim', ida).order('inicio');
  return error ? [] : ((data ?? []) as EventoDestino[]);
}
