import { useEffect, useMemo, useState } from 'react';
import { useCapaEnviada } from '../../ui/foto';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { supabase } from '../../lib/supabase';
import { destinoPorId, NOME_PAIS, type Destino } from '../../lib/lugares';
import { colocarNaViagem, fotoPequena, fraseDoLugar, guardarPendentes, lugaresDoMapinha, NOME_FILTRO, ROTULO_TIPO, type LugarMapinha, type TipoMapinha } from '../../lib/mapinha';
import { listarViagens, type Viagem } from '../../lib/viagens';
import { hojeLocal } from '../../lib/datas';
import { festaDaCidade, type FestaDaCidade } from '../../lib/eventos';
import { dinheiro } from '../../lib/moedas';
import { desenhoDoLugar } from '../../lib/desenhos';
import { FotosQuePassam } from '../../ui/FotosQuePassam';
import { Voltar } from '../../ui/pecas';
import { Info } from '../../ui/info';
import { Check } from '../../ui/check';
import { CoracaoDestino } from '../../ui/coracaoDestino';
import '../../styles/mapinha.css';
import '../../styles/cidade.css';

/**
 * Página da cidade (D-165): tudo de um destino numa tela só, para dar vontade de ir.
 * Lugares imperdíveis (curadoria + fama, RPC mapinha_da_cidade) com "+" direto para o roteiro,
 * dicas das experiências (com fonte) e recados de quem foi. Vale para qualquer cidade (por destino_id).
 */
interface Dica { id: string; titulo: string; dica: string; fonte: string | null; url: string | null; lugar: string | null }
interface Recado { id: string; nota: number; comentario: string; usuario: string | null; lugar: string }

const ORDEM: TipoMapinha[] = ['famoso', 'praia', 'escondido', 'noite', 'gratis'];

export function Cidade() {
  const { id = '' } = useParams();
  // 01/01/2027 (integração): veio de um cartão com passagem? A data dela segue para o "Planejar".
  const [params] = useSearchParams();
  const idaVista = /^\d{4}-\d{2}-\d{2}$/.test(params.get('ida') ?? '') && (params.get('ida') ?? '') >= hojeLocal() ? params.get('ida')! : null;
  const noitesVistas = Number(params.get('noites')) >= 1 && Number(params.get('noites')) <= 60 ? Number(params.get('noites')) : null;
  const comPassagem = idaVista && noitesVistas ? `&ida=${idaVista}&noites=${noitesVistas}` : '';
  const navegar = useNavigate();
  const [destino, setDestino] = useState<Destino | null>(null);
  const [lugares, setLugares] = useState<LugarMapinha[] | null>(null);
  const [dicas, setDicas] = useState<Dica[]>([]);
  const [recados, setRecados] = useState<Recado[]>([]);
  const dicaDe = new Map(dicas.filter((d) => d.lugar).map((d) => [d.lugar!, d.dica] as const));
  const [viagem, setViagem] = useState<Viagem | null>(null);
  const [noRoteiro, setNoRoteiro] = useState<Set<string>>(new Set());
  const [filtro, setFiltro] = useState<TipoMapinha | 'todos'>('todos');
  // 01/01/2027 (integração): "Quero conhecer" direto na cidade. Mesma lista de destinos favoritos do Início, do
  // Descobrir (cartões de passagem), do "Quando dá para ir" e da ideia do "Planejar nova viagem" (lib/queroConhecer).
  const [todos, setTodos] = useState(false);
  // D-199: grande evento chegando (Carnaval etc.): o que fazer nele, em cartões com foto.
  const [festa, setFesta] = useState<FestaDaCidade | null>(null);

  useEffect(() => {
    let vivo = true;
    void destinoPorId(id).then((d) => vivo && setDestino(d));
    void lugaresDoMapinha(id).then((l) => vivo && setLugares(l));
    setFesta(null);
    void festaDaCidade(id, hojeLocal()).then((f) => vivo && setFesta(f)).catch(() => undefined);
    void supabase.from('experiencias').select('id, titulo, dica, preco_fonte, preco_fonte_url, place_id').eq('destino_id', id).eq('ativo', true).not('dica', 'is', null).limit(40)
      .then(({ data }) => vivo && setDicas(((data ?? []) as { id: string; titulo: string; dica: string; preco_fonte: string | null; preco_fonte_url: string | null; place_id: string | null }[])
        .map((e) => ({ id: e.id, titulo: e.titulo, dica: e.dica, fonte: e.preco_fonte, url: e.preco_fonte_url, lugar: e.place_id }))));
    void supabase.rpc('recados_da_cidade', { p_destino: id }).then(({ data }) => vivo && setRecados((data ?? []) as Recado[]));
    // Quem tem viagem marcada para cá: o "+" põe direto no roteiro dela.
    void listarViagens().then(async ({ minhas }) => {
      const hoje = hojeLocal();
      const v = minhas.filter((x) => x.destino_id === id && x.status !== 'convidado' && !x.encerrada_em)
        .filter((x) => { const fim = new Date(x.data_ida + 'T12:00:00'); fim.setDate(fim.getDate() + x.noites); return fim.toISOString().slice(0, 10) >= hoje; })
        .sort((a, b) => a.data_ida.localeCompare(b.data_ida))[0] ?? null;
      if (!vivo || !v) return;
      setViagem(v);
      const { data } = await supabase.from('trip_items').select('place_id').eq('trip_id', v.id);
      if (vivo) setNoRoteiro(new Set(((data ?? []) as { place_id: string }[]).map((i) => i.place_id)));
    }).catch(() => undefined);
    return () => { vivo = false; };
  }, [id]);

  const contagem = useMemo(() => {
    const c = new Map<TipoMapinha, number>();
    for (const l of lugares ?? []) c.set(l.tipo, (c.get(l.tipo) ?? 0) + 1);
    return c;
  }, [lugares]);
  const lista = (lugares ?? []).filter((l) => filtro === 'todos' || l.tipo === filtro);
  const soltas = dicas.filter((d) => !d.lugar); // dica de um lugar fica dentro dele (aqui na lista e na página do lugar)
  const visiveis = todos ? lista : lista.slice(0, 6);
  const chave = (l: LugarMapinha) => l.place_id ?? `n:${l.nome}`;

  const alternar = async (l: LugarMapinha) => {
    const k = chave(l);
    if (noRoteiro.has(k)) {
      if (viagem) return; // tirar do roteiro é na própria viagem
      const n = new Set(noRoteiro); n.delete(k); setNoRoteiro(n); return;
    }
    setNoRoteiro(new Set(noRoteiro).add(k));
    if (viagem) await colocarNaViagem(viagem.id, viagem.noites, [l], { porSemEncaixe: true }); // escolha manual: o roteiro avisa
  };
  const escolhidos = viagem ? [] : (lugares ?? []).filter((l) => noRoteiro.has(chave(l)));
  const planejar = () => {
    if (viagem) return navegar(`/viagem/${viagem.id}?aba=roteiro`);
    if (escolhidos.length) guardarPendentes(id, escolhidos);
    navegar(`/viagens/nova?d=${id}${comPassagem}`);
  };

  const nome = destino?.nome ?? '';
  const onde = destino ? [destino.regiao_nome ?? destino.regiao, NOME_PAIS[destino.pais] ?? destino.pais].filter(Boolean).join(' · ') : '';
  const resumo = ORDEM.filter((t) => t !== 'famoso' && contagem.get(t)).slice(0, 3).map((t) => { const n = contagem.get(t)!; const nome = t === 'gratis' ? 'grátis' : t === 'noite' ? 'à noite' : n === 1 ? ROTULO_TIPO[t].toLowerCase() : NOME_FILTRO[t].toLowerCase(); return `${n} ${nome}`; });

  return (
    <main className="tela cidade" data-tela="cidade" data-real="cidade">
      <div className="cidade-capa">
        <FotosQuePassam destinoId={id} nome={nome} />
        <span className="cidade-degrade" aria-hidden="true" />
        <div className="cidade-voltar"><Voltar sobreFoto /></div>
        <div className="cidade-titulo">
          <span className="cidade-onde">{onde}</span>
          <h1>{nome}</h1>
          {resumo.length ? <span className="cidade-resumo">{resumo.join(' · ')}</span> : null}
        </div>
      </div>

      <div className="cidade-folha">
        {festa?.lugares.length ? <Festa festa={festa} /> : null}

        <section>
          <div className="cidade-cab">
            <h2>Imperdíveis{lugares?.length ? <span className="qtd">{lugares.length}</span> : null}</h2>
            <button type="button" className="r-btn cidade-mapa" onClick={() => navegar(`/mapinha?d=${id}`)}>Ver no mapa</button>
          </div>
          <div className="cidade-sub linha">
            <span>{viagem ? 'Toque no + e vai direto para o roteiro.' : 'Toque no + para guardar na sua viagem.'}</span>
            <Info>Escolha da curadoria Voalar, com fama e fontes abertas (Wikipédia, OpenStreetMap). Fotos: Wikimedia Commons. Cada lugar tem a fonte no mapa.</Info>
          </div>
          <div className="cidade-chips" role="group" aria-label="Tipo de lugar">
            {(['todos', ...ORDEM] as const).filter((t) => t === 'todos' || contagem.get(t)).map((t) => (
              <button key={t} type="button" className={`r-btn cidade-chip ${t} ${filtro === t ? 'sel' : ''}`} aria-pressed={filtro === t} onClick={() => { setFiltro(t); setTodos(false); }}>
                {NOME_FILTRO[t]}
              </button>
            ))}
          </div>
          {lugares === null ? <div className="cidade-lista carregando" aria-busy="true" /> : lista.length ? (
            <div className="cidade-cartao">
            <ol className="cidade-lista">
              {visiveis.map((l, i) => {
                const dentro = noRoteiro.has(chave(l));
                return (
                  <li key={l.id}>
                    <span className="n">{i + 1}</span>
                    {/* 29/12 (fundadora): tocar no lugar abre os detalhes. */}
                    <Link to={`/lugar/${l.id}`} className="cidade-abrir" aria-label={`Ver detalhes de ${l.nome}`}>
                    <Miniatura l={l} />
                    <span className="t">
                      <b>{l.nome}</b>
                      {/* 29/12 (fundadora): a dica "antes de ir" fica dentro do lugar, não num bloco separado. */}
                      {dicaDe.get(l.id) ? <span className="frase dica">{dicaDe.get(l.id)}</span> : <span className="frase">{fraseDoLugar(l) || ROTULO_TIPO[l.tipo]}</span>}
                      {dentro ? <span className="ok"><Check /> No roteiro</span> : <span className={`tag ${l.tipo}`}>{ROTULO_TIPO[l.tipo]}</span>}
                    </span>
                    </Link>
                    <button type="button" className={`r-btn cidade-mais ${dentro ? 'dentro' : ''}`} style={{ borderRadius: '50%' }} aria-pressed={dentro} aria-label={dentro ? `${l.nome} está no roteiro` : `Adicionar ${l.nome} ao roteiro`} onClick={() => void alternar(l)}>
                      {dentro ? <Check /> : <span aria-hidden="true">+</span>}
                    </button>
                  </li>
                );
              })}
            </ol>
            {lista.length > 6 ? <button type="button" className="r-btn cidade-vertodos" onClick={() => setTodos(!todos)}>{todos ? 'Ver menos' : `Ver todos os ${lista.length}`}</button> : null}
            </div>
          ) : <p className="cidade-sub">Ainda estamos escolhendo os lugares daqui.</p>}
        </section>

        {soltas.length ? (
          <section>
            <div className="cidade-cab"><h2>Antes de ir<span className="qtd">{soltas.length}</span></h2></div>
            <p className="cidade-sub">Dicas que poupam tempo e dinheiro.</p>
            <div className="cidade-bilhetes">
              {soltas.map((d, k) => (
                <article key={d.id} className={`cidade-bilhete c${k % 3}`}>
                  <small>{d.titulo}</small>
                  <p>{d.dica}</p>
                  {d.fonte ? <Info>{d.url ? <a href={d.url} target="_blank" rel="noreferrer">{d.fonte}</a> : d.fonte}</Info> : null}
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {recados.length ? (
          <section>
            <div className="cidade-cab"><h2>Quem já foi<span className="qtd">{recados.length}</span></h2></div>
            <div className="cidade-recados">
              {recados.slice(0, 4).map((r) => (
                <figure key={r.id}>
                  <blockquote>{r.comentario}</blockquote>
                  <figcaption>{r.usuario ? `@${r.usuario}` : 'Viajante'} · {r.lugar} · nota {r.nota}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        ) : null}
        <div style={{ height: '96px' }} />
      </div>

      <div className="cidade-rodape">
        {!viagem && comPassagem ? <small className="cidade-rodape-data">Com a passagem vista: ida {idaVista!.split('-').reverse().slice(0, 2).join('/')}, {noitesVistas} {noitesVistas === 1 ? 'noite' : 'noites'}</small> : null}
        <div className="cidade-rodape-acoes">
        {destino && !viagem ? <CoracaoDestino destino={destino} tamanho={52} className="cidade-coracao" /> : null}
        <button type="button" className="r-btn mapinha-acao" onClick={planejar}>
          {viagem ? 'Abrir minha viagem' : escolhidos.length ? 'Montar minha viagem' : destino ? 'Planejar viagem' : `Planejar viagem para ${nome || 'cá'}`}
          {escolhidos.length ? <span key={escolhidos.length} className="mapinha-cont">{escolhidos.length}</span> : null}
        </button>
        </div>
      </div>
    </main>
  );
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const PAPEL: Record<string, string> = { ensaio: 'Ensaio', camarote: 'Camarote', bloco: 'Rua', museu: 'Para entender', comer: 'Comer', fugir: 'Descansar' };

/** D-199: "Carnaval 2027" na cidade. Datas, quanto falta e os lugares da festa; tocar abre o lugar. */
function Festa({ festa }: { festa: FestaDaCidade }) {
  const { evento } = festa;
  const [ai = 0, am = 1, ad = 1] = evento.inicio.split('-').map(Number);
  const [, fm = 1, fd = 1] = evento.fim.split('-').map(Number);
  const quando = evento.inicio === evento.fim ? `${ad} de ${MESES[am - 1]}` : am === fm ? `${ad} a ${fd} de ${MESES[am - 1]}` : `${ad}/${am} a ${fd}/${fm}`;
  const falta = Math.round((new Date(evento.inicio + 'T12:00:00').getTime() - new Date(hojeLocal() + 'T12:00:00').getTime()) / 86400000);
  const titulo = /\d{4}/.test(evento.nome) ? evento.nome : `${evento.nome} ${ai}`;
  return (
    <section className="cidade-festa" aria-label={titulo}>
      <div className="cidade-cab"><h2>{titulo}</h2>{falta > 0 ? <span className="cidade-festa-falta">faltam {falta} {falta === 1 ? 'dia' : 'dias'}</span> : <span className="cidade-festa-falta agora">agora</span>}</div>
      <div className="cidade-sub linha">
        <span>{quando}{evento.precisao === 'mes' ? ' (a confirmar)' : ''}. Para viver antes e durante.</span>
        <Info>Fontes: <a href={evento.fonte_url} target="_blank" rel="noreferrer">datas</a>{festa.lugares.filter((f) => f.fonte_url).map((f) => <span key={f.lugar.id}>, <a href={f.fonte_url!} target="_blank" rel="noreferrer">{f.lugar.nome}</a></span>)}. Sem fonte, a nota diz só o que o lugar é.</Info>
      </div>
      <div className="cidade-festa-lista">
        {festa.lugares.map(({ lugar: l, papel, nota }) => (
          <Link key={l.id} to={`/lugar/${l.id}`} className={`cidade-festa-cartao ${papel}`}>
            {l.foto ? <img src={fotoPequena(l.foto)} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : null}
            <span className="cidade-festa-papel">{PAPEL[papel]}</span>
            <span className="cidade-festa-txt">
              <b>{l.nome}</b>
              <span>{nota}</span>
              {l.preco_min_centavos != null && l.preco_moeda ? <em>{dinheiro(l.preco_min_centavos, l.preco_moeda)}</em> : l.gratuito ? <em>Grátis</em> : null}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function Miniatura({ l }: { l: LugarMapinha }) {
  const [falhou, setFalhou] = useState(false);
  // 01/01/2027: sem foto da base, a foto de quem foi; só sem nenhuma, o desenho.
  const enviada = useCapaEnviada(l.place_id ?? '', !l.foto && Boolean(l.place_id));
  if (!l.foto && enviada) return <span className="m"><img src={enviada} alt="" loading="lazy" /></span>;
  if (!l.foto || falhou) return <span className={`m desenho ${l.tipo}`} dangerouslySetInnerHTML={{ __html: desenhoDoLugar(l.nome, l.categoria, l.categoria) }} />;
  return <span className="m"><img src={fotoPequena(l.foto)} alt="" loading="lazy" onError={(e) => { if (e.currentTarget.src !== l.foto) e.currentTarget.src = l.foto!; else setFalhou(true); }} /></span>;
}
