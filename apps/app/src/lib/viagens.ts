/**
 * Viagens no banco (Supabase): criar, carregar, editar o roteiro, hospedagem, gastos,
 * participantes e histórico. As regras de acesso (RLS) garantem que só participantes veem
 * e só dono/editores alteram; aqui o app só chama.
 */
import { nivelDoOrcamento, type Nivel, type NivelDoOrcamento } from './nivel';
import { hojeLocal } from './datas';
import { regrasDaDieta } from './comida';
import { supabase } from './supabase';
import { comMini } from './miniatura';
import { pontoDoLink } from './endereco';
import { lugarPorId, LUGARES, DESTINO_CURADORIA } from './catalogo';
import { candidatosRoteiro, lugaresPorIds, reporLugares, type LugarBase } from './lugares';
import { apagarOffline, copiasOffline, guardarOffline, lerOffline, semRede } from './offline';
import { mesclar, type Pessoa } from './grupo';
import { planejar, REGRAS_ROTEIRO, type Preferencias } from './planejador';
import { guardarPendente } from './pendentes';
import type { Diagnostico } from './linhaDoTempo';
import { emVoo } from './emVoo';

export type Companhia = 'sozinho' | 'casal' | 'familia' | 'amigos' | 'trabalho';
export const NOME_COMPANHIA: Record<Companhia, string> = { sozinho: 'Sozinho', casal: 'Casal', familia: 'Família', amigos: 'Amigos', trabalho: 'Trabalho' };

/** 28/12 (como no Roameo): com quem vai ajusta o jeito de viajar só nesta viagem. */
export function pelaCompanhia(p: Preferencias, c: Companhia | null | undefined): Preferencias {
  const com = (gs: Preferencias['gostos']) => [...new Set([...p.gostos, ...gs])];
  if (c === 'familia') return { ...p, gostos: com(['parques']).filter((g) => g !== 'noite'), evitar: [...new Set([...p.evitar, 'festas' as const])], ritmo: p.ritmo === 'intense' ? 'balanced' : p.ritmo };
  if (c === 'casal') return { ...p, gostos: com(['comer', 'fotos']) };
  if (c === 'amigos') return { ...p, gostos: com(['noite', 'comer']), periodo: 'ambos' };
  if (c === 'trabalho') return { ...p, networking: true, ritmo: 'calm' };
  if (c === 'sozinho') return { ...p, gostos: com(['gente']) };
  return p;
}

export interface Viagem {
  id: string;
  user_id: string;
  destino: string;
  data_ida: string;
  noites: number;
  viajantes: number;
  orcamento_centavos: number | null;
  visibilidade: 'privada' | 'amigos' | 'publica';
  data_definida?: boolean;
  moeda_destino?: string | null;
  guardado_centavos?: number;
  capacidade_mensal_centavos?: number | null;
  reserva_pct?: number;
  diagnostico?: Diagnostico;
  encerrada_em?: string | null;
  avaliacao?: number | null;
  comentario?: string | null;
  moeda_planejamento?: string;
  destino_id?: string | null;
  /** Por que viajou (D-070) e o evento, se foi para um. */
  motivo?: 'passeio' | 'evento' | 'trabalho' | 'familia' | 'estudo' | 'outro' | null;
  evento?: string | null;
  /** Nível escolhido na viagem; nulo = deduzido do orçamento (lib/nivel). */
  nivel?: Nivel | null;
  /** Regras com que o roteiro foi montado e lugares que a pessoa tirou (não voltam). */
  regras_roteiro?: string | null;
  roteiro_tirados?: string[];
  hora_chegada?: string | null;
  hora_saida?: string | null;
  /** 28/12: com quem vai (muda o roteiro: família sem festa, amigos com noite, casal com mesa boa). */
  companhia?: Companhia | null;
}
export interface TarefaSalva { id: string; chave: string | null; etapa: string; titulo: string | null; descricao: string | null; prazo: string | null; ordem: number; feita: boolean }
export interface Aporte { id: string; valor_centavos: number; data: string; nota: string | null }
export interface GastoReal { id: string; data: string; categoria: string; descricao: string; valor_centavos: number; moeda: string; forma: string; taxa: number | null; taxa_fonte: string | null; valor_ref_centavos: number | null; moeda_ref: string | null; pago_por?: string | null; dividido_entre?: string[] | null; criado_por?: string | null }
export interface Item { id: string; trip_id: string; dia: number; periodo: string; ordem: number; place_id: string; situacao: string; adicionado_por: string | null; feito?: boolean; hora?: string | null; nome_livre?: string | null; automatico?: boolean; horario_ciente?: boolean }
export interface Membro { user_id: string; papel: 'dono' | 'editor' | 'leitor'; status: 'convidado' | 'ativo'; nome: string }
export interface Hospedagem { hotel_id: string; nome: string; endereco: string | null; lat: number | null; lon: number | null; foto: string | null; nota: number | null; checkin: string; checkout: string; total_centavos: number; moeda: string; fonte: string; cotado_em: string; cafe_incluso?: boolean | null }
export interface Gasto { id: string; categoria: string; descricao: string; valor_centavos: number; moeda: string }
export interface Evento { id: number; texto: string; created_at: string; autor: string | null }

export interface ViagemCompleta {
  viagem: Viagem;
  itens: Item[];
  membros: Membro[];
  hospedagem: Hospedagem | null;
  gastos: Gasto[];
  eventos: Evento[];
  papel: 'dono' | 'editor' | 'leitor' | null;
  pessoas: Pessoa[];
  tarefas: TarefaSalva[];
  aportes: Aporte[];
  gastosReais: GastoReal[];
  /** Aberta sem internet: quando a cópia guardada foi salva (D-067). */
  offline?: number;
}

export async function eu(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

export async function registrar(tripId: string, texto: string) {
  const uid = await eu();
  if (uid) await supabase.from('trip_events').insert({ trip_id: tripId, autor: uid, texto: texto.slice(0, 200) });
}

/** Viagens de outras pessoas que posso ver (amigos, públicas): só o resumo seguro, sem dinheiro nem documentos. */
export async function viagensVisiveis(dono?: string): Promise<Viagem[]> {
  const { data } = await supabase.rpc('viagens_visiveis_v2', dono ? { dono } : {});
  return ((data ?? []) as (Omit<Viagem, 'orcamento_centavos' | 'diagnostico'> & { registrada: boolean })[])
    .map(({ registrada, ...v }) => ({ ...v, orcamento_centavos: null, diagnostico: registrada ? ({ registrada: true } as Diagnostico) : {} }));
}

/** Viagens no perfil de outra pessoa: dona ou convidada, as que posso ver (mesma regra do número no perfil). */
export async function viagensDoPerfil(alvo: string): Promise<(Viagem & { juntos: boolean })[]> {
  const { data } = await supabase.rpc('viagens_do_perfil', { alvo });
  return ((data ?? []) as (Omit<Viagem, 'orcamento_centavos' | 'diagnostico'> & { registrada: boolean; juntos: boolean })[])
    .map(({ registrada, ...v }) => ({ ...v, orcamento_centavos: null, diagnostico: registrada ? ({ registrada: true } as Diagnostico) : {} }));
}

/** Sem internet: as viagens guardadas neste aparelho (D-067). */
function listaOffline(): { minhas: (Viagem & { papel: string; status: string })[]; deAmigos: Viagem[] } {
  const minhas = copiasOffline<ViagemCompleta>().map((c) => ({ ...c.dados.viagem, papel: c.dados.papel ?? 'leitor', status: 'ativo' }))
    .sort((a, b) => a.data_ida.localeCompare(b.data_ida));
  return { minhas, deAmigos: [] };
}

/** Viagens em que participo (dono, editor, leitor ou convite pendente) e as compartilhadas por amigos. */
export function listarViagens(): Promise<{ minhas: (Viagem & { papel: string; status: string })[]; deAmigos: Viagem[] }> {
  return listarViagensOuErro().catch(() => ({ minhas: [], deAmigos: [] }));
}

/** Igual a listarViagens, mas avisa (erro) quando o banco falhou, para a tela dizer "não deu" em vez de "nenhuma viagem". */
export function listarViagensOuErro(): Promise<{ minhas: (Viagem & { papel: string; status: string })[]; deAmigos: Viagem[] }> {
  return emVoo('listarViagens', buscarViagens);
}

async function buscarViagens(): Promise<{ minhas: (Viagem & { papel: string; status: string })[]; deAmigos: Viagem[] }> {
  const uid = await eu();
  if (!uid) return { minhas: [], deAmigos: [] };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return listaOffline();
  // Uma visão no banco já junta viagem + meu papel (v_minhas_viagens); RLS continua valendo.
  const pedir = () => Promise.all([
    supabase.from('v_minhas_viagens').select('*').order('data_ida'),
    supabase.from('friendships').select('requester, addressee').eq('status', 'aceita'),
    viagensVisiveis(),
  ]);
  let [minhas, amizades, visiveis] = await pedir();
  if (!minhas.data && semRede(minhas.error)) return listaOffline();
  // 01/01/2027: banco lento (consulta cancelada) não pode virar "nenhuma viagem". Tenta mais uma vez; se falhar
  // de novo, usa as cópias do aparelho (D-067) e, sem elas, avisa a tela com um erro (ela oferece tentar de novo).
  if (minhas.error) {
    await new Promise((ok) => setTimeout(ok, 800));
    [minhas, amizades, visiveis] = await pedir();
    if (minhas.error) {
      const copia = listaOffline();
      if (copia.minhas.length) return copia;
      throw new Error('viagens_indisponiveis');
    }
  }
  // Viagem pública de quem não é amigo não entra aqui (aparece só no perfil da pessoa, D-055).
  const amigos = new Set((amizades.data ?? []).map((a) => (a.requester === uid ? a.addressee : a.requester) as string));
  const lista = (minhas.data ?? []) as (Viagem & { papel: string; status: string })[];
  const meu = new Set(lista.map((v) => v.id));
  return { minhas: lista, deAmigos: visiveis.filter((v) => !meu.has(v.id) && amigos.has(v.user_id)) };
}

/** Preferências de quem está na viagem (para o roteiro do grupo). */
export async function pessoasDaViagem(tripId: string): Promise<Pessoa[]> {
  const { data } = await supabase.rpc('preferencias_do_grupo_v2', { t: tripId });
  return ((data ?? []) as (Record<string, unknown> & { display_name: string; estilo: string | null })[]).map((r) => ({
    nome: r.display_name,
    preferencias: r.estilo ? ({ estilo: r.estilo, gostos: r.gostos, ritmo: r.ritmo, evitar: r.evitar, orcamento: r.orcamento, gratuitos: r.gratuitos, periodo: r.periodo, local: r.local, deslocamento: r.deslocamento, dieta: r.dieta ?? 'tudo', cozinhasAmo: r.cozinhas_amo ?? [], cozinhasEvito: r.cozinhas_evito ?? [], provar: r.provar ?? true } as unknown as Preferencias) : null,
  }));
}

/** Viagem para outro país (moeda diferente da do planejamento): passagem pesa mais no orçamento. */
export const viagemInternacional = (v: Viagem) => Boolean(v.moeda_destino && v.moeda_destino !== (v.moeda_planejamento ?? 'BRL'));

/** Nível de gasto da viagem: escolhido pela pessoa, ou deduzido do orçamento por pessoa por dia. */
export function nivelDaViagem(v: Viagem): { nivel: Nivel; escolhido: boolean; calculo: NivelDoOrcamento | null } | null {
  const calculo = nivelDoOrcamento(v.orcamento_centavos, v.viajantes, v.noites, v.moeda_planejamento ?? 'BRL', viagemInternacional(v));
  if (v.nivel) return { nivel: v.nivel, escolhido: true, calculo };
  return calculo ? { nivel: calculo.nivel, escolhido: false, calculo } : null;
}

/** Gera (ou refaz) o roteiro com as preferências de todos os participantes. */
export async function montarRoteiro(v: Viagem, pessoas: Pessoa[], reserva: Preferencias | null): Promise<void> {
  const base = mesclar(pessoas) ?? reserva;
  if (!base) return;
  // O orçamento da viagem manda no nível de gasto (D-030); sem orçamento, vale o jeito de viajar.
  const prefs = pelaCompanhia({ ...base, orcamento: nivelDaViagem(v)?.nivel ?? base.orcamento }, v.companhia);
  // Paris tem curadoria; as demais cidades usam os lugares já coletados da base.
  const destinoId = v.destino_id ?? (v.destino === 'Paris' ? DESTINO_CURADORIA : null);
  // 31/12: candidatos, hospedagem e quem sou eu ao mesmo tempo (em fila deixavam "Criar viagem" mais lento).
  const [candidatos, { data: hosp }, uid] = await Promise.all([
    destinoId === DESTINO_CURADORIA || !destinoId ? LUGARES : candidatosRoteiro(destinoId, prefs.orcamento, [...(prefs.cozinhasAmo ?? []), ...regrasDaDieta(prefs.dieta).favorece], prefs.diferente === true),
    supabase.from('trip_lodging').select('lat, lon').eq('trip_id', v.id).maybeSingle(),
    eu(),
  ]);
  if (!candidatos.length) {
    await registrar(v.id, 'Roteiro vazio: ainda não há lugares coletados nesta cidade (pedido de coleta registrado).');
    return;
  }
  const inicio = typeof hosp?.lat === 'number' && typeof hosp?.lon === 'number' ? { lat: hosp.lat, lon: hosp.lon } : null;
  const dias = planejar(candidatos, prefs, { destino: v.destino, dataIda: v.data_ida, noites: v.noites, inicio, chegada: v.hora_chegada, saida: v.hora_saida });
  const linhas = dias.flatMap((d) => d.paradas.filter((p) => p.lugar).map((p, i) => ({ trip_id: v.id, dia: d.numero, periodo: p.periodo, ordem: i, hora: p.hora, place_id: p.lugar!.id, adicionado_por: uid, automatico: true })));
  await supabase.from('trip_items').delete().eq('trip_id', v.id);
  await Promise.all([
    linhas.length ? supabase.from('trip_items').insert(linhas) : null,
    supabase.from('trips').update({ regras_roteiro: REGRAS_ROTEIRO, roteiro_tirados: [] }).eq('id', v.id),
    registrar(v.id, pessoas.length > 1 ? `Roteiro refeito com as preferências de ${pessoas.length} pessoas.` : 'Roteiro montado com o seu jeito de viajar.'),
  ]);
}

/**
 * 26/12 (fundadora): quando as regras do roteiro mudam, a viagem que ainda não começou remonta sozinha.
 * Só troca as paradas que o app pôs e ninguém mexeu; o que a pessoa adicionou, moveu, trocou, marcou como feito
 * ou sugeriu fica, e o que ela tirou não volta. Devolve true se mudou algo.
 */
export async function remontarSeRegrasMudaram(v: Viagem, itens: Item[], pessoas: Pessoa[], reserva: Preferencias | null): Promise<boolean> {
  if (v.regras_roteiro === REGRAS_ROTEIRO || v.encerrada_em) return false;
  const hojeTxt = hojeLocal();
  if (v.data_ida <= hojeTxt) {
    // Viagem em andamento ou passada: não mexe no que a pessoa está seguindo.
    await supabase.from('trips').update({ regras_roteiro: REGRAS_ROTEIRO }).eq('id', v.id);
    return false;
  }
  const base = mesclar(pessoas) ?? reserva;
  if (!base) return false;
  const prefs = pelaCompanhia({ ...base, orcamento: nivelDaViagem(v)?.nivel ?? base.orcamento }, v.companhia);
  const destinoId = v.destino_id ?? (v.destino === 'Paris' ? DESTINO_CURADORIA : null);
  const candidatos = destinoId === DESTINO_CURADORIA || !destinoId ? LUGARES : await candidatosRoteiro(destinoId, prefs.orcamento, [...(prefs.cozinhasAmo ?? []), ...regrasDaDieta(prefs.dieta).favorece], prefs.diferente === true);
  if (!candidatos.length) return false;
  const fica = itens.filter((it) => !it.automatico || it.feito || it.situacao !== 'confirmado');
  const trocar = itens.filter((it) => !fica.includes(it));
  const tirados = new Set([...(v.roteiro_tirados ?? []), ...fica.map((it) => it.place_id)]);
  const ocupado = new Set(fica.map((it) => `${it.dia}|${(it.hora ?? '').slice(0, 5)}`));
  const { data: hosp } = await supabase.from('trip_lodging').select('lat, lon').eq('trip_id', v.id).maybeSingle();
  const inicio = typeof hosp?.lat === 'number' && typeof hosp?.lon === 'number' ? { lat: hosp.lat, lon: hosp.lon } : null;
  const dias = planejar(candidatos.filter((l) => !tirados.has(l.id)), prefs, { destino: v.destino, dataIda: v.data_ida, noites: v.noites, inicio, chegada: v.hora_chegada, saida: v.hora_saida });
  const uid = await eu();
  const linhas = dias.flatMap((d) => d.paradas.filter((p) => p.lugar && !ocupado.has(`${d.numero}|${(p.hora ?? '').slice(0, 5)}`))
    .map((p, i) => ({ trip_id: v.id, dia: d.numero, periodo: p.periodo, ordem: 100 + i, hora: p.hora, place_id: p.lugar!.id, adicionado_por: uid, automatico: true })));
  const igual = trocar.length === linhas.length && trocar.every((it) => linhas.some((l) => l.dia === it.dia && l.place_id === it.place_id));
  await supabase.from('trips').update({ regras_roteiro: REGRAS_ROTEIRO }).eq('id', v.id);
  if (igual) return false;
  // Ordem do dia pelo horário (paradas sem hora ficam no horário típico do período).
  const PADRAO: Record<string, string> = { morning: '09:30', afternoon: '14:30', evening: '19:30', night: '21:30' };
  const chave = (x: { hora?: string | null; periodo: string }) => (x.hora ?? PADRAO[x.periodo] ?? '12:00').slice(0, 5);
  const mudancasOrdem: { id: string; ordem: number }[] = [];
  for (const d of new Set([...fica.map((x) => x.dia), ...linhas.map((x) => x.dia)])) {
    const doDia = [...fica.filter((x) => x.dia === d).map((x) => ({ x, fica: true as const })), ...linhas.filter((x) => x.dia === d).map((x) => ({ x, fica: false as const }))]
      .sort((a, b) => chave(a.x).localeCompare(chave(b.x)));
    doDia.forEach((e, i) => { if (e.fica) { if ((e.x as Item).ordem !== i) mudancasOrdem.push({ id: (e.x as Item).id, ordem: i }); } else (e.x as { ordem: number }).ordem = i; });
  }
  if (trocar.length) await supabase.from('trip_items').delete().in('id', trocar.map((it) => it.id));
  if (linhas.length) await supabase.from('trip_items').insert(linhas);
  for (const m of mudancasOrdem) await supabase.from('trip_items').update({ ordem: m.ordem }).eq('id', m.id);
  await registrar(v.id, 'Roteiro atualizado com recomendações novas. O que você mudou ficou igual.');
  return true;
}

export async function criarViagem(dados: { destino: string; destinoId?: string | null; dataIda: string; noites: number; viajantes: number; orcamento: number | null; dataDefinida?: boolean; moedaDestino?: string | null; guardado?: number; capacidadeMensal?: number | null; diagnostico?: Diagnostico; moedaPlanejamento?: string; nivel?: Nivel | null; horaChegada?: string | null; horaSaida?: string | null; hotel?: HospedagemInformada | null; companhia?: Companhia | null }, prefs: Preferencias | null): Promise<string | null> {
  const uid = await eu();
  if (!uid) return null;
  const { data, error } = await supabase
    .from('trips')
    .insert({ user_id: uid, destino: dados.destino, destino_id: dados.destinoId ?? null, data_ida: dados.dataIda, noites: dados.noites, viajantes: dados.viajantes, orcamento_centavos: dados.orcamento, data_definida: dados.dataDefinida ?? true, moeda_destino: dados.moedaDestino ?? null, guardado_centavos: dados.guardado ?? 0, capacidade_mensal_centavos: dados.capacidadeMensal ?? null, diagnostico: dados.diagnostico ?? {}, moeda_planejamento: dados.moedaPlanejamento ?? 'BRL', nivel: dados.nivel ?? null, hora_chegada: dados.horaChegada || null, hora_saida: dados.horaSaida || null, companhia: dados.companhia ?? null })
    .select('id, user_id, destino, data_ida, noites, viajantes, orcamento_centavos, visibilidade, data_definida, moeda_destino, guardado_centavos, capacidade_mensal_centavos, reserva_pct, diagnostico, encerrada_em, avaliacao, comentario, moeda_planejamento, destino_id, nivel, motivo, evento, regras_roteiro, roteiro_tirados, hora_chegada, hora_saida, companhia')
    .single();
  if (error || !data) return null;
  await registrar(data.id as string, 'Viagem criada.');
  // 28/12: hotel já definido entra antes do roteiro, para cada dia começar perto dele.
  if (dados.hotel) await salvarHospedagem(data.id as string, dados.hotel, dados.dataIda, new Date(Date.parse(`${dados.dataIda}T12:00:00Z`) + dados.noites * 864e5).toISOString().slice(0, 10), dados.noites, false);
  await montarRoteiro(data as Viagem, await pessoasDaViagem(data.id as string), prefs);
  return data.id as string;
}

/** Viagem que a pessoa já fez fora do app (D-060): só para guardar fotos e lembranças. Sem roteiro nem custos. */
export async function registrarViagemFeita(dados: { destino: string; destinoId: string | null; dataIda: string; noites: number; viajantes: number; visibilidade?: 'privada' | 'amigos' | 'publica'; motivo?: Viagem['motivo']; evento?: string | null }): Promise<string | null> {
  const uid = await eu();
  if (!uid) return null;
  const { data, error } = await supabase.from('trips')
    .insert({ user_id: uid, destino: dados.destino, destino_id: dados.destinoId, data_ida: dados.dataIda, noites: dados.noites, viajantes: dados.viajantes, orcamento_centavos: null, data_definida: true, encerrada_em: new Date().toISOString(), diagnostico: { registrada: true }, visibilidade: dados.visibilidade ?? 'privada', motivo: dados.motivo ?? null, evento: dados.evento?.trim() || null })
    .select('id').single();
  if (error || !data) return null;
  await registrar(data.id as string, 'Registrou uma viagem que já fez.');
  return data.id as string;
}

/** Cópia salva neste aparelho para mostrar na hora enquanto a versão nova chega (D-072). */
export function copiaRapida(id: string): ViagemCompleta | undefined {
  const c = lerOffline<ViagemCompleta>(id);
  if (!c) return undefined;
  reporLugares(c.lugares as LugarBase[]);
  return c.dados;
}

export async function carregarViagem(id: string): Promise<ViagemCompleta | null> {
  const uid = await eu();
  if (!uid) return null; // sem conta: nada a buscar (evita 9 pedidos recusados)
  // Sem internet: abre a última versão guardada neste aparelho (D-067).
  const copia = () => {
    const c = lerOffline<ViagemCompleta>(id);
    if (!c) return null;
    reporLugares(c.lugares as LugarBase[]);
    return { ...c.dados, offline: c.salvoEm };
  };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return copia();
  const [v, itens, membros, hosp, gastos, eventos, tarefas, aportes, reais] = await Promise.all([
    supabase.from('trips').select('id, user_id, destino, data_ida, noites, viajantes, orcamento_centavos, visibilidade, data_definida, moeda_destino, guardado_centavos, capacidade_mensal_centavos, reserva_pct, diagnostico, encerrada_em, avaliacao, comentario, moeda_planejamento, destino_id, nivel, motivo, evento, regras_roteiro, roteiro_tirados, hora_chegada, hora_saida, companhia').eq('id', id).maybeSingle(),
    supabase.from('trip_items').select('*').eq('trip_id', id).order('dia').order('ordem'),
    supabase.from('trip_members').select('user_id, papel, status').eq('trip_id', id),
    supabase.from('trip_lodging').select('*').eq('trip_id', id).maybeSingle(),
    supabase.from('trip_expenses').select('id, categoria, descricao, valor_centavos, moeda').eq('trip_id', id).order('created_at'),
    supabase.from('trip_events').select('id, texto, created_at, autor').eq('trip_id', id).order('created_at', { ascending: false }).limit(30),
    supabase.from('trip_tasks').select('id, chave, etapa, titulo, descricao, prazo, ordem, feita').eq('trip_id', id).order('ordem'),
    supabase.from('trip_savings').select('id, valor_centavos, data, nota').eq('trip_id', id).order('data'),
    supabase.from('trip_spend').select('id, data, categoria, descricao, valor_centavos, moeda, forma, taxa, taxa_fonte, valor_ref_centavos, moeda_ref, pago_por, dividido_entre, criado_por').eq('trip_id', id).order('data').order('created_at'),
  ]);
  if (!v.data) {
    if (semRede(v.error)) return copia();
    // Viagem de amigo (ou pública) que só posso olhar: resumo seguro + roteiro.
    const resumo = (await viagensVisiveis()).find((x) => x.id === id);
    if (!resumo) return null;
    await lugaresPorIds(((itens.data ?? []) as Item[]).map((i) => i.place_id));
    return { viagem: resumo, itens: (itens.data ?? []) as Item[], membros: [], hospedagem: null, gastos: [], eventos: [], papel: null, pessoas: [], tarefas: [], aportes: [], gastosReais: [] };
  }
  // Lugares da base (outras cidades) usados no roteiro: traz os dados para o app.
  const lugaresDoRoteiro = await lugaresPorIds(((itens.data ?? []) as Item[]).map((i) => i.place_id));
  const nomes = await Promise.all(
    (membros.data ?? []).map(async (m) => {
      const { data } = await supabase.rpc('perfil_publico', { alvo: m.user_id });
      return { ...(m as Omit<Membro, 'nome'>), nome: ((data as { display_name: string }[] | null)?.[0]?.display_name ?? 'Participante') as string };
    }),
  );
  const meu = nomes.find((m) => m.user_id === uid && m.status === 'ativo');
  const completa: ViagemCompleta = {
    viagem: v.data as Viagem,
    itens: (itens.data ?? []) as Item[],
    membros: nomes as Membro[],
    hospedagem: (hosp.data as Hospedagem | null) ?? null,
    gastos: (gastos.data ?? []) as Gasto[],
    eventos: (eventos.data ?? []) as Evento[],
    papel: (meu?.papel as ViagemCompleta['papel']) ?? null,
    pessoas: await pessoasDaViagem(id),
    tarefas: (tarefas.data ?? []) as TarefaSalva[],
    aportes: ((aportes.data ?? []) as Aporte[]).map((a) => ({ ...a, valor_centavos: Number(a.valor_centavos) })),
    gastosReais: ((reais.data ?? []) as GastoReal[]).map((g) => ({ ...g, valor_centavos: Number(g.valor_centavos), taxa: g.taxa === null ? null : Number(g.taxa), valor_ref_centavos: g.valor_ref_centavos === null ? null : Number(g.valor_ref_centavos) })),
  };
  // Só guarda no aparelho as viagens de que a pessoa participa (não as de amigos que ela só olha).
  if (completa.papel) guardarOffline(id, completa, lugaresDoRoteiro);
  return completa;
}

// ---------------------------------------------------------------- edição do roteiro
const nome = (placeId: string) => lugarPorId(placeId)?.nome ?? placeId;

export async function removerItem(it: Item) {
  await supabase.from('trip_items').delete().eq('id', it.id);
  // O que a pessoa tirou não volta numa remontagem automática.
  if (it.place_id) {
    const { data: t } = await supabase.from('trips').select('roteiro_tirados').eq('id', it.trip_id).maybeSingle();
    const lista = (t?.roteiro_tirados as string[] | null) ?? [];
    if (!lista.includes(it.place_id)) await supabase.from('trips').update({ roteiro_tirados: [...lista, it.place_id] }).eq('id', it.trip_id);
  }
  await registrar(it.trip_id, `Tirou ${it.nome_livre ?? nome(it.place_id)} do dia ${it.dia}.`);
}
/** Ordem dos períodos no dia. */
export const ORDEM_PERIODO: Record<string, number> = { morning: 0, afternoon: 1, evening: 2, night: 3 };

/**
 * 01/01/2027 (auditoria de horários): posição de um lugar novo no dia pelo período. Antes, tudo entrava no fim do dia:
 * um passeio da tarde adicionado depois do bar da noite virava "23h40 até 0h40" (Teatro Santa Isabel, Recife).
 * Entra antes da primeira parada de período mais tarde; as paradas seguintes descem uma posição.
 * `itens` = paradas do dia (id, ordem, periodo). Devolve a ordem do novo e as paradas que precisam descer.
 */
export function posicaoPeloPeriodo(itens: { id?: string; ordem: number; periodo: string }[], periodo: string): { ordem: number; descer: { id: string; ordem: number }[] } {
  const r = ORDEM_PERIODO[periodo] ?? 1;
  const lista = [...itens].sort((a, b) => a.ordem - b.ordem);
  const depois = lista.find((x) => (ORDEM_PERIODO[x.periodo] ?? 1) > r);
  if (!depois) return { ordem: (lista[lista.length - 1]?.ordem ?? -1) + 1, descer: [] };
  return { ordem: depois.ordem, descer: lista.filter((x) => x.ordem >= depois.ordem && x.id).map((x) => ({ id: x.id!, ordem: x.ordem + 1 })) };
}

async function ordemNoDia(tripId: string, dia: number, periodo: string): Promise<number> {
  const { data } = await supabase.from('trip_items').select('id, ordem, periodo').eq('trip_id', tripId).eq('dia', dia);
  const p = posicaoPeloPeriodo((data ?? []) as { id: string; ordem: number; periodo: string }[], periodo);
  // Da última para a primeira, para não repetir a mesma ordem no meio do caminho.
  for (const x of [...p.descer].sort((a, b) => b.ordem - a.ordem)) await supabase.from('trip_items').update({ ordem: x.ordem }).eq('id', x.id);
  return p.ordem;
}

export async function adicionarItem(tripId: string, placeId: string, dia: number, periodo: string, sugestao = false, hora: string | null = null, primeiro = false, horarioCiente = false) {
  const uid = await eu();
  const ordem = primeiro ? -1 : await ordemNoDia(tripId, dia, periodo);
  const { error } = await supabase.from('trip_items').insert({ trip_id: tripId, dia, periodo, ordem, hora, place_id: placeId, adicionado_por: uid, situacao: sugestao ? 'sugerido' : 'confirmado', ...(horarioCiente ? { horario_ciente: true } : {}) });
  if (!error) await registrar(tripId, `${sugestao ? 'Sugeriu' : 'Adicionou'} ${nome(placeId)} no dia ${dia}.`);
  return !error;
}
/** Escolher arrastando (28/12): põe o lugar no dia (na posição do período) e devolve o id da parada, para poder desfazer. */
export async function adicionarDoBaralho(tripId: string, placeId: string, dia: number, periodo: string, hora: string | null = null): Promise<string | null> {
  const uid = await eu();
  const ordem = await ordemNoDia(tripId, dia, periodo);
  const { data, error } = await supabase.from('trip_items').insert({ trip_id: tripId, dia, periodo, ordem, hora, place_id: placeId, adicionado_por: uid, situacao: 'confirmado' }).select('id').single();
  if (error || !data) return null;
  await registrar(tripId, `Escolheu ${nome(placeId)} para o dia ${dia}.`);
  return data.id as string;
}
/** Desfaz a escolha do baralho (não entra em "tirados": a pessoa só voltou atrás). */
export async function desfazerDoBaralho(itemId: string): Promise<boolean> {
  const { error } = await supabase.from('trip_items').delete().eq('id', itemId);
  return !error;
}
/** O hotel serve café da manhã? (D-054) Some com a sugestão de café quando "sim". */
export async function marcarCafeIncluso(tripId: string, sim: boolean | null) {
  await supabase.from('trip_lodging').update({ cafe_incluso: sim }).eq('trip_id', tripId);
}
/** Muda a parada de dia e a põe na posição do período dela (01/01/2027: antes ia para o fim e virava "23h45"). */
export async function moverParaDia(it: Item, dia: number) {
  if (dia === it.dia) return;
  const ordem = await ordemNoDia(it.trip_id, dia, it.periodo);
  await moverItem(it, dia, ordem);
}
export async function moverItem(it: Item, dia: number, ordem: number) {
  // D-187: mudou de dia, a decisão de "manter apesar do horário" não vale mais (o aviso volta se houver conflito).
  await supabase.from('trip_items').update({ dia, ordem, automatico: false, ...(dia !== it.dia ? { horario_ciente: false } : {}) }).eq('id', it.id);
  if (dia !== it.dia) await registrar(it.trip_id, `Mudou ${nome(it.place_id)} para o dia ${dia}.`);
}
export async function trocarItem(it: Item, novoPlaceId: string) {
  await supabase.from('trip_items').update({ place_id: novoPlaceId, automatico: false }).eq('id', it.id);
  await registrar(it.trip_id, `Trocou ${nome(it.place_id)} por ${nome(novoPlaceId)} no dia ${it.dia}.`);
}
/** "Outra opção" (26/12, fundadora): troca a parada por outra da mesma categoria; a recusada não volta. */
export async function outraOpcao(it: Item, novoPlaceId: string) {
  await supabase.from('trip_items').update({ place_id: novoPlaceId, automatico: false }).eq('id', it.id);
  const { data: t } = await supabase.from('trips').select('roteiro_tirados').eq('id', it.trip_id).maybeSingle();
  const lista = (t?.roteiro_tirados as string[] | null) ?? [];
  if (it.place_id && !lista.includes(it.place_id)) await supabase.from('trips').update({ roteiro_tirados: [...lista, it.place_id] }).eq('id', it.trip_id);
  await registrar(it.trip_id, `Trocou ${nome(it.place_id)} por ${nome(novoPlaceId)} no dia ${it.dia}.`);
}
export async function confirmarSugestao(it: Item) {
  await supabase.from('trip_items').update({ situacao: 'confirmado' }).eq('id', it.id);
  await registrar(it.trip_id, `Confirmou ${nome(it.place_id)}.`);
}

// ---------------------------------------------------------------- viagem, hospedagem e gastos
export async function atualizarViagem(id: string, parcial: Partial<Pick<Viagem, 'data_ida' | 'noites' | 'viajantes' | 'orcamento_centavos' | 'visibilidade' | 'data_definida' | 'guardado_centavos' | 'capacidade_mensal_centavos' | 'reserva_pct' | 'nivel' | 'diagnostico' | 'encerrada_em' | 'avaliacao' | 'comentario'>>, texto?: string) {
  await supabase.from('trips').update({ ...parcial, updated_at: new Date().toISOString() }).eq('id', id);
  await registrar(id, texto ?? (parcial.visibilidade ? ({ amigos: 'Mostrou o roteiro para os amigos.', publica: 'Deixou o roteiro público.', privada: 'Deixou a viagem só para o grupo.' } as const)[parcial.visibilidade] : 'Atualizou os dados da viagem.'));
}

export interface Hotel { id: string; nome: string; foto: string | null; endereco: string; lat: number; lon: number; estrelas: number | null; nota: number | null; avaliacoes: number | null; comodidades: string[]; total: number; porNoite: number }
export interface Busca { fonte: string; cotadoEm: string; moeda: string; noites: number; hoteis: Hotel[] }

/** A busca de hotéis está ligada? (a função responde 503 "nao_configurado" sem a chave) */
export async function hoteisLigados(): Promise<boolean> {
  const { error } = await supabase.functions.invoke('hoteis', { body: {} });
  if (!error) return true;
  try {
    const corpo = await (error as { context?: Response }).context?.json();
    return corpo?.erro !== 'nao_configurado';
  } catch {
    return true;
  }
}

export async function buscarHoteis(p: { lat: number; lon: number; checkin: string; checkout: string; adultos: number }): Promise<{ ok: true; dados: Busca } | { ok: false; mensagem: string }> {
  const { data, error } = await supabase.functions.invoke('hoteis', { body: p });
  if (error) {
    let mensagem = 'Não conseguimos buscar hotéis agora. Tente de novo.';
    try {
      const corpo = await (error as { context?: Response }).context?.json();
      if (corpo?.mensagem) mensagem = corpo.mensagem;
    } catch {
      /* resposta sem corpo */
    }
    return { ok: false, mensagem };
  }
  return { ok: true, dados: data as Busca };
}
export async function escolherHotel(tripId: string, h: Hotel, busca: Busca, checkin: string, checkout: string) {
  const uid = await eu();
  await supabase.from('trip_lodging').upsert({ trip_id: tripId, hotel_id: h.id, nome: h.nome, endereco: h.endereco, lat: h.lat, lon: h.lon, foto: h.foto, nota: h.nota, checkin, checkout, total_centavos: h.total, moeda: busca.moeda, fonte: busca.fonte, cotado_em: busca.cotadoEm, escolhido_por: uid });
  await registrar(tripId, `Escolheu a hospedagem ${h.nome}.`);
}
/** Hospedagem que a pessoa já reservou (D-054): da base de lugares da cidade, sem preço inventado. */
export async function procurarHospedagem(destinoId: string, termo: string): Promise<{ id: string; nome: string; endereco: string | null; lat: number; lon: number }[]> {
  const t = termo.trim().replace(/[,()%]/g, '');
  if (t.length < 3) return [];
  const { data } = await supabase.from('lugares').select('id, nome, endereco, lat, lon').eq('destino_id', destinoId).eq('categoria', 'hospedagem').ilike('nome', `%${t}%`).limit(8);
  return (data ?? []) as { id: string; nome: string; endereco: string | null; lat: number; lon: number }[];
}
/** 28/12 (fundadora): o que a pessoa conta da hospedagem; serve para o roteiro e para recomendar a outros. */
export interface HospedagemInformada { nome: string; endereco: string | null; lat: number; lon: number; tipo: 'hotel' | 'pousada' | 'airbnb' | 'hostel' | 'outro' | null; link: string | null; diaria: number | null }
export async function salvarHospedagem(tripId: string, h: HospedagemInformada, checkin: string, checkout: string, noites: number, remontar = true) {
  const uid = await eu();
  await supabase.from('trip_lodging').upsert({ trip_id: tripId, hotel_id: `informado:${h.lat.toFixed(5)},${h.lon.toFixed(5)}`, nome: h.nome, endereco: h.endereco, lat: h.lat, lon: h.lon, checkin, checkout,
    total_centavos: h.diaria ? h.diaria * noites : 0, moeda: 'BRL', fonte: 'informado por você', cotado_em: new Date().toISOString(), escolhido_por: uid, tipo: h.tipo, link_mapa: h.link, diaria_centavos: h.diaria });
  await registrar(tripId, `Informou a hospedagem ${h.nome}.`);
  if (remontar) await supabase.from('trips').update({ regras_roteiro: null }).eq('id', tripId);
}
export async function informarHospedagem(tripId: string, h: { id: string; nome: string; endereco: string | null; lat: number; lon: number }, checkin: string, checkout: string, cafe: boolean | null) {
  const uid = await eu();
  await supabase.from('trip_lodging').upsert({ trip_id: tripId, hotel_id: `lugar:${h.id}`, nome: h.nome, endereco: h.endereco, lat: h.lat, lon: h.lon, checkin, checkout, total_centavos: 0, moeda: 'BRL', fonte: 'informado por você', cotado_em: new Date().toISOString(), escolhido_por: uid, cafe_incluso: cafe });
  await registrar(tripId, `Informou a hospedagem ${h.nome}.`);
  // 28/12 (fundadora): com o hotel, o roteiro se ajusta: na próxima abertura remonta perto dele (o que a pessoa mexeu fica).
  await supabase.from('trips').update({ regras_roteiro: null }).eq('id', tripId);
}
export async function adicionarGasto(tripId: string, g: { categoria: string; descricao: string; valor: number }) {
  const uid = await eu();
  await supabase.from('trip_expenses').insert({ trip_id: tripId, categoria: g.categoria, descricao: g.descricao, valor_centavos: g.valor, moeda: 'BRL', pago_por: uid });
  await registrar(tripId, `Informou um gasto: ${g.descricao}.`);
}
export async function removerGasto(tripId: string, id: string) {
  await supabase.from('trip_expenses').delete().eq('id', id);
  await registrar(tripId, 'Removeu um gasto informado.');
}

// ---------------------------------------------------------------- participantes
export async function convidar(tripId: string, userId: string, papel: 'editor' | 'leitor') {
  const uid = await eu();
  const { error } = await supabase.from('trip_members').insert({ trip_id: tripId, user_id: userId, papel, status: 'convidado', convidado_por: uid });
  if (!error) await registrar(tripId, 'Convidou um amigo para a viagem.');
  return !error;
}
export async function aceitarConvite(tripId: string) {
  const uid = await eu();
  await supabase.from('trip_members').update({ status: 'ativo' }).eq('trip_id', tripId).eq('user_id', uid);
  await registrar(tripId, 'Entrou na viagem.');
}
/** Só o dono apaga (RLS). Apaga antes os arquivos das fotos que são dele; o resto some em cascata (D-070). */
export async function apagarViagem(tripId: string): Promise<boolean> {
  const uid = await eu();
  const { data: fotos } = await supabase.from('viagem_fotos').select('caminho').eq('trip_id', tripId).eq('user_id', uid);
  const meus = (fotos ?? []).map((f) => f.caminho as string);
  // 01/01/2027: a miniatura (.mini.jpg) ficava guardada depois de apagar a viagem (42 arquivos soltos).
  if (meus.length) await supabase.storage.from('fotos-viagem').remove(comMini(meus));
  const { error, count } = await supabase.from('trips').delete({ count: 'exact' }).eq('id', tripId);
  if (!error && count) apagarOffline(tripId);
  return !error && Boolean(count);
}
export async function sairDaViagem(tripId: string) {
  const uid = await eu();
  await supabase.from('trip_members').delete().eq('trip_id', tripId).eq('user_id', uid);
}
export async function mudarPapel(tripId: string, userId: string, papel: 'editor' | 'leitor') {
  await supabase.from('trip_members').update({ papel }).eq('trip_id', tripId).eq('user_id', userId);
}

/** Atualiza ao vivo quando outro participante muda algo. */
export function acompanhar(tripId: string, aoMudar: () => void): () => void {
  const canal = supabase.channel(`viagem-${tripId}`);
  for (const tabela of ['trip_items', 'trip_events', 'trip_lodging', 'trip_members', 'trip_expenses', 'trip_tasks', 'trip_savings', 'trip_spend']) {
    canal.on('postgres_changes' as never, { event: '*', schema: 'public', table: tabela, filter: `trip_id=eq.${tripId}` } as never, aoMudar as never);
  }
  canal.subscribe();
  return () => void supabase.removeChannel(canal);
}

// ---------------------------------------------------------------- linha do tempo, economia e gastos reais
/** "Fui aqui" (D-061): põe o lugar na viagem já marcado como feito. */
export async function adicionarVisitado(tripId: string, placeId: string, periodo: string): Promise<boolean> {
  const uid = await eu();
  const { data: ja } = await supabase.from('trip_items').select('id').eq('trip_id', tripId).eq('place_id', placeId).limit(1);
  if (ja?.length) { await supabase.from('trip_items').update({ feito: true }).eq('id', ja[0]!.id); return true; }
  const { data: ult } = await supabase.from('trip_items').select('ordem').eq('trip_id', tripId).eq('dia', 1).order('ordem', { ascending: false }).limit(1);
  const { error } = await supabase.from('trip_items').insert({ trip_id: tripId, dia: 1, periodo, ordem: ((ult?.[0]?.ordem as number | undefined) ?? -1) + 1, place_id: placeId, adicionado_por: uid, situacao: 'confirmado', feito: true });
  if (!error) await registrar(tripId, `Registrou que foi em ${nome(placeId)}.`);
  return !error;
}
/** Lugar que não está na base (D-070): fica na viagem com o nome que a pessoa escreveu. */
export async function adicionarLugarLivre(tripId: string, nomeLivre: string): Promise<boolean> {
  const uid = await eu();
  const n = nomeLivre.trim().slice(0, 80);
  if (!n) return false;
  const { error } = await supabase.from('trip_items').insert({ trip_id: tripId, dia: 1, periodo: 'afternoon', ordem: 900, place_id: `livre-${crypto.randomUUID()}`, nome_livre: n, adicionado_por: uid, situacao: 'confirmado', feito: true });
  if (!error) await registrar(tripId, `Registrou que foi em ${n}.`);
  return !error;
}
export async function marcarFeito(it: Item, feito: boolean) {
  const { error } = await supabase.from('trip_items').update({ feito }).eq('id', it.id).then((r) => r, (e: Error) => ({ error: e }));
  if (error && semRede(error)) return guardarPendente({ tipo: 'feito', id: it.id, feito });
  if (feito) await registrar(it.trip_id, `Marcou ${nome(it.place_id)} como feito.`).catch(() => undefined);
}
export async function mudarHora(it: Item, hora: string | null) {
  await supabase.from('trip_items').update({ hora: hora || null, automatico: false, horario_ciente: false }).eq('id', it.id);
  await registrar(it.trip_id, `Mudou o horário de ${nome(it.place_id)}${hora ? ` para ${hora}` : ''}.`);
}

/** Marca (ou desmarca) uma tarefa do sistema pela chave. */
export async function marcarTarefaSistema(tripId: string, chave: string, etapa: string, feita: boolean, titulo: string) {
  const uid = await eu();
  const linha = { trip_id: tripId, chave, etapa, feita, feita_em: feita ? new Date().toISOString() : null, criado_por: uid };
  const { error } = await supabase.from('trip_tasks').upsert(linha, { onConflict: 'trip_id,chave' }).then((r) => r, (e: Error) => ({ error: e }));
  if (error && semRede(error)) return guardarPendente({ tipo: 'tarefa', linha });
  if (feita) await registrar(tripId, `Concluiu: ${titulo}.`).catch(() => undefined);
}
export async function marcarTarefaPessoal(t: TarefaSalva, tripId: string, feita: boolean) {
  await supabase.from('trip_tasks').update({ feita, feita_em: feita ? new Date().toISOString() : null }).eq('id', t.id);
  if (feita) await registrar(tripId, `Concluiu: ${t.titulo}.`);
}
export async function criarTarefa(tripId: string, dados: { etapa: string; titulo: string; prazo: string | null; ordem: number }) {
  const uid = await eu();
  const { error } = await supabase.from('trip_tasks').insert({ trip_id: tripId, etapa: dados.etapa, titulo: dados.titulo.slice(0, 120), prazo: dados.prazo, ordem: dados.ordem, criado_por: uid });
  if (!error) await registrar(tripId, `Criou a tarefa: ${dados.titulo.slice(0, 60)}.`);
  return !error;
}
export async function ordenarTarefas(pares: { id: string; ordem: number }[]) {
  await Promise.all(pares.map((p) => supabase.from('trip_tasks').update({ ordem: p.ordem }).eq('id', p.id)));
}
export async function removerTarefa(tripId: string, id: string) {
  await supabase.from('trip_tasks').delete().eq('id', id);
  await registrar(tripId, 'Removeu uma tarefa pessoal.');
}

export async function adicionarAporte(tripId: string, valor: number, nota: string | null) {
  const uid = await eu();
  const { error } = await supabase.from('trip_savings').insert({ trip_id: tripId, valor_centavos: valor, nota, criado_por: uid });
  if (!error) await registrar(tripId, valor > 0 ? 'Registrou um depósito na economia da viagem.' : 'Registrou uma retirada da economia da viagem.');
  return !error;
}
export async function removerAporte(tripId: string, id: string) {
  await supabase.from('trip_savings').delete().eq('id', id);
  await registrar(tripId, 'Removeu um registro da economia.');
}

export async function adicionarGastoReal(tripId: string, g: Omit<GastoReal, 'id'>) {
  const uid = await eu();
  const linha = { trip_id: tripId, ...g, criado_por: uid };
  const { error } = await supabase.from('trip_spend').insert(linha).then((r) => r, (e: Error) => ({ error: e }));
  // Sem internet: guarda no aparelho e envia sozinho quando voltar (28/12).
  if (error && semRede(error)) { guardarPendente({ tipo: 'gasto', linha }); return true; }
  if (!error) await registrar(tripId, `Anotou um gasto: ${g.descricao}.`).catch(() => undefined);
  return !error;
}
export async function removerGastoReal(tripId: string, id: string) {
  await supabase.from('trip_spend').delete().eq('id', id);
  await registrar(tripId, 'Removeu um gasto anotado.');
}

export const NOME_MOTIVO = { passeio: 'Passeio', evento: 'Evento', trabalho: 'Trabalho', familia: 'Família', estudo: 'Estudo', outro: 'Outro' } as const;

/** "Evento: REC'n'Play", "Trabalho"... Passeio é o padrão e não aparece. */
export function textoMotivo(v: Pick<Viagem, 'motivo' | 'evento'>): string | null {
  if (!v.motivo || v.motivo === 'passeio') return null;
  return v.motivo === 'evento' && v.evento ? `Evento: ${v.evento}` : NOME_MOTIVO[v.motivo];
}

// ---------------------------------------------------------------- quanto custou (29/12, fundadora)
// Depois da viagem a pessoa diz quanto pagou de passagem e de hospedagem (total, em reais).
// Fica em trip_spend: só quem está na viagem vê. A hospedagem entra, sem nome, na média por noite (D-114).
const TOTAL_INFORMADO = { passagem: 'Passagem (total)', hospedagem: 'Hospedagem (total)' } as const;
export type CustoInformado = { passagem: number; hospedagem: number };
export async function custoInformado(tripId: string): Promise<CustoInformado> {
  const { data } = await supabase.from('trip_spend').select('categoria, valor_centavos').eq('trip_id', tripId).in('descricao', Object.values(TOTAL_INFORMADO));
  const r: CustoInformado = { passagem: 0, hospedagem: 0 };
  for (const g of (data ?? []) as { categoria: keyof CustoInformado; valor_centavos: number }[]) if (g.categoria in r) r[g.categoria] = g.valor_centavos;
  return r;
}
export async function informarCusto(tripId: string, cat: keyof CustoInformado, centavos: number, data: string): Promise<boolean> {
  const apagou = await supabase.from('trip_spend').delete().eq('trip_id', tripId).eq('descricao', TOTAL_INFORMADO[cat]);
  if (apagou.error) return false;
  if (!centavos) return true;
  const { error } = await supabase.from('trip_spend').insert({
    trip_id: tripId, data, categoria: cat, descricao: TOTAL_INFORMADO[cat], valor_centavos: centavos,
    moeda: 'BRL', moeda_ref: 'BRL', valor_ref_centavos: centavos, criado_por: await eu(),
  });
  return !error;
}

/** 29/12 (fundadora): no "Quanto custou" da viagem que passou, onde ficou, o link e onde reservou. Ajuda quem vai depois. */
export type Plataforma = 'booking' | 'airbnb' | 'direto' | 'decolar' | 'hoteis' | 'outro';
export interface OndeFiquei { nome: string; link: string | null; plataforma: Plataforma | null }
export async function ondeFiquei(tripId: string): Promise<OndeFiquei | null> {
  const { data } = await supabase.from('trip_lodging').select('nome, link_mapa, plataforma').eq('trip_id', tripId).maybeSingle();
  const d = data as { nome: string; link_mapa: string | null; plataforma: Plataforma | null } | null;
  return d ? { nome: d.nome, link: d.link_mapa, plataforma: d.plataforma } : null;
}
export async function salvarOndeFiquei(tripId: string, o: OndeFiquei, diaria: number, noites: number, checkin: string): Promise<boolean> {
  const uid = await eu();
  const ponto = o.link ? pontoDoLink(o.link) : null;
  const checkout = new Date(Date.parse(checkin + 'T12:00:00Z') + noites * 864e5).toISOString().slice(0, 10);
  const { error } = await supabase.from('trip_lodging').upsert({
    trip_id: tripId, hotel_id: ponto ? `informado:${ponto.lat.toFixed(5)},${ponto.lon.toFixed(5)}` : `informado:${o.nome.toLowerCase().slice(0, 80)}`,
    nome: o.nome, lat: ponto?.lat ?? null, lon: ponto?.lon ?? null, checkin, checkout, total_centavos: diaria * noites, moeda: 'BRL',
    fonte: 'informado por você', cotado_em: new Date().toISOString(), escolhido_por: uid, link_mapa: o.link, diaria_centavos: diaria || null, plataforma: o.plataforma,
  });
  return !error;
}

/** Põe as paradas do dia numa nova ordem (29/12): cada uma assume a posição, o período e o horário da que estava ali. */
export async function reordenarDia(doDia: Item[], ordem: number[]) {
  await Promise.all(ordem.map((k, pos) => {
    const it = doDia[k]!; const lugar = doDia[pos]!;
    if (k === pos) return null;
    return supabase.from('trip_items').update({ ordem: lugar.ordem, periodo: lugar.periodo, hora: lugar.hora ?? null, automatico: false }).eq('id', it.id);
  }));
  if (doDia[0]) await registrar(doDia[0].trip_id, `Reorganizou o dia ${doDia[0].dia} pelo caminho mais curto.`);
}

/** D-187: a pessoa viu o aviso de horário e escolheu manter a parada onde está (vale para todos da viagem). */
export async function manterApesarDoHorario(it: Item) {
  await supabase.from('trip_items').update({ horario_ciente: true }).eq('id', it.id);
  await registrar(it.trip_id, `Manteve ${nome(it.place_id)} no horário escolhido.`);
}
/** D-187: leva a parada para o dia, período e hora em que o lugar abre (a alternativa do aviso), num toque. */
export async function moverParaOHorario(it: Item, dia: number, periodo: string, hora: string | null) {
  const ordem = await ordemNoDia(it.trip_id, dia, periodo);
  await supabase.from('trip_items').update({ dia, periodo, ordem, hora, automatico: false, horario_ciente: false }).eq('id', it.id);
  await registrar(it.trip_id, `Mudou ${nome(it.place_id)} para o dia ${dia}${hora ? `, ${hora}` : ''}, quando está aberto.`);
}
