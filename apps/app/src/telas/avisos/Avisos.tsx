import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useSessao } from '../../conta/servico';
import { listarViagens } from '../../lib/viagens';
import { minhasAmizades } from '../../lib/social';
import { meuUsuario } from '../../lib/usuario';
import { hojeISO } from '../viagens/jornada';
import { reacoesNasMinhasFotos } from '../../lib/fotoSocial';
import { climaDaViagem, resumoDoClima } from '../../lib/clima';
import { levarPeloClima } from '../../lib/mala';
import { destinoPorId } from '../../lib/lugares';
import { Abas } from '../../ui/abas';
import { Voltar } from '../../ui/pecas';
import '../../styles/avisos.css';

/**
 * Avisos (28/12, organização): a terceira aba do menu. Junta o que espera resposta de quem tem conta
 * (convites, pedidos de amizade), a viagem que está chegando e o "como foi" depois da volta.
 * Só dado real da conta; lido/não lido fica neste aparelho.
 */
export interface Aviso { id: string; titulo: string; texto: string; ir: string; tipo: 'convite' | 'amigo' | 'viagem' | 'volta' | 'conta' | 'curtida' | 'comentario' | 'clima' }

const CHAVE = 'voala.avisos.lidos';
const lidos = (): Set<string> => { try { return new Set(JSON.parse(localStorage.getItem(CHAVE) ?? '[]') as string[]); } catch { return new Set(); } };
const guardarLidos = (s: Set<string>) => { try { localStorage.setItem(CHAVE, JSON.stringify([...s].slice(-200))); } catch { /* sem armazenamento */ } };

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

export function Avisos() {
  const navegar = useNavigate();
  const sessao = useSessao();
  const [lista, setLista] = useState<Aviso[] | null>(null);
  const [lido, setLido] = useState<Set<string>>(lidos);
  const [so, setSo] = useState<'todas' | 'novas'>('todas');
  useEffect(() => { if (sessao) void carregarAvisos(true).then(setLista); else if (sessao === null) setLista([]); }, [sessao]);
  const marcar = (ids: string[]) => { const s = new Set(lido); ids.forEach((i) => s.add(i)); setLido(s); guardarLidos(s); window.dispatchEvent(new Event('voala-avisos')); };
  const novas = (lista ?? []).filter((a) => !lido.has(a.id));
  const vistos = so === 'novas' ? novas : lista ?? [];
  return (
    <main className="tela avisos" data-tela="avisos" data-real="avisos">
      <div className="avisos-corpo">
        <Voltar para="/pessoa/eu" rotulo="Início" />
        <h1>Notificações</h1>
        {lista?.length ? (
          <div className="avisos-filtros">
            <button type="button" className={`r-btn avisos-chip ${so === 'todas' ? 'sel' : ''}`} aria-pressed={so === 'todas'} onClick={() => setSo('todas')}>Todos</button>
            <button type="button" className={`r-btn avisos-chip ${so === 'novas' ? 'sel' : ''}`} aria-pressed={so === 'novas'} onClick={() => setSo('novas')}>Não lidos{novas.length ? ` · ${novas.length}` : ''}</button>
            {novas.length ? <button type="button" className="r-btn avisos-ler" onClick={() => marcar(novas.map((a) => a.id))}>Marcar como lidos</button> : null}
          </div>
        ) : null}
        {lista === null ? <div className="avisos-cartao carregando" aria-busy="true" /> : vistos.length ? (
          <ul className="avisos-cartao">
            {vistos.map((a) => (
              <li key={a.id}>
                <button type="button" className="r-btn" onClick={() => { marcar([a.id]); navegar(a.ir); }}>
                  <span className={`avisos-marca ${a.tipo}`} aria-hidden="true"><Marca tipo={a.tipo} /></span>
                  <span className="t"><b>{a.titulo}</b><small>{a.texto}</small></span>
                  {!lido.has(a.id) ? <span className="ponto" aria-label="Não lido" /> : null}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="avisos-vazio">
            <b>{so === 'novas' ? 'Tudo lido' : 'Nenhum aviso por enquanto'}</b>
            <span>Curtidas, amigos e o clima da viagem aparecem aqui.</span>
          </div>
        )}
      </div>
      <Abas ativa="avisos" />
    </main>
  );
}

function Marca({ tipo }: { tipo: Aviso['tipo'] }) {
  const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <svg width="22" height="22" viewBox="0 0 24 24">
      {tipo === 'convite' ? <><rect {...p} x="3.5" y="6" width="17" height="12" rx="2" /><path {...p} d="m4 7 8 6 8-6" /></> : null}
      {tipo === 'amigo' ? <><circle {...p} cx="9" cy="9" r="3.2" /><path {...p} d="M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6M16 7.5v5M13.5 10h5" /></> : null}
      {tipo === 'viagem' ? <path {...p} d="M2.5 13.5 21 6l-3.5 13-5-4.5-3 3v-5L19 7" /> : null}
      {tipo === 'volta' ? <><rect {...p} x="3.5" y="6.5" width="17" height="12" rx="2.5" /><circle {...p} cx="12" cy="12.5" r="3.2" /><path {...p} d="M9 6.5 10.2 4.5h3.6L15 6.5" /></> : null}
      {tipo === 'curtida' ? <path {...p} d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /> : null}
      {tipo === 'comentario' ? <path {...p} d="M4 5h16v11H9l-5 4z" /> : null}
      {tipo === 'clima' ? <><circle {...p} cx="9" cy="9" r="3.5" /><path {...p} d="M9 2.5V4M2.5 9H4M4.4 4.4l1 1M13.6 4.4l-1 1M8 20h9a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.3 1.2A3 3 0 0 0 8 20z" /></> : null}
      {tipo === 'conta' ? <><circle {...p} cx="12" cy="12" r="3.5" /><path {...p} d="M15.5 12v1.5a2.5 2.5 0 0 0 5 0V12a8.5 8.5 0 1 0-3.3 6.7" /></> : null}
    </svg>
  );
}
