import { assinarComMini } from '../../lib/miniatura';
import { estadoServidor } from '../../lib/conexao';
import { fotoNaMedida } from '../../lib/fotoCommons';
import { Logo } from '../../ui/logo';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Estrelas } from '../../ui/estrelas';
import { StoryCarimbo, type TelaStory } from './StoryCarimbo';
import { Info } from '../../ui/info';
import { podeMandarMensagem } from '../../lib/mensagens';
import { CATEGORIAS_LUGAR, nomeTipo, procurarNaCidade, type LugarBase } from '../../lib/lugares';
import { adicionarVisitado, custoInformado, informarCusto, ondeFiquei, salvarOndeFiquei, type Plataforma } from '../../lib/viagens';
import { LINK_MAPA, nomeDoLink } from '../../lib/endereco';
import { CampoDinheiro, centavosDoTexto, textoDeCentavos } from '../../ui/CampoDinheiro';
import { useMensagensNaoLidas } from './Mensagens';

import { hojeLocal } from '../../lib/datas';
import { fotosDePerfil } from '../../lib/amigos';
import { fotosDasViagens } from '../../lib/fotosPessoa';
import { amigosDoPerfil, lugaresAmados, type Conexoes, type LugarAmado } from '../../lib/perfilVivido';
import { GOSTOS_VIAGEM, limparBio, MAX_BIO, MAX_GOSTOS, minhaVitrineGuardada, perfilVitrine, salvarVitrine, type GostoViagem, type Vitrine } from '../../lib/perfilVitrine';
import { desfazerAmizade, minhasAmizades, pedirAmizade, type Amizade, idPorUsuario } from '../../lib/social';
import { supabase } from '../../lib/supabase';
import { eu, listarViagens, listarViagensOuErro, textoMotivo, viagensDoPerfil, type Viagem } from '../../lib/viagens';
import { Abas } from '../../ui/abas';
import { AvisoExclusao, PlanejarCartao } from '../viagens/Planejar';
import { BotaoFavoritos } from '../s25/Inicio';
import { meusFavoritos } from '../../lib/social';
import { useNaoLidos } from '../../lib/avisos';
import { LugaresEFotos } from './LugaresEFotos';
import { bloquear, privacidadeDoPerfil, type PrivacidadeDoPerfil } from '../../lib/privacidadePerfil';
import { Avatar } from '../../ui/avatar';
import { FotoLugar } from '../../ui/foto';
import { GradeDeFotos } from '../../ui/GradeDeFotos';
import { MapaDoViajante, type Casa } from '../../ui/MapaDoViajante';
import { destinoPorNome } from '../../lib/lugares';
import { BotaoPrincipal, Voltar } from '../../ui/pecas';
import { periodo } from '../viagens/comum';
import { SugestoesCidade, useCampoCidade } from '../../ui/sugestoesCidade';
import { salvarCidadeDeSaida } from '../../conta/servico';
import { rotuloCidade } from '../../lib/cidades';
import '../../styles/perfil.css';
import { useViajante } from '../../state/viajante';
import { CompletarPerfil, ICONES } from './CompletarPerfil';

type Fase = 'agora' | 'proximas' | 'foi';
const NOME_FASE: Record<Fase, string> = { agora: 'Viajando agora', proximas: 'Vai viajar', foi: 'Já foi' };
const QUEM_VE: Record<Viagem['visibilidade'], string> = { privada: 'Só quem vai', amigos: 'Amigos veem', publica: 'Todos veem' };
function fase(v: Viagem, hoje: string): Fase {
  if ((v.diagnostico as { registrada?: boolean } | null)?.registrada) return 'foi';
  const fim = new Date(Date.parse(`${v.data_ida}T12:00:00Z`) + v.noites * 864e5).toISOString().slice(0, 10);
  return hoje < v.data_ida ? 'proximas' : hoje <= fim ? 'agora' : 'foi';
}

type ViagemPerfil = Viagem & { juntos?: boolean };

/**
 * Perfil como vitrine (para mim e para os outros): foto, bio, o que a pessoa gosta numa viagem,
 * números, fotos em grade e viagens em cartões grandes. Rota /pessoa/:id; /pessoa/eu abre o meu.
 */
export function Pessoa() {
  const { id: param = '' } = useParams();
  const navegar = useNavigate();
  const [id, setId] = useState(param === 'eu' ? '' : param);
  const [p, setP] = useState<Vitrine | null | undefined>(undefined);
  const [falhou, setFalhou] = useState(false);
  const [viagensFalhou, setViagensFalhou] = useState(false);
  // 28/12 (fundadora): tocar na cidade abre só a busca de cidade; nome e foto ficam em "Editar perfil".
  const [trocarCidade, setTrocarCidade] = useState(false);
  const [priv, setPriv] = useState<PrivacidadeDoPerfil | null>(null);
  // Cidade de casa: ponto de partida da rota no mapa (só nome e coordenadas da base de destinos).
  const [casa, setCasa] = useState<Casa | null>(null);
  const cidadeCasa = p?.origin_city?.split(',')[0]?.trim() ?? '';
  useEffect(() => { if (cidadeCasa) void destinoPorNome(cidadeCasa).then((d) => setCasa(d ? { nome: d.nome, lat: d.lat, lon: d.lon } : null)); else setCasa(null); }, [cidadeCasa]);
  const [viagens, setViagens] = useState<ViagemPerfil[] | null>(null);
  // 29/12 (fundadora: escalabilidade): para postar, as viagens que já começaram, da mais recente para a mais antiga.
  // A abertura mostra só as 3 primeiras, então com 100 viagens a tela fica igual.
  const destinosParaPostar = useMemo(() => {
    const hoje = hojeLocal();
    const ordem = [...(viagens ?? [])].sort((a, b) => Number(b.data_ida <= hoje) - Number(a.data_ida <= hoje) || b.data_ida.localeCompare(a.data_ida));
    return [...new Set(ordem.map((v) => v.destino_id).filter((x): x is string => Boolean(x)))];
  }, [viagens]);
  const [capas, setCapas] = useState<Map<string, { id: string; url: string }[]>>(new Map());
  const [roteiros, setRoteiros] = useState<Map<string, { nomes: string[]; total: number }>>(new Map());
  const [aba, setAba] = useState<'viagens' | 'lugares' | 'fotos'>('viagens');
  const naoLidos = useNaoLidos();
  const naoLidasMsg = useMensagensNaoLidas();
  const [podeMsg, setPodeMsg] = useState(false);
  const [nFavs, setNFavs] = useState(0);
  useEffect(() => { if (param === 'eu') void meusFavoritos().then((f) => setNFavs(f.length)); }, [param]);
  // 29/12 (fundadora): estrelas do carimbo = média das notas dos lugares da cidade (por destino_id).
  const [medias, setMedias] = useState<Map<string, number>>(new Map());
  const [vista, setVista] = useState<'lugares' | 'mapa'>('lugares');
  useEffect(() => { if (id) void mediasPorCidade(id).then(setMedias); }, [id]);
  const [amados, setAmados] = useState<LugarAmado[] | null>(null);
  const [conexoes, setConexoes] = useState<Conexoes | null>(null);
  const [verAmigos, setVerAmigos] = useState(false);
  // 29/12 (fundadora): carimbo que veio de avaliação/foto abre uma folha igual à da viagem (não o Descobrir).
  const [carimboLugar, setCarimboLugar] = useState<CidadePorLugar | null>(null);
  const [carimbo, setCarimbo] = useState<string | null>(null);
  // 28/12: a bio se edita pela Configuração (Perfil > Bio), que abre aqui com ?bio=1.
  const [busca] = useSearchParams();
  const [editando, setEditando] = useState(busca.get('bio') === '1');
  // 29/12 (fundadora): o olho mostra o meu perfil como uma pessoa com conta (que não é amiga) vê.
  const como = param === 'eu' && busca.get('como') === 'visitante';
  useEffect(() => { if (busca.get('bio') === '1') setEditando(true); }, [busca]);
  const [pedido, setPedido] = useState<'nada' | 'enviado' | 'recebido'>('nada');
  // No meu perfil: quem pediu para ser meu amigo e espera resposta.
  const [pedidos, setPedidos] = useState<Amizade[]>([]);
  // Onde fica cada cidade das viagens (para o mapa de onde já esteve).
  const [semFoto, setSemFoto] = useState(false);
  // 01/01/2027: "Complete seu perfil" só aparece quando tudo o que ele conta já chegou (antes mostrava "2 de 6" e pulava para "3 de 6").
  const [fotoOk, setFotoOk] = useState(false);
  const [porLugarOk, setPorLugarOk] = useState(false);
  // 31/12: "Complete seu perfil" precisa saber se já avaliou algum lugar.
  const [avaliou, setAvaliou] = useState<boolean | null>(null);
  const temJeito = Boolean(useViajante((v) => v.preferencias));
  useEffect(() => {
    if (param !== 'eu' || !id) return;
    void supabase.from('avaliacoes').select('place_id', { count: 'exact', head: true }).eq('user_id', id).then(({ count }) => setAvaliou((count ?? 0) > 0));
  }, [param, id]);
  const [coords, setCoords] = useState<Map<string, { lat: number; lon: number; pais: string }>>(new Map());
  // 28/12 (fundadora): avaliar ou postar foto de um lugar também carimba a cidade dele (e põe no mapa).
  const [porLugar, setPorLugar] = useState<CidadePorLugar[]>([]);

  useEffect(() => { if (param === 'eu') void eu().then((u) => (u ? setId(u) : navegar('/entrar', { replace: true }))); else if (param.startsWith('@')) void idPorUsuario(decodeURIComponent(param)).then((u) => (u ? setId(u) : setP(null))); else setId(param); }, [param]); // eslint-disable-line react-hooks/exhaustive-deps

  const carregar = () => {
    if (!id) return;
    // 01/01/2027: o meu perfil desenha na hora com a cópia do aparelho; banco lento ou fora não vira "não encontrado".
    if (param === 'eu' && !como) { const g = minhaVitrineGuardada(id); if (g) setP((x) => x ?? g); }
    const vitrine = (tentativa: number) => perfilVitrine(id).then((v) => { setFalhou(false); setP(v && como ? { ...v, eu: false, amigos: false } : v); }, () => {
      if (tentativa < 1) { setTimeout(() => void vitrine(tentativa + 1), 2000); return; }
      setFalhou(true);
    });
    void vitrine(0);
    void privacidadeDoPerfil(id).then((x) => setPriv(x && como ? { ...x, posso_ver: !x.privado, bloqueei: false, me_bloqueou: false } : x));
    void fotosDePerfil([id]).then((m) => { setSemFoto(!m.get(id)); setFotoOk(true); });
    void lugaresAmados(id).then(setAmados);
    void amigosDoPerfil(id).then(setConexoes);
    void cidadesPorLugares(id).then((l) => { setPorLugar(l); setPorLugarOk(true); });
    void minhasAmizades().then((l) => {
      const a = l.find((x) => x.outro.user_id === id && x.status === 'pendente');
      setPedido(a ? (a.enviadaPorMim ? 'enviado' : 'recebido') : 'nada');
      setPedidos(l.filter((x) => x.status === 'pendente' && !x.enviadaPorMim));
    });
    setViagensFalhou(false);
    void Promise.all([listarViagensOuErro(), eu()]).catch(() => { setViagensFalhou(true); return null; }).then(async (r) => {
      if (!r) return;
      const [v, uid] = r;
      const souEu = uid === id;
      // Eu: todas as viagens em que estou. Outra pessoa: todas em que ela participa e que posso ver (sem dinheiro).
      const lista: ViagemPerfil[] = souEu
        ? v.minhas.filter((x) => x.status === 'ativo')
        : await viagensDoPerfil(id);
      // Visitante não vê viagens de perfil privado, nem as que ainda vão acontecer.
      if (como) { const pv = await privacidadeDoPerfil(id); setViagens(pv?.privado ? [] : lista.filter((x) => x.data_ida <= hojeLocal())); return; }
      setViagens(lista);
      if (lista.length) {
        const ids = lista.map((x) => x.id);
        void fotosDasViagens(ids, 4).then(setCapas);
        void coordenadas(lista).then(setCoords);
        // O que importa no perfil: por onde a pessoa passou (os lugares mais conhecidos do roteiro).
        const { data } = await supabase.from('trip_items').select('trip_id, place_id').in('trip_id', ids).limit(2000);
        const linhas = (data ?? []) as { trip_id: string; place_id: string }[];
        const lugIds = [...new Set(linhas.map((l) => l.place_id).filter((x) => !x.startsWith('livre-')))].slice(0, 400);
        const { data: lug } = lugIds.length ? await supabase.from('lugares').select('id, nome, fama').in('id', lugIds) : { data: [] };
        const info = new Map(((lug ?? []) as { id: string; nome: string; fama: number | null }[]).map((l) => [l.id, l]));
        const m = new Map<string, { nomes: string[]; total: number }>();
        for (const tid of ids) {
          const doRoteiro = linhas.filter((l) => l.trip_id === tid);
          const conhecidos = [...new Map(doRoteiro.map((l) => info.get(l.place_id)).filter((x): x is { id: string; nome: string; fama: number | null } => Boolean(x)).map((x) => [x.nome, x])).values()];
          m.set(tid, { nomes: conhecidos.sort((a, b) => (b.fama ?? 0) - (a.fama ?? 0)).slice(0, 3).map((x) => x.nome), total: doRoteiro.length });
        }
        setRoteiros(m);
      }
    });
  };
  useEffect(carregar, [id, como]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (id && id !== 'eu' && !como) void podeMandarMensagem(id).then(setPodeMsg); else setPodeMsg(false); }, [id, como]);
  useEffect(() => { if (p && viagens && !viagens.length && p.fotos) setAba('fotos'); }, [p, viagens]);

  // 28/12 (fundadora): o perfil é o Início. Topo com avisos, favoritos e ajustes (não depende do banco).
  const barraEu = (
    <div className="inicio-barra">
      <Logo altura={26} className="vg-logo" />
      <span className="vg-pilula">
        <button type="button" className="r-btn vg-busca" onClick={() => navegar('/notificacoes')} aria-label={naoLidos ? `Notificações (${naoLidos} não lidas)` : 'Notificações'} style={{ borderRadius: '50%', position: 'relative' }}>
          <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /><path d="M10 21h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          {naoLidos ? <span className="aba-bolinha" style={{ top: '4px', right: '4px' }}>{naoLidos > 9 ? '9+' : naoLidos}</span> : null}
        </button>
        {/* 29/12 (fundadora): mensagens diretas, com a contagem de não lidas. */}
        <button type="button" className="r-btn vg-busca" onClick={() => navegar('/mensagens')} aria-label={naoLidasMsg ? `Mensagens (${naoLidasMsg} não lidas)` : 'Mensagens'} style={{ borderRadius: '50%', position: 'relative' }}>
          <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3L10 14M21 3l-7 18-4-7-7-4z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" /></svg>
          {naoLidasMsg ? <span className="aba-bolinha" style={{ top: '4px', right: '4px' }}>{naoLidasMsg > 9 ? '9+' : naoLidasMsg}</span> : null}
        </button>
        <BotaoFavoritos quantos={nFavs} sessao />
        {/* 28/12 (fundadora): editar perfil é um lápis, como a engrenagem. */}
        <button type="button" className="r-btn vg-busca" onClick={() => navegar('/perfil/nome')} aria-label="Editar perfil" style={{ borderRadius: '50%' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-4-4L4 16z" /><path fill="none" stroke="currentColor" strokeWidth="1.8" d="M13.5 6.5l4 4" /></svg>
        </button>
        <button type="button" className="r-btn vg-busca" onClick={() => navegar('/perfil')} aria-label="Configurações da conta" style={{ borderRadius: '50%' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.8" /><path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" d="M19.4 13.5a7.6 7.6 0 0 0 0-3l1.9-1.4-1.9-3.3-2.2.9a7.4 7.4 0 0 0-2.6-1.5L14.3 3h-3.8l-.3 2.2a7.4 7.4 0 0 0-2.6 1.5l-2.2-.9-1.9 3.3 1.9 1.4a7.6 7.6 0 0 0 0 3l-1.9 1.4 1.9 3.3 2.2-.9a7.4 7.4 0 0 0 2.6 1.5l.3 2.2h3.8l.3-2.2a7.4 7.4 0 0 0 2.6-1.5l2.2.9 1.9-3.3z" /></svg>
        </button>
      </span>
    </div>
  );
  // 01/01/2027: primeira abertura sem cópia no aparelho: a estrutura aparece na hora (barra, cartão e menu), com
  // blocos que piscam no lugar de foto, nome e números. Nada de nome, número ou texto que ainda não chegou.
  if (p === undefined && !falhou && param === 'eu' && !como) return (
    <main className="tela perfil-ig" data-tela="pessoa" aria-busy="true">
      {barraEu}
      <div style={{ padding: '0 16px 28px' }}>
        <div className="perfil-cartao perfil-esqueleto" aria-label="Carregando o perfil">
          <header className="perfil-ig-topo">
            <span className="esq esq-foto" />
            <div className="perfil-ig-quem"><span className="esq esq-nome" /><span className="esq esq-cidade" /></div>
          </header>
          <div className="perfil-ig-numeros esq-numeros"><span className="esq" /><span className="esq" /></div>
        </div>
      </div>
      <Abas ativa="passaporte" />
    </main>
  );
  if (p === undefined && falhou) return (
    <main className="tela" data-tela="pessoa">
      <div style={{ padding: 'calc(20px + env(safe-area-inset-top)) 20px' }}>
        {param !== 'eu' ? <Voltar reserva="/perfil/amigos" /> : null}
        <div role="alert" className="vit-sem-rede">
        <p>{estadoServidor() === 'fora' ? 'O perfil aparece quando a conexão voltar.' : 'Não deu para abrir o perfil agora.'}</p>
        <button type="button" className="r-btn" onClick={() => { setFalhou(false); carregar(); }}>Tentar de novo</button>
        </div>
      </div>
      {param === 'eu' ? <Abas ativa="passaporte" /> : null}
    </main>
  );
  if (p === undefined) return <main className="tela" aria-busy="true" />;
  if (p === null) return (
    <main className="tela" data-tela="pessoa">
      <div style={{ padding: 'calc(20px + env(safe-area-inset-top)) 20px' }}><Voltar reserva="/perfil/amigos" /><p style={{ fontSize: '15px' }}>{estadoServidor() === 'fora' ? 'O perfil aparece quando a conexão voltar.' : 'Perfil não encontrado.'}</p></div>
    </main>
  );

  const hoje = hojeLocal();
  const nome = p.display_name || 'Viajante';
  const primeiro = nome.split(' ')[0] ?? nome;
  const ordenadas = [...(viagens ?? [])].sort((a, b) => {
    const ord = { agora: 0, proximas: 1, foi: 2 };
    const fa = fase(a, hoje); const fb = fase(b, hoje);
    return ord[fa] - ord[fb] || (fa === 'foi' ? b.data_ida.localeCompare(a.data_ida) : a.data_ida.localeCompare(b.data_ida));
  });
  // Perfil mostra o que a pessoa viveu (feitas e em andamento); planos ficam numa linha discreta no fim.
  const vividas = ordenadas.filter((v) => fase(v, hoje) !== 'proximas');
  const planos = ordenadas.filter((v) => fase(v, hoje) === 'proximas');
  // No meu perfil, a viagem em andamento sobe para o topo (e sai da lista de baixo).
  const agoraV = vividas.find((v) => fase(v, hoje) === 'agora') ?? null;

  const pedir = async () => { if (await pedirAmizade(id)) { if (pedido === 'recebido') carregar(); else setPedido('enviado'); } };
  const semBio = !p.bio && !p.gostos_viagem.length;
  const aberto = carimbo ? vividas.find((v) => v.id === carimbo) ?? null : null;
  // 29/12 (fundadora: "como vai saber se foi uma viagem ou mais?"): um destaque por cidade; dentro, uma aba por viagem.
  const chaveCidade = (v: { destino: string; destino_id?: string | null }) => v.destino_id ?? v.destino.split(',')[0]!.trim().toLowerCase();
  const todasDaCidade = new Map<string, ViagemPerfil[]>();
  for (const v of vividas) todasDaCidade.set(chaveCidade(v), [...(todasDaCidade.get(chaveCidade(v)) ?? []), v]);
  for (const l of todasDaCidade.values()) l.sort((a, b) => b.data_ida.localeCompare(a.data_ida));
  const grade = [...new Map(vividas.filter((v) => v !== agoraV).map((v) => [chaveCidade(v), todasDaCidade.get(chaveCidade(v))!.find((x) => x !== agoraV) ?? v] as const)).values()];
  // O total da função não conta quem está vendo; se somos amigos, eu também conto.
  // Mapa: uma foto por cidade onde já esteve (a viagem mais recente de cada uma).
  // 29/12 (fundadora): sem foto no álbum da viagem, a capa do carimbo é a foto que a pessoa postou num lugar da cidade.
  const fotoDaCidade = (v: { destino: string; destino_id?: string | null }) => porLugar.find((c) => (v.destino_id && c.destinoId === v.destino_id) || c.cidade.toLowerCase() === v.destino.split(',')[0]!.trim().toLowerCase())?.foto ?? null;
  const pontosMapa = [...new Map(vividas.filter((v) => coords.has(v.id)).map((v) => [v.destino.split(',')[0], v] as const)).values()]
    .map((v) => ({ id: v.id, ...coords.get(v.id)!, cidade: v.destino.split(',')[0]!, foto: capas.get(v.id)?.[0]?.url ?? fotoDaCidade(v), data: v.data_ida }));
  const cidadesDeViagem = new Set(vividas.map((v) => v.destino.split(',')[0]!.trim().toLowerCase()));
  const extras = (priv && !priv.posso_ver ? [] : porLugar).filter((c) => !cidadesDeViagem.has(c.cidade.toLowerCase()));
  pontosMapa.push(...extras.map((c) => ({ id: `cidade-${c.destinoId}`, lat: c.lat, lon: c.lon, pais: c.pais, cidade: c.cidade, foto: c.foto, data: c.data })));
  const nPaises = new Set(pontosMapa.map((x) => x.pais).filter(Boolean)).size;
  const nAmigos = (conexoes?.total ?? 0) + (!p.eu && p.amigos ? 1 : 0);
  const rotuloLugares = p.eu ? 'Lugares que amei' : 'Lugares que amou';

  return (
    <main className="tela perfil-ig" data-tela="pessoa" data-real="pessoa">
      {verAmigos && p && !p.eu ? (
        <div className="amigos-folha-fundo" onClick={() => setVerAmigos(false)}>
          <div role="dialog" aria-label={`Amigos de ${primeiro}`} className="amigos-folha" onClick={(e) => e.stopPropagation()}>
            <div className="amigos-folha-cab"><h2>Amigos de {primeiro}</h2>
              <button type="button" className="r-btn amigos-folha-x" aria-label="Fechar" onClick={() => setVerAmigos(false)}><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg></button>
            </div>
            {conexoes?.pessoas.length ? <>
              <small>{como ? 'Cada pessoa vê só os amigos que tem em comum com você.' : 'Em comum com você'}</small>
              <ul>{conexoes.pessoas.map((x) => (
                <li key={x.user_id}><button type="button" className="r-btn" onClick={() => { setVerAmigos(false); navegar(`/pessoa/${x.user_id}`); }}>
                  <b>{x.display_name}</b>{x.username ? <span>@{x.username}</span> : null}
                </button></li>
              ))}</ul>
            </> : <p>Nenhum amigo em comum com você.</p>}
            {nAmigos > (conexoes?.pessoas.length ?? 0) && conexoes?.pessoas.length ? <p>e mais {nAmigos - (conexoes?.pessoas.length ?? 0)}.</p> : null}
          </div>
        </div>
      ) : null}
      {/* D-119: perfil no jeito de rede social. Topo curto, números numa linha e a grade de fotos das viagens. */}
      {p.eu ? (
        // 28/12 (fundadora): o perfil é o Início. Topo com avisos, favoritos e ajustes; o @ vai para o cartão.
        barraEu
      ) : como ? (
        <div className="perfil-como">
          <button type="button" className="r-btn perfil-como-sair" onClick={() => navegar('/pessoa/eu')} aria-label="Sair da visualização">
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <span><b>Assim as pessoas veem seu perfil</b><small>{priv?.privado ? 'Perfil privado: só amigos veem viagens e fotos.' : 'Perfil público: quem tem conta vê tudo.'}</small></span>
        </div>
      ) : (
        <div className="perfil-barra"><Voltar reserva="/perfil/amigos" /><span /><span /></div>
      )}
      <div style={{ padding: '0 16px 28px' }}>
        {p.eu ? <AvisoExclusao /> : null}
        <div className="perfil-cartao">
          {/* 29/12 (fundadora): o olho saiu da barra (encostava na logo) e fica no canto do cartão que ele mostra. */}
          {p.eu && !como ? (
            <button type="button" className="r-btn perfil-olho raio-proprio" onClick={() => navegar('/pessoa/eu?como=visitante')} aria-label="Ver como as pessoas veem meu perfil" >
                <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
              </button>
          ) : null}
        <header className="perfil-ig-topo">
          {p.eu && semFoto ? (
            <button type="button" className="r-btn perfil-ig-semfoto" onClick={() => navegar('/perfil/nome')} aria-label="Pôr foto de perfil" style={{ borderRadius: '50%' }}>
              <Avatar userId={id} nome={nome} tamanho={76} />
              <span aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="3" strokeLinecap="round" d="M12 5v14M5 12h14" /></svg></span>
            </button>
          ) : <Avatar userId={id} nome={nome} tamanho={76} />}
          {/* 28/12: nome e cidade ao lado da foto; os números numa linha própria, sem faixa no meio. */}
          <div className="perfil-ig-quem">
            <h1 className="perfil-ig-nome">{nome}</h1>
            {p.eu ? (
              <button type="button" className="r-btn perfil-cidade" onClick={() => setTrocarCidade(true)} aria-label={p.origin_city ? `Cidade de partida: ${p.origin_city.split(',')[0]}. Mudar` : 'Escolher cidade de partida'}>
                <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
                <span>{p.origin_city ? p.origin_city.split(',')[0] : 'De onde você sai?'}</span>
                <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" /></svg>
              </button>
            ) : <span className="perfil-ig-sub">{p.origin_city ? p.origin_city.split(',')[0] : null}</span>}
          </div>
        </header>
        {p.eu && trocarCidade ? <TrocarCidade aoFechar={() => setTrocarCidade(false)} aoSalvar={(rotulo) => { setP((x) => (x ? { ...x, origin_city: rotulo } : x)); setTrocarCidade(false); }} /> : null}
        <dl aria-label="Números" className="perfil-ig-numeros">
            {/* 27/12: número zero desanima e não diz nada; só aparece o que já existe (amigos fica: leva à lista). */}
            {/* 28/12 (fundadora): os números abrem algo. Viagens: a lista (minha) ou os carimbos; cidades: o mapa. */}
            {p.viagens ? <div><button type="button" className="r-btn" onClick={() => (p.eu ? navegar('/viagens') : document.getElementById('perfil-viagens')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))} aria-label={`Ver ${p.viagens === 1 ? 'a viagem' : `as ${p.viagens} viagens`}`}><dd>{p.viagens}</dd><dt>{p.viagens === 1 ? 'viagem' : 'viagens'}</dt></button></div> : null}
            {p.cidades ? <div><button type="button" className="r-btn" onClick={() => { setVista('mapa'); window.setTimeout(() => document.getElementById('perfil-mapa')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80); }} aria-label={`Ver ${p.cidades === 1 ? 'a cidade' : `as ${p.cidades} cidades`} no mapa`}><dd>{p.cidades}</dd><dt>{p.cidades === 1 ? 'cidade' : 'cidades'}</dt></button></div> : null}
            <div>
              {p.eu ? (
                <button type="button" className="r-btn" onClick={() => navegar('/perfil/amigos')} aria-label={pedidos.length ? `Ver meus amigos. ${pedidos.length} ${pedidos.length === 1 ? 'pedido' : 'pedidos'} de amizade` : 'Ver meus amigos'}><dd>{conexoes ? nAmigos : <span className="num-carregando" aria-label="Carregando" />}{pedidos.length ? <i className="perfil-ig-ponto" aria-hidden="true" /> : null}</dd><dt>{nAmigos === 1 ? 'amigo' : 'amigos'}</dt></button>
              ) : (
                // 29/12 (fundadora): os amigos aparecem só quando a pessoa toca no número.
                <button type="button" className="r-btn" onClick={() => setVerAmigos(true)} aria-label={`Ver amigos de ${primeiro}`}><dd>{conexoes ? nAmigos : <span className="num-carregando" aria-label="Carregando" />}</dd><dt>{nAmigos === 1 ? 'amigo' : 'amigos'}</dt></button>
              )}
            </div>
          </dl>


        {editando ? (
          <EditarVitrine inicial={p} onFim={(salvou) => { setEditando(false); if (salvou) void perfilVitrine(id).then(setP, () => undefined); }} />
        ) : (
          <section aria-label="Sobre">
            {/* 29/12 (fundadora): a bio aparece também para a própria pessoa; gostos e "amigo de" saíram (amigos só no número). */}
            {p.bio ? <p className="perfil-ig-bio">{p.bio}</p> : null}
            <div className="perfil-ig-botoes">
              {!p.eu && p.amigos ? (
                <button type="button" className="r-btn" onClick={() => { if (window.confirm(`Desfazer a amizade com ${primeiro}?`)) void desfazerAmizade(id).then(() => navegar('/perfil/amigos')); }} aria-label="Amigos. Toque para desfazer a amizade">Amigos</button>
              ) : null}
              {/* 29/12: no "ver como" o botão aparece (como os outros veem), sem ação. */}
              {como ? <button type="button" className="r-btn forte" aria-disabled="true" tabIndex={-1}>Pedir amizade</button> : null}
              {!como && !p.eu && !p.amigos && !priv?.bloqueei ? (
                pedido === 'enviado' ? <button type="button" className="r-btn" disabled>Pedido enviado</button>
                  : <button type="button" className="r-btn forte" onClick={() => void pedir()}>{pedido === 'recebido' ? 'Aceitar amizade' : 'Pedir amizade'}</button>
              ) : null}
              {/* 29/12: mensagem direta, quando a pessoa aceita (amigos ou qualquer pessoa, escolha dela). */}
              {!como && !p.eu && podeMsg ? <button type="button" className="r-btn" onClick={() => navegar(`/mensagens/${id}`)}>Mensagem</button> : null}
              {/* 28/12 (fundadora): bloquear e desbloquear. Bloquear desfaz a amizade. */}
              {!como && !p.eu ? (
                <button type="button" className="r-btn perfil-bloquear" onClick={() => {
                  const sim = !priv?.bloqueei;
                  if (sim && !window.confirm(`Bloquear ${primeiro}? Vocês deixam de ser amigos e ${primeiro} não vê mais seu perfil.`)) return;
                  void bloquear(id, sim).then((ok) => { if (ok) carregar(); });
                }}>{priv?.bloqueei ? 'Desbloquear' : 'Bloquear'}</button>
              ) : null}
            </div>
            {p.eu && !como && avaliou !== null && viagens !== null && conexoes !== null && fotoOk && porLugarOk ? (
              <CompletarPerfil itens={[
                { id: 'foto', titulo: 'Foto de perfil', texto: 'Seus amigos te acham mais fácil.', botao: 'Pôr foto', feito: !semFoto, icone: ICONES.foto, ir: () => navegar('/perfil/nome') },
                { id: 'bio', titulo: 'Sua bio', texto: 'Conte em uma frase como você viaja.', botao: 'Escrever', feito: Boolean(p.bio), icone: ICONES.bio, ir: () => setEditando(true) },
                { id: 'cidade', titulo: 'Uma cidade onde já foi', texto: 'Ganha o carimbo e a foto no mapa.', botao: 'Registrar', feito: vividas.length > 0 || porLugar.length > 0, icone: ICONES.cidade, ir: () => navegar('/ja-fui') },
                { id: 'avaliar', titulo: 'Sua primeira avaliação', texto: 'Ajude quem vai depois de você.', botao: 'Avaliar', feito: avaliou, icone: ICONES.avaliar, ir: () => navegar('/descobrir') },
                { id: 'jeito', titulo: 'Seu jeito de viajar', texto: 'Sugestões com a sua cara.', botao: 'Responder', feito: temJeito, icone: ICONES.jeito, ir: () => navegar('/bem-vindo/perfil?completar=1') },
                { id: 'amigo', titulo: 'Seu primeiro amigo', texto: 'Planejar junto é mais fácil.', botao: 'Encontrar', feito: nAmigos > 0, icone: ICONES.amigo, ir: () => navegar('/perfil/amigos') },
              ]} />
            ) : null}
            {!p.eu && priv && !priv.posso_ver && !priv.bloqueei ? (
              <div className="perfil-privado">
                <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
                <span><b>Perfil privado</b><small>{como ? 'Quem não é seu amigo vê só isto.' : `Peça amizade para ver viagens e fotos de ${primeiro}.`}</small></span>
              </div>
            ) : null}
            {priv?.bloqueei ? <p className="perfil-ig-sub" style={{ marginTop: '8px' }}>Você bloqueou {primeiro}.</p> : null}
            <div hidden>
            </div>
          </section>
        )}
        </div>
        {p.eu ? <PlanejarCartao /> : null}

        {/* 28/12 (fundadora): no meu perfil, as próximas viagens ficam só na aba Viagens; aqui só a que está acontecendo agora. */}
        {p.eu ? (agoraV ? <ProximosDestinos planos={[]} hoje={hoje} agora={agoraV} topo eu /> : null)
          : agoraV || planos.length ? <ProximosDestinos planos={planos} hoje={hoje} agora={agoraV} topo eu={false} /> : null}

        {/* 28/12 (fundadora): sem abas. Três blocos, cada um só quando tem algo: carimbos (viagens feitas), lugares que amei e fotos. */}
        {viagens === null && !viagensFalhou ? <p aria-busy="true" className="perfil-ig-vazio">Carregando…</p> : null}
        {grade.length || extras.length ? (
          <section id="perfil-viagens" aria-label="Viagens feitas" className="perfil-bloco">
            {/* 29/12 (fundadora): sem título; os círculos já dizem o que são, como os destaques do Instagram. */}
            <ul className="perfil-carimbos" aria-label="Viagens feitas">
              {/* 28/12 (fundadora): como os destaques do Instagram, o "Novo" vem primeiro. */}
              {p.eu ? (
                <li className="perfil-carimbo-novo">
                  <button type="button" className="r-btn" onClick={() => navegar('/viagens/ja-fiz')} aria-label="Adicionar carimbo">
                    <span className="perfil-carimbo-foto"><svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" d="M12 5v14M5 12h14" /></svg></span>
                    <span className="perfil-carimbo-t"><b>Novo</b></span>
                  </button>
                </li>
              ) : null}
              {grade.map((v, i) => {
                const capa = capas.get(v.id)?.[0] ?? (fotoDaCidade(v) ? { id: 'lugar', url: fotoDaCidade(v)! } : undefined);
                const nota = v.destino_id ? medias.get(v.destino_id) : undefined;
                return (
                  <li key={v.id} className={`c${i % 3}`}>
                    <button type="button" className="r-btn" onClick={() => setCarimbo(v.id)} aria-label={`${v.destino}, ${periodo(v.data_ida, v.noites)}: abrir`}>
                      <span className="perfil-carimbo-foto">{capa ? <img src={capa.url} alt="" loading="lazy" /> : <FotoLugar id={v.destino} proporcao="1" credito={false} compacto />}</span>
                      <span className="perfil-carimbo-t">
                        <b>{v.destino.split(',')[0]}</b>
                        <small>{(todasDaCidade.get(chaveCidade(v))?.length ?? 1) > 1 ? `${todasDaCidade.get(chaveCidade(v))!.length} viagens` : new Date(`${v.data_ida}T12:00:00`).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }).replace('.', '')}</small>
                        {nota ? <Pontos nota={nota} /> : fase(v, hoje) === 'agora' ? <i>Agora</i> : null}
                      </span>
                    </button>
                  </li>
                );
              })}
              {extras.map((c, i) => (
                <li key={c.destinoId} className={`c${(grade.length + i) % 3}`}>
                  <button type="button" className="r-btn" onClick={() => setCarimboLugar(c)} aria-label={`${c.cidade}: abrir`}>
                    <span className="perfil-carimbo-foto">{c.foto ? <img {...fotoNaMedida(c.foto)} alt="" loading="lazy" /> : <FotoLugar id={c.cidade} proporcao="1" credito={false} compacto />}</span>
                    <span className="perfil-carimbo-t">
                      <b>{c.cidade}</b>
                      {c.data ? <small>{new Date(c.data).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }).replace('.', '')}</small> : null}
                      {medias.get(c.destinoId) ? <Pontos nota={medias.get(c.destinoId)!} /> : null}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : viagensFalhou && !viagens ? (
          <div role="alert" className="vit-sem-rede">
            <p>Não deu para carregar as viagens.</p>
            <button type="button" className="r-btn" onClick={carregar}>Tentar de novo</button>
          </div>
        ) : viagens && p.eu ? (
          <button type="button" className="r-btn perfil-convite" onClick={() => navegar('/viagens/ja-fiz')}>
            <span className="perfil-convite-selo" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" d="M12 5v14M5 12h14" /></svg></span>
            <span><b>Mostre por onde você já passou</b><small>Cada viagem vira um carimbo no seu passaporte.</small></span>
          </button>
        ) : viagens ? (
          <p className="perfil-ig-vazio">{viagens.length ? `${primeiro} ainda não mostrou viagens feitas.` : p.amigos ? `${primeiro} ainda não mostrou viagens.` : 'Viagens para amigos aparecem quando vocês forem amigos.'}</p>
        ) : null}

        {/* 29/12 (fundadora: "escalabilidade"): lugares e mapa em abas, como no Instagram; o mapa não fica no fim da página. */}
        {pontosMapa.length ? (
          <div className="perfil-vistas" role="tablist" aria-label="Ver lugares ou mapa">
            <button type="button" role="tab" aria-selected={vista === 'lugares'} aria-label="Lugares" className={`r-btn raio-proprio${vista === 'lugares' ? ' sel' : ''}`} onClick={() => setVista('lugares')}>
              <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><rect x="3.0" y="3.0" width="5" height="5" rx="1" /><rect x="9.5" y="3.0" width="5" height="5" rx="1" /><rect x="16.0" y="3.0" width="5" height="5" rx="1" /><rect x="3.0" y="9.5" width="5" height="5" rx="1" /><rect x="9.5" y="9.5" width="5" height="5" rx="1" /><rect x="16.0" y="9.5" width="5" height="5" rx="1" /><rect x="3.0" y="16.0" width="5" height="5" rx="1" /><rect x="9.5" y="16.0" width="5" height="5" rx="1" /><rect x="16.0" y="16.0" width="5" height="5" rx="1" /></g></svg>
            </button>
            <button type="button" role="tab" aria-selected={vista === 'mapa'} aria-label="Mapa" className={`r-btn raio-proprio${vista === 'mapa' ? ' sel' : ''}`} onClick={() => setVista('mapa')}>
              <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" /></svg>
            </button>
          </div>
        ) : null}
        {vista === 'mapa' && pontosMapa.length ? (
          <div id="perfil-mapa" style={{ scrollMarginTop: '16px' }}><MapaDoViajante titulo={p.eu ? 'Meu mapa' : `Mapa de ${primeiro}`} pontos={pontosMapa} casa={casa} aoEscolher={(x: string) => (x.startsWith('cidade-') ? navegar(`/descobrir?d=${x.slice(7)}`) : setCarimbo(x))}
            resumo={[`${pontosMapa.length} ${pontosMapa.length === 1 ? 'cidade' : 'cidades'}`, nPaises > 1 ? `${nPaises} países` : null].filter(Boolean).join(' · ')} /></div>
        ) : (
          <LugaresEFotos userId={id} eu={p.eu} amados={priv && !priv.posso_ver ? [] : amados} primeiro={primeiro} destinos={destinosParaPostar} />
        )}


      </div>
      {aberto ? (
        <CarimboAberto v={aberto} todas={(todasDaCidade.get(chaveCidade(aberto)) ?? [aberto]).filter((x) => x === aberto || fase(x, hoje) !== 'agora')} capas={capas} roteiros={roteiros} eu={p.eu} dona={id} primeiro={primeiro}
          onFechar={() => setCarimbo(null)} />
      ) : null}
      {carimboLugar ? <CarimboDeLugares c={carimboLugar} userId={id} primeiro={p.eu ? '' : primeiro} onFechar={() => setCarimboLugar(null)} /> : null}
      <Abas ativa="passaporte" />
    </main>
  );
}

/** Latitude, longitude e país da cidade de cada viagem: pelo destino ligado ou, se não houver, pelo nome. */
/** Média das notas que a pessoa deu aos lugares, por cidade (destino_id). */
async function mediasPorCidade(userId: string): Promise<Map<string, number>> {
  const { data: av } = await supabase.from('avaliacoes').select('place_id, nota').eq('user_id', userId).not('nota', 'is', null).limit(500);
  const notas = (av ?? []) as { place_id: string; nota: number }[];
  if (!notas.length) return new Map();
  const { data: lug } = await supabase.from('lugares').select('id, destino_id').in('id', [...new Set(notas.map((n) => n.place_id))].slice(0, 400));
  const destino = new Map(((lug ?? []) as { id: string; destino_id: string | null }[]).map((l) => [l.id, l.destino_id]));
  const soma = new Map<string, { t: number; n: number }>();
  for (const n of notas) {
    const d = destino.get(n.place_id); if (!d || !n.nota) continue;
    const x = soma.get(d) ?? { t: 0, n: 0 }; x.t += n.nota; x.n += 1; soma.set(d, x);
  }
  return new Map([...soma].map(([d, x]) => [d, Math.round((x.t / x.n) * 10) / 10]));
}

type CidadePorLugar = { destinoId: string; cidade: string; lat: number; lon: number; pais: string; data: string; foto: string | null };
/** Cidades dos lugares que a pessoa avaliou ou fotografou (a primeira vez que esteve lá). */
async function cidadesPorLugares(userId: string): Promise<CidadePorLugar[]> {
  const [av, ft, cv] = await Promise.all([
    supabase.from('avaliacoes').select('place_id, created_at').eq('user_id', userId).limit(500),
    supabase.from('fotos_enviadas').select('place_id, created_at, caminho, tipo').eq('user_id', userId).eq('status', 'aprovada').limit(500),
    // 31/12: cidades marcadas em "Onde você já foi?" (sem foto e sem data).
    supabase.from('cidades_visitadas').select('destino_id').eq('user_id', userId).limit(500),
  ]);
  const linhas = [...((av.data ?? []) as { place_id: string; created_at: string }[]), ...((ft.data ?? []) as { place_id: string; created_at: string }[])];
  const marcadas = ((cv.data ?? []) as { destino_id: string }[]).map((x) => x.destino_id);
  if (!linhas.length && !marcadas.length) return [];
  const { data: lug } = linhas.length ? await supabase.from('lugares').select('id, destino_id').in('id', [...new Set(linhas.map((l) => l.place_id))].slice(0, 400)) : { data: [] };
  const destDoLugar = new Map(((lug ?? []) as { id: string; destino_id: string }[]).map((l) => [l.id, l.destino_id]));
  const primeira = new Map<string, string>();
  for (const l of linhas) { const d = destDoLugar.get(l.place_id); if (d && (!primeira.has(d) || l.created_at < primeira.get(d)!)) primeira.set(d, l.created_at); }
  for (const d of marcadas) if (!primeira.has(d)) primeira.set(d, ''); // sem data: não inventamos quando foi
  if (!primeira.size) return [];
  // A foto do carimbo é a da própria pessoa naquela cidade.
  const caminhoDe = new Map<string, string>();
  for (const f of (ft.data ?? []) as { place_id: string; caminho: string; tipo: string | null }[]) { const d = destDoLugar.get(f.place_id); if (d && f.tipo !== 'video' && !caminhoDe.has(d)) caminhoDe.set(d, f.caminho); }
  const urls = new Map<string, string>();
  if (caminhoDe.size) {
    // Carimbo pequeno: usa a miniatura (cai na original se não houver).
    const porCaminho = await assinarComMini('fotos-enviadas', [...caminhoDe.values()]);
    for (const [d, c] of caminhoDe) { const u = porCaminho.get(c)?.mini; if (u) urls.set(d, u); }
  }
  const { data: ds } = await supabase.from('destinos').select('id, nome, lat, lon, pais').in('id', [...primeira.keys()]);
  return ((ds ?? []) as { id: string; nome: string; lat: number | null; lon: number | null; pais: string }[])
    .filter((d) => typeof d.lat === 'number' && typeof d.lon === 'number')
    .map((d) => ({ destinoId: d.id, cidade: d.nome, lat: d.lat!, lon: d.lon!, pais: d.pais, data: primeira.get(d.id)!, foto: urls.get(d.id) ?? null }))
    .sort((a, b) => b.data.localeCompare(a.data));
}

const mesAno = (ida: string, curto = false) => {
  const t = new Date(`${ida}T12:00:00`).toLocaleDateString('pt-BR', { month: curto ? 'short' : 'long', year: 'numeric' }).replace('.', '').replace(' de ', ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
};
/** De qual viagem é a avaliação: data da visita dentro da viagem, o lugar no roteiro dela, ou a última viagem antes da avaliação. */
function viagemDoLugar(av: { visitou_em: string | null; created_at: string } | undefined, placeId: string, vs: { id: string; ida: string; noites: number }[], itens: { trip_id: string; place_id: string }[]): string {
  const mais = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
  const d = av?.visitou_em;
  if (d) { const v = vs.find((x) => d >= mais(x.ida, -1) && d <= mais(x.ida, x.noites + 1)); if (v) return v.id; }
  const porItem = itens.find((i) => i.place_id === placeId);
  if (porItem) return porItem.trip_id;
  const ref = (d ?? av?.created_at ?? '9999').slice(0, 10);
  const ordem = [...vs].sort((a, b) => b.ida.localeCompare(a.ida));
  return (ordem.find((x) => x.ida <= ref) ?? ordem[ordem.length - 1]!).id;
}

/** Folha do carimbo: média, cada lugar com a nota, o comentário e as fotos daquela avaliação. */
type ExtraViagem = { id: string; ida: string; noites: number; quemVe?: string; nomes: string[]; total: number; fotos: { id: string; url: string; place_id?: string | null }[]; roteiro: () => void; seguir?: () => void };
type LugarDoCarimbo = { id: string; nome: string; nota: number | null; comentario: string | null; fotos: string[]; fotoBase?: string | null };
function CarimboDeLugares({ c, userId, primeiro, onFechar, viagem, viagens, aoEscolherViagem }: {
  c: CidadePorLugar; userId: string; primeiro: string; onFechar: () => void; viagem?: ExtraViagem; viagens?: ExtraViagem[]; aoEscolherViagem?: (id: string) => void;
}) {
  const [viagemDe, setViagemDe] = useState<Map<string, string>>(new Map());
  const navegar = useNavigate();
  const souEu = !primeiro;
  const [lugares, setLugares] = useState<LugarDoCarimbo[] | null>(null);
  const [grande, setGrande] = useState<string | null>(null);
  useEffect(() => {
    void (async () => {
      const [av, ft] = await Promise.all([
        supabase.from('avaliacoes').select('place_id, nota, comentario, visitou_em, created_at').eq('user_id', userId).limit(500),
        supabase.from('fotos_enviadas').select('place_id, caminho, tipo').eq('user_id', userId).eq('status', 'aprovada').limit(500),
      ]);
      const avs = new Map(((av.data ?? []) as { place_id: string; nota: number | null; comentario: string | null; visitou_em: string | null; created_at: string }[]).map((a) => [a.place_id, a]));
      const fts = ((ft.data ?? []) as { place_id: string; caminho: string; tipo: string | null }[]).filter((f) => f.tipo !== 'video');
      // 29/12 (fundadora): foto da viagem só existe ligada a um lugar; aparece dentro do lugar, nunca solta no topo.
      const daViagem = (viagem?.fotos ?? []).filter((f): f is { id: string; url: string; place_id: string } => Boolean(f.place_id));
      const ids = [...new Set([...avs.keys(), ...fts.map((f) => f.place_id), ...daViagem.map((f) => f.place_id)])].slice(0, 400);
      const { data: lug } = ids.length ? await supabase.from('lugares').select('id, nome, foto').eq('destino_id', c.destinoId).in('id', ids) : { data: [] };
      const daqui = (lug ?? []) as { id: string; nome: string; foto: string | null }[];
      const aqui = new Set(daqui.map((l) => l.id));
      const minhas = fts.filter((f) => aqui.has(f.place_id)).slice(0, 60);
      const { data: ass } = minhas.length ? await supabase.storage.from('fotos-enviadas').createSignedUrls(minhas.map((f) => f.caminho), 60 * 60 * 6) : { data: [] };
      const urls = new Map<string, string[]>();
      (ass ?? []).forEach((x, k) => { if (x.signedUrl) urls.set(minhas[k]!.place_id, [...(urls.get(minhas[k]!.place_id) ?? []), x.signedUrl]); });
      // Se a avaliação já tem fotos, a do álbum (em geral a mesma imagem) não repete.
      for (const f of daViagem) if (aqui.has(f.place_id) && !urls.has(f.place_id)) urls.set(f.place_id, [f.url]);
      for (const f of daViagem) if (aqui.has(f.place_id) && urls.get(f.place_id)?.[0] !== f.url && !fts.some((x) => x.place_id === f.place_id)) urls.set(f.place_id, [...new Set([...(urls.get(f.place_id) ?? []), f.url])]);
      if (viagens && viagens.length > 1) {
        const { data: itens } = await supabase.from('trip_items').select('trip_id, place_id').in('trip_id', viagens.map((x) => x.id)).not('place_id', 'is', null).limit(1000);
        const its = (itens ?? []) as { trip_id: string; place_id: string }[];
        setViagemDe(new Map(daqui.map((l) => [l.id, viagemDoLugar(avs.get(l.id), l.id, viagens, its)])));
      }
      setLugares(daqui.map((l) => ({ id: l.id, nome: l.nome, nota: avs.get(l.id)?.nota ?? null, comentario: avs.get(l.id)?.comentario?.trim() || null, fotos: urls.get(l.id) ?? [], fotoBase: l.foto }))
        .sort((a, b) => (b.nota ?? 0) - (a.nota ?? 0) || b.fotos.length - a.fotos.length));
    })();
  }, [c.destinoId, userId, (viagem?.fotos ?? []).map((f) => f.id).join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
  const quando = c.data ? new Date(c.data).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) : '';
  const esteve = (quem: string) => (quando ? `${quem} esteve aqui em ${quando}` : `${quem} esteve aqui`);
  const todosLugares = lugares;
  const daViagem = (id: string) => (todosLugares ?? []).filter((l) => !viagens || viagens.length < 2 || (viagemDe.get(l.id) ?? viagens[0]!.id) === id);
  // 29/12 (fundadora): a cidade não recebe nota direta; vale a média das notas dos lugares.
  const notasLugares = (todosLugares ?? []).map((l) => l.nota).filter((n): n is number => typeof n === 'number' && n > 0);
  const media = notasLugares.length ? Math.round((notasLugares.reduce((a, b) => a + b, 0) / notasLugares.length) * 10) / 10 : 0;
  const nomesAvaliados = new Set((lugares ?? []).map((l) => l.nome.toLowerCase()));
  const soRoteiro = (viagem?.nomes ?? []).filter((n) => !nomesAvaliados.has(n.toLowerCase()));
  // 29/12 (fundadora): o destaque de outra pessoa abre como story em tela cheia; a dona continua com a folha (editar, avaliar mais).
  if (!souEu && !lugares) return null;
  if (!souEu && lugares) {
    // 29/12 (fundadora: "tá repetindo a foto duas vezes no story"): capa e fim só usam fotos que não aparecem nos lugares;
    // sem foto livre, a capa sai e o nome da cidade vai no topo, ao lado do nome da pessoa.
    const semToken = (u: string) => u.split('?')[0]!.replace(/.*\/object\/(sign|public)\/[^/]+\//, '');
    const usadas = new Set(lugares.flatMap((l) => (l.fotos.length ? l.fotos.slice(0, 4) : l.fotoBase ? [l.fotoBase] : [])).map(semToken));
    const livres = [...new Set([c.foto, ...lugares.map((l) => l.fotoBase)].filter((u): u is string => Boolean(u) && !usadas.has(semToken(u!))))];
    const capaStory = livres[0] ?? null;
    const fimStory = livres[1] ?? null;
    const telasDe = (ls: LugarDoCarimbo[]) => ls.flatMap((l): TelaStory[] => (l.fotos.length ? l.fotos.slice(0, 4) : [l.fotoBase ?? null])
      .map((foto, k) => ({ tipo: 'lugar', id: l.id, foto, nome: l.nome, nota: k === 0 ? l.nota : null, comentario: k === 0 ? l.comentario : null })));
    const varias = viagens && viagens.length > 1;
    const telas: TelaStory[] = [
      { tipo: 'capa', foto: capaStory, titulo: c.cidade, linha: varias ? `${primeiro} esteve aqui ${viagens!.length} vezes` : [esteve(primeiro), viagem ? `${viagem.noites} ${viagem.noites === 1 ? 'noite' : 'noites'}` : ''].filter(Boolean).join(' · '), media },
      // Várias viagens: cada uma abre com o mês e as noites, e depois os lugares daquela viagem.
      ...(varias ? viagens!.flatMap((x): TelaStory[] => {
        const ls = daViagem(x.id);
        if (!ls.length) return [];
        const notas = ls.map((l) => l.nota).filter((n): n is number => Boolean(n));
        return [{ tipo: 'capa', foto: null, titulo: mesAno(x.ida), linha: `${x.noites} ${x.noites === 1 ? 'noite' : 'noites'}`, media: notas.length ? notas.reduce((a, b) => a + b, 0) / notas.length : 0 }, ...telasDe(ls)];
      }) : telasDe(lugares)),
      { tipo: 'fim', foto: fimStory, cidade: c.cidade, destinoId: c.destinoId, roteiro: viagem?.roteiro, seguir: viagem?.seguir },
    ];
    return <StoryCarimbo telas={capaStory ? telas : telas.filter((t) => t.tipo !== 'capa')} autor={capaStory ? primeiro : `${primeiro} · ${c.cidade}`} aoFechar={onFechar} />;
  }
  return (
    <div className="perfil-folha-fundo" onClick={onFechar}>
      <div role="dialog" aria-modal="true" aria-label={c.cidade} className="perfil-folha" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
          <div>
            <h2 style={{ margin: 0, font: "600 22px/27px 'Inter'" }}>{c.cidade}</h2>
            <span style={{ fontSize: '14px', color: 'var(--texto-sec)' }}>{[viagens && viagens.length > 1 ? `Você esteve aqui ${viagens.length} vezes` : esteve(primeiro || 'Você'), viagem && !(viagens && viagens.length > 1) ? `${viagem.noites} ${viagem.noites === 1 ? 'noite' : 'noites'}` : '', viagem?.quemVe ?? ''].filter(Boolean).join(' · ')}</span>
            {media ? <span className="carimbo-media"><Estrelas nota={media} tamanho={18} /><b>{media.toFixed(1).replace('.', ',')}</b><Info rotulo="média dos lugares">Média das notas que {primeiro || 'você'} deu aos lugares daqui.</Info></span> : null}
          </div>
          <button type="button" className="r-btn perfil-icone claro" onClick={onFechar} aria-label="Fechar">
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" d="M5 5l14 14M19 5L5 19" /></svg>
          </button>
        </div>
        {viagens && viagens.length > 1 && viagem ? (
          <div className="carimbo-viagens" role="tablist" aria-label="Viagens para esta cidade">
            {viagens.map((x) => (
              <button key={x.id} type="button" role="tab" aria-selected={x.id === viagem.id} className={`r-btn raio-proprio${x.id === viagem.id ? ' sel' : ''}`} onClick={() => aoEscolherViagem?.(x.id)}>
                {mesAno(x.ida, true)}<small>{x.noites} {x.noites === 1 ? 'noite' : 'noites'}</small>
              </button>
            ))}
          </div>
        ) : null}
        {lugares === null ? <p aria-busy="true" style={{ color: 'var(--texto-sec)' }}>Carregando…</p> : (
          <ul className="carimbo-lugar-lista" aria-label={`Lugares em ${c.cidade}`}>
            {(viagem ? daViagem(viagem.id) : lugares).map((l) => (
              <li key={l.id} className="carimbo-av">
                <button type="button" className="r-btn" onClick={() => navegar(`/lugar/${l.id}`)}>
                  <b>{l.nome}</b>{l.nota ? <Estrelas nota={l.nota} tamanho={15} /> : null}<svg className="seta" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
                {l.comentario ? <p className="carimbo-av-texto">{l.comentario}</p> : null}
                {l.fotos.length ? (
                  <div className="carimbo-av-fotos">
                    {l.fotos.map((u) => <button key={u} type="button" className="r-btn raio-proprio" onClick={() => setGrande(u)} aria-label={`Foto em ${l.nome}`}><img src={u} alt="" loading="lazy" /></button>)}
                  </div>
                ) : null}
              </li>
            ))}
            {soRoteiro.map((n) => <li key={n} className="carimbo-lugar-nome"><b>{n}</b></li>)}
            {viagem && viagem.total > viagem.nomes.length ? <li className="carimbo-lugar-nome"><span>e mais {viagem.total - viagem.nomes.length} {viagem.total - viagem.nomes.length === 1 ? 'parada' : 'paradas'}</span></li> : null}
            {souEu ? <AvaliarMaisUm destinoId={c.destinoId} cidade={c.cidade} tripId={viagem?.id} /> : null}
          </ul>
        )}
        {souEu && viagem ? <QuantoCustou tripId={viagem.id} ida={viagem.ida} noites={viagem.noites} /> : null}
        {viagem ? (
          <>
            <button type="button" className="r-btn carimbo-lugar-cidade" onClick={viagem.roteiro}>Ver roteiro por dia</button>
            {viagem.seguir ? <button type="button" className="r-btn perfil-secundario" style={{ width: '100%', marginTop: '8px' }} onClick={viagem.seguir}>Seguir este roteiro</button> : null}
          </>
        ) : <button type="button" className="r-btn carimbo-lugar-cidade" onClick={() => navegar(`/descobrir?d=${c.destinoId}`)}>Ver a cidade</button>}
        {grande ? createPortal(
          <div className="carimbo-grande" aria-label="Foto ampliada" onClick={() => setGrande(null)} style={{ background: 'rgba(20,14,10,.94)', zIndex: 1000 }}>
            <img src={grande} alt="" />
            <button type="button" className="r-btn perfil-icone claro" aria-label="Fechar foto" onClick={() => setGrande(null)}>
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" d="M5 5l14 14M19 5L5 19" /></svg>
            </button>
          </div>, document.body,
        ) : null}
      </div>
    </div>
  );
}

/** "+ Avaliar mais um lugar" (29/12): busca na cidade, marca como visitado na viagem e abre a avaliação. */
function AvaliarMaisUm({ destinoId, cidade, tripId }: { destinoId: string; cidade: string; tripId?: string }) {
  const navegar = useNavigate();
  const [aberto, setAberto] = useState(false);
  const [termo, setTermo] = useState('');
  const [achados, setAchados] = useState<LugarBase[]>([]);
  useEffect(() => {
    let vivo = true;
    const t = setTimeout(() => void procurarNaCidade(destinoId, termo).then((l) => { if (vivo) setAchados(l); }), 300);
    return () => { vivo = false; clearTimeout(t); };
  }, [termo, destinoId]);
  const escolher = async (b: LugarBase) => {
    if (tripId) await adicionarVisitado(tripId, b.id, CATEGORIAS_LUGAR[b.categoria]?.roteiro?.slots[0] ?? 'afternoon').catch(() => false);
    navegar(`/lugar/${b.id}${tripId ? `?viagem=${tripId}` : ''}#avaliar=1`);
  };
  if (!aberto) {
    return (
      <li className="carimbo-mais"><button type="button" className="r-btn" onClick={() => setAberto(true)}>
        <span className="carimbo-mais-icone" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" d="M12 5v14M5 12h14" /></svg></span>
        <b>Avaliar mais um lugar</b>
      </button></li>
    );
  }
  return (
    <li className="carimbo-busca">
      <input className="r-input" autoFocus value={termo} onChange={(e) => setTermo(e.target.value)} placeholder={`Onde você foi em ${cidade}?`} aria-label="Nome do lugar" />
      {achados.slice(0, 6).map((b) => (
        <button key={b.id} type="button" className="r-btn" onClick={() => void escolher(b)}>
          <b>{b.nome}</b><span>{[nomeTipo(b.tipo), b.bairro].filter(Boolean).join(' · ')}</span>
        </button>
      ))}
      {termo.trim().length >= 3 && !achados.length ? <p>Não achamos. <button type="button" className="r-btn" onClick={() => navegar(`/cadastrar-lugar?d=${destinoId}&nome=${encodeURIComponent(termo.trim())}`)}>Cadastrar lugar</button></p> : null}
    </li>
  );
}

/** Quanto custou (29/12): passagem e hospedagem, total em reais. Só a dona vê; salva ao sair do campo. */
const PLATAFORMAS: { v: Plataforma; t: string }[] = [{ v: 'booking', t: 'Booking' }, { v: 'airbnb', t: 'Airbnb' }, { v: 'direto', t: 'Direto' }, { v: 'outro', t: 'Outro' }];
function QuantoCustou({ tripId, ida, noites: noitesViagem }: { tripId: string; ida: string; noites: number }) {
  // 29/12 (fundadora): a hospedagem é por noite x quantas noites, e pergunta onde ficou, o link e onde reservou.
  type Estado = { passagem: string; noite: string; noites: number; nome: string; link: string; plataforma: Plataforma | null };
  const [v, setV] = useState<Estado | null>(null);
  const [salvo, setSalvo] = useState<string | null>(null);
  useEffect(() => void Promise.all([custoInformado(tripId), ondeFiquei(tripId)]).then(([c, o]) => {
    const n = Math.max(1, noitesViagem || 1);
    setV({ passagem: c.passagem ? textoDeCentavos(c.passagem) : '', noite: c.hospedagem ? textoDeCentavos(Math.round(c.hospedagem / n)) : '', noites: n,
      nome: o?.nome ?? '', link: o?.link ?? '', plataforma: o?.plataforma ?? null });
  }), [tripId, noitesViagem]);
  if (!v) return null;
  const diaria = centavosDoTexto(v.noite);
  const total = diaria * v.noites;
  const link = v.link.trim();
  const linkRuim = Boolean(link) && !LINK_MAPA.test(link);
  const nome = v.nome.trim() || (link && !linkRuim ? nomeDoLink(link) ?? '' : '');
  const salvar = async () => {
    if (linkRuim) return setSalvo('Cole o link do Google Maps.');
    const feitos = await Promise.all([
      informarCusto(tripId, 'passagem', centavosDoTexto(v.passagem), ida), informarCusto(tripId, 'hospedagem', total, ida),
      nome.length >= 2 ? salvarOndeFiquei(tripId, { nome, link: link || null, plataforma: v.plataforma }, diaria, v.noites, ida) : Promise.resolve(true),
    ]);
    setSalvo(feitos.every(Boolean) ? 'Salvo.' : 'Não deu para salvar. Confira a internet.');
  };
  const mudar = (x: Partial<Estado>) => { setV({ ...v, ...x }); setSalvo(null); };
  return (
    <section className="carimbo-custo" aria-label="Quanto custou">
      <div className="carimbo-custo-topo"><b>Quanto custou</b><Info rotulo="quem vê">Só você vê os valores. A hospedagem vira dica para quem for à cidade, sem seu nome.</Info></div>
      <label>
        <span>Passagem<small>ida e volta</small></span>
        <CampoDinheiro rotulo="Quanto pagou de passagem, ida e volta" valor={v.passagem} aoMudar={(x) => mudar({ passagem: x })} />
      </label>
      <label>
        <span>Hospedagem<small>por noite</small></span>
        <CampoDinheiro rotulo="Quanto pagou de hospedagem por noite" valor={v.noite} aoMudar={(x) => mudar({ noite: x })} />
      </label>
      <div className="carimbo-custo-noites">
        <span>Noites</span>
        <div role="group" aria-label="Quantas noites">
          <button type="button" className="r-btn raio-proprio" aria-label="Uma noite a menos" disabled={v.noites <= 1} onClick={() => mudar({ noites: v.noites - 1 })}>−</button>
          <b aria-live="polite">{v.noites}</b>
          <button type="button" className="r-btn raio-proprio" aria-label="Uma noite a mais" disabled={v.noites >= 90} onClick={() => mudar({ noites: v.noites + 1 })}>+</button>
        </div>
      </div>
      {total ? <p className="carimbo-custo-total">Hospedagem no total: <b>{dinheiroBR(total)}</b></p> : null}
      <div className="carimbo-custo-onde">
        <b>Onde ficou</b>
                <input className="r-input" aria-label="Nome da hospedagem" placeholder="Nome do hotel, pousada ou casa" value={v.nome} onChange={(e) => mudar({ nome: e.target.value })} />
        <input className="r-input" inputMode="url" aria-label="Link do Google Maps da hospedagem" placeholder="Link do Google Maps" value={v.link} aria-invalid={linkRuim} onChange={(e) => mudar({ link: e.target.value })} />
        <span>Onde reservou?</span>
        <div className="carimbo-custo-plat" role="radiogroup" aria-label="Onde reservou">
          {PLATAFORMAS.map((p) => (
            <button key={p.v} type="button" role="radio" aria-checked={v.plataforma === p.v} className={`r-btn ovf-tipo${v.plataforma === p.v ? ' ativo' : ''}`}
              onClick={() => mudar({ plataforma: v.plataforma === p.v ? null : p.v })}>{p.t}</button>
          ))}
        </div>
      </div>
      <div className="carimbo-custo-pe">
        <span role="status">{salvo}</span>
        <button type="button" className="r-btn" onClick={() => void salvar()}>Salvar</button>
      </div>
    </section>
  );
}
const dinheiroBR = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

async function coordenadas(lista: Viagem[]): Promise<Map<string, { lat: number; lon: number; pais: string }>> {
  type D = { id: string; nome: string; lat: number | null; lon: number | null; pais: string; peso: number | null };
  const ids = [...new Set(lista.map((v) => v.destino_id).filter((x): x is string => Boolean(x)))];
  const nomes = [...new Set(lista.filter((v) => !v.destino_id).map((v) => v.destino.split(',')[0]!.trim()))];
  const [porId, porNome] = await Promise.all([
    ids.length ? supabase.from('destinos').select('id, nome, lat, lon, pais, peso').in('id', ids) : Promise.resolve({ data: [] }),
    nomes.length ? supabase.from('destinos').select('id, nome, lat, lon, pais, peso').in('nome', nomes) : Promise.resolve({ data: [] }),
  ]);
  const mId = new Map(((porId.data ?? []) as D[]).map((d) => [d.id, d]));
  const mNome = new Map<string, D>();
  for (const d of ((porNome.data ?? []) as D[]).sort((a, b) => (a.peso ?? 0) - (b.peso ?? 0))) mNome.set(d.nome, d);
  const r = new Map<string, { lat: number; lon: number; pais: string }>();
  for (const v of lista) {
    const d = v.destino_id ? mId.get(v.destino_id) : mNome.get(v.destino.split(',')[0]!.trim());
    if (d && typeof d.lat === 'number' && typeof d.lon === 'number') r.set(v.id, { lat: d.lat, lon: d.lon, pais: d.pais });
  }
  return r;
}

/** Próximas viagens. No meu perfil vêm no topo: a primeira em destaque, com foto e quantos dias faltam. */
function ProximosDestinos({ planos, hoje, topo, agora, eu: souEu }: { planos: Viagem[]; hoje: string; topo?: boolean; agora?: Viagem | null; eu?: boolean }) {
  const navegar = useNavigate();
  const primeira = topo ? agora ?? planos[0] : undefined;
  const dias = primeira ? Math.round((Date.parse(`${primeira.data_ida}T12:00:00Z`) - Date.parse(`${hoje}T12:00:00Z`)) / 864e5) : 0;
  const chips = topo ? planos.filter((v) => v !== primeira) : planos;
  const quando = !primeira ? '' : agora ? `Dia ${1 - dias} de ${primeira.noites + 1}${souEu ? ' · ver o roteiro de hoje' : ''}`
    : `${dias <= 0 ? 'Começa hoje' : dias === 1 ? 'Falta 1 dia' : `Faltam ${dias} dias`} · ${periodo(primeira.data_ida, primeira.noites).split(' →')[0]}`;
  if (souEu && topo) {
    // 28/12: no Início, as próximas viagens em fotos altas, com o selo da contagem (desliza para o lado).
    const todas = [...(agora ? [agora] : []), ...planos.filter((v) => v !== agora)];
    const selo = (v: Viagem) => {
      const d = Math.round((Date.parse(`${v.data_ida}T12:00:00Z`) - Date.parse(`${hoje}T12:00:00Z`)) / 864e5);
      return d <= 0 ? (v === agora ? `Dia ${1 - d} de ${v.noites + 1}` : 'É hoje') : d === 1 ? 'Falta 1 dia' : `Faltam ${d} dias`;
    };
    return (
      <section aria-label="Próximos destinos" style={{ marginTop: '22px' }}>
        <div className="perfil-secao-cab"><h2 className="perfil-h2">{agora ? 'Viajando agora' : todas.length > 1 ? 'Suas próximas viagens' : 'Sua próxima viagem'}</h2>{todas.length > 1 && !agora ? <span className="qtd">{todas.length}</span> : null}<button type="button" className="r-btn perfil-ver" onClick={() => navegar('/viagens')}>Ver todas</button></div>
        <div className="vg-carrossel" role="list" aria-label="Próximas viagens">
          {todas.map((v, k) => (
            <div role="listitem" key={v.id}>
              <button type="button" className="r-btn vg-alto" onClick={() => navegar(`/viagem/${v.id}?aba=roteiro`)} aria-label={`Ver a viagem para ${v.destino}`}>
                <FotoLugar id={v.destino} proporcao="4 / 3" credito={false} compacto prioridade={k === 0} />
                <span className="vg-selo">{selo(v)}</span>
                <span className="vg-alto-pe"><b>{v.destino.split(',')[0]}</b><small>{periodo(v.data_ida, v.noites)}</small></span>
              </button>
            </div>
          ))}
        </div>
      </section>
    );
  }
  return (
    <section aria-label="Próximos destinos" style={{ marginTop: topo ? '16px' : 0 }}>
      <h2 className="perfil-h2" style={{ marginBottom: '8px' }}>{agora ? 'Viajando agora' : souEu ? 'Sua próxima viagem' : 'Próxima viagem'}</h2>
      {topo && primeira ? (
        <button type="button" className="r-btn perfil-proxima" onClick={() => navegar(`/viagem/${primeira.id}?aba=roteiro`)} aria-label={`Ver a viagem para ${primeira.destino}`}>
          <FotoLugar id={primeira.destino} proporcao="16 / 9" credito={false} compacto prioridade />
          <span className="perfil-proxima-texto">
            <b>{primeira.destino.split(',')[0]}</b>
            <span>{quando}</span>
          </span>
        </button>
      ) : null}
      {chips.length ? (
        <ul aria-label={agora ? 'Depois' : undefined} style={{ listStyle: 'none', margin: topo ? '8px 0 0' : 0, padding: 0, display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {chips.map((v) => (
            <li key={v.id}>
              <button type="button" className="r-btn" onClick={() => navegar(`/viagem/${v.id}?aba=roteiro`)} aria-label={`Ver a viagem para ${v.destino}`}
                style={{ minHeight: '40px', padding: '0 14px', borderRadius: '999px', background: 'var(--cartao-2)', fontSize: '14px', fontWeight: 600 }}>
                {v.destino.split(',')[0]} <span style={{ fontWeight: 400, color: 'var(--texto-sec)' }}>· {periodo(v.data_ida, v.noites).split(' →')[0]}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/** Nota em 5 pontos desenhados (sem estrela-emoji), com o número para leitores de tela. */
// 29/12 (fundadora): nota é estrela (SVG, sem emoji), não bolinha.
function Pontos({ nota }: { nota: number }) {
  return <Estrelas nota={nota} tamanho={15} />;
}

/** Carimbo de viagem: a mesma folha do carimbo sem viagem, com noites, roteiro e fotos da viagem. Várias viagens à cidade: uma aba por viagem. */
function CarimboAberto({ v, todas, capas, roteiros, eu: souEu, dona, primeiro, onFechar }: {
  v: ViagemPerfil; todas: ViagemPerfil[]; capas: Map<string, { id: string; url: string }[]>; roteiros: Map<string, { nomes: string[]; total: number }>; eu: boolean; dona: string; primeiro: string; onFechar: () => void;
}) {
  const navegar = useNavigate();
  const [selId, setSelId] = useState(v.id);
  const sel = todas.find((x) => x.id === selId) ?? v;
  const extra = (x: ViagemPerfil): ExtraViagem => ({
    id: x.id, ida: x.data_ida, noites: x.noites, quemVe: souEu ? QUEM_VE[x.visibilidade] : undefined, nomes: roteiros.get(x.id)?.nomes ?? [], total: roteiros.get(x.id)?.total ?? 0, fotos: capas.get(x.id) ?? [],
    roteiro: () => navegar(`/viagem/${x.id}?aba=roteiro`),
    seguir: !souEu && x.destino_id && roteiros.get(x.id)?.total ? () => navegar(`/viagens/nova?d=${x.destino_id}&roteiro=${x.id}&noites=${x.noites}`) : undefined,
  });
  const c: CidadePorLugar = { destinoId: sel.destino_id ?? '', cidade: sel.destino.split(',')[0]!, data: `${sel.data_ida}T12:00:00`, lat: 0, lon: 0, pais: '', foto: null };
  return (
    <CarimboDeLugares c={c} userId={dona} primeiro={souEu ? '' : primeiro} onFechar={onFechar} viagem={extra(sel)}
      viagens={todas.length > 1 ? todas.map(extra) : undefined} aoEscolherViagem={setSelId} />
  );
}

/** Editar a bio. Todos no app veem. */
function EditarVitrine({ inicial, onFim }: { inicial: Vitrine; onFim: (salvou: boolean) => void }) {
  const [bio, setBio] = useState(inicial.bio ?? '');
  const gostos: GostoViagem[] = inicial.gostos_viagem;
  const [erro, setErro] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const salvar = async () => {
    setSalvando(true); setErro(false);
    const ok = await salvarVitrine(limparBio(bio), gostos);
    setSalvando(false);
    if (ok) onFim(true); else setErro(true);
  };
  return (
    <section aria-label="Editar bio" style={{ marginTop: '14px' }}>
      <label htmlFor="bio" style={{ display: 'block', fontWeight: 600, fontSize: '15px' }}>Sua bio</label>
      <textarea id="bio" value={bio} maxLength={MAX_BIO} rows={3} onChange={(e) => setBio(e.target.value)} placeholder="Ex.: Viajo pela comida e por praias calmas."
        style={{ width: '100%', boxSizing: 'border-box', marginTop: '6px', padding: '10px 12px', borderRadius: '12px', border: '1px solid var(--linha)', background: 'var(--fundo)', color: 'var(--texto)', font: "15px/21px 'Inter'", resize: 'vertical' }} />
      <span aria-live="polite" style={{ display: 'block', textAlign: 'right', fontSize: '12px', color: 'var(--texto-sec)' }}>{bio.length}/{MAX_BIO}</span>
      {/* 28/12: os gostos saíram daqui; são perguntados ao criar a conta (Meu jeito de viajar) e mudam nos Ajustes. */}
      <p style={{ fontSize: '13px', color: 'var(--texto-sec)', margin: '10px 0 0' }}>Todos no app veem sua bio.</p>
      {erro ? <p role="alert" style={{ color: 'var(--vermelho)', fontSize: '14px', margin: '6px 0 0' }}>Não deu para salvar. Tente de novo.</p> : null}
      <div style={{ display: 'flex', gap: '10px', marginTop: '10px', alignItems: 'center' }}>
        <div style={{ flex: 1 }}><BotaoPrincipal onClick={() => void salvar()} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</BotaoPrincipal></div>
        <button type="button" className="r-btn" onClick={() => onFim(false)} style={{ minHeight: '48px', padding: '0 14px', fontWeight: 600, fontSize: '15px', color: 'var(--texto-sec)' }}>Cancelar</button>
      </div>
    </section>
  );
}

/** Busca de cidade de partida que abre na hora (sem a tela de nome e foto). Salva ao escolher. */
function TrocarCidade({ aoFechar, aoSalvar }: { aoFechar: () => void; aoSalvar: (rotulo: string) => void }) {
  const campo = useCampoCidade('', null);
  const [erro, setErro] = useState(false);
  useEffect(() => {
    const c = campo.escolhida;
    if (!c) return;
    void salvarCidadeDeSaida(c).then((ok) => (ok ? aoSalvar(rotuloCidade(c)) : setErro(true)));
  }, [campo.escolhida]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="perfil-trocar-cidade" role="dialog" aria-label="Cidade de onde você sai">
      <div className="perfil-trocar-topo">
        <label htmlFor="cidade-saida">De onde você sai?</label>
        <button type="button" className="r-btn" onClick={aoFechar}>Cancelar</button>
      </div>
      <input id="cidade-saida" className="r-input" autoFocus placeholder="Busque sua cidade" value={campo.texto}
        onChange={(e) => campo.digitar(e.target.value)} onFocus={campo.focar} {...campo.atributos} aria-expanded={campo.sugestoes.length > 0} />
      <SugestoesCidade campo={campo} />
      {erro ? <p role="alert" style={{ margin: '8px 0 0', fontSize: '14px', color: 'var(--azul)' }}>Não deu para salvar. Tente de novo.</p> : null}
    </div>
  );
}
