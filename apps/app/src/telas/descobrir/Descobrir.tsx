import { centavosDoTexto } from '../../ui/CampoDinheiro';
import { Info } from '../../ui/info';
import { FotosQuePassam } from '../../ui/FotosQuePassam';
import { useEffect, useRef, useMemo, useState } from 'react';
import { hojeLocal, fimDaViagem } from '../../lib/datas';
import { RevistaDaViagem } from './RevistaDaViagem';
import { Check } from '../../ui/check';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';

import PRECOS from '../../dados/precos-paris.json';
import { DESTINO_CURADORIA, LUGARES, OSM_DA_CURADORIA } from '../../lib/catalogo';
import {
  basePorId, buscarLugares, cidadesEmDestaque, candidatosRoteiro, CATEGORIAS_LUGAR, cobertura, destinoPorId, lugaresPorIds, nomeTipo, ORDEM_CATEGORIAS, pedirCidade, precoVigente, rotuloDestino, temEmAlta,
  type CategoriaLugar, type Cobertura, type Destino, type LugarBase,
} from '../../lib/lugares';
import { dinheiro, paisPorCodigo } from '../../lib/moedas';
import type { Precos } from '../../lib/orcamento';
import { afinidade, NOME_CATEGORIA, type Lugar } from '../../lib/planejador';
import { meusFavoritos } from '../../lib/social';
import { listarViagens } from '../../lib/viagens';
import { useDestinoAtual } from '../../state/destino';
import { useViajante } from '../../state/viajante';
import { Abas } from '../../ui/abas';
import { BuscaGeral } from '../../ui/buscaGeral';
import { Voltar } from '../../ui/pecas';
import { FotoLugar } from '../../ui/foto';
import { Mapa } from '../../ui/Mapa';
import { FeedGeral, FeedLugares } from './Feed';
import { useSessao } from '../../conta/servico';
import { AmigosEstiveram, ViagensDaGalera } from '../s25/Inicio';
import { Experiencias } from './Experiencias';
import { ExplorarCidades } from './ExplorarCidades';
import { faixaDoLugar, NOME_FAIXA } from '../../lib/nivel';
import { CoracaoQueroIr } from '../../ui/CoracaoQueroIr';
import { experienciasPerto } from '../../lib/experiencias';
import { gastosDosLugares, type GastoLugar } from '../../lib/avaliacoes';
import { contarFiltros, FILTROS_VAZIOS, PainelFiltros, type EstadoFiltros } from './PainelFiltros';
import { BlocoNetworking } from './Networking';
import { Vitrine } from './Vitrine';

const P = PRECOS as unknown as Precos;
const dataBR = (iso?: string | null) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '');

/** Um item da lista: curadoria (Lugar) ou base (LugarBase), no mesmo formato de tela. */
// Nenhum lugar tem preço no banco hoje (conferido em 22/11/2026): sem filtro de preço nem 'Grátis' até haver dado real.
const TEM_PRECO = false;
interface Item { id: string; nome: string; rotulo: string; detalhe: string; lat?: number; lon?: number; verificado: boolean }
const deCuradoria = (l: Lugar): Item => ({ id: l.id, nome: l.nome, rotulo: NOME_CATEGORIA[l.categoria], detalhe: [l.area, l.custo === 0 ? 'grátis' : null, 'curadoria Voalar'].filter(Boolean).join(' · '), lat: l.lat, lon: l.lon, verificado: true });
const deBase = (b: LugarBase): Item => ({
  id: b.id, nome: b.nome, rotulo: [nomeTipo(b.tipo), faixaDoLugar(b) ? NOME_FAIXA[faixaDoLugar(b)!] : null].filter(Boolean).join(' · '),
  detalhe: [b.cozinha, b.bairro, b.estrelas ? `${b.estrelas} estrelas` : null, b.gratuito ? 'grátis' : null, precoVigente(b) && b.preco_moeda ? dinheiro(b.preco_min_centavos!, b.preco_moeda) : null].filter(Boolean).join(' · '),
  lat: b.lat, lon: b.lon, verificado: b.verificado,
});

function LinhaItem({ it, aoAbrir, gasto }: { it: Item; aoAbrir: () => void; gasto?: GastoLugar }) {
  const { salvos, alternarSalvo } = useViajante();
  const salvo = salvos.includes(it.id);
  return (
    <li style={{ display: 'flex', gap: '12px', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--linha)' }}>
      <button type="button" className="r-btn" onClick={aoAbrir} style={{ display: 'flex', gap: '12px', alignItems: 'center', flex: 1, minWidth: 0, textAlign: 'left' }}>
        <span style={{ width: '72px', flex: 'none' }}><FotoLugar id={it.id} proporcao="1 / 1" credito={false} compacto /></span>
        <span style={{ minWidth: 0 }}>
          <span style={{ display: 'block', font: "600 13px/17px 'Inter'", color: 'var(--azul)' }}>{it.rotulo}</span>
          <span style={{ display: 'block', font: "600 16px/21px 'Inter'", letterSpacing: '-0.02em' }}>{it.nome}</span>
          {it.detalhe ? <span style={{ display: 'block', fontSize: '13px', lineHeight: '18px', color: 'var(--texto-sec)' }}>{it.detalhe}</span> : null}
          {gasto ? <span style={{ display: 'block', fontSize: '13px', lineHeight: '18px', fontWeight: 600 }}>Cerca de {dinheiro(gasto.mediana_centavos, gasto.moeda)} por pessoa ({gasto.quantidade} {gasto.quantidade === 1 ? 'pessoa informou' : 'informaram'})</span> : null}
        </span>
      </button>
      <CoracaoQueroIr marcado={salvo} aoTocar={() => void alternarSalvo(it.id)} nome={it.nome} />
    </li>
  );
}

type Filtro = 'para-voce' | 'todos' | 'salvos' | 'curiosos' | 'em-alta' | CategoriaLugar;

/** Descobrir: qualquer cidade da base, por categoria, nome, preço e mapa, com a cobertura à vista. */
/** Convite para montar o roteiro: dados reais da cidade (lugares na base e experiências únicas) e a ação em destaque. */
/** O que a cidade tem, numa linha curta (vai sobre a foto da cidade). */
function useDadosCidade(destinoId: string | null, lugares: number | null): string {
  const [unicas, setUnicas] = useState<number | null>(null);
  useEffect(() => { if (destinoId) void experienciasPerto({ id: destinoId }).then((l) => setUnicas(l.length)); }, [destinoId]); // 26/12: mesma conta do "Ver todas" (cidade + bate-voltas)
  return [lugares ? `${lugares.toLocaleString('pt-BR')} lugares` : null, unicas ? `${unicas} ${unicas === 1 ? 'experiência única' : 'experiências únicas'}` : null].filter(Boolean).join(' · ');
}

function ConviteRoteiro({ destinoId, cidade }: { destinoId: string; cidade: string }) {
  const navegar = useNavigate();
  return (
    // D-140: o que a cidade tem fica sobre a foto; aqui só a ação da tela.
    <div className="convite-roteiro" style={{ marginTop: '14px' }}>
      <button type="button" className="r-btn botao-largo" onClick={() => navegar(`/viagens/nova?d=${destinoId}`)}
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: '52px', marginTop: 0, borderRadius: '25px', background: 'var(--acao)', color: '#fff', font: "600 16px 'Inter'" }}>Montar meu roteiro para {cidade}</button>
    </div>
  );
}

export function Descobrir() {
  const sessao = useSessao();
  const navegar = useNavigate();
  const [params, setParams] = useSearchParams();
  const viagem = params.get('viagem');
  const { destino: guardado, escolher } = useDestinoAtual();
  const { preferencias, salvos } = useViajante();
  // Sem cidade na URL, o Descobrir abre no mural de várias cidades (D-036); escolher cidade é opcional.
  const [destino, setDestino] = useState<Destino | null>(params.get('d') && guardado?.id === params.get('d') ? guardado : null);
  const [cidades, setCidades] = useState<{ destino_id: string; nome: string }[]>([]);
  // Botões de cidade no topo: só as da pessoa (próximas viagens e favoritas). Nada aleatório (fundadora, 10/12).
  const [minhasCidades, setMinhasCidades] = useState<{ destino_id: string; nome: string }[]>([]);
  const [trocando, setTrocando] = useState(false);
  const [digitando, setDigitando] = useState('');
  const filtro = (params.get('ver') ?? 'para-voce') as Filtro;
  const lista = params.get('modo') === 'lista';
  const arrastar = params.get('arrastar') === '1';
  const [termo, setTermo] = useState('');
  // Filtros (D-084): faixa, cozinha, dieta, nota, grátis e preço num painel só.
  const [fil, setFil] = useState<EstadoFiltros>(FILTROS_VAZIOS);
  const [verFiltros, setVerFiltros] = useState(false);
  const { min, max, gratis } = fil;
  const nFiltros = contarFiltros(fil);
  const [mapa, setMapa] = useState(false);
  const [verPreco, setVerPreco] = useState(false);
  const [pagina, setPagina] = useState(0);
  const [itens, setItens] = useState<Item[]>([]);
  // Gasto por pessoa de quem foi (avaliações reais), para mostrar nos itens que têm.
  const [gastos, setGastos] = useState<Map<string, GastoLugar>>(new Map());
  useEffect(() => { void gastosDosLugares(itens.map((x) => x.id)).then(setGastos); }, [itens]);
  const [total, setTotal] = useState(0);
  const [carregando, setCarregando] = useState(false);
  const [cob, setCob] = useState<Cobertura[] | null>(null);
  const [pedido, setPedido] = useState(false);
  // Viajando agora (27/12): o Descobrir abre na cidade da viagem, como uma revista do que ainda falta ver.
  const [emViagem, setEmViagem] = useState<{ id: string; destino_id: string } | null>(null);
  const abriuNaViagem = useRef(false);
  useEffect(() => {
    const abriuEm = Date.now();
    void listarViagens().then((v) => {
      const hoje = hojeLocal();
      const agora = v.minhas.find((x) => x.status === 'ativo' && x.destino_id && x.data_ida <= hoje && new Date(Date.parse(`${x.data_ida}T12:00:00Z`) + x.noites * 864e5).toISOString().slice(0, 10) >= hoje);
      if (!agora?.destino_id) return;
      setEmViagem({ id: agora.id, destino_id: agora.destino_id });
      // 01/01/2027: só pula para a cidade se a resposta chegou logo e a pessoa ainda não rolou o mural. Com o banco lento,
      // a tela mudava sozinha segundos depois (e o teste do feed falhava às vezes). A revista da viagem segue a um toque.
      const cedo = Date.now() - abriuEm < 3000 && window.scrollY < 80;
      if (cedo && !abriuNaViagem.current && !new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('d') && !params.get('viagem')) {
        abriuNaViagem.current = true;
        setParams((p) => { const n = new URLSearchParams(p); n.set('d', agora.destino_id!); return n; }, { replace: true });
      }
    }).catch(() => undefined);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Cidade: só a da URL (?d=). Sem ela, mural geral.
  const dPedido = useRef<string | null>(null);
  useEffect(() => {
    const d = params.get('d');
    dPedido.current = d;
    // Só aceita a resposta se a URL ainda pede essa cidade (31/12: sair da cidade antes de ela carregar a trazia de volta).
    if (d && d !== destino?.id) { setTrocando(false); void destinoPorId(d).then((x) => x && dPedido.current === d && setDestino(x)); }
    else if (!d && destino) setDestino(null);
  }, [params]); // eslint-disable-line react-hooks/exhaustive-deps
  // 01/01/2027: a tela segue sempre o endereço. Se a cidade termina de carregar quando o endereço já não a pede
  // (voltou ao mural geral no meio), ela não fica presa na tela (teste do feed "topo com uma busca só", às vezes).
  useEffect(() => { if (destino && !params.get('d')) setDestino(null); }, [destino]); // eslint-disable-line react-hooks/exhaustive-deps
  // Cidades do mural geral: favoritas e das próximas viagens primeiro, depois as mais fotografadas.
  useEffect(() => {
    if (destino) return;
    void (async () => {
      const [favs, viagens, destaque] = await Promise.all([meusFavoritos().catch(() => []), listarViagens().catch(() => ({ minhas: [] })), cidadesEmDestaque(16)]);
      const hoje = hojeLocal();
      const minhas = [
        ...viagens.minhas.filter((v) => v.destino_id && fimDaViagem(v) >= hoje).map((v) => ({ destino_id: v.destino_id!, nome: v.destino })),
        ...favs.filter((f) => f.destino_id).map((f) => ({ destino_id: f.destino_id!, nome: f.nome })),
      ];
      setMinhasCidades(minhas.filter((c, i) => minhas.findIndex((x) => x.destino_id === c.destino_id) === i).slice(0, 8));
      const lista = [...minhas, ...destaque];
      setCidades(lista.filter((c, i) => lista.findIndex((x) => x.destino_id === c.destino_id) === i).slice(0, 24));
    })();
  }, [destino]);
  const irParaCidade = (d: Destino) => (setDestino(d), setTrocando(false), setTermo(''), setParams((p) => { const n = new URLSearchParams(p); n.set('d', d.id); return n; }, { replace: false }));
  const todasAsCidades = () => setParams((p) => { const n = new URLSearchParams(p); n.delete('d'); n.delete('ver'); n.delete('modo'); return n; }, { replace: false });
  useEffect(() => {
    if (!destino) return;
    escolher(destino);
    setCob(null);
    setPedido(false);
    void cobertura(destino.id).then(setCob);
  }, [destino, escolher]);

  const moeda = destino ? paisPorCodigo(destino.pais)?.moeda ?? 'BRL' : 'BRL';
  const centavos = (s: string) => (s ? centavosDoTexto(s) : null);
  const comPreco = Boolean(min || max);
  // Feed (D-031): o jeito padrão de explorar; qualquer busca ou filtro troca para a lista.
  // Categoria também abre no mural de fotos (26/12); "Ver em lista" troca para a lista.
  const feed = filtro !== 'todos' && filtro !== 'salvos' && !lista && !mapa && !termo.trim() && !nFiltros;

  useEffect(() => {
    if (!destino) return;
    let vivo = true;
    setCarregando(true);
    const curadoria = destino.id === DESTINO_CURADORIA;
    (async () => {
      let novos: Item[] = [];
      let tot = 0;
      if (filtro === 'salvos') {
        const bases = await lugaresPorIds(salvos);
        novos = [...(curadoria ? LUGARES.filter((l) => salvos.includes(l.id)) : []).map(deCuradoria), ...bases.filter((b) => b.destino_id === destino.id).map(deBase)];
        tot = novos.length;
      } else if (filtro === 'para-voce' && !termo.trim() && !nFiltros) {
        const cands = [...(curadoria ? LUGARES : []), ...(await candidatosRoteiro(destino.id)).filter((l) => !OSM_DA_CURADORIA.has(l.osm ?? ''))];
        const ordem = preferencias ? [...cands].sort((a, b) => afinidade(b, preferencias).pontos - afinidade(a, preferencias).pontos) : cands;
        novos = ordem.slice(0, 24).map((l) => (basePorId(l.id) ? deBase(basePorId(l.id)!) : deCuradoria(l)));
        tot = novos.length;
      } else {
        const cat = filtro === 'todos' || filtro === 'para-voce' || filtro === 'curiosos' || filtro === 'em-alta' ? null : filtro;
        const r = await buscarLugares({ destino: destino.id, categoria: cat, termo, precoMin: centavos(min), precoMax: centavos(max), soGratis: gratis, pagina, cozinhas: fil.cozinhas, dieta: fil.dieta, faixa: fil.faixa, bemAvaliados: fil.bemAvaliados, escondidos: fil.escondidos, porPagina: fil.faixa ? 80 : 30 });
        const daBase = r.lugares.filter((b) => !OSM_DA_CURADORIA.has(`https://www.openstreetmap.org/${b.fonte_id}`)).map(deBase);
        // Paris: os lugares da curadoria (com preço conferido) entram junto, filtrados igual.
        const cur = curadoria && pagina === 0 ? LUGARES.filter((l) => {
          const p = P.lugares[l.id];
          const nomeOk = !termo.trim() || l.nome.toLowerCase().includes(termo.toLowerCase());
          const precoOk = !comPreco || (p && (centavos(min) == null || p.max >= centavos(min)!) && (centavos(max) == null || p.min <= centavos(max)!));
          const gratisOk = !gratis || l.custo === 0;
          return nomeOk && precoOk && gratisOk && (!cat || CATEGORIAS_LUGAR[cat].roteiro?.categoria === l.categoria);
        }).map(deCuradoria) : [];
        novos = [...cur, ...daBase];
        tot = r.total + cur.length;
      }
      if (!vivo) return;
      setItens((atual) => (pagina > 0 && filtro !== 'salvos' && filtro !== 'para-voce' ? [...atual, ...novos] : novos));
      setTotal(tot);
      setCarregando(false);
    })().catch(() => { if (vivo) setCarregando(false); }); // sem internet: para de girar e mostra o que já tinha
    return () => { vivo = false; };
  // 01/01/2027: salvos e preferências só entram onde são usados. Antes, com conta, cada vez que eles chegavam ou
  // mudavam de referência a mesma busca de restaurantes ia de novo ao banco (até 18 vezes) e o resultado atrasava 3 a 6 s.
  }, [destino, filtro, termo, fil, pagina, filtro === 'para-voce' && !termo.trim() && !nFiltros ? preferencias : null, filtro === 'salvos' ? salvos.join('|') : '']); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => setPagina(0), [destino, filtro, termo, fil]);
  const porCat = useMemo(() => new Map((cob ?? []).map((c) => [c.categoria, c])), [cob]);
  const semColeta = cob !== null && cob.length === 0;
  const abrir = (id: string) => navegar(`/lugar/${id}${viagem ? `?viagem=${viagem}&dia=${params.get('dia') ?? 1}` : ''}`);
  const mudarFiltro = (f: Filtro) => setParams((p) => { const n = new URLSearchParams(p); n.set('ver', f); return n; }, { replace: true });
  const dadosDe = (cob ?? []).map((c) => c.dados_de).filter(Boolean).sort()[0];

  const [emAlta, setEmAlta] = useState(false);
  useEffect(() => { let vivo = true; setEmAlta(false); if (destino) void temEmAlta(destino.id).then((t) => { if (vivo) setEmAlta(t); }); return () => { vivo = false; }; }, [destino?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const dadosCidade = useDadosCidade(destino?.id ?? null, cob?.reduce((t, c) => t + c.quantidade, 0) ?? null);
  const chips: { id: Filtro; nome: string }[] = [
    { id: 'para-voce', nome: 'Para você' },
    // D-195: o que mais aparece nas redes, só onde a pesquisa já chegou.
    ...(emAlta ? [{ id: 'em-alta' as Filtro, nome: 'Em alta' }] : []),
    { id: 'todos', nome: 'Tudo' },
    { id: 'salvos', nome: `Quero ir${salvos.length ? ` (${salvos.length})` : ''}` },
    // 26/12: uma fileira só de filtros (antes o feed tinha outra, com selos); Curiosos veio de lá.
    { id: 'curiosos', nome: 'Curiosos' },
    // D-100: só o nome da categoria (sem contagem) e só as que têm lugar.
    ...ORDEM_CATEGORIAS.filter((c) => !porCat.size || (porCat.get(c)?.quantidade ?? 0) > 0).map((c) => ({ id: c, nome: CATEGORIAS_LUGAR[c].nome })),
  ];

  return (
    <main className="tela" data-tela="descobrir" data-real="descobrir">
      <div style={{ padding: 'calc(20px + env(safe-area-inset-top)) 20px 0' }}>
        {destino && !trocando ? <Voltar rotulo="Todas as cidades" aoTocar={todasAsCidades} /> : null}
        {destino && !trocando ? (
          // Desejo primeiro: a cidade aparece em foto real antes de qualquer lista.
          <div style={{ position: 'relative', height: '260px', marginTop: '8px', borderRadius: '12px', overflow: 'hidden', background: 'var(--fundo-escuro)' }}>
            <FotosQuePassam destinoId={destino.id} nome={destino.nome} />
            <span aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 1, background: 'linear-gradient(to top, rgba(5,12,30,.88) 0%, rgba(5,12,30,.55) 45%, rgba(5,12,30,.1) 80%)' }} />
            <h1 className="titulo-capa" style={{ position: 'absolute', left: '16px', right: '16px', bottom: dadosCidade ? '52px' : '28px', zIndex: 2, margin: 0, color: '#fff', font: "600 26px/31px 'Inter'", letterSpacing: '-0.02em', overflowWrap: 'anywhere' }}>O que viver em {destino.nome}.</h1>
            <Link to={`/cidade/${destino.id}`} className="cidade-link-capa">Ver a cidade</Link>
            {dadosCidade ? <span style={{ position: 'absolute', left: '16px', right: '16px', bottom: '24px', zIndex: 2, color: 'rgba(255,255,255,.92)', font: "600 14px/18px 'Inter'", textShadow: '0 1px 8px rgba(0,0,0,.5)' }}>{dadosCidade}</span> : null}
          </div>
        ) : (
          // Nas cartas de arrastar, o título sai: a carta ocupa a tela (29/12, fundadora).
          arrastar && !destino && !trocando ? <h1 className="visualmente-oculto">Lugares para conhecer</h1>
            : <h1 style={{ margin: '6px 0 0', font: "600 28px/33px 'Inter'", letterSpacing: '-0.02em' }}>{destino ? `O que viver em ${destino.nome}.` : 'Lugares para conhecer.'}</h1>
        )}
        {destino && !trocando && !viagem && emViagem?.destino_id === destino.id ? <RevistaDaViagem tripId={emViagem.id} destinoId={destino.id} /> : null}
        {destino && !trocando && !viagem && emViagem?.destino_id !== destino.id ? <ConviteRoteiro destinoId={destino.id} cidade={destino.nome} /> : null}
        {trocando ? (
          <div style={{ marginTop: '14px' }}>
            {/* 31/12 (fundadora): tocar na busca não muda a tela; a mesma barra vira campo, com Cancelar ao lado.
                Uma busca só, para cidades e lugares; os filtros de estado e tipo ficam embaixo e somem enquanto a pessoa digita. */}
            <BuscaGeral autoFoco aoDigitar={setDigitando} aoCancelar={() => setTrocando(false)}
              aoEscolher={(r) => (r.tipo === 'cidade' ? void destinoPorId(r.id).then((d) => d && irParaCidade(d)) : navegar(`/lugar/${r.id}`))} />
            {!digitando.trim() ? (
              <>
                <button type="button" className="r-btn vg-link-dinheiro" onClick={() => navegar('/para-onde-da')} style={{ margin: '12px 0 0' }}>Não sabe para onde? Veja o que cabe no bolso ›</button>
                {/* D-100: filtros por estado e tipo só aparecem depois que a pessoa toca na busca. */}
                {!destino ? <ExplorarCidades aoEscolher={irParaCidade} /> : null}
              </>
            ) : null}
          </div>
        ) : null}
        {!destino && !trocando ? (
          <>
            {arrastar ? (
              <>
                {/* 29/12 (fundadora): as cartas de arrastar abrem só pelo botão ao lado da busca. */}
                <div className="cartas-cheia">
                  <span className="cartas-cheia-voltar"><Voltar rotulo="Descobrir" sobreFoto aoTocar={() => setParams((p) => { const n = new URLSearchParams(p); n.delete('arrastar'); return n; }, { replace: false })} /></span>
                  {cidades.length ? <FeedGeral cidades={cidades} aoAbrir={(id) => navegar(`/lugar/${id}`)} /> : <div className="mural-esqueleto" role="status" aria-label="Carregando lugares" />}</div>
              </>
            ) : (
              <>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginTop: '14px' }}>
                  <button type="button" className="r-btn" onClick={() => setTrocando(true)} aria-label="Escolher cidade"
              style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', minHeight: '54px', flex: 1, minWidth: 0, padding: '0 18px', borderRadius: '27px', background: '#fff', boxShadow: '0 1px 2px rgba(80,50,30,.06), 0 6px 18px rgba(80,50,30,.06)', color: 'var(--texto-sec)', font: "500 16px 'Inter'", textAlign: 'left' }}>
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
              Busque cidade ou lugar
            </button>
                  <button type="button" className="r-btn vit-arrastar" aria-label="Escolher lugares arrastando" onClick={() => setParams((p) => { const n = new URLSearchParams(p); n.set('arrastar', '1'); return n; }, { replace: false })}>
                    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><rect x="7.5" y="3.5" width="12" height="16" rx="2.5" transform="rotate(12 13.5 11.5)" fill="none" stroke="currentColor" strokeWidth="1.8" /><rect x="4" y="5" width="12" height="16" rx="2.5" fill="#fff" stroke="currentColor" strokeWidth="1.8" /><path d="M10 15.6s-3-1.8-3-3.7a1.6 1.6 0 0 1 3-.8 1.6 1.6 0 0 1 3 .8c0 1.9-3 3.7-3 3.7Z" fill="currentColor" /></svg>
                  </button>
                </div>
                {/* 29/12 (fundadora): o Descobrir é um feed: o que a galera viveu e o melhor do Brasil. */}
                <Vitrine />
                {sessao ? <ViagensDaGalera /> : null}
                {sessao ? <AmigosEstiveram /> : null}
              </>
            )}
            {/* 28/12 (fundadora): sem a faixa "Curiosidades do mundo" (os curiosos já entram nas cartas).
                Espaço no fim para nada ficar colado no menu. */}
            <div aria-hidden="true" style={{ flex: 'none', height: '120px' }} />
          </>
        ) : null}

        {destino && !trocando ? (
          <>
            {/* Busca e filtros à vista (D-084). */}
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '14px' }}>
              <label htmlFor="busca-lugar" className="visualmente-oculto">Buscar lugar pelo nome</label>
              <span style={{ position: 'relative', flex: 1 }}>
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--texto-sec)' }}><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
                <input id="busca-lugar" className="r-input busca-com-icone" type="search" value={termo} placeholder="Buscar lugar" onChange={(e) => setTermo(e.target.value)}
                  style={{ display: 'block', width: '100%', boxSizing: 'border-box', minHeight: '52px', padding: '0 14px 0 44px', borderRadius: '26px', font: "500 16px 'Inter'", color: 'var(--texto)', background: 'var(--cartao-2)', border: 0 }} />
              </span>
              <button type="button" className="r-btn" aria-expanded={verFiltros} aria-label={`Filtros${nFiltros ? ` (${nFiltros})` : ''}`} onClick={() => setVerFiltros(!verFiltros)}
                style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px', minHeight: '52px', minWidth: '52px', justifyContent: 'center', padding: nFiltros ? '0 14px' : 0, borderRadius: '26px', font: "600 15px 'Inter'", ...(nFiltros ? { background: 'var(--fundo-escuro)', color: '#fff' } : { background: 'var(--cartao-1)' }) }}>
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /><circle cx="16" cy="7" r="2" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="10" cy="17" r="2" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
                {nFiltros ? <span aria-hidden="true">{nFiltros}</span> : null}
              </button>
              {/* D-140: mapa vira ícone ao lado da busca (antes era link solto numa linha própria). */}
              <button type="button" className="r-btn" aria-pressed={mapa} aria-label={mapa ? 'Fechar mapa' : 'Ver no mapa'} onClick={() => { /* 28/12 (fundadora): o mapa é o nosso mapinha, com fotos e monumentos. */ if (mapa) setMapa(false); else navegar(`/mapinha?d=${destino.id}&de=descobrir`); }}
                style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: '52px', minWidth: '52px', borderRadius: '26px', ...(mapa ? { background: 'var(--fundo-escuro)', color: '#fff' } : { background: 'var(--cartao-2)', color: 'var(--texto)' }) }}>
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4 3 6.5v13.5L9 17.5l6 2.5 6-2.5V4l-6 2.5L9 4Zm0 0v13.5m6-11v13.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>
              </button>
            </div>
            {/* D-140: chips e o jeito de ver (fotos ou lista) numa fileira só; mapa foi para o lado da busca. */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '10px', marginRight: '-8px' }}>
            <div role="tablist" aria-label="Categorias" className="fileira-chips" style={{ display: 'flex', gap: '6px', overflowX: 'auto', flex: 1, minWidth: 0, margin: '0 0 0 -20px', padding: '0 8px 4px 20px', scrollbarWidth: 'none' }}>
              {chips.map((c) => {
                const ativo = filtro === c.id;
                return (
                  <button key={c.id} type="button" role="tab" aria-selected={ativo} className="r-btn" onClick={() => mudarFiltro(c.id)}
                    style={{ flex: 'none', height: '40px', padding: '0 14px', boxSizing: 'border-box', whiteSpace: 'nowrap', borderRadius: '20px', font: `${ativo ? 600 : 500} 14px 'Inter'`, ...(ativo ? { background: 'var(--fundo-escuro)', color: '#fff' } : { background: 'var(--cartao-2)' }) }}>{c.nome}</button>
                );
              })}
            </div>
              {!feed && filtro === 'para-voce' ? <button type="button" className="r-btn alvo-toque" aria-label="Ver feed" onClick={() => { setFil(FILTROS_VAZIOS); setTermo(''); setMapa(false); setParams((p) => { const n = new URLSearchParams(p); n.delete('modo'); return n; }, { replace: true }); }} style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '40px', height: '40px', marginBottom: '4px', color: 'var(--texto)' }}><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><rect x="13" y="4" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><rect x="4" y="13" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><rect x="13" y="13" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg></button> : null}
              {feed ? <button type="button" className="r-btn alvo-toque" aria-label="Ver em lista" onClick={() => setParams((p) => { const n = new URLSearchParams(p); n.set('modo', 'lista'); return n; }, { replace: true })} style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '40px', height: '40px', marginBottom: '4px', color: 'var(--texto)' }}><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></button> : null}
            </div>
            {verFiltros ? <PainelFiltros f={fil} mudar={setFil} comida={['todos', 'para-voce', 'restaurantes', 'cafes', 'bares'].includes(filtro)} moeda={moeda} total={feed ? null : itens.length} temPreco={TEM_PRECO} aoFechar={() => setVerFiltros(false)} /> : null}
            {(comPreco || gratis) && !verFiltros ? <p style={{ fontSize: '13px', lineHeight: '17px', color: 'var(--texto-sec)', margin: '4px 0 0' }}>Só aparecem lugares com preço informado; os outros continuam no app.</p> : null}
            {viagem ? <p style={{ fontSize: '14px', fontWeight: 600, color: 'var(--azul)', margin: '8px 0 0' }}>Escolha um lugar para adicionar à sua viagem.</p> : null}

            {semColeta ? (
              <div style={{ marginTop: '14px', padding: '14px', background: 'var(--cartao-2)' }}>
                <b>Ainda não coletamos os lugares de {destino.nome}.</b>
                <p style={{ fontSize: '14px', lineHeight: '20px', margin: '6px 0 0' }}>A coleta é feita aos poucos, cidade por cidade, para não sobrecarregar as fontes. Peça esta cidade: ela entra na fila, e a coleta roda a cada 3 horas.</p>
                <button type="button" className="r-btn" disabled={pedido} onClick={() => void pedirCidade(destino.id).then((ok) => setPedido(ok))} style={{ marginTop: '8px', height: '48px', padding: '0 16px', background: 'var(--amarelo)', font: "600 15px 'Inter'" }}>{pedido ? 'Pedido registrado' : `Pedir ${destino.nome}`}</button>
              </div>
            ) : null}

            {cob && cob.length && !feed ? (
              // D-140: cobertura e fonte no botão de informação (antes uma faixa que repetia o número da capa).
              <Info rotulo="O que temos aqui" style={{ marginTop: '6px' }}>
                <span style={{ display: 'block' }}>O que já temos em {destino.nome}: <b>{cob.reduce((s, c) => s + c.quantidade, 0)} lugares</b> · cobertura parcial</span>
                {(
                  <span style={{ display: 'block', fontSize: '13px', lineHeight: '19px', paddingBottom: '4px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <tbody>
                        {ORDEM_CATEGORIAS.map((c) => {
                          const x = porCat.get(c);
                          return (
                            <tr key={c} style={{ borderTop: '1px dashed var(--linha)' }}>
                              <td style={{ padding: '3px 0' }}>{CATEGORIAS_LUGAR[c].nome}</td>
                              <td style={{ textAlign: 'right', color: x ? 'var(--texto)' : 'var(--texto-sec)' }}>{!x ? 'não buscado' : x.quantidade === 0 ? 'nenhum encontrado' : `${x.quantidade}${x.limite_atingido ? ' (parcial: limite da coleta)' : ''}`}</td>
                            </tr>
                          );
                        })}
                        <tr style={{ borderTop: '1px dashed var(--linha)' }}><td style={{ padding: '3px 0' }}>Experiências locais e passeios guiados</td><td style={{ textAlign: 'right', color: 'var(--texto-sec)' }}>sem fonte ainda</td></tr>
                        <tr style={{ borderTop: '1px dashed var(--linha)' }}><td style={{ padding: '3px 0' }}>Avaliações de clientes</td><td style={{ textAlign: 'right', color: 'var(--texto-sec)' }}>sem fonte ainda</td></tr>
                      </tbody>
                    </table>
                    <span style={{ display: 'block', margin: '6px 0 0' }}>
                      Área: até {cob[0]?.raio_km ?? destino.raio_km} km do centro. Fonte: OpenStreetMap (mapa colaborativo; © colaboradores do OpenStreetMap, licença ODbL){dadosDe ? `, dados de ${dataBR(dadosDe)}` : ''}. Nem todo estabelecimento está no mapa e os dados podem estar desatualizados: confira antes de ir. Preços quase nunca constam nessa fonte.
                    </span>
                  </span>
                )}
              </Info>
            ) : null}

            {feed && preferencias?.networking ? <BlocoNetworking destinoId={destino.id} cidade={destino.nome} area={preferencias.area} /> : null}
            {/* Em alta (D-195): a lista vem primeiro, sem o bloco de experiências na frente. */}
            {feed && filtro !== 'em-alta' ? <Experiencias destino={destino} cidade={destino.nome} preferencias={preferencias ?? null} /> : null}
            {/* Comida no mural (26/12): o convite a cadastrar fica antes, porque o mural rola sem fim. */}
            {feed && destino && (filtro === 'restaurantes' || filtro === 'bares' || filtro === 'cafes') ? (
              <p style={{ margin: '10px 0 0', fontSize: '15px', color: 'var(--texto-sec)' }}>
                Não achou onde comeu?{' '}
                <a href={`#/cadastrar-lugar?d=${destino.id}${filtro === 'bares' || filtro === 'cafes' ? `&tipo=${filtro}` : ''}`} style={{ color: 'var(--azul)', fontWeight: 600 }}>Cadastre aqui</a>
              </p>
            ) : null}
            {feed ? <FeedLugares key={filtro} destino={destino} aoAbrir={abrir} viagem={viagem} categoria={filtro === 'para-voce' ? null : filtro} /> : null}
            {!feed && filtro === 'para-voce' && !termo && !comPreco && !gratis && itens.length ? (
              <p style={{ fontSize: '14px', lineHeight: '20px', color: 'var(--texto-sec)', margin: '12px 0 0' }}>
                {preferencias ? 'Em ordem do que mais combina com o seu jeito de viajar.' : 'Conte seu jeito de viajar para ver primeiro o que combina com você.'}
                {!preferencias ? <button type="button" className="r-btn alvo-toque" onClick={() => navegar('/perfil-viajante')} style={{ color: 'var(--azul)', fontWeight: 600, marginLeft: '4px' }}>Responder</button> : null}
              </p>
            ) : null}
            {mapa ? (
              <div style={{ marginTop: '10px' }}>
                <Mapa pontos={itens.filter((i) => typeof i.lat === 'number').map((i) => ({ id: i.id, lat: i.lat!, lon: i.lon!, rotulo: i.rotulo[0] ?? '·', titulo: i.nome, tipo: 'lugar' as const }))} altura="min(55vh, 420px)" aoEscolher={abrir} />
                <div style={{ fontSize: '12px', color: 'var(--texto-sec)', marginTop: '4px' }}>Mapa © OpenStreetMap · OpenFreeMap. Mostra os {itens.length} lugares desta lista.</div>
              </div>
            ) : null}
            {/* 28/12 (como no Roameo): trazer os lugares salvos no Google Maps. */}
            {filtro === 'salvos' && !mapa ? <button type="button" className="r-btn imp-entrada" onClick={() => navegar('/importar-maps')}>Trazer do Google Maps</button> : null}
            <ul style={{ listStyle: 'none', margin: '6px 0 0', padding: 0 }} aria-busy={carregando}>
              {!mapa && !feed ? itens.filter((i, n, todos) => todos.findIndex((x) => x.nome.toLowerCase() === i.nome.toLowerCase()) === n).map((i) => <LinhaItem key={i.id} it={i} gasto={gastos.get(i.id)} aoAbrir={() => abrir(i.id)} />) : null}
            </ul>
            {carregando && !feed ? <p style={{ fontSize: '14px', color: 'var(--texto-sec)' }}>Carregando…</p> : null}
            {!carregando && !mapa && itens.length < total && filtro !== 'para-voce' && filtro !== 'salvos' ? (
              <button type="button" className="r-btn" onClick={() => setPagina(pagina + 1)} style={{ width: '100%', height: '48px', marginTop: '8px', border: '2px solid var(--texto)', font: "600 15px 'Inter'" }}>Ver mais ({total - itens.length} restantes)</button>
            ) : null}
            {!feed && !carregando && !itens.length && !semColeta ? (
              <div>
                <p style={{ fontSize: '15px', color: 'var(--texto-sec)', margin: '12px 0 0' }}>{filtro === 'salvos' ? 'Toque em "+ Quero ir" num lugar para guardar aqui.' : nFiltros ? 'Nada com esses filtros.' : termo ? 'Nada com esse nome nesta categoria.' : 'Nada nesta categoria nos lugares já coletados.'}</p>
                {filtro !== 'salvos' && (nFiltros || (termo && filtro !== 'todos' && filtro !== 'para-voce')) ? (
                  <button type="button" className="r-btn" onClick={() => { setFil(FILTROS_VAZIOS); mudarFiltro('todos'); }} style={{ minHeight: '44px', color: 'var(--azul)', font: "600 15px 'Inter'" }}>{nFiltros ? 'Limpar filtros' : 'Buscar em tudo'}</button>
                ) : null}
              </div>
            ) : null}
            {/* D-089: quem não achou o restaurante, bar ou café pode cadastrar e avaliar. */}
            {!feed && !mapa && !carregando && destino && filtro !== 'salvos' && (termo || filtro === 'restaurantes' || filtro === 'bares' || filtro === 'cafes') ? (
              <p style={{ margin: '16px 0 0', fontSize: '15px', color: 'var(--texto-sec)' }}>
                Não achou onde comeu?{' '}
                <a href={`#/cadastrar-lugar?d=${destino.id}${termo ? `&nome=${encodeURIComponent(termo)}` : ''}${filtro === 'bares' || filtro === 'cafes' ? `&tipo=${filtro}` : ''}`} style={{ color: 'var(--azul)', fontWeight: 600 }}>Cadastre aqui</a>
              </p>
            ) : null}
            <div style={{ height: '24px' }} />
          </>
        ) : null}
      </div>
      <Abas ativa="descobrir" />
    </main>
  );
}

const campoPeq = { display: 'block', width: '100%', boxSizing: 'border-box', borderBottom: '2px solid var(--texto)', padding: '6px 0', font: "500 16px 'Inter'", color: 'var(--texto)', background: 'transparent' } as const;
