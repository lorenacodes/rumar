import { fotoNaMedida } from '../../lib/fotoCommons';
import { haSessaoGuardada } from '../../lib/supabase';
import { Logo } from '../../ui/logo';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CartaoEmbarque } from '../../ui/embarque';
import { CampoDinheiro, paraUrl } from '../../ui/CampoDinheiro';
import { Navigate, useNavigate } from 'react-router-dom';

import { useDemo } from '../../dev/demo';

import { carregarDaConta, carregarPerfil, useSessao } from '../../conta/servico';
import DESTINOS from '../../dados/destinos.json';
import { destinoPorId, destinoPorNome } from '../../lib/lugares';
import { climaDaViagem, textoDoDia } from '../../lib/clima';
import { cancelarExclusao, estadoExclusao, estadoNovidades, responderNovidades } from '../../lib/privacidade';
import { favoritar, meusFavoritos, minhasAmizades, type Favorito } from '../../lib/social';
import { recarregarQueroConhecer } from '../../lib/queroConhecer';
import { meuUsuario } from '../../lib/usuario';
import { lugarPorId } from '../../lib/catalogo';
import { useViajante } from '../../state/viajante';
import { hojeISO } from '../viagens/jornada';
import { hojeLocal } from '../../lib/datas';
import { minhasCidadesVisitadas } from '../../lib/cidadesVisitadas';
import { carregarViagem, listarViagens, textoMotivo, type Viagem } from '../../lib/viagens';
import { Abas } from '../../ui/abas';
import { curiosidades } from '../../lib/curiosidades';
import { amigosEstiveram, type AmigoEsteve } from '../../lib/amigos';
import { feedViagens, type PostViagem } from '../../lib/feed';
import { lugaresCuriosos, nomesDestinos } from '../../lib/lugares';
import { Avatar } from '../../ui/avatar';
import { Estrelas } from '../../ui/estrelas';
import { DESTINOS_COM_FOTO, FotoDestino } from '../../ui/foto';
import { Info } from '../../ui/info';
import { abaixo, useAvisoDaViagem } from './AvisoPassagem';
import { FotosQuePassam } from '../../ui/FotosQuePassam';
import { BotaoPrincipal } from '../../ui/pecas';
import { usePlano } from '../../state/plano';
import { BaralhoDestinos, CHAVE_QUERO } from './BaralhoDestinos';
import { PertoDeVoce } from './PertoDeVoce';

interface DestinoCartao { nome: string; pais: string; foto?: string | null; tracos: string[] }
const TODOS = (DESTINOS as { destinos: DestinoCartao[] }).destinos;
const COM_FOTO = TODOS.filter((d) => d.foto && DESTINOS_COM_FOTO.includes(d.foto));
const TRACO: Record<string, string> = { cultura: 'cultura', museus: 'museus', gastronomia: 'comida boa', romantico: 'romântico', compras: 'compras', 'cidade-grande': 'cidade grande', historia: 'história', mirantes: 'mirantes', litoral: 'litoral', praia: 'praia', natureza: 'natureza', aventura: 'aventura', vinhos: 'vinhos', serra: 'serra', frio: 'clima de serra', festa: 'festa', noite: 'vida noturna', arquitetura: 'arquitetura', 'historia-colonial': 'história colonial', ecoturismo: 'ecoturismo', mergulho: 'mergulho' };
const chamada = (d: DestinoCartao) => d.tracos.slice(0, 3).map((t) => TRACO[t] ?? t.replace('-', ' ')).join(' · ');

/** Destinos parecidos com os favoritos (características em comum). */
function ordenar(favs: Favorito[]): DestinoCartao[] {
  if (!favs.length) {
    // Sem favoritos: alterna Brasil e exterior para mostrar as duas possibilidades.
    const br = COM_FOTO.filter((d) => d.pais === 'Brasil');
    const fora = COM_FOTO.filter((d) => d.pais !== 'Brasil');
    return Array.from({ length: Math.max(br.length, fora.length) }, (_, i) => [fora[i], br[i]]).flat().filter((x): x is DestinoCartao => Boolean(x));
  }
  const tracos = new Set(TODOS.filter((d) => favs.some((f) => f.nome === d.nome)).flatMap((d) => d.tracos));
  return [...COM_FOTO].sort((a, b) => {
    const fa = favs.some((f) => f.nome === a.nome) ? 10 : 0;
    const fb = favs.some((f) => f.nome === b.nome) ? 10 : 0;
    return fb + b.tracos.filter((t) => tracos.has(t)).length - (fa + a.tracos.filter((t) => tracos.has(t)).length);
  });
}

function useAbrirDestino() {
  const navegar = useNavigate();
  return async (d: DestinoCartao) => {
    const achado = await destinoPorNome(d.nome);
    navegar(achado ? `/descobrir?d=${achado.id}` : '/descobrir');
  };
}

/** Cartão grande com foto, para o carrossel principal. */
function CartaoGrande({ d, favorito, i = 0, total = 0 }: { d: DestinoCartao; favorito: boolean; i?: number; total?: number }) {
  const abrir = useAbrirDestino();
  return (
    <button type="button" className="r-btn" onClick={() => void abrir(d)} aria-label={`${d.nome}, ${d.pais}: ver o que viver lá`}
      style={{ position: 'relative', flex: 'none', width: '80%', maxWidth: '360px', aspectRatio: '1 / 1', overflow: 'hidden', borderRadius: '16px', scrollSnapAlign: 'start', background: 'var(--marinho)', textAlign: 'left' }}>
      <FotoDestino nome={d.foto ?? d.nome} credito={false} />
      <span aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 1, background: 'linear-gradient(180deg, rgba(0,0,0,0) 25%, rgba(0,0,0,.82) 100%)' }} />
      <span style={{ position: 'absolute', left: 16, right: 16, bottom: 16, zIndex: 2, color: '#fff' }}>
        {favorito ? <span style={{ display: 'block', font: "500 13px/17px 'Inter'", opacity: 0.9, marginBottom: '2px' }}>Seu favorito</span> : null}
        <span style={{ display: 'block', font: "600 26px/30px 'Inter'", letterSpacing: '-0.02em' }}>{d.nome}</span>
        <span style={{ display: 'block', fontSize: '14px', opacity: 0.92 }}>{d.pais} · {chamada(d)}</span>
      </span>
    </button>
  );
}

function CartaoPequeno({ d, i = 0, total = 0 }: { d: DestinoCartao; i?: number; total?: number }) {
  const abrir = useAbrirDestino();
  return (
    <button type="button" className="r-btn" onClick={() => void abrir(d)} aria-label={`${d.nome}: ver o que viver lá`}
      style={{ position: 'relative', flex: 'none', width: '58%', maxWidth: '260px', aspectRatio: '3 / 4', overflow: 'hidden', borderRadius: '16px', scrollSnapAlign: 'start', background: 'var(--cartao-2)' }}>
      <FotoDestino nome={d.foto ?? d.nome} credito={false} />
      <span style={sombraTexto}>
        <b style={{ display: 'block', font: "600 19px/23px 'Inter'", letterSpacing: '-0.02em' }}>{d.nome}</b>
        <span style={{ display: 'block', fontSize: '14px', opacity: 0.92 }}>{chamada(d)}</span>
      </span>
    </button>
  );
}

/** "Onde seus amigos estiveram" (D-063): só o que tem foto (álbum das viagens e fotos de lugares aprovadas). */
export function AmigosEstiveram() {
  const navegar = useNavigate();
  const [itens, setItens] = useState<AmigoEsteve[]>([]);
  useEffect(() => void amigosEstiveram(20).then(setItens), []);
  if (!itens.length) return null;
  return (
    <>
      <Rot t="Onde seus amigos estiveram" />
      <div role="list" aria-label="Onde seus amigos estiveram" className="fileira" style={fileira}>
        {itens.map((c, i) => (
          <div role="listitem" key={`${c.tipo}-${c.trip_id ?? c.place_id}-${c.user_id}`} style={{ display: 'contents' }}>
            <button type="button" className="r-btn" onClick={() => navegar(c.trip_id ? `/viagem/${c.trip_id}` : `/lugar/${c.place_id}`)}
              aria-label={`${c.nome} esteve em ${c.titulo}`} style={{ flex: 'none', width: '58%', maxWidth: '260px', textAlign: 'left', scrollSnapAlign: 'start' }}>
              <span style={{ position: 'relative', display: 'block', width: '100%', aspectRatio: '3 / 4', overflow: 'hidden', borderRadius: '16px', background: 'var(--cartao-2)' }}>
                <img src={c.url} alt="" loading="lazy" onError={() => setItens((l) => l.filter((x) => x !== c))} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '40px 14px 14px', background: 'linear-gradient(transparent, rgba(0,0,0,.72))', color: '#fff' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Avatar userId={c.user_id} nome={c.nome} tamanho={24} />
                    <b style={{ fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.nome.split(' ')[0]}</b>
                  </span>
                  <b style={{ display: 'block', font: "600 18px/22px 'Inter'", marginTop: '6px' }}>{c.titulo}</b>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', marginTop: '2px' }}>
                    {c.nota ? <Estrelas nota={c.nota} tamanho={12} /> : null}
                    <span>{c.tipo === 'viagem' ? `${c.fotos} ${c.fotos === 1 ? 'foto' : 'fotos'}` : c.cidade ?? ''}</span>
                  </span>
                </span>
              </span>
            </button>
          </div>
        ))}
      </div>
    </>
  );
}

/** Faixa "Viagens da galera" (D-071): prévia do feed; o último cartão abre o feed inteiro. */
export function ViagensDaGalera() {
  const navegar = useNavigate();
  const [itens, setItens] = useState<PostViagem[]>([]);
  useEffect(() => void feedViagens(8).then(setItens), []);
  if (!itens.length) return null;
  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Rot t="Viagens da galera" />
        <button type="button" className="r-btn" onClick={() => navegar('/viagens/galera')} style={{ minHeight: '44px', color: 'var(--azul)', fontWeight: 600 }}>Ver todas</button>
      </div>
      <div role="list" aria-label="Viagens da galera" className="fileira" style={fileira}>
        {itens.map((c, i) => (
          <div role="listitem" key={c.trip_id} style={{ display: 'contents' }}>
            <button type="button" className="r-btn" onClick={() => navegar(`/viagem/${c.trip_id}?aba=roteiro`)} aria-label={`Viagem de ${c.nome} para ${c.destino}`}
              style={{ flex: 'none', width: itens.length === 1 ? '100%' : '58%', maxWidth: itens.length === 1 ? 'none' : '260px', textAlign: 'left', scrollSnapAlign: 'start' }}>
              {/* 28/12: com uma viagem só, o cartão ocupa a largura toda (sem buraco ao lado). */}
              <span style={{ position: 'relative', display: 'block', width: '100%', aspectRatio: itens.length === 1 ? '16 / 10' : '3 / 4', overflow: 'hidden', borderRadius: '16px', background: 'var(--cartao-2)' }}>
                <img src={c.url} alt="" loading="lazy" onError={() => setItens((l) => l.filter((x) => x !== c))} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '40px 14px 14px', background: 'linear-gradient(transparent, rgba(0,0,0,.72))', color: '#fff' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Avatar userId={c.user_id} nome={c.nome} tamanho={24} />
                    <b style={{ fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.nome.split(' ')[0]}</b>
                  </span>
                  <b style={{ display: 'block', font: "600 18px/22px 'Inter'", marginTop: '6px' }}>{c.destino}</b>
                  <span style={{ display: 'block', fontSize: '13px', marginTop: '2px' }}>{textoMotivo(c) ?? (c.fotos ? `${c.fotos} ${c.fotos === 1 ? 'foto' : 'fotos'}` : `${c.lugares} lugares`)}</span>
                </span>
              </span>
            </button>
          </div>
        ))}
      </div>
    </>
  );
}

/** Faixa "Lugares curiosos" (D-038/D-039): curiosidades do mundo; toque abre a ficha. */
export function Curiosos() {
  const navegar = useNavigate();
  const [itens, setItens] = useState<{ id: string; nome: string; foto: string; onde: string; mundo: boolean }[]>([]);
  useEffect(() => {
    void curiosidades(0, 12).then(async (mundo) => {
      if (mundo.length) { setItens(mundo.map((c) => ({ id: c.id, nome: c.nome, foto: c.foto, onde: c.pais ?? '', mundo: true }))); return; }
      // Antes da 1ª coleta mundial: os curiosos das cidades já coletadas.
      const { itens: l } = await lugaresCuriosos(null, 0, 24);
      const comFoto = l.filter((x) => x.foto).slice(0, 12);
      const nomes = await nomesDestinos(comFoto.map((x) => x.destino_id));
      setItens(comFoto.map((x) => ({ id: x.id, nome: x.nome, foto: x.foto!, onde: nomes.get(x.destino_id) ?? '', mundo: false })));
    });
  }, []);
  if (!itens.length) return null;
  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Rot t="Lugares curiosos" />
        <button type="button" className="r-btn alvo-toque" onClick={() => navegar('/curiosos')} style={{ color: 'var(--azul)', fontWeight: 600, fontSize: '14px' }}>Ver todos ›</button>
      </div>
      <div role="list" aria-label="Lugares curiosos" className="fileira" style={fileira}>
        {itens.map((c, i) => (
          <div role="listitem" key={c.id} style={{ display: 'contents' }}>
            <button type="button" className="r-btn" onClick={() => navegar(c.mundo ? `/curiosos?c=${c.id}` : `/lugar/${c.id}`)}
              style={{ position: 'relative', flex: 'none', width: '58%', maxWidth: '260px', aspectRatio: '3 / 4', overflow: 'hidden', borderRadius: '16px', scrollSnapAlign: 'start', background: 'var(--cartao-2)' }}>
              <img {...fotoNaMedida(c.foto)} alt={`Foto de ${c.nome}`} loading="lazy" onError={() => setItens((l) => l.filter((x) => x.id !== c.id))} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', filter: 'saturate(1.1) contrast(1.05)' }} />
              <span style={sombraTexto}>
                <b style={{ font: "600 17px/22px 'Inter'", overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{c.nome}</b>
                <span style={{ display: 'block', fontSize: '14px', opacity: 0.92 }}>{c.onde}</span>
              </span>
            </button>
          </div>
        ))}
      </div>
    </>
  );
}

const Rot = ({ t }: { t: string }) => <h2 style={{ font: "600 18px 'Inter'", letterSpacing: '-0.02em', margin: '22px 0 8px' }}>{t}</h2>;
// Fotos grandes com a ponta da próxima à vista (D-081): dá para ver que há mais sem rolar a tela inteira.
const fileira = { display: 'flex', alignItems: 'flex-start', gap: '12px', overflowX: 'auto', margin: '0 -20px', padding: '0 20px 4px', scrollPaddingLeft: '20px', scrollbarWidth: 'none', scrollSnapType: 'x mandatory' } as const;
const sombraTexto = { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 2, padding: '40px 14px 14px', background: 'linear-gradient(180deg, rgba(0,0,0,0), rgba(0,0,0,.82))', color: '#fff', textAlign: 'left' } as const;
/** Para onde agora (28/12): os destinos com foto que estavam no Início, agora no fim de Viagens. */
export function ParaOndeAgora({ tirar = [] }: { tirar?: string[] }) {
  const [favs, setFavs] = useState<Favorito[]>([]);
  useEffect(() => { void meusFavoritos().then(setFavs); }, []);
  const destaques = useMemo(() => ordenar(favs).filter((d) => !tirar.includes(d.nome)).slice(0, 10), [favs, tirar]);
  const noTopo = new Set(destaques.map((d) => d.nome));
  const brasil = COM_FOTO.filter((d) => d.pais === 'Brasil' && !noTopo.has(d.nome) && !tirar.includes(d.nome));
  return (
    <section aria-label="Para onde agora?">
      <Rot t="Para onde agora?" />
      <div role="list" aria-label="Destinos em destaque" className="fileira fileira-destaques" style={fileira}>
        {destaques.map((d, i, l) => <div role="listitem" key={d.nome} style={{ display: 'contents' }}><CartaoGrande d={d} favorito={favs.some((f) => f.nome === d.nome)} i={i} total={l.length} /></div>)}
      </div>
      {brasil.length ? <><Rot t="No Brasil" />
      <div role="list" aria-label="Destinos no Brasil" className="fileira" style={fileira}>{brasil.map((d, i) => <div role="listitem" key={d.nome} style={{ display: 'contents' }}><CartaoPequeno d={d} i={i} total={brasil.length} /></div>)}</div></> : null}
      <Info rotulo="Fonte das fotos" style={{ marginTop: '4px' }}>Fotos: Wikimedia Commons, com autor e licença em cada foto.</Info>
    </section>
  );
}

/** Avisos de quem tem conta: o que espera resposta e o que falta para aproveitar o app. */
function Pendencias({ convites, pedidos }: { convites: number; pedidos: number }) {
  const navegar = useNavigate();
  const itens: { texto: string; ir: string; destaque?: boolean }[] = [];
  if (convites) itens.push({ texto: convites === 1 ? 'Você tem 1 convite para uma viagem' : `Você tem ${convites} convites para viagens`, ir: '/viagens', destaque: true });
  if (pedidos) itens.push({ texto: pedidos === 1 ? '1 pedido de amizade esperando resposta' : `${pedidos} pedidos de amizade esperando resposta`, ir: '/perfil/amigos', destaque: true });
  // 26/12: no Início só o que espera resposta (convites, pedidos). @ e jeito de viajar ficam no Perfil.
  if (!itens.length) return null;
  // Visual limpo (D-099): um aviso só, o mais importante, numa linha sem caixa.
  const x = itens[0]!;
  return (
    <ul aria-label="Avisos" style={{ listStyle: 'none', margin: '10px 0 0', padding: 0 }}>
      <li>
        <button type="button" className="r-btn" onClick={() => navegar(x.ir)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', width: '100%', minHeight: '44px', padding: 0, textAlign: 'left', font: "500 15px/20px 'Inter'", color: 'var(--texto)' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {x.destaque ? <span aria-hidden="true" style={{ flex: 'none', width: '8px', height: '8px', borderRadius: '50%', background: 'var(--azul)' }} /> : null}
            {x.texto}
          </span>
          <span aria-hidden="true" style={{ color: 'var(--texto-sec)' }}>›</span>
        </button>
      </li>
    </ul>
  );
}

const diasAte = (iso: string) => Math.round((Date.parse(`${iso}T12:00:00`) - Date.now()) / 86_400_000);

/**
 * Início: dá vontade de viajar logo na primeira tela (fotos de destinos), mostra a próxima
 * viagem com contagem regressiva para quem tem conta e convida a criar conta sem bloquear nada.
 */
const COLAGEM = ['Lisboa', 'Fernando de Noronha', 'Paris', 'Gramado', 'Rio de Janeiro', 'Buenos Aires'].filter((n) => DESTINOS_COM_FOTO.includes(n));

/**
 * O que o app faz (31/12, fundadora: "nada de especial, sem animação"): destinos que trocam sozinhos com zoom lento,
 * o nome da cidade sobe a cada troca e a pergunta do dinheiro fica sobre a foto (D-113). Sem preço inventado.
 */
function OQueFaz() {
  const navegar = useNavigate();
  const [valor, setValor] = useState('');
  const [i, setI] = useState(0);
  useEffect(() => {
    if (COLAGEM.length < 2 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const t = window.setInterval(() => { if (!document.hidden) setI((x) => (x + 1) % COLAGEM.length); }, 4200);
    return () => window.clearInterval(t);
  }, []);
  return (
    <section aria-label="O que o Voalar faz" className="oquefaz-limpo inicio-hero">
      <span className="inicio-hero-fotos" aria-hidden="true">
        {COLAGEM.map((n, k) => (
          <span key={n} className={k === i ? 'inicio-hero-foto ativa' : 'inicio-hero-foto'}>
            {Math.abs(k - i) <= 1 || (i === COLAGEM.length - 1 && k === 0) ? <FotoDestino nome={n} credito={false} prioridade={k === 0} /> : null}
          </span>
        ))}
      </span>
      <span className="inicio-hero-sombra" aria-hidden="true" />
      <span className="inicio-hero-cidade" aria-hidden="true"><span key={i}>{COLAGEM[i]}</span></span>
      <div className="inicio-hero-texto">
        <h2 className="oquefaz-limpo-titulo">Quanto você tem para viajar?</h2>
        <p className="oquefaz-limpo-sub">A gente mostra para onde dá.</p>
        <form className="pergunta-valor inicio-hero-form" onSubmit={(e) => { e.preventDefault(); navegar(`/para-onde-da${valor ? `?v=${paraUrl(valor)}` : ''}`); }}>
          <CampoDinheiro rotulo="Quanto você tem para viajar, em reais" placeholder="2.000,00" valor={valor} aoMudar={setValor} style={{ flex: 1 }} />
          <button type="submit" className="r-btn oquefaz-limpo-botao" aria-label="Ver para onde dá">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </button>
        </form>
      </div>
      <button type="button" className="r-btn pergunta-valor-outro" onClick={() => navegar('/viagens/nova')}>Já sei para onde vou</button>
    </section>
  );
}

/** Coração no topo: favoritos à mão (destinos e lugares que quero ir). */
export function BotaoFavoritos({ quantos, sessao }: { quantos: number; sessao: boolean }) {
  const navegar = useNavigate();
  const [aberto, setAberto] = useState(false);
  return (
    <span className="botao-favoritos" style={{ position: 'relative' }}>
      <button type="button" className="r-btn" aria-label={`Meus favoritos${quantos ? ` (${quantos})` : ''}`} aria-expanded={aberto} onClick={() => setAberto(!aberto)}
        style={{ position: 'relative', width: '44px', height: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', background: 'var(--cartao-2)' }}>
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" fill={quantos ? 'var(--vermelho)' : 'none'} stroke={quantos ? 'var(--vermelho)' : 'currentColor'} strokeWidth="1.8" strokeLinejoin="round" /></svg>
        {quantos ? <span style={{ position: 'absolute', top: '2px', right: '2px', minWidth: '16px', height: '16px', padding: '0 4px', boxSizing: 'border-box', borderRadius: '8px', background: 'var(--fundo-escuro)', color: '#fff', font: "700 10px/16px 'Inter'", textAlign: 'center' }}>{quantos}</span> : null}
      </button>
      {aberto ? createPortal(<PainelFavoritos sessao={sessao} aoFechar={() => setAberto(false)} />, document.querySelector('.tela') ?? document.body) : null}
    </span>
  );
}

/** 28/12 (fundadora): o coração mostra os destinos curtidos de verdade, com foto; depois os lugares salvos. */
function PainelFavoritos({ sessao, aoFechar }: { sessao: boolean; aoFechar: () => void }) {
  const navegar = useNavigate();
  const [favs, setFavs] = useState<Favorito[] | null>(null);
  // 01/01/2027 (integração): destino que já virou viagem abre a viagem ("Viagem em 22/04"); cidade onde a pessoa já
  // esteve diz "Você já foi". Continua na lista (foi ela que marcou); só deixa de parecer uma vontade sem próximo passo.
  const [viagemDe, setViagemDe] = useState<Map<string, { id: string; ida: string }>>(new Map());
  const [foi, setFoi] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!sessao) { setFavs([]); return; }
    void meusFavoritos().then(setFavs);
    const hoje = hojeLocal();
    void listarViagens().then((v) => setViagemDe(new Map(v.minhas.filter((x) => x.destino_id && x.data_ida >= hoje)
      .sort((a, b) => a.data_ida.localeCompare(b.data_ida)).reverse().map((x) => [x.destino_id!, { id: x.id, ida: x.data_ida }]))));
    void minhasCidadesVisitadas().then((c) => setFoi(new Set(c.map((x) => x.id)))).catch(() => undefined);
  }, [sessao]);
  const abrir = (f: Favorito) => {
    aoFechar();
    const v = f.destino_id ? viagemDe.get(f.destino_id) : undefined;
    navegar(v ? `/viagem/${v.id}` : f.destino_id ? `/cidade/${f.destino_id}` : `/descobrir?q=${encodeURIComponent(f.nome)}`);
  };
  const linha = (f: Favorito) => {
    const v = f.destino_id ? viagemDe.get(f.destino_id) : undefined;
    if (v) return `Viagem em ${v.ida.slice(8, 10)}/${v.ida.slice(5, 7)}`;
    if (f.destino_id && foi.has(f.destino_id)) return 'Você já foi';
    return f.regiao ?? f.pais;
  };
  return (
    <div className="fav-fundo" onClick={aoFechar}>
      <div role="dialog" aria-label="Meus favoritos" className="fav-painel" onClick={(e) => e.stopPropagation()}>
        <div className="fav-topo"><b>Destinos que curti</b><button type="button" className="r-btn" onClick={aoFechar}>Fechar</button></div>
        {favs === null ? <p className="fav-vazio" aria-busy="true">Carregando…</p> : favs.length ? (
          <ul className="fav-grade">
            {favs.map((f) => (
              <li key={f.chave}>
                <button type="button" className="r-btn fav-cartao" onClick={() => abrir(f)} aria-label={`Abrir ${f.nome}`}>
                  <span className="fav-foto">{f.destino_id ? <FotosQuePassam destinoId={f.destino_id} nome={f.nome} /> : <FotoDestino nome={f.nome} credito={false} />}</span>
                  <span className="fav-nome"><b>{f.nome}</b><small>{linha(f)}</small></span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="fav-vazio">Toque no coração de uma cidade para guardar aqui.</p>
        )}
        <button type="button" className="r-btn fav-lugares" onClick={() => { aoFechar(); navegar(sessao ? '/descobrir?ver=salvos' : '/entrar'); }}>Lugares que quero ir</button>
      </div>
    </div>
  );
}

export function Inicio() {
  const navegar = useNavigate();
  const sessao = useSessao();
  const useDemoInicio = useDemo();
  const [nome, setNome] = useState<string | null>(null);
  const [favs, setFavs] = useState<Favorito[]>([]);
  const [viagem, setViagem] = useState<Viagem | null | undefined>(undefined);
  const [exclusao, setExclusao] = useState<Date | null>(null);
  const { preferencias } = useViajante();
  const { origem } = usePlano();
  const [pend, setPend] = useState<{ convites: number; pedidos: number; semUsuario: boolean } | null>(null);
  const [hoje, setHoje] = useState<{ dia: number; total: number; paradas: string[]; clima: string | null; proxima: string | null; todos: string[] } | null>(null);
  // Lembrete do bolso (D-089): a próxima viagem ainda não começou e faz 30 dias sem registrar nada guardado.
  const [lembrarGuardar, setLembrarGuardar] = useState(false);
  // Depois da viagem (D-091): nos 14 dias seguintes, convite para avaliar os lugares e postar fotos.
  const [voltou, setVoltou] = useState<Viagem | null>(null);

  // 28/12: com conta, Início e Viagens são uma tela só (Viagens). Aqui fica só quem ainda não entrou.
  const vaiParaViagens = Boolean(sessao) && !useDemoInicio;
  useEffect(() => {
    if (!sessao || vaiParaViagens) return;
    void carregarDaConta();
    void carregarPerfil().then((p) => setNome(p?.display_name ?? null));
    void meusFavoritos().then(setFavs);
    void (async () => {
      const [v, amizades, usuario] = await Promise.all([listarViagens(), minhasAmizades(), meuUsuario()]);
      const agora = hojeISO();
      const fim = (x: Viagem) => new Date(Date.parse(`${x.data_ida}T12:00:00Z`) + x.noites * 86_400_000).toISOString().slice(0, 10);
      // Próxima viagem = a que ainda não terminou (inclui a que está acontecendo agora).
      const proxima = v.minhas.filter((x) => x.status === 'ativo' && fim(x) >= agora).sort((a, b) => a.data_ida.localeCompare(b.data_ida))[0] ?? null;
      setViagem(proxima);
      const recente = v.minhas.filter((x) => x.status === 'ativo' && fim(x) < agora && Math.round((Date.parse(`${agora}T12:00:00Z`) - Date.parse(`${fim(x)}T12:00:00Z`)) / 86_400_000) <= 14)
        .sort((a, b) => fim(b).localeCompare(fim(a)))[0] ?? null;
      setVoltou(recente);
      setPend({ convites: v.minhas.filter((x) => x.status === 'convidado').length, pedidos: amizades.filter((a) => a.status === 'pendente' && !a.enviadaPorMim).length, semUsuario: !usuario?.username });
      if (proxima && proxima.data_ida <= agora) {
        const dia = Math.round((Date.parse(`${agora}T12:00:00Z`) - Date.parse(`${proxima.data_ida}T12:00:00Z`)) / 86_400_000) + 1;
        const completa = await carregarViagem(proxima.id);
        const paradas = (completa?.itens ?? []).filter((i) => i.dia === dia).sort((a, b) => a.ordem - b.ordem).map((i) => lugarPorId(i.place_id)?.nome).filter(Boolean) as string[];
        const doDia = (completa?.itens ?? []).filter((i) => i.dia === dia).sort((a, b) => a.ordem - b.ordem);
        const seguinte = doDia.find((i) => !i.feito) ?? doDia[0] ?? (completa?.itens ?? []).find((i) => i.dia > dia) ?? null;
        setHoje({ dia, total: proxima.noites + 1, paradas, clima: null, proxima: seguinte?.place_id ?? null, todos: (completa?.itens ?? []).map((i) => i.place_id) });
        // Clima de hoje no destino (D-089).
        const d = proxima.destino_id ? await destinoPorId(proxima.destino_id) : null;
        if (d?.lat != null && d.lon != null) {
          const c = await climaDaViagem(d.lat, d.lon, proxima.data_ida, proxima.noites);
          const dc = c?.dias.find((x) => x.data === agora);
          if (c && dc) setHoje((h) => (h ? { ...h, clima: textoDoDia(dc, c.fonte) } : h));
        }
        setLembrarGuardar(false);
      } else {
        setHoje(null);
        if (proxima) {
          const completa = await carregarViagem(proxima.id);
          const ultimo = (completa?.aportes ?? []).map((a) => a.data).sort().at(-1);
          const temMeta = Boolean(proxima.orcamento_centavos || proxima.capacidade_mensal_centavos || completa?.gastos.length);
          const dias = ultimo ? Math.round((Date.parse(`${agora}T12:00:00Z`) - Date.parse(`${ultimo}T12:00:00Z`)) / 86_400_000) : Infinity;
          setLembrarGuardar(Boolean(completa?.papel) && temMeta && dias >= 30);
        }
      }
    })();
    void estadoExclusao().then((e) => setExclusao(e?.apagaEm ?? null));
  }, [sessao, vaiParaViagens]);

  // 27/12: o destino da próxima viagem já aparece no cartão grande; não repete logo abaixo.
  const destaques = useMemo(() => ordenar(favs).filter((d) => (!viagem || d.nome !== viagem.destino) && (Boolean(sessao) || !COLAGEM.includes(d.nome))), [favs, viagem, sessao]);
  // Fotos que passam sozinhas (D-099): a cada 5 s o carrossel anda um cartão; para por 12 s quando a pessoa mexe.
  const carrossel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = carrossel.current;
    if (!el || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let parado = 0;
    const mexeu = () => { parado = Date.now() + 12_000; };
    el.addEventListener('pointerdown', mexeu); el.addEventListener('wheel', mexeu, { passive: true }); el.addEventListener('touchstart', mexeu, { passive: true });
    const t = window.setInterval(() => {
      if (Date.now() < parado || document.hidden) return;
      const passo = (el.firstElementChild?.firstElementChild as HTMLElement | null)?.offsetWidth ?? el.clientWidth * 0.8;
      const fim = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
      el.scrollTo({ left: fim ? 0 : el.scrollLeft + passo + 12, behavior: 'smooth' });
    }, 5000);
    return () => { window.clearInterval(t); el.removeEventListener('pointerdown', mexeu); el.removeEventListener('wheel', mexeu); el.removeEventListener('touchstart', mexeu); };
  }, [destaques]);
  // Sem foto repetida (26/12): o que já está no carrossel de destaques não volta nas fileiras de baixo.
  const noTopo = new Set([...destaques.slice(0, 10).map((d) => d.nome), ...(sessao ? [] : COLAGEM)]);
  const brasil = COM_FOTO.filter((d) => d.pais === 'Brasil' && !noTopo.has(d.nome));
  const fora = COM_FOTO.filter((d) => d.pais !== 'Brasil' && !noTopo.has(d.nome));
  const primeiroNome = (nome ?? '').split(' ')[0];
  const dias = viagem ? diasAte(viagem.data_ida) : null;
  const [avisoPassagem] = useAvisoDaViagem(viagem && !hoje ? viagem.id : null);

  const semConta = !sessao && sessao !== undefined && !useDemoInicio;
  // Quem escolheu cidades no baralho antes de ter conta: viram favoritos ao entrar.
  useEffect(() => {
    if (!sessao) return;
    let l: { nome: string; pais: string | null; regiao: string | null; id: string }[] = [];
    try { l = JSON.parse(localStorage.getItem(CHAVE_QUERO) ?? '[]'); } catch { l = []; }
    if (!l.length) return;
    localStorage.removeItem(CHAVE_QUERO);
    const pais = (c: string | null) => ({ BR: 'Brasil', PT: 'Portugal', FR: 'França', IT: 'Itália', ES: 'Espanha', AR: 'Argentina', CL: 'Chile', UY: 'Uruguai', GB: 'Reino Unido', US: 'Estados Unidos' } as Record<string, string>)[(c ?? '').toUpperCase()] ?? c ?? '';
    void Promise.all(l.map((d) => favoritar({ chave: `${d.nome}|${pais(d.pais)}`, nome: d.nome, regiao: d.regiao, pais: pais(d.pais), destino_id: d.id }, true))).then(() => { recarregarQueroConhecer(); return meusFavoritos().then(setFavs); });
  }, [sessao]);
  if (vaiParaViagens) return <Navigate to="/pessoa/eu" replace />;
  // Sessão ainda carregando, mas há conta guardada: espera em vez de desenhar (e baixar fotos) o Início sem conta.
  if (sessao === undefined && !useDemoInicio && haSessaoGuardada()) return <main className="tela" aria-busy="true" />;
  return (
    <main className={semConta ? 'tela inicio--baralho' : 'tela'} data-tela="inicio" data-real="inicio">
      <div style={{ padding: 'calc(22px + env(safe-area-inset-top)) 20px 0' }}>
        <div className="inicio-topo" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Logo altura={26} className="logo-na-tela" versao={semConta ? 'animada' : 'principal'} />
          <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {/* 31/12: sem conta, "Entrar" sempre à vista no topo (o convite completo fica mais abaixo). */}
            {!sessao && sessao !== undefined && !useDemoInicio ? <button type="button" className="r-btn inicio-entrar" onClick={() => navegar('/entrar')}>Entrar</button> : null}
            {!useDemoInicio ? <BotaoFavoritos quantos={favs.length} sessao={Boolean(sessao)} /> : null}
          </span>
        </div>
        {exclusao ? (
          <div role="status" className="aviso-exclusao" style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', margin: '12px 0 18px', padding: '8px 8px 8px 14px', borderRadius: '14px', background: '#FBE7DF', color: 'var(--texto)', fontSize: '14px', lineHeight: '18px' }}>
            {/* 28/12 (fundadora): aviso numa faixa só, separado do cartão do perfil. */}
            <span>Conta apagada em <b>{exclusao.toLocaleDateString('pt-BR')}</b></span>
            <button type="button" className="r-btn" aria-label="Desistir da exclusão" onClick={() => void cancelarExclusao().then(() => setExclusao(null))} style={{ flex: 'none', color: 'var(--azul)', fontWeight: 600, minHeight: '36px', padding: '0 12px', borderRadius: '18px', background: '#fff' }}>Desistir</button>
          </div>
        ) : null}

        {/* 31/12 (fundadora escolheu o baralho): sem conta, o Início é um baralho de destinos, não um catálogo. */}
        {semConta ? <BaralhoDestinos /> : null}
        {!useDemoInicio && sessao && viagem === null ? <OQueFaz /> : null}
        {semConta ? null : <h1 className="inicio-titulo" style={{ margin: '14px 0 0', font: "600 28px/33px 'Inter'", letterSpacing: '-0.02em' }}>
          {sessao && hoje ? `Boa viagem${primeiroNome ? `, ${primeiroNome}` : ''}!` : sessao ? 'Para onde agora?' : 'Para onde você quer ir?'}
        </h1>}

        {sessao && pend ? (
          <Pendencias convites={pend.convites} pedidos={pend.pedidos} />
        ) : null}

        {sessao && viagem && hoje ? (
          <button type="button" className="r-btn cartao-foto-grande" onClick={() => navegar(`/viagem/${viagem.id}?aba=roteiro`)} aria-label={`Hoje em ${viagem.destino}: ver o roteiro do dia`}
            style={{ position: 'relative', display: 'block', width: '100%', minHeight: '300px', marginTop: '14px', borderRadius: '24px', overflow: 'hidden', textAlign: 'left', background: 'var(--fundo-escuro)', color: '#fff' }}>
            <FotosQuePassam destinoId={viagem.destino_id ?? null} nome={viagem.destino} />
            <span aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 1, background: 'linear-gradient(180deg, rgba(0,0,0,.05) 15%, rgba(0,0,0,.78) 100%)' }} />
            <span style={{ position: 'absolute', left: 20, right: 20, bottom: 18, zIndex: 2 }}>
              <span style={{ display: 'block', font: "500 14px/18px 'Inter'", opacity: 0.92 }}>Dia {Math.min(hoje.dia, hoje.total)} de {hoje.total}{hoje.clima ? ` · ${hoje.clima}` : ''}</span>
              <span style={{ display: 'block', font: "700 32px/36px 'Inter'", letterSpacing: '-0.03em', marginTop: '2px' }}>Hoje em {viagem.destino}</span>
              {hoje.paradas.length ? (
                <span style={{ display: 'block', marginTop: '6px', font: "500 15px/21px 'Inter'" }}>{hoje.paradas.slice(0, 3).map((n, i) => <span key={n} style={{ display: 'block' }}>{i + 1}. {n}</span>)}</span>
              ) : <span style={{ display: 'block', marginTop: '6px', font: "500 15px/21px 'Inter'" }}>Dia livre. Escolha um passeio.</span>}
              <span style={{ display: 'block', font: "600 14px 'Inter'", marginTop: '8px' }}>Abrir o dia ›</span>
            </span>
          </button>
        ) : sessao && viagem ? (
          // 27/12 (fundadora: "algo que se destaque"): a próxima viagem vira um cartão de embarque.
          <CartaoEmbarque destino={viagem.destino} destinoId={viagem.destino_id ?? null} origem={origem?.nome} dataIda={viagem.data_ida} noites={viagem.noites}
            topo="Sua próxima viagem" selo={dias === 0 ? 'É hoje' : dias === 1 ? 'Falta 1 dia' : `Faltam ${dias} dias`}
            aviso={avisoPassagem ? <span style={{ display: 'inline-block', marginTop: '6px', padding: '3px 8px', borderRadius: '8px', background: 'var(--amarelo)', color: '#14171f', font: "700 13px 'Inter'" }}>Passagem {abaixo(avisoPassagem)}</span> : null}
            lembrete={lembrarGuardar ? 'Guardou algo este mês?' : null} aoTocar={() => navegar(`/viagem/${viagem.id}`)} rotulo={`Próxima viagem: ${viagem.destino}`}
            story={{ id: viagem.id, numero: dias === 0 ? 'Hoje' : String(dias), legenda: dias === 0 ? 'é dia de embarcar' : dias === 1 ? 'dia para embarcar' : 'dias para embarcar' }} />
        ) : null}

        {sessao && voltou ? (
          <button type="button" className="r-btn" onClick={() => navegar(`/viagem/${voltou.id}?aba=roteiro`)} aria-label={`Como foi ${voltou.destino}? Avaliar os lugares`}
            style={{ position: 'relative', display: 'block', width: '100%', height: '180px', marginTop: '14px', borderRadius: '24px', overflow: 'hidden', background: 'var(--fundo-escuro)', textAlign: 'left' }}>
            <FotosQuePassam destinoId={voltou.destino_id ?? null} nome={voltou.destino} />
            <span aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 1, background: 'linear-gradient(180deg, rgba(0,0,0,0) 25%, rgba(0,0,0,.82) 100%)' }} />
            <span style={{ position: 'absolute', left: 20, right: 20, bottom: 18, zIndex: 2, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '12px', color: '#fff' }}>
              <span>
                <b style={{ display: 'block', font: "700 24px/28px 'Inter'", letterSpacing: '-0.03em' }}>Como foi {voltou.destino}?</b>
                <span style={{ display: 'block', fontSize: '14px', marginTop: '2px', opacity: 0.92 }}>Avalie e poste suas fotos</span>
              </span>
              <span style={{ flex: 'none', padding: '9px 16px', borderRadius: '999px', background: '#fff', color: '#14171f', font: "600 14px 'Inter'" }}>Avaliar</span>
            </span>
          </button>
        ) : null}

        {sessao && viagem && hoje && viagem.destino_id ? <PertoDeVoce destinoId={viagem.destino_id} proxima={hoje.proxima} tirar={hoje.todos} /> : null}
        {/* 26/12: "Para onde mais dá?" foi para Viagens e a pergunta de novidades fica no cadastro e no Perfil (Início organizado). */}
        {/* Remonta quando a ordem muda (favoritos chegam depois): senão o deslize fica preso no meio. */}
        {/* Viajando: as ideias de outros destinos saem; fica o que está em volta (acima). */}
        {!hoje && !semConta ? <>
        <div ref={carrossel} key={destaques.slice(0, 10).map((d) => d.nome).join('|')} role="list" aria-label="Destinos em destaque" className="fileira fileira-destaques" style={{ ...fileira, marginTop: '14px' }}>
          {destaques.slice(0, 10).map((d, i, l) => <div role="listitem" key={d.nome} style={{ display: 'contents' }}><CartaoGrande d={d} favorito={favs.some((f) => f.nome === d.nome)} i={i} total={l.length} /></div>)}
        </div>
        <Info rotulo="Fonte das fotos" style={{ marginTop: '4px' }}>Fotos: Wikimedia Commons, com autor e licença em cada foto.</Info>
        </> : null}

        {sessao && viagem === null ? (
          <div style={{ marginTop: '14px' }}><BotaoPrincipal onClick={() => navegar('/viagens/nova')}>Planejar uma viagem</BotaoPrincipal></div>
        ) : null}

        {!hoje && !semConta && brasil.length ? <><Rot t="No Brasil" />
        <div role="list" aria-label="Destinos no Brasil" className="fileira" style={fileira}>{brasil.map((d, i) => <div role="listitem" key={d.nome} style={{ display: 'contents' }}><CartaoPequeno d={d} i={i} total={brasil.length} /></div>)}</div></> : null}
        {sessao ? <ViagensDaGalera /> : null}
        {sessao ? <AmigosEstiveram /> : null}
        {semConta ? null : <Curiosos />}
        {!hoje && !semConta && fora.length ? <><Rot t="Lá fora" />
        <div role="list" aria-label="Destinos no exterior" className="fileira" style={fileira}>{fora.map((d, i) => <div role="listitem" key={d.nome} style={{ display: 'contents' }}><CartaoPequeno d={d} i={i} total={fora.length} /></div>)}</div></> : null}

        {/* Favoritos agora ficam no coração do topo; aqui fica só a busca para quem não entrou. */}
        {!sessao && !semConta ? (
          <button type="button" className="r-btn" onClick={() => navegar('/descobrir')} style={{ minHeight: '44px', marginTop: '10px', color: 'var(--azul)', fontWeight: 600 }}>Buscar qualquer cidade do Brasil ou do mundo</button>
        ) : null}
        <div style={{ height: '24px' }} />
      </div>

      {/* 31/12 (fundadora): sem conta, só o baralho; sem o menu de abas. */}
      {semConta ? null : <Abas ativa="inicio" logoAbaixoDoRodape={!sessao} />}
    </main>
  );
}
