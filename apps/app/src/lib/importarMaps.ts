import { supabase } from './supabase';
import { nomeDoLink, pontoDoLink } from './endereco';

/**
 * 28/12 (como no Roameo): trazer lugares do Google Maps colando os links que a pessoa compartilhou.
 * Lemos só o próprio link (nome e ponto); nada da página do Google. O lugar precisa existir na nossa base.
 */
const LINK = /https:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|(?:www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+)[^\s"'<>]*/gi;

/** Links do Google Maps num texto colado (um por linha, ou dentro do texto do compartilhar). Sem repetir. */
export function separarLinks(texto: string): string[] {
  return [...new Set((texto.match(LINK) ?? []).map((l) => l.replace(/[).,;]+$/, '')))].slice(0, 30);
}

const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

/** Quanto dois nomes se parecem (0 a 1): palavras em comum. */
export function parecidos(a: string, b: string): number {
  const pa = new Set(norm(a).split(' ').filter((w) => w.length > 2));
  const pb = new Set(norm(b).split(' ').filter((w) => w.length > 2));
  if (!pa.size || !pb.size) return norm(a) === norm(b) ? 1 : 0;
  let c = 0;
  for (const w of pa) if (pb.has(w)) c++;
  return c / Math.min(pa.size, pb.size);
}

export type Achado = { link: string; nome: string | null; lugar: { id: string; nome: string; destino_id: string } | null };

export async function lerLinkDoMaps(link: string): Promise<Achado> {
  let url = link;
  let nome = nomeDoLink(link);
  let ponto = pontoDoLink(link);
  if (!ponto) {
    const { data } = await supabase.functions.invoke('abrir-link-mapa', { body: { link } }).catch(() => ({ data: null }));
    const r = (data ?? {}) as { url?: string | null; nome?: string };
    if (r.url) { url = r.url; ponto = pontoDoLink(r.url); nome = nomeDoLink(r.url) ?? nome; }
    if (r.nome) nome = r.nome;
  }
  type L = { id: string; nome: string; destino_id: string; lat: number; lon: number; fama: number | null };
  let candidatos: L[] = [];
  if (ponto) {
    const d = 0.003; // ~300 m
    const { data } = await supabase.from('lugares').select('id, nome, destino_id, lat, lon, fama').eq('ativo', true)
      .gte('lat', ponto.lat - d).lte('lat', ponto.lat + d).gte('lon', ponto.lon - d).lte('lon', ponto.lon + d).limit(200);
    candidatos = (data ?? []) as L[];
  }
  if (!candidatos.length && nome && nome.length >= 4) {
    const { data } = await supabase.from('lugares').select('id, nome, destino_id, lat, lon, fama').eq('ativo', true).ilike('nome', `%${nome.replace(/[%_]/g, '')}%`).limit(10);
    candidatos = (data ?? []) as L[];
  }
  const p = ponto;
  const melhor = candidatos
    .map((l) => ({ l, s: (nome ? parecidos(nome, l.nome) : 0) * 2 - (p ? Math.hypot(l.lat - p.lat, l.lon - p.lon) * 300 : 0) + Math.log2(2 + (l.fama ?? 0)) * 0.05 }))
    .filter((x) => !nome || parecidos(nome, x.l.nome) >= 0.5)
    .sort((a, b) => b.s - a.s)[0]?.l;
  return { link: url, nome, lugar: melhor ? { id: melhor.id, nome: melhor.nome, destino_id: melhor.destino_id } : null };
}
