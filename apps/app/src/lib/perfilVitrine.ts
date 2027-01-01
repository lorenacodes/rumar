/** Perfil como vitrine: bio, o que a pessoa gosta numa viagem e números (só o que quem vê pode ver). */
import { supabase } from './supabase';
import { eu } from './viagens';

export const GOSTOS_VIAGEM = {
  praia: 'Praia', natureza: 'Natureza', trilhas: 'Trilhas', cultura: 'Cultura', historia: 'História', comida: 'Comer bem',
  noite: 'Vida noturna', compras: 'Compras', festas: 'Festas', aventura: 'Aventura', descanso: 'Descansar', fotos: 'Fotografar',
  arquitetura: 'Arquitetura', musica: 'Música ao vivo', economizar: 'Viajar barato', conforto: 'Conforto',
} as const;
export type GostoViagem = keyof typeof GOSTOS_VIAGEM;
export const MAX_GOSTOS = 6;
export const MAX_BIO = 160;

export interface Vitrine {
  user_id: string; display_name: string; username: string | null; origin_city: string | null;
  bio: string | null; gostos_viagem: GostoViagem[]; amigos: boolean; eu: boolean;
  viagens: number; cidades: number; fotos: number;
}

/**
 * 01/01/2027: falha do banco (ex.: consulta cancelada por demora) vira erro, não "perfil não encontrado".
 * Antes, com o banco lento, o meu próprio perfil (a primeira tela de quem tem conta) dizia "Perfil não encontrado."
 */
export async function perfilVitrine(id: string): Promise<Vitrine | null> {
  const { data, error } = await supabase.rpc('perfil_vitrine', { alvo: id });
  if (error) throw error;
  const r = (data as Vitrine[] | null)?.[0];
  const v = r ? { ...r, viagens: Number(r.viagens), cidades: Number(r.cidades), fotos: Number(r.fotos), gostos_viagem: (r.gostos_viagem ?? []).filter((g) => g in GOSTOS_VIAGEM) } : null;
  if (v?.eu) guardarMinhaVitrine(v);
  return v;
}

// O meu perfil fica no aparelho: a próxima abertura desenha na hora com o que já se sabia e troca pelo
// atual quando ele chega (uns 0,5 a 1 s). Só o da própria pessoa, e sai ao sair da conta.
const CHAVE_MINHA = 'voalar.minhaVitrine';
function guardarMinhaVitrine(v: Vitrine) {
  try { localStorage.setItem(CHAVE_MINHA, JSON.stringify(v)); } catch { /* sem espaço: segue sem cópia */ }
}
export function minhaVitrineGuardada(uid: string): Vitrine | null {
  try { const v = JSON.parse(localStorage.getItem(CHAVE_MINHA) ?? 'null') as Vitrine | null; return v && v.user_id === uid ? v : null; } catch { return null; }
}
export function esquecerMinhaVitrine() {
  try { localStorage.removeItem(CHAVE_MINHA); } catch { /* nada */ }
}

/** Limpa a bio: sem quebras repetidas, sem espaços nas pontas, no máximo 160 letras. */
export function limparBio(t: string): string {
  return t.replace(/\r/g, '').replace(/[ \t]*\n[ \t]*/g, '\n').replace(/\n{2,}/g, '\n').replace(/[ \t]{2,}/g, ' ').trim().slice(0, MAX_BIO);
}

export async function salvarVitrine(bio: string, gostos: GostoViagem[]): Promise<boolean> {
  const uid = await eu(); if (!uid) return false;
  const limpa = limparBio(bio);
  const { error } = await supabase.from('profiles')
    .update({ bio: limpa || null, gostos_viagem: [...new Set(gostos)].filter((g) => g in GOSTOS_VIAGEM).slice(0, MAX_GOSTOS) })
    .eq('user_id', uid);
  return !error;
}
