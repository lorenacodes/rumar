import { useEffect, useSyncExternalStore } from 'react';

import { useSessao } from '../conta/servico';
import { destinoPorId, NOME_PAIS } from './lugares';
import { favoritar, meusFavoritos, type Favorito } from './social';

/**
 * "Quero conhecer" (destinos favoritos), 01/01/2027. Não é um segundo sistema: é a mesma tabela
 * favorite_destinations (lib/social.ts), com uma cópia só na memória para todos os corações da sessão
 * (cidade, cartões de passagem) mudarem juntos. Início, perfil e "Quando dá para ir" leem a tabela ao abrir.
 * - Reconhece o destino pelo destino_id ou, nas favoritas antigas (só nome), pelo nome + país.
 * - Toques seguidos: vale o último; grava um de cada vez (a chave primária user_id+chave também impede linha dupla).
 * - Falhou a gravação: volta o coração como estava.
 */
let lista: Favorito[] | null = null;
let carregando: Promise<void> | null = null;
const ouvintes = new Set<() => void>();
const avisar = () => { for (const o of ouvintes) o(); };

export function nomeDoPais(codigo: string | null | undefined): string {
  return NOME_PAIS[(codigo ?? '').toUpperCase()] ?? codigo ?? '';
}
export function chaveDoDestino(nome: string, codigoPais: string | null | undefined): string {
  return `${nome}|${nomeDoPais(codigoPais)}`;
}

function carregar(): Promise<void> {
  carregando ??= meusFavoritos().then((f) => { lista = f; avisar(); }, () => { lista = lista ?? []; }).finally(() => { carregando = null; });
  return carregando;
}
/** Outra tela mudou a tabela (ex.: tela de destinos): a cópia volta a ler do banco. */
export function recarregarQueroConhecer() { noBanco.clear(); void carregar(); }
export function esquecerQueroConhecer() { lista = null; noBanco.clear(); avisar(); }

type Alvo = { id: string; nome: string; regiao?: string | null; pais?: string | null };
function achar(d: Pick<Alvo, 'id' | 'nome' | 'pais'>): Favorito | undefined {
  const chave = d.pais ? chaveDoDestino(d.nome, d.pais) : null;
  return lista?.find((f) => f.destino_id === d.id || (chave !== null && f.chave === chave));
}

const noBanco = new Map<string, Favorito | null>(); // o que já está gravado, por destino
const gravando = new Set<string>();
export async function alternarQueroConhecer(alvo: Alvo): Promise<void> {
  if (lista === null) await carregar();
  const ja = achar(alvo);
  if (!noBanco.has(alvo.id)) noBanco.set(alvo.id, ja ?? null);
  if (ja) lista = (lista ?? []).filter((f) => f !== ja);
  else {
    // Cartão que só tem o id: busca região e país na base (vem do cache quase sempre).
    const d = alvo.pais !== undefined && alvo.regiao !== undefined ? alvo : await destinoPorId(alvo.id).then((x) => (x ? { ...alvo, regiao: x.regiao, pais: x.pais } : alvo), () => alvo);
    if (achar(alvo)) return; // outro toque já marcou enquanto buscava
    lista = [...(lista ?? []), { chave: chaveDoDestino(d.nome, d.pais), nome: d.nome, regiao: d.regiao ?? null, pais: nomeDoPais(d.pais), destino_id: d.id }];
  }
  avisar();
  // Toques seguidos: o coração muda na hora; a gravação segue o último estado, uma de cada vez (sem gravar duas vezes).
  if (gravando.has(alvo.id)) return;
  gravando.add(alvo.id);
  try {
    for (;;) {
      const quer = achar(alvo) ?? null;
      const tem = noBanco.get(alvo.id) ?? null;
      if (Boolean(quer) === Boolean(tem)) break;
      const ok = quer ? await favoritar(quer, true) : await favoritar(tem!, false);
      if (!ok) throw new Error('não gravou');
      noBanco.set(alvo.id, quer);
    }
  } catch {
    // Falhou: volta ao que está gravado.
    const tem = noBanco.get(alvo.id) ?? null;
    const sem = (lista ?? []).filter((f) => f !== achar(alvo));
    lista = tem ? [...sem, tem] : sem; avisar();
  } finally {
    gravando.delete(alvo.id);
  }
}

/** Para o coração: se o destino está no "Quero conhecer" desta conta (sem conta: sempre falso). */
export function useQueroConhecer(destino: Pick<Alvo, 'id' | 'nome' | 'pais'> | null): { marcado: boolean; comConta: boolean } {
  const sessao = useSessao();
  const versao = useSyncExternalStore((o) => { ouvintes.add(o); return () => ouvintes.delete(o); }, () => lista);
  useEffect(() => {
    if (sessao === null) esquecerQueroConhecer();
    else if (sessao && lista === null) void carregar();
  }, [sessao]);
  void versao;
  return { marcado: Boolean(sessao && destino && achar(destino)), comConta: Boolean(sessao) };
}
