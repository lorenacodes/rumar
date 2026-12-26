import { supabase } from './supabase';

/** Passagem bem abaixo do comum para uma viagem da pessoa (D-129). Preço por pessoa, ida e volta, em centavos. */
export interface AvisoPassagem {
  id: number; trip_id: string; destino: string; destino_id: string | null;
  preco_centavos: number; comum_centavos: number; amostras: number;
  ida: string; volta: string; companhia: string | null; link: string; criado_em: string;
}

export async function meusAvisosPassagem(): Promise<AvisoPassagem[]> {
  const { data, error } = await supabase.rpc('meus_avisos_passagem');
  return error ? [] : ((data ?? []) as AvisoPassagem[]);
}

/** "Já comprei" (ou não quero mais): para de avisar desta viagem. */
export async function desligarAlertaPassagem(tripId: string): Promise<boolean> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) return false;
  const { error } = await supabase.from('alerta_passagem_desligado').upsert({ trip_id: tripId, user_id: data.user.id }, { ignoreDuplicates: true });
  return !error;
}
