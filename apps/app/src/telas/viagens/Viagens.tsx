import { fotoNaMedida } from '../../lib/fotoCommons';
import { useEffect, useState } from 'react';
import { hojeLocal } from '../../lib/datas';
import { useNavigate } from 'react-router-dom';

import { useSessao } from '../../conta/servico';
import { estadoServidor } from '../../lib/conexao';
import { aceitarConvite, listarViagens, listarViagensOuErro, sairDaViagem, type Viagem } from '../../lib/viagens';
import { supabase } from '../../lib/supabase';
import { Abas } from '../../ui/abas';
import { CartaoEmbarque } from '../../ui/embarque';
import { FotosQuePassam } from '../../ui/FotosQuePassam';
import { meusRoteirosSalvos } from '../../lib/roteiroPublico';
import { usePlano } from '../../state/plano';
import DESTINOS from '../../dados/destinos.json';
import { destinoPorNome } from '../../lib/lugares';
import { DESTINOS_COM_FOTO, FotoDestino, FotoLugar } from '../../ui/foto';
import { Info } from '../../ui/info';
import { BotaoContorno, BotaoPrincipal } from '../../ui/pecas';
import { perfilPublico } from '../../lib/social';
import { periodo, Rotulo } from './comum';
import { PertoDeVoce } from '../s25/PertoDeVoce';
import { BotaoFavoritos } from '../s25/Inicio';
import { meusFavoritos, type Favorito } from '../../lib/social';
import { meuUsuario } from '../../lib/usuario';
import { Avatar } from '../../ui/avatar';
import { cancelarExclusao, estadoExclusao } from '../../lib/privacidade';

/** Viagens: as minhas (e convites), as que os amigos compartilharam, e criar uma nova. */
export function Viagens() {
  const [salvos, setSalvos] = useState<Awaited<ReturnType<typeof meusRoteirosSalvos>>>([]);
  useEffect(() => { void meusRoteirosSalvos().then(setSalvos); }, []);
  const { origem } = usePlano();
  const navegar = useNavigate();
  const sessao = useSessao();
  const [dados, setDados] = useState<Awaited<ReturnType<typeof listarViagens>> | null>(null);
  // 01/01/2027: falha do banco mostra "não deu" com tentar de novo (antes ficava "Nenhuma viagem marcada").
  const [falhou, setFalhou] = useState(false);
  const carregar = () => { setFalhou(false); void listarViagensOuErro().then(setDados, () => setFalhou(true)); };
  // Andamento de cada viagem: paradas no roteiro, hospedagem escolhida e quanto do orçamento já foi guardado.
  const [falhas, setFalhas] = useState<Set<string>>(new Set());
  const [aba, setAba] = useState<'proximas' | 'feitas' | 'salvas'>('proximas');
  // Vieram do Início (28/12): aviso de exclusão da conta (LGPD) e o coração dos favoritos.
  const [exclusao, setExclusao] = useState<Date | null>(null);
  const [favs, setFavs] = useState<Favorito[]>([]);
  const [eu, setEu] = useState<{ username: string | null; nome: string } | null>(null);
  useEffect(() => { if (!sessao) return; void estadoExclusao().then((e) => setExclusao(e?.apagaEm ?? null)); void meusFavoritos().then(setFavs); void meuUsuario().then(setEu); }, [sessao]);
  const [andamento, setAndamento] = useState<Map<string, { paradas: number; hosp: boolean; pct: number | null }>>(new Map());
  // O que dá vontade: os lugares mais conhecidos do roteiro e quantas experiências únicas a cidade tem.
  const [desejo, setDesejo] = useState<Map<string, { lugares: string[]; total: number; experiencias: number }>>(new Map());
  useEffect(() => {
    const ids = (dados?.minhas ?? []).filter((v) => v.status === 'ativo').map((v) => v.id);
    if (!ids.length) return;
    void Promise.all([
      supabase.from('trip_items').select('trip_id').in('trip_id', ids),
      supabase.from('trip_lodging').select('trip_id').in('trip_id', ids),
      supabase.from('trips').select('id, orcamento_centavos, guardado_centavos').in('id', ids),
    ]).then(([itens, hosp, trips]) => {
      const m = new Map<string, { paradas: number; hosp: boolean; pct: number | null }>();
      for (const t of (trips.data ?? []) as { id: string; orcamento_centavos: number | null; guardado_centavos: number | null }[]) {
        m.set(t.id, { paradas: 0, hosp: false, pct: t.orcamento_centavos ? Math.min(100, Math.round(((t.guardado_centavos ?? 0) / t.orcamento_centavos) * 100)) : null });
      }
      for (const r of (itens.data ?? []) as { trip_id: string }[]) { const x = m.get(r.trip_id); if (x) x.paradas++; }
      for (const r of (hosp.data ?? []) as { trip_id: string }[]) { const x = m.get(r.trip_id); if (x) x.hosp = true; }
      setAndamento(m);
    });
    void (async () => {
      const ativas = (dados?.minhas ?? []).filter((v) => v.status === 'ativo');
      const destinos = [...new Set(ativas.map((v) => v.destino_id).filter((d): d is string => Boolean(d)))];
      const [itens, exps] = await Promise.all([
        supabase.from('trip_items').select('trip_id, place_id').in('trip_id', ids).not('place_id', 'like', 'livre-%').limit(2000),
        destinos.length ? supabase.from('experiencias').select('destino_id').eq('ativo', true).in('destino_id', destinos) : Promise.resolve({ data: [] }),
      ]);
      const linhas = (itens.data ?? []) as { trip_id: string; place_id: string }[];
      const lugIds = [...new Set(linhas.map((l) => l.place_id))].slice(0, 400);
      const { data: lug } = lugIds.length ? await supabase.from('lugares').select('id, nome, fama').in('id', lugIds) : { data: [] };
      const info = new Map(((lug ?? []) as { id: string; nome: string; fama: number | null }[]).map((l) => [l.id, l]));
      const porDestino = new Map<string, number>();
      for (const e of (exps.data ?? []) as { destino_id: string }[]) porDestino.set(e.destino_id, (porDestino.get(e.destino_id) ?? 0) + 1);
      const d = new Map<string, { lugares: string[]; total: number; experiencias: number }>();
      for (const v of ativas) {
        const doRoteiro = linhas.filter((l) => l.trip_id === v.id).map((l) => info.get(l.place_id)).filter((x): x is { id: string; nome: string; fama: number | null } => Boolean(x));
        const top = [...new Map(doRoteiro.map((x) => [x.nome, x])).values()].sort((a, b) => (b.fama ?? 0) - (a.fama ?? 0)).slice(0, 2).map((x) => x.nome);
        d.set(v.id, { lugares: top, total: doRoteiro.length, experiencias: v.destino_id ? porDestino.get(v.destino_id) ?? 0 : 0 });
      }
      setDesejo(d);
    })();
  }, [dados]);
  useEffect(() => {
    if (sessao) carregar();
  }, [sessao]);
  // Foto de cada cartão (pedido da fundadora, 26/12): um lugar do roteiro daquela viagem, sem repetir foto na tela.
  // Sem roteiro com foto, a da cidade (só uma vez; a segunda viagem para a mesma cidade usa outro lugar dela).
  const [fotos, setFotos] = useState<Map<string, { foto: string; nome: string }>>(new Map());
  const [quemChamou, setQuemChamou] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    const todas = [...(dados?.minhas ?? []), ...(dados?.deAmigos ?? [])];
    if (!todas.length) return;
    void (async () => {
      const ids = todas.map((v) => v.id);
      const destinos = [...new Set(todas.map((v) => v.destino_id).filter((d): d is string => Boolean(d)))];
      const [itens, daCidade] = await Promise.all([
        supabase.from('trip_items').select('trip_id, place_id').in('trip_id', ids).not('place_id', 'like', 'livre-%').limit(2000),
        destinos.length ? supabase.from('lugares').select('id, nome, foto, fama, destino_id').in('destino_id', destinos).eq('ativo', true).not('foto', 'is', null)
          .in('categoria', ['praias', 'parques', 'atracoes', 'mercados', 'cultura', 'historico', 'museus']).order('fama', { ascending: false, nullsFirst: false }).limit(60) : Promise.resolve({ data: [] }),
      ]);
      const linhas = (itens.data ?? []) as { trip_id: string; place_id: string }[];
      const lugIds = [...new Set(linhas.map((l) => l.place_id))].slice(0, 400);
      const { data: lug } = lugIds.length ? await supabase.from('lugares').select('id, nome, foto, fama').in('id', lugIds).not('foto', 'is', null) : { data: [] };
      type L = { id: string; nome: string; foto: string; fama: number | null; destino_id?: string };
      const porId = new Map(((lug ?? []) as L[]).map((l) => [l.id, l]));
      const cidade = (daCidade.data ?? []) as L[];
      const usadas = new Set<string>();
      const m = new Map<string, { foto: string; nome: string }>();
      for (const v of todas) {
        const doRoteiro = linhas.filter((l) => l.trip_id === v.id).map((l) => porId.get(l.place_id)).filter((x): x is L => Boolean(x))
          .sort((a, b) => (b.fama ?? 0) - (a.fama ?? 0));
        const opcoes = [...doRoteiro, ...cidade.filter((c) => c.destino_id === v.destino_id)];
        const escolha = opcoes.find((o) => !usadas.has(o.foto));
        if (escolha) { usadas.add(escolha.foto); m.set(v.id, { foto: escolha.foto, nome: escolha.nome }); }
      }
      setFotos(m);
      const donos = [...new Set((dados?.minhas ?? []).filter((v) => v.status === 'convidado').map((v) => v.user_id))];
      const nomes = await Promise.all(donos.map((d) => perfilPublico(d).then((p) => [d, p?.display_name?.split(' ')[0] ?? ''] as const)));
      setQuemChamou(new Map(nomes.filter(([, n]) => n)));
    })();
  }, [dados]);
  /** Foto do cartão: a escolhida acima; sem ela (ou se não carregar), a da cidade. */
  const Foto = ({ v, proporcao, prioridade = false }: { v: Viagem; proporcao: string; prioridade?: boolean }) => {
    const f = fotos.get(v.id);
    // A foto alta do topo é a principal da tela: carrega já e na frente das fileiras de baixo.
    return f && !falhas.has(v.id) ? <img {...fotoNaMedida(f.foto)} alt="" loading={prioridade ? 'eager' : 'lazy'} fetchPriority={prioridade ? 'high' : 'auto'} onError={() => setFalhas((x) => new Set(x).add(v.id))} style={{ display: 'block', width: '100%', aspectRatio: proporcao, objectFit: 'cover' }} />
      : <FotoLugar id={v.destino} proporcao={proporcao} credito={false} compacto prioridade={prioridade} />;
  };

  if (sessao === null) return <ViagensSemConta />;

  const situacao = (v: Viagem): { texto: string; cor: string } => {
    const hoje = hojeLocal();
    const fim = new Date(Date.parse(`${v.data_ida}T12:00:00Z`) + v.noites * 86_400_000).toISOString().slice(0, 10);
    if (hoje > fim) return { texto: 'Viagem feita', cor: 'var(--texto-sec)' };
    if (hoje >= v.data_ida) return { texto: 'Acontecendo agora', cor: 'var(--verde)' };
    const d = Math.round((Date.parse(`${v.data_ida}T12:00:00Z`) - Date.parse(`${hoje}T12:00:00Z`)) / 86_400_000);
    return { texto: d === 1 ? 'Falta 1 dia' : `Faltam ${d} dias`, cor: 'var(--azul)' };
  };
  const grupo = (v: Viagem): 'agora' | 'proximas' | 'feitas' => {
    const t = situacao(v).texto;
    return t === 'Viagem feita' ? 'feitas' : t === 'Acontecendo agora' ? 'agora' : 'proximas';
  };
  const convites = dados?.minhas.filter((v) => v.status === 'convidado') ?? [];
  const ativas = dados?.minhas.filter((v) => v.status === 'ativo') ?? [];
  // Visual limpo (D-100): cada viagem é uma foto com o nome, a data e a contagem. O resto fica dentro da viagem.
  const Cartao = ({ v, extra }: { v: Viagem; extra?: string }) => (
    <button type="button" className="r-btn viagem-cartao" onClick={() => navegar(`/viagem/${v.id}`)} aria-label={`${v.destino}: ${extra ?? situacao(v).texto}`}
      style={{ display: 'block', width: '100%', textAlign: 'left', padding: '6px 0' }}>
      <span style={{ position: 'relative', display: 'block', borderRadius: '20px', overflow: 'hidden' }}>
        <Foto v={v} proporcao="16 / 7" />
        <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '32px 16px 12px', background: 'linear-gradient(0deg, rgba(0,0,0,.72) 0%, rgba(0,0,0,0) 100%)', color: '#fff' }}>
          <span style={{ display: 'block', font: "700 20px/24px 'Inter'", letterSpacing: '-0.02em' }}>{v.destino}</span>
          <span style={{ display: 'block', fontSize: '13px', opacity: 0.92 }}>{periodo(v.data_ida, v.noites)} · {extra ?? situacao(v).texto}</span>
        </span>
      </span>
    </button>
  );

  /** Na foto: "Dia 3 de 6" durante a viagem; antes, a contagem regressiva. */
  const rotuloFoto = (v: Viagem) => {
    if (situacao(v).texto !== 'Acontecendo agora') return situacao(v).texto;
    const dia = Math.round((Date.parse(`${hojeLocal()}T12:00:00Z`) - Date.parse(`${v.data_ida}T12:00:00Z`)) / 86_400_000) + 1;
    return `Dia ${dia} de ${v.noites + 1}`;
  };
  /** A viagem mais próxima em destaque: foto grande, contagem e o que tem no roteiro. */
  /** Story (D-143): antes, a contagem; durante, o dia da viagem. */
  const storyDe = (v: Viagem) => {
    const d = Math.round((Date.parse(`${v.data_ida}T12:00:00Z`) - Date.parse(`${hojeLocal()}T12:00:00Z`)) / 86_400_000);
    if (d < 0) return { id: v.id, numero: `Dia ${1 - d}`, legenda: `de ${v.noites + 1} em ${v.destino}` };
    return { id: v.id, numero: d === 0 ? 'Hoje' : String(d), legenda: d === 0 ? 'é dia de embarcar' : d === 1 ? 'dia para embarcar' : 'dias para embarcar' };
  };
  const CartaoDestaque = ({ v, papel }: { v: Viagem; papel?: string }) => (
    // 27/12: a viagem em destaque é um cartão de embarque, igual ao do Início.
    <CartaoEmbarque destino={v.destino} destinoId={v.destino_id ?? null} origem={origem?.nome} dataIda={v.data_ida} noites={v.noites}
      topo={papel ?? null} selo={rotuloFoto(v)} aoTocar={() => navegar(`/viagem/${v.id}`)} rotulo={`${v.destino}: ${situacao(v).texto}`} story={storyDe(v)} />
  );

  /** Viagem em foto alta (28/12): selo com a contagem no canto e o destino grande embaixo. */
  const CartaoAlto = ({ v, extra }: { v: Viagem; extra?: string }) => (
    <button type="button" className="r-btn vg-alto" onClick={() => navegar(`/viagem/${v.id}`)} aria-label={`${v.destino}: ${extra ?? situacao(v).texto}`}>
      <Foto v={v} proporcao="4 / 5" prioridade />
      <span className="vg-selo">{rotuloFoto(v)}</span>
      <span className="vg-alto-pe"><b>{v.destino}</b><small>{periodo(v.data_ida, v.noites)}{extra ? ` · ${extra}` : ''}</small></span>
    </button>
  );

  /** Demais viagens (28/12, fundadora: "essa parte não está legal"): lista com foto pequena, todas à vista. */
  const LinhaViagem = ({ v, extra }: { v: Viagem; extra?: string }) => (
    <button type="button" className="r-btn vg-linha-viagem" onClick={() => navegar(`/viagem/${v.id}`)} aria-label={`${v.destino}: ${extra ?? situacao(v).texto}`}>
      <span className="vg-linha-foto"><Foto v={v} proporcao="1 / 1" /></span>
      <span className="vg-linha-t"><b>{v.destino}</b><small>{periodo(v.data_ida, v.noites)}{extra ? ` · ${extra}` : ''}</small></span>
      <span className="vg-linha-selo">{rotuloFoto(v)}</span>
    </button>
  );
  /** A primeira em foto grande; as outras em lista. */
  const Pilha = ({ lista, rotulo }: { lista: Viagem[]; rotulo: string }) => (
    <div className="vg-pilha" role="list" aria-label={rotulo}>
      {lista.map((v, i) => <div role="listitem" key={v.id}>{i === 0 ? <CartaoAlto v={v} extra={papelDe(v)} /> : <LinhaViagem v={v} extra={papelDe(v)} />}</div>)}
    </div>
  );
  const papelDe = (v: Viagem) => { const pp = (v as Viagem & { papel?: string }).papel; return !pp || pp === 'dono' ? undefined : pp === 'editor' ? 'Você planeja junto' : 'Você acompanha'; };

  return (
    <main className="tela" data-tela="viagens" data-real="viagens">
      <div style={{ padding: 'calc(20px + env(safe-area-inset-top)) 20px 0' }}>
        {/* 28/12 (fundadora: "nada organizado"): título com +, três abas e só os cartões. Ideias de destino ficam no Descobrir. */}
        {/* 28/12: Viagens é a terceira aba (perfil, avisos e "planejar" ficam no Início). Título, +, abas e as viagens em fotos. */}
        <div className="vg-cab">
          <h1 style={{ ...titulo, margin: 0 }}>Minhas viagens</h1>
          <button type="button" className="r-btn vg-nova" aria-label="Nova viagem" onClick={() => navegar('/viagens/nova')} style={{ borderRadius: '50%' }}>
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
          </button>
        </div>
        {convites.length ? (
          <div className="viagens-grupo viagens-convites">
            <Rotulo>Convites</Rotulo>
            {/* Convite compacto (26/12): foto pequena, quem chamou e duas ações. A viagem dela vem logo abaixo, à vista. */}
            {convites.map((v) => (
              <div key={v.id} className="convite">
                <span className="convite-foto"><Foto v={v} proporcao="1 / 1" /></span>
                <div className="convite-texto">
                  <b>{v.destino}</b>
                  <span>{quemChamou.get(v.user_id) ? `${quemChamou.get(v.user_id)} te chamou para ` : 'Convite para '}{v.papel === 'editor' ? 'planejar junto' : 'acompanhar'}</span>
                  <span className="convite-data">{periodo(v.data_ida, v.noites)}</span>
                  <div className="convite-acoes">
                    <button type="button" className="r-btn convite-entrar" onClick={() => void aceitarConvite(v.id).then(carregar)}>Entrar</button>
                    <button type="button" className="r-btn convite-recusar" onClick={() => void sairDaViagem(v.id).then(carregar)}>Recusar</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : null}
        {(() => {
          const prox = ativas.filter((v) => grupo(v) !== 'feitas').sort((x, y) => x.data_ida.localeCompare(y.data_ida));
          const feitas = ativas.filter((v) => grupo(v) === 'feitas').sort((x, y) => y.data_ida.localeCompare(x.data_ida));
          const nSalvas = salvos.length + (dados?.deAmigos.length ?? 0);
          const abas = [{ id: 'proximas', nome: 'Próximas', n: prox.length }, { id: 'feitas', nome: 'Já feitas', n: feitas.length }, { id: 'salvas', nome: 'Salvas', n: nSalvas }] as const;
          return (
            <>
              <div role="tablist" aria-label="Viagens" className="vg-abas">
                {abas.map((x) => <button key={x.id} type="button" role="tab" aria-selected={aba === x.id} className={`r-btn vg-aba ${aba === x.id ? 'sel' : ''}`} onClick={() => setAba(x.id)}>{x.nome}{x.n ? <span>{x.n}</span> : null}</button>)}
              </div>
              {!dados && falhou ? (
                <div role="alert" className="vit-sem-rede">
                  <p>Não deu para abrir suas viagens agora.</p>
                  <button type="button" className="r-btn" onClick={carregar}>Tentar de novo</button>
                </div>
              ) : !dados ? <p className="vg-vazio">Carregando…</p> : null}
              {dados && aba === 'proximas' ? (prox.length ? (
                <Pilha lista={prox} rotulo="Próximas viagens" />
              ) : (
                <div className="vg-vazio-cartao">
                  {estadoServidor() === 'fora' ? <b>Suas viagens aparecem quando a conexão voltar.</b> : <>
                  <b>Nenhuma viagem marcada</b>
                  <span>Escolha um destino e monte o roteiro.</span>
                  <BotaoPrincipal onClick={() => navegar('/viagens/nova')}>Nova viagem</BotaoPrincipal></>}
                </div>
              )) : null}
              {dados && aba === 'feitas' ? (
                <div className="vg-lista">
                  {feitas.length ? <Pilha lista={feitas} rotulo="Viagens feitas" /> : null}
                  <button type="button" className="r-btn vg-linha" aria-label="Registrar viagem que já fiz" onClick={() => navegar('/viagens/ja-fiz')}>+ Registrar viagem que já fiz</button>
                </div>
              ) : null}
              {dados && aba === 'salvas' ? (
                <div className="vg-lista">
                  {salvos.map((r) => (
                    <button key={r.id} type="button" className="r-btn viagem-cartao" onClick={() => navegar(`/r/${r.id}`)} aria-label={`Roteiro de ${r.noites + 1} dias em ${r.destino}`}
                      style={{ display: 'block', width: '100%', textAlign: 'left', padding: '6px 0' }}>
                      <span style={{ position: 'relative', display: 'block', height: '150px', borderRadius: '20px', overflow: 'hidden', background: 'var(--fundo-escuro)' }}>
                        <FotosQuePassam destinoId={r.destino_id} nome={r.destino} />
                        <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 2, padding: '32px 16px 12px', background: 'linear-gradient(0deg, rgba(0,0,0,.72) 0%, rgba(0,0,0,0) 100%)', color: '#fff', pointerEvents: 'none' }}>
                          <span style={{ display: 'block', font: "700 20px/24px 'Inter'", letterSpacing: '-0.02em' }}>{r.noites + 1} dias em {r.destino}</span>
                          <span style={{ display: 'block', fontSize: '13px', opacity: 0.92 }}>Roteiro de {r.usuario ? `@${r.usuario}` : r.autor}</span>
                        </span>
                      </span>
                    </button>
                  ))}
                  {(dados.deAmigos ?? []).map((v) => <Cartao key={v.id} v={v} extra="De um amigo" />)}
                  {!nSalvas ? <p className="vg-vazio">Roteiros de amigos e de quem você segue aparecem aqui.</p> : null}
                </div>
              ) : null}
            </>
          );
        })()}
        {(() => { const agora = ativas.find((v) => grupo(v) === 'agora'); return aba === 'proximas' && agora?.destino_id ? <PertoDeVoce destinoId={agora.destino_id} proxima={null} tirar={[]} /> : null; })()}
        <div style={{ height: '24px' }} />
      </div>
      <Abas ativa="viagem" />
    </main>
  );
}

/** O que dá vontade: lugares conhecidos do roteiro e experiências únicas da cidade. */
function Desejo({ d, grande = false }: { d?: { lugares: string[]; total: number; experiencias: number }; grande?: boolean }) {
  if (!d || (!d.lugares.length && !d.experiencias)) return null;
  const mais = d.total - d.lugares.length;
  return (
    <span style={{ display: 'block', marginTop: grande ? '10px' : '4px', fontSize: grande ? '15px' : '13px', lineHeight: grande ? '21px' : '18px' }}>
      {d.lugares.length ? <span style={{ display: 'block' }}>Inclui <b>{d.lugares.join(', ')}</b>{mais > 0 ? ` e mais ${mais}` : ''}</span> : null}
      {d.experiencias ? <span style={{ display: 'block', color: 'var(--azul)', fontWeight: 600 }}>{d.experiencias} {d.experiencias === 1 ? 'experiência que só existe lá' : 'experiências que só existem lá'}</span> : null}
    </span>
  );
}

/** Andamento em uma linha: o próximo passo (ou "Tudo pronto") e uma barra fina com o quanto já está preparado. */
function Andamento({ a, feita }: { a?: { paradas: number; hosp: boolean; pct: number | null }; feita: boolean }) {
  if (!a || feita) return null;
  const passos = [a.paradas > 0, a.hosp, a.pct !== null && a.pct >= 100];
  const feitos = passos.filter(Boolean).length;
  const proximo = !passos[0] ? 'Próximo: montar o roteiro' : !passos[1] ? 'Próximo: escolher hospedagem' : a.pct === null ? 'Próximo: definir o orçamento' : !passos[2] ? `Próximo: guardar (${a.pct}% até agora)` : null;
  return (
    <span style={{ display: 'block', marginTop: '6px' }}>
      <span style={{ display: 'inline-block', padding: '3px 10px', borderRadius: '999px', fontSize: '13px', fontWeight: 600, background: 'var(--cartao-1)', color: proximo ? 'var(--texto-sec)' : 'var(--verde)' }}>{proximo ?? 'Tudo pronto'}</span>
      <span aria-hidden="true" style={{ display: 'block', height: '4px', marginTop: '6px', borderRadius: '2px', background: 'var(--linha)', overflow: 'hidden' }}>
        <span style={{ display: 'block', width: `${(feitos / 3) * 100}%`, height: '100%', background: feitos === 3 ? 'var(--verde)' : 'var(--azul)' }} />
      </span>
    </span>
  );
}

const titulo = { margin: '6px 0 0', font: "600 28px/33px 'Inter'", letterSpacing: '-0.02em' } as const;

/**
 * Sem conta: em vez de só pedir cadastro, mostra destinos com foto real que abrem a Nova viagem.
 * A Nova viagem funciona sem conta (guarda o rascunho e pede a conta só ao salvar).
 */
const COM_FOTO = (DESTINOS as { destinos: { nome: string; pais: string; foto?: string | null }[] }).destinos
  .filter((d) => d.foto && DESTINOS_COM_FOTO.includes(d.foto));

function ViagensSemConta() {
  const navegar = useNavigate();
  const comecar = async (nome: string) => {
    const achado = await destinoPorNome(nome);
    navegar(achado ? `/viagens/nova?d=${achado.id}` : '/viagens/nova');
  };
  return (
    <main className="tela" data-tela="viagens" data-real="viagens">
      <div style={{ padding: 'calc(20px + env(safe-area-inset-top)) 20px 24px' }}>
        <h1 style={titulo}>Para onde vai a próxima viagem?</h1>
        <p style={{ fontSize: '16px', lineHeight: '24px', margin: '6px 0 0' }}>Escolha um destino e monte tudo. A conta fica para o fim.</p>
        <div role="list" aria-label="Destinos para começar" className="viagens-destinos">
          {COM_FOTO.slice(0, 12).map((d) => (
            <div role="listitem" key={d.nome} style={{ display: 'contents' }}>
              <button type="button" className="r-btn" onClick={() => void comecar(d.nome)} aria-label={`Planejar viagem para ${d.nome}`}
                style={{ position: 'relative', width: '100%', aspectRatio: '4 / 5', overflow: 'hidden', borderRadius: '16px', background: 'var(--cartao-2)' }}>
                <FotoDestino nome={d.foto ?? d.nome} credito={false} />
                <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 2, padding: '36px 12px 12px', background: 'linear-gradient(180deg, rgba(0,0,0,0), rgba(0,0,0,.82))', color: '#fff', textAlign: 'left' }}>
                  <b style={{ display: 'block', font: "600 18px/22px 'Inter'", letterSpacing: '-0.02em' }}>{d.nome}</b>
                  <span style={{ display: 'block', fontSize: '13px', opacity: 0.92 }}>{d.pais}</span>
                </span>
              </button>
            </div>
          ))}
        </div>
        <Info rotulo="Fonte das fotos" style={{ marginTop: '8px' }}>Fotos: Wikimedia Commons, com autor e licença em cada foto.</Info>
        <button type="button" className="r-btn" onClick={() => navegar('/viagens/nova')} style={{ minHeight: '44px', marginTop: '6px', color: 'var(--azul)', fontWeight: 600 }}>Outro destino</button>
      </div>
      <div className="rodape" style={{ padding: '10px 20px', borderTop: '1px solid var(--linha)', background: 'var(--fundo)', bottom: 'calc(64px + env(safe-area-inset-bottom))' }}>
        <BotaoPrincipal onClick={() => navegar('/conta/criar')}>Criar conta</BotaoPrincipal>
        <div style={{ marginTop: '8px' }}><BotaoContorno onClick={() => navegar('/entrar')}>Já tenho conta · Entrar</BotaoContorno></div>
      </div>
      <Abas ativa="viagem" logoAbaixoDoRodape />
    </main>
  );
}
