import { MapaGoogle } from '../../ui/mapaGoogle';
import React, { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { hojeLocal } from '../../lib/datas';
import { Check } from '../../ui/check';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { buscarParaOndeDa } from '../../lib/paraOndeDa';
import { usePlano } from '../../state/plano';
import { carregarPerfil } from '../../conta/servico';
import { FotoMini } from '../../ui/fotoMini';
import { nomeLugar } from '../../lib/nomeLugar';

import PRECOS from '../../dados/precos-paris.json';
import type { Precos } from '../../lib/orcamento';
import { adicionarItem, listarViagens, type Viagem } from '../../lib/viagens';

import { CATEGORIAS, DESTINO_CURADORIA, enderecoCurto, horarioLegivel, lugarPorId, OSM_ATUALIZADO_EM } from '../../lib/catalogo';
import { basePorId, CATEGORIAS_LUGAR, destinoPorId, fontesDoLugar, ID_DA_BASE, lugaresPorIds, nomeTipo, origemDoHorario, SELO_POPULARIDADE, precoVigente, mesAno, CURTIDAS_EM_ALTA, gratisNosDias, detalheVigente, refeicoesTexto, cardapioDoLugar, detalheNoCardapio, SECOES_CARDAPIO, type ItemCardapio } from '../../lib/lugares';
import { precosPagos } from '../../lib/avaliacoes';
import { dinheiro, paisPorCodigo } from '../../lib/moedas';
import { linkSeguro } from '../../lib/seguro';
import { linkWhatsApp } from '../../lib/whatsapp';
import { BotaoWhatsApp } from '../../ui/whatsapp';
import { afinidade } from '../../lib/planejador';
import { useViajante } from '../../state/viajante';
import { FotoLugar, useFotosEnviadas } from '../../ui/foto';
import { Voltar } from '../../ui/pecas';
import { Info } from '../../ui/info';
import { VideoTiktok } from '../../ui/videoTiktok';
import { abreNoPeriodo, encaixeNaViagem } from '../../lib/horario';
import { feriadosDoDestino } from '../../lib/feriados';
import { gastosDosLugares, type GastoLugar } from '../../lib/avaliacoes';
import { Avaliacoes, type ResumoAvaliacoes } from './Avaliacoes';
import { Estrelas } from '../../ui/estrelas';
import { experienciaDoLugar, type Experiencia } from '../../lib/experiencias';
import { CapaAlternativa, FotosDeQuemFoi } from './FotosDoLugar';
import { useSessao } from '../../conta/servico';

/** Detalhe do lugar: foto, categoria, endereço, horário com fonte, mapa e salvar. */
function AdicionarAViagem({ placeId, slots, destinoId, cidade: cidadeDada, horario }: { placeId: string; slots: string[]; destinoId: string | null; cidade: string | null; horario?: string | null }) {
  const navegar = useNavigate();
  const [cidade, setCidade] = useState(cidadeDada);
  useEffect(() => { let vivo = true; if (!cidadeDada && destinoId) void destinoPorId(destinoId).then((d) => { if (vivo && d) setCidade(d.nome); }); return () => { vivo = false; }; }, [cidadeDada, destinoId]);
  const sessao = useSessao();
  const [carregou, setCarregou] = useState(false);
  const [params] = useSearchParams();
  const [viagens, setViagens] = useState<Viagem[]>([]);
  const [viagem, setViagem] = useState(params.get('viagem') ?? '');
  const [dia, setDia] = useState(Number(params.get('dia') ?? 1));
  const [periodo, setPeriodo] = useState(slots[0] ?? 'afternoon');
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!sessao) return;
    void listarViagens().then((v) => {
      const hoje = hojeLocal();
      // Só viagens para a cidade deste lugar (e que ainda não acabaram).
      const editaveis = v.minhas.filter((x) => x.status === 'ativo' && x.papel !== 'leitor' && (!destinoId || x.destino_id === destinoId) && x.data_ida >= new Date(Date.parse(hoje) - x.noites * 864e5).toISOString().slice(0, 10));
      setViagens(editaveis);
      // A viagem e o dia vêm do link (ex.: "Adicionar lugar no dia 2"); ao trocar de link na mesma ficha, seguem o novo.
      const pedida = params.get('viagem');
      setViagem(pedida && editaveis.some((x) => x.id === pedida) ? pedida : editaveis[0]?.id ?? '');
      if (params.get('dia')) setDia(Number(params.get('dia')));
      setCarregou(true);
    });
  }, [params, sessao, destinoId]);
  const caixa = { marginTop: '16px' } as const;
  // D-138 (27/12, revê a D-100): na ficha, a ação principal é ir (planejar/pôr na viagem). Avaliar fica nas avaliações.
  const botao = { width: '100%', height: '48px', marginTop: '10px', font: "600 15px 'Inter'", background: 'var(--acao)', color: '#fff' } as const;
  if (sessao === undefined) return null;
  if (!sessao) {
    return (
      <div style={caixa}>
        <b style={{ font: "600 16px 'Inter'" }}>Montar uma viagem com este lugar</b>
        <p style={{ fontSize: '14px', lineHeight: '20px', margin: '6px 0 0' }}>Crie sua conta grátis para montar o roteiro.</p>
        <button type="button" className="r-btn" onClick={() => navegar('/conta/criar')} style={botao}>Criar conta</button>
        <button type="button" className="r-btn alvo-toque" onClick={() => navegar('/entrar')} style={{ display: 'block', margin: '6px auto 0', color: 'var(--azul)', fontWeight: 600 }}>Já tenho conta · Entrar</button>
      </div>
    );
  }
  if (!carregou) return null;
  // Veio de uma viagem que já passou (registrar onde foi, D-061): não oferece planejar de novo.
  if (params.get('viagem') && !viagens.some((x) => x.id === params.get('viagem'))) {
    return <p style={{ fontSize: '14px', fontWeight: 600, color: 'var(--verde)', margin: '14px 0 0' }}>Salvo na sua viagem. Conte como foi abaixo.</p>;
  }
  if (!viagens.length) {
    return (
      <div style={caixa}>

                {destinoId ? <button type="button" className="r-btn" onClick={() => navegar(`/viagens/nova?d=${destinoId}`)} style={botao}>Planejar viagem{cidade ? ` para ${cidade}` : ''}</button> : null}
      </div>
    );
  }
  const v = viagens.find((x) => x.id === viagem);
  const NOMES: Record<string, string> = { morning: 'Manhã', afternoon: 'Tarde', evening: 'Fim de tarde', night: 'Noite' };
  // D-187: o horário entra na própria escolha (opções marcadas "fechado") e, se a escolha não dá, o botão principal
  // já é a alternativa que dá. Sem horário conhecido, nada muda.
  const h = horarioNaViagem(horario, v);
  const fechadoNoDia = (n: number) => h !== null && slots.every((s) => h.abre(n, s) === false);
  const conflito = h !== null && h.abre(dia, periodo) === false;
  const alt = conflito && v ? encaixeNaViagem(horario, v.data_ida, v.noites, feriadosDoDestino(v.destino_id), { dia, periodo }, slots) : null;
  const adicionar = (d: number, p: string, hora: string | null, ciente: boolean) => void adicionarItem(viagem, placeId, d, p, false, hora, false, ciente)
    .then((ok) => { setMsg(ok ? 'Adicionado. O orçamento e o mapa já consideram este lugar.' : 'Não deu para adicionar. Confira se você pode editar esta viagem.'); if (ok) { setDia(d); setPeriodo(p); } });
  const sel = { ...{ display: 'block', width: '100%', boxSizing: 'border-box' as const, borderBottom: '2px solid var(--texto)', padding: '8px 0', font: "500 16px 'Inter'", background: 'transparent', color: 'var(--texto)' } };
  return (
    <div style={caixa}>
      <b style={{ font: "600 16px 'Inter'" }}>Adicionar à viagem</b>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '6px' }}>
        <label style={{ gridColumn: '1 / -1', fontSize: '13px', color: 'var(--texto-sec)' }}>Viagem
          <select value={viagem} onChange={(e) => setViagem(e.target.value)} style={sel}>{viagens.map((x) => <option key={x.id} value={x.id}>{x.destino} · {x.data_ida.split('-').reverse().join('/')}</option>)}</select>
        </label>
        <label style={{ fontSize: '13px', color: 'var(--texto-sec)' }}>Dia
          <select value={dia} onChange={(e) => setDia(Number(e.target.value))} style={sel}>{Array.from({ length: (v?.noites ?? 0) + 1 }, (_, i) => <option key={i} value={i + 1}>Dia {i + 1}{fechadoNoDia(i + 1) ? ' · fechado' : ''}</option>)}</select>
        </label>
        <label style={{ fontSize: '13px', color: 'var(--texto-sec)' }}>Quando
          <select value={periodo} onChange={(e) => setPeriodo(e.target.value)} style={sel}>{slots.map((s) => <option key={s} value={s}>{NOMES[s]}{h?.abre(dia, s) === false ? ' · fechado' : ''}</option>)}</select>
        </label>
      </div>
      {alt && alt !== 'nenhum' ? (
        <>
          <button type="button" className="r-btn" onClick={() => adicionar(alt.dia, alt.periodo, alt.abre > ({ morning: 540, afternoon: 840, evening: 1080, night: 1260 } as Record<string, number>)[alt.periodo]! ? `${String(Math.floor(alt.abre / 60)).padStart(2, '0')}:${String(alt.abre % 60).padStart(2, '0')}` : null, false)}
            style={{ width: '100%', height: '48px', marginTop: '10px', background: 'var(--amarelo)', font: "600 15px 'Inter'" }}>
            Adicionar {alt.dia === dia ? `de ${NOMES[alt.periodo]!.toLowerCase()}` : `no dia ${alt.dia} (${DIA_SEMANA[alt.diaSemana]})`}
          </button>
          <button type="button" className="r-btn alvo-toque" onClick={() => adicionar(dia, periodo, null, true)} style={{ display: 'block', margin: '4px auto 0', color: 'var(--texto-sec)', fontWeight: 600 }}>Pôr no dia {dia} mesmo assim</button>
        </>
      ) : (
        <>
          {alt === 'nenhum' ? <p className="lugar-horario-fora" role="status">Não abre nos dias dessa viagem.</p> : null}
          <button type="button" className="r-btn" onClick={() => adicionar(dia, periodo, null, conflito)}
            style={{ width: '100%', height: '48px', marginTop: '10px', background: 'var(--amarelo)', font: "600 15px 'Inter'" }}>{alt === 'nenhum' ? 'Adicionar mesmo assim' : `Adicionar no dia ${dia}`}</button>
        </>
      )}
      {msg ? <div role="status" style={{ fontSize: '14px', marginTop: '6px', color: msg.startsWith('Adicionado') ? 'var(--verde)' : 'var(--vermelho)' }}>{msg} {msg.startsWith('Adicionado') ? <button type="button" className="r-btn" onClick={() => navegar(`/viagem/${viagem}`)} style={{ color: 'var(--azul)', fontWeight: 600 }}>Ver a viagem</button> : null}</div> : null}
    </div>
  );
}

const DIA_SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
/** Se o lugar abre em cada dia e período da viagem (D-187). null quando não há horário ou viagem. */
function horarioNaViagem(horario: string | null | undefined, v: Viagem | undefined) {
  if (!horario || !v) return null;
  const feriado = feriadosDoDestino(v.destino_id);
  return {
    abre: (n: number, periodo: string) => {
      const d = new Date(`${v.data_ida}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n - 1);
      const data = d.toISOString().slice(0, 10);
      return abreNoPeriodo(horario, d.getUTCDay(), periodo, { data, feriado: feriado(data) });
    },
  };
}

/** Linha do horário na ficha: o próprio horário abre fonte, data e nota (D-187; antes, "Fonte do horário" à parte). */
function HorarioDaFicha({ b }: { b: Parameters<typeof origemDoHorario>[0] }) {
  const [aberto, setAberto] = useState(false);
  const id = useId();
  const o = origemDoHorario(b);
  if (!b.horario) return null;
  const texto = `${o?.tipo === 'visitacao' ? 'Visitas: ' : ''}${horarioLegivel(b.horario)}`;
  if (!o) return <>{texto}</>;
  return (
    <>
      <button type="button" className="r-btn lugar-horario-botao" aria-expanded={aberto} aria-controls={id} onClick={() => setAberto(!aberto)}>{texto}</button>
      {aberto ? (
        <span id={id} className="lugar-horario-detalhe">
          {o.nota ? <>{o.nota} </> : null}
          {o.url ? <a href={o.url} target="_blank" rel="noreferrer">{o.fonte}</a> : o.fonte}{o.em ? `, ${o.em.split('-').reverse().join('/')}` : ''}.{o.oficial ? '' : ' Pode ter mudado.'}
        </span>
      ) : null}
    </>
  );
}

const COMIDA = ['restaurantes', 'cafes', 'bares', 'vida-noturna'];

/** Gasto por pessoa informado por quem foi (dado nosso, de avaliações reais). Sem dado, convida a informar. */
function GastoDeQuemFoi({ placeId, comida }: { placeId: string; comida: boolean }) {
  const [g, setG] = useState<GastoLugar | null | undefined>(undefined);
  useEffect(() => {
    let vivo = true;
    setG(undefined);
    void gastosDosLugares([placeId]).then((m) => { if (vivo) setG(m.get(placeId) ?? null); }, () => { if (vivo) setG(null); });
    return () => { vivo = false; };
  }, [placeId]);
  if (g === undefined || (!g && !comida)) return null;
  // D-100: sem dado não mostra nada (o botão Avaliar já convida a contar o gasto).
  if (!g) return null;
  return (
    <div style={{ marginTop: '12px', padding: '12px 14px', borderRadius: '14px', background: 'var(--cartao-2)' }}>
      <div style={{ fontSize: '13px', color: 'var(--texto-sec)' }}>Gasto de quem foi</div>
      <div style={{ font: "600 20px/26px 'Inter'", letterSpacing: '-0.01em' }}>cerca de {dinheiro(g.mediana_centavos, g.moeda)} <span style={{ font: "400 14px 'Inter'", color: 'var(--texto-sec)' }}>por pessoa</span></div>
      <div style={{ fontSize: '13px', color: 'var(--texto-sec)', marginTop: '2px' }}>
        {g.quantidade} {g.quantidade === 1 ? 'pessoa informou' : 'pessoas informaram'}{' '}
        <Info rotulo="Como calculamos">É o valor do meio entre os gastos por pessoa que quem foi informou ao avaliar (mediana). Uma conta muito alta ou muito baixa não distorce. Não vem de cardápio nem de outro site.</Info>
      </div>
    </div>
  );
}

export function Lugar() {
  const { id = '' } = useParams();
  const navegar = useNavigate();
  // Guarda QUAL lugar já foi buscado: ao ir de um lugar para outro sem recarregar, busca o novo (antes ia para o Descobrir).
  const [buscado, setBuscado] = useState<string | null>(null);
  const carregado = !ID_DA_BASE.test(id) || Boolean(basePorId(id)) || buscado === id;
  useEffect(() => {
    if (carregado) return;
    let vivo = true;
    const fim = () => { if (vivo) setBuscado(id); };
    void lugaresPorIds([id]).then(fim, fim);
    return () => { vivo = false; };
  }, [id, carregado]);
  const l = lugarPorId(id);
  const base = basePorId(id);
  const { salvos, alternarSalvo, preferencias } = useViajante();
  if (!carregado) return <main className="tela" aria-busy="true" style={{ padding: '40px 20px' }}>Carregando o lugar…</main>;
  if (!l) return <Navigate to="/descobrir" replace />;
  if (base) return <LugarDaBase />;
  const salvo = salvos.includes(l.id);
  const preco = (PRECOS as unknown as Precos).lugares[l.id];
  const motivos = preferencias ? afinidade(l, preferencias).motivos : [];
  const mapa = typeof l.lat === 'number' ? `https://www.google.com/maps/dir/?api=1&destination=${l.lat},${l.lon}&dir_action=navigate` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${l.nome}, Paris`)}`;
  return (
    <main className="tela" data-tela="lugar" data-real="lugar">
      <div style={{ position: 'relative', maxHeight: '320px', overflow: 'hidden' }}>
        <FotoLugar id={l.id} proporcao="4 / 3" />
        <div style={{ position: 'absolute', top: 'calc(10px + env(safe-area-inset-top))', left: '14px', zIndex: 2 }}>
          <Voltar sobreFoto />
        </div>
      </div>
      <div style={{ padding: '14px 20px 24px' }}>
        <div style={{ font: "600 13px/17px 'Inter'", color: 'var(--azul)' }}>{CATEGORIAS[l.categoria]}</div>
        <h1 style={{ margin: '4px 0 0', font: "600 26px/31px 'Inter'", letterSpacing: '-0.02em' }}>{l.nome}</h1>
        <p style={{ margin: '8px 0 0', fontSize: '16px', lineHeight: '24px' }}>{l.descricao}</p>
        {motivos.length ? <p style={{ margin: '8px 0 0', fontSize: '14px', lineHeight: '20px', color: 'var(--verde)', fontWeight: 600 }}>Combina com você: {motivos.join(', ')}.</p> : null}
        <dl style={{ margin: '14px 0 0', display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: '12px', rowGap: '8px', fontSize: '15px', lineHeight: '21px' }}>
          <dt style={{ fontWeight: 600 }}>Onde</dt>
          <dd style={{ margin: 0 }}>{enderecoCurto(l.endereco) ?? l.area}</dd>
          <dt style={{ fontWeight: 600 }}>Horário</dt>
          <dd style={{ margin: 0 }}>{l.horario ? horarioLegivel(l.horario) : 'Não confirmado. Confira no site oficial antes de ir.'}</dd>
          <dt style={{ fontWeight: 600 }}>Preço</dt>
          <dd style={{ margin: 0 }}>{preco ? (preco.min === 0 ? 'Grátis' : `${(preco.min / 100).toLocaleString('pt-BR')}${preco.max !== preco.min ? ` a ${(preco.max / 100).toLocaleString('pt-BR')}` : ''} € por pessoa`) : l.custo === 0 ? 'Grátis' : 'Não confirmado'}{preco ? <span style={{ display: 'block', fontSize: '12px', color: 'var(--texto-sec)' }}>{preco.selo === 'referencia' ? '▤ Referência' : '≈ Estimativa'} · <a href={preco.url} target="_blank" rel="noreferrer" style={{ color: 'var(--texto-sec)' }}>{preco.fonte}</a>{preco.reserva ? ' · compre o ingresso antes' : ''}</span> : null}</dd>
        </dl>
        <div style={{ display: 'flex', gap: '8px', marginTop: '16px' }}>
          <a href={mapa} target="_blank" rel="noreferrer" style={{ flex: 1, height: '48px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--texto)', font: "600 15px 'Inter'", color: 'var(--texto)', textDecoration: 'none' }}>Como chegar</a>
          <button type="button" className="r-btn" aria-pressed={salvo} onClick={() => void alternarSalvo(l.id)} style={{ flex: 1, height: '48px', background: salvo ? 'var(--fundo-escuro)' : 'var(--amarelo)', color: salvo ? '#fff' : 'var(--botao-principal-texto)', font: "600 15px 'Inter'" }}>
            {salvo ? <><Check />Quero ir</> : '+ Quero ir'}
          </button>
        </div>
        <AdicionarAViagem placeId={l.id} slots={l.slots} destinoId={DESTINO_CURADORIA} cidade="Paris" />
        {linkSeguro(l.site) ? <a href={linkSeguro(l.site)!} target="_blank" rel="noreferrer" style={{ display: 'inline-block', marginTop: '12px', minHeight: '44px', color: 'var(--azul)', fontWeight: 600 }}>Site oficial</a> : null}
        <p style={{ fontSize: '13px', lineHeight: '19px', color: 'var(--texto-sec)', marginTop: '16px' }}>
          {l.osm ? <>Endereço e horário: <a href={l.osm} target="_blank" rel="noreferrer" style={{ color: 'var(--texto-sec)' }}>OpenStreetMap</a>{OSM_ATUALIZADO_EM ? `, ${OSM_ATUALIZADO_EM.split('-').reverse().join('/')}` : ''}. </> : null}
          Lugar escolhido pela curadoria do Voalar.
        </p>
        <button type="button" className="r-btn" onClick={() => navegar('/descobrir')} style={{ marginTop: '4px', minHeight: '44px', color: 'var(--azul)', fontWeight: 600 }}>Ver mais lugares</button>
      </div>
    </main>
  );
}

/** Lugar da base (OpenStreetMap): o que a fonte tem, com a fonte e a data, e o que falta dito. */
function LugarDaBase() {
  const paraAvaliar = /[?&](postar|avaliar)=1/.test(window.location.hash);
  const { id = '' } = useParams();
  const navegar = useNavigate();
  const b = basePorId(id)!;
  const l = lugarPorId(id)!;
  const { salvos, alternarSalvo } = useViajante();
  const salvo = salvos.includes(id);
  // 01/01/2027 (fundadora): fotos de quem foi passam junto com a nossa; sem a nossa, elas viram a capa.
  const fotosDeQuemFoi = useFotosEnviadas(id, true);
  const [fontes, setFontes] = React.useState<{ url: string; titulo: string | null; tipo: string }[]>([]);
  // 26/12: quem chega pelo mural geral não sabia em que cidade fica o lugar.
  const [cidade, setCidade] = React.useState<string | null>(null);
  React.useEffect(() => { let vivo = true; void destinoPorId(b.destino_id).then((d) => { if (vivo) setCidade(d?.nome ?? null); }); return () => { vivo = false; }; }, [b.destino_id]);
  React.useEffect(() => { if (b.popularidade || b.destaque || b.fonte === 'pesquisa') void fontesDoLugar(id).then(setFontes); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  // 26/12: o que torna o lugar especial, quando ele é uma experiência pesquisada (ex.: Feira de São Joaquim).
  const [cardapio, setCardapio] = React.useState<ItemCardapio[]>([]);
  React.useEffect(() => { let vivo = true; setCardapio([]); if (COMIDA.includes(b.categoria)) void cardapioDoLugar(id).then((c) => { if (vivo) setCardapio(c); }); return () => { vivo = false; }; }, [id, b.categoria]);
  const [exp, setExp] = React.useState<Experiencia | null>(null);
  React.useEffect(() => { void experienciaDoLugar(id).then(setExp); }, [id]);
  const linha = (rotulo: string, valor: React.ReactNode) => (<><dt style={{ fontWeight: 600 }}>{rotulo}</dt><dd style={{ margin: 0 }}>{valor}</dd></>);
  // D-195: preço visto em vídeo leva a data ("Preço de out/2026"); não some por idade (02/01/2027).
  const doVideo = b.preco_fonte === 'vídeo' && !!b.preco_em && !!b.video_url;
  // 02/01 (fundadora: "bagunçado"): o valor fica sozinho em destaque; a origem vai numa linha cinza embaixo.
  const preco = precoVigente(b) && b.preco_moeda
    // Vídeo que diz só "a partir de": grava sem máximo e mostra assim.
    ? `${doVideo && b.preco_max_centavos == null ? 'a partir de ' : ''}${dinheiro(b.preco_min_centavos!, b.preco_moeda)}${b.preco_max_centavos && b.preco_max_centavos !== b.preco_min_centavos ? ` a ${dinheiro(b.preco_max_centavos, b.preco_moeda)}` : ''}`
    : b.gratuito ? 'Grátis' : null;
  // 02/01 (fundadora): nenhum valor diz que veio de vídeo; fica só a data do preço.
  const precoOrigem = preco && doVideo ? `Preço de ${mesAno(b.preco_em!)}` : preco && precoVigente(b) && b.preco_fonte && b.preco_fonte !== 'vídeo' ? b.preco_fonte : null;
  // D-195 (fundadora): prato que dá para dividir vale ouro em viagem de grupo. Mostra quanto sai por pessoa.
  const dividir = detalheVigente(b) && b.divide_item && b.divide_centavos && b.divide_pessoas && b.preco_moeda
    ? { texto: `${b.divide_item} serve ${b.divide_pessoas}`, cada: `${dinheiro(Math.round(b.divide_centavos / b.divide_pessoas), b.preco_moeda)} por pessoa` } : null;
  const emAlta = (b.redes_curtidas ?? 0) >= CURTIDAS_EM_ALTA;
  const fone = (b.telefone ?? '').split(/[;,]/).map((t) => t.trim()).filter(Boolean)[0] ?? null;
  const zap = fone ? linkWhatsApp(fone, b.destino_id.startsWith('br')) : null;
  const site = linkSeguro(b.site);
  // 02/01 (fundadora): todo endereço abre o mapa. Ponto aproximado busca por nome e endereço, como o Como chegar.
  const noMapa = `https://www.google.com/maps/search/?api=1&query=${b.local_preciso === false && b.endereco ? encodeURIComponent([b.nome, b.endereco, b.bairro, cidade].filter(Boolean).join(', ')) : `${b.lat},${b.lon}`}`;
  const comoChegar = `https://www.google.com/maps/dir/?api=1&destination=${b.local_preciso === false && b.endereco ? encodeURIComponent([b.nome, b.endereco, b.bairro, cidade].filter(Boolean).join(', ')) : `${b.lat},${b.lon}`}&dir_action=navigate`;
  const onde = [b.endereco, b.endereco && b.bairro && !b.endereco.includes(b.bairro) ? b.bairro : null].filter(Boolean).join(' · ') || b.bairro;
  const opcoes = b.dieta_opcoes?.length ? b.dieta_opcoes.map((o) => ({ vegetariano: 'vegetariana', vegano: 'vegana', so_vegetariano: 'só vegetariano', so_vegano: 'só vegano', sem_gluten: 'sem glúten' } as Record<string, string>)[o] ?? o).join(' · ') : null;
  const coracaoSo = paraAvaliar ? null : (
              <button type="button" className="r-btn lugar-coracao raio-proprio" aria-pressed={salvo} aria-label={salvo ? `Tirar ${b.nome} do Quero ir` : `Quero ir: ${b.nome}`} onClick={() => void alternarSalvo(id)}>
                <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" fill={salvo ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
              </button>
  );
  // 02/01 (fundadora: "lá embaixo não funciona"): pôr na viagem fica no alto, ao lado do Quero ir, e abre numa aba.
  const coracao = paraAvaliar ? null : (
    <span style={{ display: 'flex', gap: '8px' }}>
      {CATEGORIAS_LUGAR[b.categoria].roteiro ? <BotaoAdicionar placeId={id} slots={l.slots} destinoId={b.destino_id} horario={b.horario} nome={b.nome} /> : null}
      {coracaoSo}
    </span>
  );
  const fato = (icone: React.ReactNode, texto: React.ReactNode) => <li>{icone}<span>{texto}</span></li>;
  // 02/01 (fundadora): Como chegar vira ícone ao lado do nome do lugar.
  const irAte = <a className="lugar-ir" href={comoChegar} target="_blank" rel="noreferrer" aria-label={`Como chegar a ${b.nome}`} title="Como chegar"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 11l18-8-8 18-2-8-8-2z" /></svg></a>;
  return (
    <main className="tela lugar-ficha" data-tela="lugar" data-real="lugar">
      {/* 29/12 (fundadora: "dá pra melhorar"): foto grande com o nome por cima, Quero ir como coração, ações em ícones. */}
      {b.foto || fotosDeQuemFoi?.length ? (
        <div className="lugar-capa">
          <FotoLugar id={id} proporcao="4 / 5" credito={false} passando />
          <div className="lugar-capa-topo">
            <Voltar sobreFoto />
            {coracao}
          </div>
          <div className="lugar-capa-texto">
            <div className="lugar-nome-linha"><h1>{b.nome}</h1>{irAte}</div>
            <p>{[cidade, nomeTipo(b.tipo)].filter(Boolean).join(' · ')}</p>
          </div>
        </div>
      ) : <><div style={{ padding: 'calc(20px + env(safe-area-inset-top)) 20px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><Voltar />{coracao}</div><CapaAlternativa placeId={id} nome={b.nome} /></>}
      <div style={{ padding: '16px 20px 28px' }}>
        {b.foto || fotosDeQuemFoi?.length ? null : <>
          <div className="lugar-nome-linha"><h1 style={{ margin: '0', font: "600 26px/31px 'Inter'", letterSpacing: '-0.02em' }}>{b.nome}</h1>{irAte}</div>
          <p style={{ margin: '4px 0 0', font: "500 14px/18px 'Inter'", color: 'var(--texto-sec)' }}>{[cidade, nomeTipo(b.tipo)].filter(Boolean).join(' · ')}</p>
        </>}
        {b.popularidade && SELO_POPULARIDADE[b.popularidade] ? <span className="lugar-selo">{SELO_POPULARIDADE[b.popularidade]}</span> : null}
        {emAlta ? <span className="lugar-selo" style={{ marginLeft: b.popularidade && SELO_POPULARIDADE[b.popularidade] ? '6px' : 0 }}>Em alta nas redes</span> : null}
        <NotaDosViajantes placeId={id} />
        {b.selo ? (
          <p className="selo-curadoria" style={{ margin: '10px 0 0' }}>
            <span className="selo-texto">{b.selo}</span>
            {b.selo_fonte ? <Info rotulo="Fonte do prêmio"><a href={b.selo_fonte} target="_blank" rel="noreferrer">Ver a matéria</a>. Escolhido pela curadoria do Voalar.</Info> : null}
          </p>
        ) : null}
        {b.destaque ? <p className="lugar-resumo">{b.destaque}</p> : null}
        {!b.destaque && b.porque ? <p className="lugar-resumo">{b.porque}</p> : null}
        {!b.destaque && !b.porque && exp ? <p className="lugar-resumo">{exp.resumo}</p> : null}
        {exp?.dica ? <p className="lugar-dica">{exp.dica}</p> : null}
        {b.historia ? <p className="lugar-dica">{b.historia}</p> : null}
        <GastoDeQuemFoi placeId={id} comida={COMIDA.includes(b.categoria)} />
        <ul className="lugar-fatos">
          {preco ? fato(<IconeFicha d="M3 9V6h18v3a3 3 0 000 6v3H3v-3a3 3 0 000-6z" />, <>
            <b className={b.gratuito && !b.preco_min_centavos ? 'lugar-gratis' : undefined}>{preco}</b>
            {precoOrigem ? <span className="lugar-preco-origem">{precoOrigem}</span> : null}
            {/* D-195 (fundadora): o que faz economizar aparece junto do preço: dia grátis, prato para dividir, meia. */}
            {(detalheVigente(b) && gratisNosDias(b.gratis_dias)) || dividir ? (
              <span className="lugar-economia">
                {detalheVigente(b) && gratisNosDias(b.gratis_dias) ? <span className="lugar-gratis-dia">{gratisNosDias(b.gratis_dias)}</span> : null}
                {dividir ? <span className="lugar-gratis-dia lugar-dividir"><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11a3 3 0 100-6 3 3 0 000 6zM3 20a6 6 0 0112 0M16 11a3 3 0 100-6M21 20a6 6 0 00-4-5.6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>{dividir.texto}: {dividir.cada}</span> : null}
              </span>
            ) : null}
            {/* D-198: com cardápio, o detalhe solto dá lugar a ele (fechado; abre com um toque). */}
            {/* O detalhe só sai quando todo valor dele já está no cardápio (nada se perde, nada repete). */}
            {detalheVigente(b) && b.preco_detalhe && !detalheNoCardapio(b.preco_detalhe, cardapio) ? <span className="lugar-preco-detalhe">{b.preco_detalhe}</span> : null}
            {cardapio.length ? <Cardapio itens={cardapio} moeda={b.preco_moeda ?? 'BRL'} /> : null}
          </>) : null}
          {b.horario ? fato(<IconeFicha d="M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />, <><HorarioDaFicha b={b} /></>) : null}
          {b.melhor_horario ? fato(<IconeFicha d="M12 3v2M12 19v2M5 12H3M21 12h-2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4M16 12a4 4 0 11-8 0 4 4 0 018 0z" />, `Melhor hora: ${b.melhor_horario}`) : null}
          {onde ? fato(<IconeFicha d="M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5z" />, <a href={noMapa} target="_blank" rel="noreferrer" aria-label={`Ver ${onde} no mapa`} style={{ color: 'inherit', textDecoration: 'underline', textDecorationColor: 'var(--linha)', textUnderlineOffset: '3px' }}>{onde}</a>) : null}
          {refeicoesTexto(b.refeicoes) ? fato(<IconeFicha d="M4 3v7a3 3 0 003 3v8M7 3v6M10 3v7a3 3 0 01-3 3M17 21V3c-2.5 1.5-3.5 5-3.5 9H17" />, `Bom para ${refeicoesTexto(b.refeicoes)!.toLowerCase()}`) : null}
          {b.cozinha ? fato(<IconeFicha d="M7 3v8M5 3v5a2 2 0 004 0V3M7 11v10M17 21V3c-2 1-3 4-3 7h3" />, b.cozinha) : null}
          {opcoes ? fato(<IconeFicha d="M5 19c8 0 14-6 14-14-8 0-14 6-14 14zM5 19l7-7" />, opcoes) : null}
          {b.estrelas ? fato(<IconeFicha d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />, `Hotel ${b.estrelas} estrelas`) : null}
        </ul>
        {b.video_url ? <VideoTiktok url={b.video_url} data={b.video_em ?? null} likes={b.redes_curtidas ?? null} preco={null} /> : null}
        {fone || zap || site ? <nav className="lugar-acoes" aria-label="Ações">
          {fone ? <a href={`tel:${fone.replace(/[^\d+]/g, '')}`}><span><IconeFicha d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z" /></span>Ligar</a> : null}
          {zap ? <a href={zap} target="_blank" rel="noreferrer" aria-label={`WhatsApp de ${b.nome}`}><span><IconeFicha d="M4 20l1.3-4A8 8 0 1112 20a8 8 0 01-4-1l-4 1z" /></span>WhatsApp</a> : null}
          {site ? <a href={site} target="_blank" rel="noreferrer"><span><IconeFicha d="M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z" /></span>Site</a> : null}
        </nav> : null}
        {/* 02/01 (fundadora: "não dá visibilidade às avaliações"): o que os viajantes dizem vem antes do mapa e do planejar. */}
        <Avaliacoes placeId={id} nome={b.nome} comida={COMIDA.includes(b.categoria)} hospedagem={b.categoria === 'hospedagem'} moeda={paisPorCodigo(b.destino_id.slice(0, 2).toUpperCase())?.moeda ?? 'BRL'} />
        <FotosDeQuemFoi placeId={id} nome={b.nome} comida={['restaurantes', 'bares', 'cafes', 'mercados', 'vida-noturna'].includes(b.categoria)} />
        {/* 28/12 (fundadora): quem chega para postar ou avaliar não vê planejar nem Quero ir. */}
        {paraAvaliar ? null : <>
          <PassagemAte destinoId={b.destino_id} />
          {b.categoria === 'hospedagem' ? <p style={{ fontSize: '13px', color: 'var(--texto-sec)', marginTop: '12px' }}>Reserve pela aba Hospedagem da sua viagem.</p> : null}
        </>}
        {/* 27/12: mapa do Google dentro do app; "Como chegar" abre o Google Maps já navegando. */}
        {b.local_preciso !== false
          ? <div style={{ marginTop: '18px' }}><MapaGoogle ponto={{ lat: b.lat, lon: b.lon }} titulo={`Mapa: ${b.nome}`} altura="200px" plano /></div>
          : b.endereco ? <div style={{ marginTop: '18px' }}><MapaGoogle busca={[b.nome, b.endereco, cidade].filter(Boolean).join(', ')} titulo={`Mapa: ${b.nome}`} altura="200px" plano /></div> : null}
        {paraAvaliar ? null : <MaisNaCidade destinoId={b.destino_id} cidade={cidade} fora={id} />}
        <Info style={{ marginTop: '16px' }} rotulo="Fonte">
          {b.foto && b.foto_pagina ? <><a href={b.foto_pagina} target="_blank" rel="noreferrer" style={{ color: 'var(--texto-sec)' }}>Foto: {b.foto_credito ?? 'Wikimedia Commons'}</a> (autor e licença). </> : null}
          {b.porque && b.porque_url ? <>Frase: <a href={b.porque_url} target="_blank" rel="noreferrer" style={{ color: 'var(--texto-sec)' }}>{/wikivoyage/.test(b.porque_url) ? 'Wikivoyage' : 'Wikipédia'}</a> (CC BY-SA). </> : null}
          {fontes.length ? <>Pesquisa: {fontes.map((f, i) => <React.Fragment key={f.url}>{i ? ' · ' : ''}<a href={f.url} target="_blank" rel="noreferrer" style={{ color: 'var(--texto-sec)' }}>{f.titulo ?? new URL(f.url).hostname.replace(/^www\./, '')}</a></React.Fragment>)}. </> : null}
          {b.fonte === 'cnpj' ? `Cadastro de empresas da Receita Federal (CNPJ ativo${b.dados_de ? `, ${b.dados_de.slice(5, 7)}/${b.dados_de.slice(0, 4)}` : ''}). ${b.local_preciso ? 'Local pelo endereço.' : 'Local aproximado, pela rua.'} Pode ter fechado: confira antes de ir.`
            : b.fonte === 'curadoria' ? 'Escolhido pela curadoria do Voalar. Endereço pela fonte do prêmio; distância aproximada, pela rua. Confira antes de ir.'
            : b.fonte === 'pesquisa' ? 'Lugar achado pela pesquisa do Voalar; localização pelo endereço no OpenStreetMap. Confira antes de ir.' : <>Dados: <a href={`https://www.openstreetmap.org/${b.fonte_id}`} target="_blank" rel="noreferrer" style={{ color: 'var(--texto-sec)' }}>OpenStreetMap</a> (© colaboradores, ODbL){b.dados_de ? `, ${b.dados_de.split('-').reverse().join('/')}` : ''}. Mapa colaborativo{b.verificado ? ', conferido pela curadoria do Voalar' : ''}: confira horário e preço antes de ir. Estrelas de hotel são a classificação oficial, não nota de clientes.</>}
        </Info>
      </div>
    </main>
  );
}

/** Botão "+" no alto da ficha: abre a escolha de viagem, dia e horário numa aba de baixo. */
function BotaoAdicionar({ placeId, slots, destinoId, horario, nome }: { placeId: string; slots: string[]; destinoId: string; horario: string | null; nome: string }) {
  const [aberto, setAberto] = useState(false);
  useEffect(() => {
    if (!aberto) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [aberto]);
  return (
    <>
      <button type="button" className="r-btn lugar-coracao raio-proprio" aria-haspopup="dialog" aria-label={`Adicionar ${nome} à viagem`} onClick={() => setAberto(true)}>
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
      </button>
      {aberto ? createPortal(
        <div className="fav-fundo" onClick={(e) => { if (e.target === e.currentTarget) setAberto(false); }}>
          <div className="fav-painel lugar-aba" role="dialog" aria-modal="true" aria-label="Adicionar à viagem">
            <div className="fav-topo" style={{ marginBottom: 0 }}>
              <b>{nome}</b>
              <button type="button" className="r-btn" aria-label="Fechar" autoFocus onClick={() => setAberto(false)} style={{ width: '40px', height: '40px', display: 'grid', placeItems: 'center', color: 'var(--texto)' }}>
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
              </button>
            </div>
            {/* Dentro de .tela para herdar os mesmos botões e campos da ficha. */}
            <div className="tela" style={{ height: 'auto', display: 'block', overflow: 'visible', paddingBottom: 'env(safe-area-inset-bottom)' }}>
              <AdicionarAViagem placeId={placeId} slots={slots} destinoId={destinoId} cidade={null} horario={horario} />
            </div>
          </div>
        </div>, document.body) : null}
    </>
  );
}

/** D-198 (fundadora): cardápio guardado, fechado por padrão; um toque mostra cada item com o preço. */
function Cardapio({ itens, moeda }: { itens: ItemCardapio[]; moeda: string }) {
  // Quem avaliou e pediu o item conta quanto pagou; se mudou, aparece embaixo do preço (D-198).
  const [pagos, setPagos] = React.useState<Map<number, { centavos: number; moeda: string; em: string }>>(new Map());
  const [aberto, setAberto] = React.useState(false);
  React.useEffect(() => { if (aberto && !pagos.size) void precosPagos(itens.map((i) => i.id)).then(setPagos); }, [aberto]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <details className="lugar-cardapio" onToggle={(e) => setAberto((e.currentTarget as HTMLDetailsElement).open)}>
      <summary>Ver cardápio <small>{itens.length} {itens.length === 1 ? 'item' : 'itens'}</small></summary>
      <div className="cardapio-folha">
        <p className="cardapio-titulo">Cardápio</p>
        {SECOES_CARDAPIO.map(([secao, titulo]) => {
          const da = itens.filter((i) => i.secao === secao);
          return da.length ? (
            <section key={secao} className="cardapio-secao" aria-label={titulo}>
              <h4>{titulo}</h4>
              <ul>{da.map((i) => {
                const pago = pagos.get(i.id);
                const mudou = pago && pago.moeda === moeda && pago.centavos !== i.preco_centavos;
                return (
                  <li key={i.id}>
                    <span className="cardapio-linha"><span className="cardapio-nome">{i.nome}</span><span className="cardapio-pontos" aria-hidden="true" /><span className="cardapio-preco">{dinheiro(mudou ? pago.centavos : i.preco_centavos, moeda)}</span></span>
                    {i.serve_pessoas || mudou ? (
                      <small>{[i.serve_pessoas ? `serve ${i.serve_pessoas}` : null, mudou ? `quem foi pagou em ${mesAno(pago.em)}` : null].filter(Boolean).join(' · ')}</small>
                    ) : null}
                  </li>
                );
              })}</ul>
            </section>
          ) : null;
        })}
      </div>
    </details>
  );
}

/** Nota de quem usa o app, logo abaixo do nome; um toque leva às avaliações. Sem avaliação, não aparece. */
function NotaDosViajantes({ placeId }: { placeId: string }) {
  const [r, setR] = useState<ResumoAvaliacoes | null>(null);
  useEffect(() => {
    setR(null);
    const ouvir = (e: Event) => { const d = (e as CustomEvent<ResumoAvaliacoes>).detail; if (d.placeId === placeId) setR(d.quantidade ? d : null); };
    window.addEventListener('avaliacoes-resumo', ouvir);
    return () => window.removeEventListener('avaliacoes-resumo', ouvir);
  }, [placeId]);
  if (!r) return null;
  return (
    <button type="button" className="r-btn lugar-nota" onClick={() => document.getElementById('avaliacoes')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
      aria-label={`Nota ${String(r.media).replace('.', ',')} de 5, ${r.quantidade} ${r.quantidade === 1 ? 'avaliação' : 'avaliações'}. Ver avaliações`}>
      <b>{r.media.toFixed(1).replace('.', ',')}</b>
      <span className="lugar-nota-texto">
        <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><Estrelas nota={r.media} tamanho={14} /><small>{r.quantidade} {r.quantidade === 1 ? 'avaliação' : 'avaliações'} no Voalar</small></span>
        {r.trecho ? <q>{r.trecho}</q> : null}
      </span>
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
  );
}

function IconeFicha({ d }: { d: string }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

/** Ida e volta saindo da cidade da pessoa (mesma busca do Descobrir; Aviasales). Só aparece se houver preço. */
function PassagemAte({ destinoId }: { destinoId: string }) {
  const { origem } = usePlano();
  const [r, setR] = useState<{ de: string; preco: number } | null>(null);
  useEffect(() => {
    let vivo = true;
    const de = (c: typeof origem) => (c?.aeroportos?.[0]?.iata ? { nome: c.nome, iata: c.aeroportos[0].iata } : null);
    void (async () => {
      const s = de(origem) ?? de((await carregarPerfil().catch(() => null))?.origem ?? null);
      if (!s) return;
      const v = await buscarParaOndeDa(s.iata, 5, 1).catch(() => null);
      const d = v?.lista.find((x) => x.destino.id === destinoId);
      if (vivo && d) setR({ de: s.nome, preco: d.voo.preco });
    })();
    return () => { vivo = false; };
  }, [origem, destinoId]);
  if (!r) return null;
  return (
    <p className="lugar-passagem">
      <IconeFicha d="M2 16l20-6-2-3-7 2-6-5-2 1 4 6-5 1.5-2-1.5-1 1z" />
      <span>Ida e volta de {r.de} <b>R$&nbsp;{Math.round(r.preco / 100).toLocaleString('pt-BR')}</b></span>
      <Info rotulo="Fonte">Menor preço de ida e volta achado pela Aviasales para os próximos meses, por pessoa. Muda a toda hora: confira antes de comprar.</Info>
    </p>
  );
}

/** Outros lugares da mesma cidade, com foto (troca o link "Ver mais lugares desta cidade"). */
function MaisNaCidade({ destinoId, cidade, fora }: { destinoId: string; cidade: string | null; fora: string }) {
  const navegar = useNavigate();
  const [lista, setLista] = useState<{ id: string; nome: string; foto: string; categoria: string }[]>([]);
  const [falhas, setFalhas] = useState<Set<string>>(new Set());
  useEffect(() => {
    let vivo = true;
    void supabase.from('lugares').select('id, nome, foto, categoria').eq('ativo', true).eq('destino_id', destinoId).not('foto', 'is', null)
      .in('categoria', ['praias', 'parques', 'atracoes', 'historico', 'museus', 'cultura', 'restaurantes', 'mercados', 'lazer'])
      .neq('id', fora).order('fama', { ascending: false, nullsFirst: false }).limit(12)
      .then(({ data }) => { if (vivo) setLista((data ?? []) as typeof lista); });
    return () => { vivo = false; };
  }, [destinoId, fora]);
  // A base tem duplicatas (ex.: MASP duas vezes): mesma foto ou mesmo começo de nome entra uma vez só.
  const vistos = new Set<string>();
  const visiveis = lista.filter((x) => {
    const k1 = x.foto; const k2 = nomeLugar(x.nome).toLowerCase().split(/\s[-–(]/)[0]!;
    if (falhas.has(x.id) || vistos.has(k1) || vistos.has(k2)) return false;
    vistos.add(k1); vistos.add(k2); return true;
  });
  if (visiveis.length < 2) return null;
  return (
    <section className="lugar-mais">
      <h2>Mais em {cidade ?? 'perto daqui'}</h2>
      <div className="lugar-mais-fila">
        {visiveis.map((x) => (
          <Link key={x.id} to={`/lugar/${x.id}`} className="lugar-mais-cartao">
            <FotoMini url={x.foto} aoFalhar={() => setFalhas((f) => new Set(f).add(x.id))} />
            <span>{nomeLugar(x.nome)}</span>
          </Link>
        ))}
        <button type="button" className="r-btn lugar-mais-todos" onClick={() => navegar(`/descobrir?d=${destinoId}`)}>Ver todos</button>
      </div>
    </section>
  );
}
