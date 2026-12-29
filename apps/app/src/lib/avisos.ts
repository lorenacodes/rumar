import { useEffect, useState } from 'react';

import { useSessao } from '../conta/servico';
import { listarViagens } from './viagens';
import { minhasAmizades } from './social';
import { meuUsuario } from './usuario';
import { hojeISO } from '../telas/viagens/jornada';
import { reacoesNasMinhasFotos } from './fotoSocial';
import { climaDaViagem, resumoDoClima } from './clima';
import { levarPeloClima } from './mala';
import { destinoPorId } from './lugares';

/* 29/12: a lógica dos avisos saiu da tela (telas/avisos/Avisos.tsx) para a barra de abas não importar a tela inteira
   (antes uma importava a outra, em ciclo). */

/**
 * Avisos (28/12, organização): a terceira aba do menu. Junta o que espera resposta de quem tem conta
 * (convites, pedidos de amizade), a viagem que está chegando e o "como foi" depois da volta.
 * Só dado real da conta; lido/não lido fica neste aparelho.
 */
export interface Aviso { id: string; titulo: string; texto: string; ir: string; tipo: 'convite' | 'amigo' | 'viagem' | 'volta' | 'conta' | 'curtida' | 'comentario' | 'clima' }

const CHAVE = 'voala.avisos.lidos';
export const lidos = (): Set<string> => { try { return new Set(JSON.parse(localStorage.getItem(CHAVE) ?? '[]') as string[]); } catch { return new Set(); } };
export const guardarLidos = (s: Set<string>) => { try { localStorage.setItem(CHAVE, JSON.stringify([...s].slice(-200))); } catch { /* sem armazenamento */ } };

let cache: { em: number; p: Promise<Aviso[]> } | null = null;
export function carregarAvisos(forcar = false): Promise<Aviso[]> {
  if (!forcar && cache && Date.now() - cache.em < 60_000) return cache.p;
  const p = (async () => {
    const [v, amizades, usuario, reacoes] = await Promise.all([listarViagens(), minhasAmizades().catch(() => []), meuUsuario().catch(() => null), reacoesNasMinhasFotos().catch(() => [])]);
    const hoje = hojeISO();
    const fim = (x: { data_ida: string; noites: number }) => new Date(Date.parse(`${x.data_ida}T12:00:00Z`) + x.noites * 86_400_000).toISOString().slice(0, 10);
    const dias = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
    const out: Aviso[] = [];
    for (const c of v.minhas.filter((x) => x.status === 'convidado')) out.push({ id: `convite-${c.id}`, tipo: 'convite', titulo: `Convite: ${c.destino}`, texto: 'Te chamaram para essa viagem.', ir: `/viagem/${c.id}` });
    // 28/12 (fundadora): um por pedido, com o nome de quem pediu.
    for (const a of amizades.filter((x) => x.status === 'pendente' && !x.enviadaPorMim).slice(0, 10)) {
      out.push({ id: `amigo-${a.outro.user_id}`, tipo: 'amigo', titulo: `${a.outro.display_name.split(' ')[0]} quer ser seu amigo`, texto: a.outro.username ? `@${a.outro.username} · toque para responder` : 'Toque para responder.', ir: '/perfil/amigos' });
    }
    // Curtidas e comentários nas minhas fotos (últimos 30 dias). O id muda quando chega algo novo.
    for (const r of reacoes) {
      const onde = r.lugar ? ` em ${r.lugar.split(',')[0]}` : '';
      const quem = r.ultimo_nome?.split(' ')[0] ?? 'Alguém';
      const ir = r.place_id ? `/lugar/${r.place_id}` : r.trip_id ? `/viagem/${r.trip_id}?aba=roteiro` : '/pessoa/eu';
      if (r.comentarios) out.push({ id: `com-${r.foto_id}-${r.comentarios}`, tipo: 'comentario', titulo: r.comentarios === 1 ? `${quem} comentou sua foto${onde}` : `${r.comentarios} comentários na sua foto${onde}`, texto: 'Veja e responda.', ir: '/pessoa/eu' });
      if (r.curtidas) out.push({ id: `curt-${r.foto_id}-${r.curtidas}`, tipo: 'curtida', titulo: r.curtidas === 1 ? `${quem} curtiu sua foto${onde}` : `${quem} e mais ${r.curtidas - 1} curtiram sua foto${onde}`, texto: r.curtidas >= 5 ? 'Sua foto está fazendo sucesso.' : 'Poste mais fotos dos lugares.', ir });
    }
    const ativas = v.minhas.filter((x) => x.status === 'ativo');
    const proxima = ativas.filter((x) => fim(x) >= hoje).sort((a, b) => a.data_ida.localeCompare(b.data_ida))[0];
    if (proxima) {
      const n = dias(hoje, proxima.data_ida);
      out.push(n <= 0
        ? { id: `hoje-${proxima.id}-${hoje}`, tipo: 'viagem', titulo: `Hoje em ${proxima.destino}`, texto: 'Veja o roteiro do dia.', ir: `/viagem/${proxima.id}?aba=roteiro` }
        : { id: `prox-${proxima.id}-${n <= 7 ? 'semana' : n <= 30 ? 'mes' : 'longe'}`, tipo: 'viagem', titulo: n === 1 ? `Amanhã: ${proxima.destino}` : `Faltam ${n} dias para ${proxima.destino}`, texto: n <= 7 ? 'Confira o que falta preparar.' : 'Que tal montar o roteiro?', ir: `/viagem/${proxima.id}${n <= 7 ? '?aba=etapas' : ''}` });
      // Clima da viagem e o que levar na mala, quando a previsão já existe (até 14 dias antes).
      if (n <= 14 && proxima.destino_id) {
        const d = await destinoPorId(proxima.destino_id).catch(() => null);
        const c = d ? await climaDaViagem(d.lat, d.lon, proxima.data_ida, proxima.noites).catch(() => null) : null;
        if (c?.dias.length) {
          const { faixa, chuva } = resumoDoClima(c);
          const levar = levarPeloClima(c, proxima.noites, false).slice(0, 3);
          out.push({ id: `clima-${proxima.id}-${faixa}-${chuva}`, tipo: 'clima', titulo: `Em ${proxima.destino.split(',')[0]}: ${faixa.replace('.', '')}, ${chuva.replace('.', '').toLowerCase()}`, texto: levar.length ? `Leve na mala: ${levar.join(', ')}.` : 'Veja a lista da mala.', ir: `/viagem/${proxima.id}?aba=etapas` });
        }
      }
    }
    const voltou = ativas.filter((x) => fim(x) < hoje && dias(fim(x), hoje) <= 14).sort((a, b) => fim(b).localeCompare(fim(a)))[0];
    if (voltou) out.push({ id: `volta-${voltou.id}`, tipo: 'volta', titulo: `Como foi ${voltou.destino}?`, texto: 'Avalie os lugares e poste suas fotos.', ir: `/viagem/${voltou.id}?aba=roteiro` });
    if (usuario && !usuario.username) out.push({ id: 'conta-usuario', tipo: 'conta', titulo: 'Escolha seu @', texto: 'Seus amigos te acham por ele.', ir: '/perfil/usuario' });
    return out;
  })().catch(() => []);
  cache = { em: Date.now(), p };
  return p;
}

/** Quantos avisos não lidos (bolinha na aba). */
export function useNaoLidos(): number {
  const sessao = useSessao();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!sessao) return;
    let vivo = true;
    const contar = () => void carregarAvisos().then((a) => { const l = lidos(); if (vivo) setN(a.filter((x) => !l.has(x.id)).length); });
    contar();
    window.addEventListener('voala-avisos', contar);
    return () => { vivo = false; window.removeEventListener('voala-avisos', contar); };
  }, [sessao]);
  return n;
}
