import { useEffect, useMemo, useRef, useState } from 'react';
import { CampoDinheiro, centavosDoTexto, textoDeCentavos } from '../../ui/CampoDinheiro';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase';

import { useSessao } from '../../conta/servico';
import { apagarAvaliacao, avaliacoesDoLugar, denunciar, midiasDasAvaliacoes, meuObjetivo, meuPeriodo, PERIODOS, type PeriodoVisita, NOME_ACESSIVEL, OBJETIVOS, resumir, salvarAvaliacao, itensDasAvaliacoes, salvarItensConsumidos, type ItemConsumido, type Acessivel, type Avaliacao, type Midia, type Objetivo, type Wifi } from '../../lib/avaliacoes';
import { enviarFoto } from '../../lib/fotosEnviadas';
import { dinheiro } from '../../lib/moedas';
import { cardapioDoLugar, SECOES_CARDAPIO, type ItemCardapio } from '../../lib/lugares';
import '../../styles/perfil.css';
import { EscolherEstrelas, Estrelas } from '../../ui/estrelas';
import { Avatar } from '../../ui/avatar';

const dataBR = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }).replace('.', '');
const MAX_MIDIAS = 10;

/** Grupo de opções em pílulas (toque de novo desmarca). */
export function Opcoes<T extends string>({ rotulo, valor, aoMudar, opcoes }: { rotulo: string; valor: T | null; aoMudar: (v: T | null) => void; opcoes: [T, string][] }) {
  return (
    <div style={{ marginTop: '14px' }}>
      <div style={{ fontSize: '14px', fontWeight: 600 }}>{rotulo}</div>
      <div role="radiogroup" aria-label={rotulo} style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px' }}>
        {opcoes.map(([id, nome]) => (
          <button key={id} type="button" role="radio" aria-checked={valor === id} className="r-btn" onClick={() => aoMudar(valor === id ? null : id)}
            style={{ minHeight: '40px', padding: '0 14px', borderRadius: '20px', font: "600 14px 'Inter'", ...(valor === id ? { background: 'var(--fundo-escuro)', color: '#fff' } : { background: 'var(--fundo)', border: '1px solid var(--linha)' }) }}>{nome}</button>
        ))}
      </div>
    </div>
  );
}

/** Miniatura de foto ou vídeo. */
function Miniatura({ url, video, tamanho = 84 }: { url: string; video: boolean; tamanho?: number }) {
  const estilo = { width: `${tamanho}px`, height: `${tamanho}px`, objectFit: 'cover' as const, borderRadius: '10px', display: 'block', background: 'var(--cartao-2)' };
  return video ? <video src={url} muted playsInline preload="metadata" style={estilo} /> : <img src={url} alt="" loading="lazy" style={estilo} />;
}

/** Avaliações do lugar (D-047/D-072): resumo, lista e o formulário de quem foi (com Wi-Fi e até 3 mídias). */
/** Câmera de traço (SVG, sem emoji). */
function Camera() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="14" rx="2" /><circle cx="12" cy="13" r="3.5" /><path d="M9 6l1.5-2h3L15 6" /></svg>;
}

/** Resumo das avaliações para o topo da página do lugar (sem pedir de novo ao banco). */
export type ResumoAvaliacoes = { placeId: string; media: number; quantidade: number; trecho: string | null; autor: string | null };
const PUBLICADA = 'Avaliação publicada. Obrigado!';
const PUBLICADA_COM_VALOR = 'Avaliação publicada. Seu valor ajuda quem vem depois.';
export function Avaliacoes({ placeId, nome, moeda, comida = false, hospedagem = false }: { placeId: string; nome: string; moeda: string; comida?: boolean; hospedagem?: boolean }) {
  // Foto certa para cada lugar (25/12): prato no restaurante, hotel na hospedagem.
  const rotuloFoto = comida ? 'Foto do prato' : hospedagem ? 'Foto do hotel' : 'Foto do lugar';
  const sessao = useSessao();
  const [viagemParam] = useSearchParams();
  const navegar = useNavigate();
  const [lista, setLista] = useState<Avaliacao[] | null>(null);
  const [midias, setMidias] = useState<Map<string, Midia[]>>(new Map());
  const [aberto, setAberto] = useState(false);
  const [nota, setNota] = useState(0);
  const [comentario, setComentario] = useState('');
  const [acessivel, setAcessivel] = useState<Acessivel | 'nao_sei' | null>(null);
  const [wifi, setWifi] = useState<Wifi | 'nao_sei' | null>(null);
  const [objetivo, setObjetivo] = useState<Objetivo | null>(null);
  const [periodo, setPeriodo] = useState<PeriodoVisita | null>(null);
  useEffect(() => { let vivo = true; void meuObjetivo(placeId).then((o) => { if (vivo && o) setObjetivo(o); }); return () => { vivo = false; }; }, [placeId]);
  const [gasto, setGasto] = useState('');
  // D-198 (fundadora): o que a pessoa pediu. Do cardápio, escolhe com um toque e corrige o valor se pagou outro.
  type Pedido = { cardapio_id: number | null; nome: string; preco: string };
  const [cardapio, setCardapio] = useState<ItemCardapio[]>([]);
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [consumos, setConsumos] = useState<Map<string, ItemConsumido[]>>(new Map());
  useEffect(() => { let vivo = true; if (comida) void cardapioDoLugar(placeId).then((c) => { if (vivo) setCardapio(c); }); return () => { vivo = false; }; }, [placeId, comida]);
  const alternar = (i: ItemCardapio) => setPedidos((ps) => ps.some((p) => p.cardapio_id === i.id)
    ? ps.filter((p) => p.cardapio_id !== i.id) : [...ps, { cardapio_id: i.id, nome: i.nome, preco: textoDeCentavos(i.preco_centavos) }]);
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [denunciadas, setDenunciadas] = useState<string[]>([]);
  const previas = useMemo(() => arquivos.map((f) => URL.createObjectURL(f)), [arquivos]);
  useEffect(() => () => previas.forEach((u) => URL.revokeObjectURL(u)), [previas]);
  const texto = useRef<HTMLTextAreaElement>(null);
  const seletor = useRef<HTMLInputElement>(null);
  // Atalho de fora (ex.: hotel da viagem): #/lugar/ID?avaliar=1 já abre a avaliação.
  useEffect(() => {
    if (!sessao || !lista || !/[?&](avaliar|postar)=1/.test(window.location.hash)) return;
    abrir(); window.setTimeout(() => document.getElementById('avaliar')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessao, lista === null]);
  // 28/12 (fundadora): um só lugar para mandar foto: o botão de "Fotos de quem foi" abre esta avaliação.
  useEffect(() => {
    const ir = () => { abrir(); window.setTimeout(() => document.getElementById('avaliar')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150); };
    window.addEventListener('bovair:mandar-foto', ir);
    return () => window.removeEventListener('bovair:mandar-foto', ir);
  });
  const carregar = () => {
    void avaliacoesDoLugar(placeId).then((l) => { setLista(l); if (comida) void itensDasAvaliacoes(l.map((a) => a.id)).then(setConsumos); });
    void midiasDasAvaliacoes(placeId).then(setMidias);
  };
  useEffect(carregar, [placeId, sessao]); // eslint-disable-line react-hooks/exhaustive-deps
  // Abrir direto no formulário (#avaliar, vindo da viagem).
  useEffect(() => { if (window.location.hash.includes('avaliar=1') && sessao && lista) { abrir(); setTimeout(() => document.getElementById('avaliar')?.scrollIntoView({ block: 'center' }), 300); } }, [sessao, lista !== null]); // eslint-disable-line react-hooks/exhaustive-deps
  // O campo de comentário cresce com o texto.
  useEffect(() => { const t = texto.current; if (t) { t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; } }, [comentario, aberto]);

  const minha = lista?.find((a) => a.minha);
  const jaTem = minha ? midias.get(minha.id)?.length ?? 0 : 0;
  const cabem = MAX_MIDIAS - jaTem;
  // "Já foi? Conte quanto gastou" (ficha do lugar) abre a avaliação aqui.
  useEffect(() => {
    const f = () => { abrir(); window.setTimeout(() => document.getElementById('avaliar')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120); };
    window.addEventListener('bovair:abrir-avaliacao', f);
    return () => window.removeEventListener('bovair:abrir-avaliacao', f);
  });
  const abrir = () => {
    if (!sessao) return navegar('/entrar');
    if (minha) {
      setNota(minha.nota); setComentario(minha.comentario ?? ''); setAcessivel(minha.acessivel); setWifi(minha.wifi ?? null);
      setGasto(minha.gasto_centavos != null ? textoDeCentavos(minha.gasto_centavos) : '');
      void meuPeriodo(placeId).then(setPeriodo);
      if (comida) setPedidos((consumos.get(minha.id) ?? []).map((i) => ({ cardapio_id: i.cardapio_id, nome: i.nome, preco: textoDeCentavos(i.preco_centavos) })));
    }
    setAberto(true); setMsg(null);
    // 28/12 (fundadora): fotos já escolhidas na caixa "Fotos de quem foi" vêm junto; a caixa fecha.
    window.dispatchEvent(new CustomEvent('avaliacao-aberta', { detail: (fs: File[]) => setArquivos((a) => [...a, ...fs].slice(0, cabem)) }));
  };
  const escolher = (lista: FileList | null) => {
    const novos = [...(lista ?? [])].filter((f) => f.type.startsWith('image/') || f.type.startsWith('video/'));
    setArquivos((a) => [...a, ...novos].slice(0, cabem));
  };
  const salvar = async () => {
    if (!nota) return setMsg('Escolha de 1 a 5 estrelas.');
    setSalvando(true);
    const centavos = gasto ? centavosDoTexto(gasto) : null;
    // 29/12: avaliando a partir de uma viagem (?viagem=), a data da visita é a da viagem; assim o destaque separa as viagens.
    const tripId = viagemParam.get('viagem');
    const { data: tv } = tripId ? await supabase.from('trips').select('data_ida').eq('id', tripId).maybeSingle() : { data: null };
    const visitouEm = (tv as { data_ida: string } | null)?.data_ida ?? minha?.visitou_em ?? null;
    const r = await salvarAvaliacao(placeId, { nota, comentario, acessivel: acessivel === 'nao_sei' ? null : acessivel, wifi: wifi === 'nao_sei' ? null : wifi, objetivo, gastoCentavos: Number.isFinite(centavos) ? centavos : null, moeda, visitouEm, periodo });
    if (!r.ok) { setSalvando(false); return setMsg(r.mensagem); }
    let falhou = 0;
    if (comida && !(await salvarItensConsumidos(r.id, pedidos.map((p) => ({ cardapio_id: p.cardapio_id, nome: p.nome, preco_centavos: centavosDoTexto(p.preco) || null, moeda }))))) falhou++;
    for (const f of arquivos) { const e = await enviarFoto(placeId, f, comida ? 'prato' : 'lugar', '', r.id); if (!e.ok) falhou++; }
    setSalvando(false); setAberto(false); setArquivos([]); setPedidos([]); window.dispatchEvent(new Event('avaliacao-fechada'));
    // 26/12: "Seu valor ajuda quem vem depois" (a fundadora gostou no ônibus e pediu aqui também).
    setMsg(falhou ? `Avaliação publicada. ${falhou} ${falhou === 1 ? 'arquivo não foi' : 'arquivos não foram'} enviados.` : centavos ? PUBLICADA_COM_VALOR : PUBLICADA);
    carregar();
  };
  const r = lista ? resumir(lista) : null;
  const campo = { display: 'block', width: '100%', boxSizing: 'border-box' as const, marginTop: '6px', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--linha)', font: "500 16px/22px 'Inter'", color: 'var(--texto)', background: 'var(--fundo)' };
  const fatos = r ? [
    r.wifi ? `${r.wifi === 'sim' ? 'Tem Wi-Fi livre' : 'Sem Wi-Fi livre'} (${r.wifiQuantos})` : null,
    r.acessivel ? `${NOME_ACESSIVEL[r.acessivel]} (${r.acessivelQuantos})` : null,
    r.gastoTipico != null && r.moeda ? `Gasto típico ${dinheiro(r.gastoTipico, r.moeda)} por pessoa` : null,
  ].filter(Boolean) as string[] : [];

  const todasFotos = (lista ?? []).flatMap((x) => midias.get(x.id) ?? []);
  // Frase de quem foi: a melhor nota com comentário curto (só com 2 ou mais avaliações, para não repetir a lista).
  const destaque = (lista ?? []).length >= 2 ? [...(lista ?? [])].filter((x) => x.comentario && x.nota >= 4).sort((x, y) => y.nota - x.nota)[0]?.comentario?.split(/(?<=[.!?])\s/)[0]?.slice(0, 110) ?? null : null;
  // 02/01 (fundadora): a nota de quem usa o app aparece também no topo da página do lugar.
  useEffect(() => {
    if (!lista) return;
    const recente = [...lista].filter((x) => x.comentario).sort((x, y) => y.created_at.localeCompare(x.created_at))[0];
    const d: ResumoAvaliacoes | null = r ? { placeId, media: r.media, quantidade: r.quantidade, trecho: recente?.comentario?.slice(0, 140) ?? null, autor: recente ? (recente.minha ? 'Você' : recente.usuario ? `@${recente.usuario}` : null) : null } : null;
    window.dispatchEvent(new CustomEvent('avaliacoes-resumo', { detail: d ?? { placeId, media: 0, quantidade: 0, trecho: null, autor: null } }));
  }, [lista, r?.media, r?.quantidade, placeId]); // eslint-disable-line react-hooks/exhaustive-deps
  const apagarMinha = () => { if (minha && window.confirm('Apagar sua avaliação e as fotos dela?')) void apagarAvaliacao(minha.id).then(() => { setAberto(false); setMsg(null); carregar(); }); };
  const editarMinha = () => { abrir(); window.setTimeout(() => document.getElementById('avaliar')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150); };
  // Gasto por pessoa (31/12, fundadora): a pergunta segue o que a pessoa marcou. Em restaurante, café e bar vem logo
  // depois do comentário; nos outros lugares, aparece depois de escolher o objetivo.
  const rotuloGasto = comida || objetivo === 'comer' ? 'Quanto custou a refeição, por pessoa?'
    : objetivo === 'lazer' || objetivo === 'cultura' || objetivo === 'natureza' ? 'Quanto pagou no passeio, por pessoa?'
    : objetivo === 'compras' ? 'Quanto gastou nas compras, por pessoa?' : 'Quanto gastou, por pessoa?';
  const blocoGasto = (
    <label style={{ display: 'block', fontSize: '14px', fontWeight: 600, marginTop: '14px' }}>{rotuloGasto} <span style={{ fontWeight: 400, color: 'var(--texto-sec)' }}>(opcional)</span>
      <CampoDinheiro valor={gasto} aoMudar={setGasto} moeda={moeda} />
    </label>
  );
  const blocoPedidos = (
    <div className="av-pedidos">
      <div style={{ fontSize: '14px', fontWeight: 600 }}>O que você pediu? <span style={{ fontWeight: 400, color: 'var(--texto-sec)' }}>(opcional)</span></div>
      {cardapio.length ? (
        <div className="av-pedidos-cardapio" role="group" aria-label="Escolher do cardápio">
          {SECOES_CARDAPIO.flatMap(([secao]) => cardapio.filter((i) => i.secao === secao)).map((i) => {
            const marcado = pedidos.some((p) => p.cardapio_id === i.id);
            return (
              <button key={i.id} type="button" className="r-btn av-pedido-opcao" aria-pressed={marcado} onClick={() => alternar(i)}>
                <span>{i.nome}</span><small>{dinheiro(i.preco_centavos, moeda)}</small>
              </button>
            );
          })}
        </div>
      ) : null}
      {pedidos.length ? (
        <ul className="av-pedidos-lista">
          {pedidos.map((p, k) => (
            <li key={p.cardapio_id ?? `outro-${k}`}>
              {p.cardapio_id ? <span className="av-pedido-nome">{p.nome}</span>
                : <input className="r-input av-pedido-nome" maxLength={80} value={p.nome} placeholder="Prato ou bebida" aria-label="Nome do item"
                    onChange={(e) => setPedidos((ps) => ps.map((x, j) => (j === k ? { ...x, nome: e.target.value } : x)))} />}
              <CampoDinheiro valor={p.preco} moeda={moeda} rotulo={`Quanto pagou em ${p.nome || 'este item'}`} style={{ width: '118px', flex: 'none' }}
                aoMudar={(v) => setPedidos((ps) => ps.map((x, j) => (j === k ? { ...x, preco: v } : x)))} />
              <button type="button" className="r-btn av-pedido-tirar" aria-label={`Tirar ${p.nome || 'este item'}`} onClick={() => setPedidos((ps) => ps.filter((_, j) => j !== k))}>
                <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {pedidos.some((p) => p.cardapio_id) ? <p className="av-pedidos-dica">Pagou outro valor? Toque no preço e mude.</p> : null}
      {pedidos.length < 30 ? (
        <button type="button" className="r-btn av-pedido-outro" onClick={() => setPedidos((ps) => [...ps, { cardapio_id: null, nome: '', preco: '' }])}>
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
          {cardapio.length ? 'Outro item' : 'Pôr item'}
        </button>
      ) : null}
    </div>
  );
  return (
    <section id="avaliacoes" aria-label="Avaliações" style={{ marginTop: '28px', scrollMarginTop: '16px' }}>
      <h2 style={{ margin: 0, font: "600 18px 'Inter'", letterSpacing: '-0.02em' }}>Avaliações</h2>
      {r ? (
        <div className="av-resumo">
          {/* 29/12 (fundadora): a foto aparece só na avaliação de quem postou, não repetida aqui. */}
          {destaque ? <p className="av-destaque">“{destaque}”</p> : null}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <b style={{ font: "600 32px/1 'Inter'" }}>{r.media.toFixed(1).replace('.', ',')}</b>
            <span><Estrelas nota={r.media} tamanho={18} /><span style={{ display: 'block', fontSize: '13px', color: 'var(--texto-sec)' }}>{r.quantidade} {r.quantidade === 1 ? 'avaliação' : 'avaliações'}</span></span>
          </div>
          {fatos.length && r.quantidade >= 2 ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '10px' }}>
              {fatos.map((f) => <span key={f} className="av-fato">{f}</span>)}
            </div>
          ) : null}
        </div>
      ) : lista ? <p style={{ fontSize: '15px', color: 'var(--texto-sec)', margin: '6px 0 0' }}>Ainda sem avaliações. Já foi? Conte como é.</p> : null}

      {msg ? <p role="status" style={{ fontSize: '14px', fontWeight: 600, color: msg.startsWith('Avaliação') ? 'var(--verde)' : 'var(--vermelho)', margin: '8px 0 0' }}>{msg}</p> : null}

      {(msg === PUBLICADA || msg === PUBLICADA_COM_VALOR) && !jaTem ? (
        // Sem foto na avaliação: é quando a pessoa mais topa mandar uma (D-069).
        <button type="button" className="r-btn" onClick={() => { abrir(); window.setTimeout(() => document.getElementById('avaliar')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150); }}
          style={{ marginTop: '8px', minHeight: '44px', padding: '0 16px', borderRadius: '22px', background: 'var(--fundo-escuro)', color: '#fff', font: "600 15px 'Inter'" }}>Tem uma foto daqui? Mandar foto</button>
      ) : null}

      {aberto ? null : minha ? null : (
        <button type="button" className="r-btn" onClick={abrir} style={{ width: '100%', height: '48px', marginTop: '10px', borderRadius: '999px', background: 'var(--cartao-2)', color: 'var(--texto)', font: "600 15px 'Inter'" }}>
          {!sessao ? 'Entre para avaliar' : 'Avaliar este lugar'}
        </button>
      )}
      {!aberto ? null : (
        <div id="avaliar" className="av-form">
          <div style={{ font: "600 16px 'Inter'" }}>{minha ? 'Sua avaliação' : `Como foi em ${nome}?`}</div>
          <div style={{ marginTop: '6px' }}><EscolherEstrelas valor={nota} aoMudar={setNota} /></div>
          <div style={{ marginTop: '14px' }}>
            {/* 28/12 (fundadora gostou da caixa grande): a foto entra aqui, numa caixa só. */}
            {(minha ? (midias.get(minha.id) ?? []) : []).length || arquivos.length ? (
              <div className="mf-grade">
                {(minha ? (midias.get(minha.id) ?? []) : []).map((m) => <div key={m.id} className="mf-mini">{m.tipo === 'video' ? <video src={m.url} muted playsInline /> : <img src={m.url} alt="" />}</div>)}
                {arquivos.map((f, i) => (
                  <div key={`${f.name}-${i}`} className="mf-mini">
                    {f.type.startsWith('video/') ? <video src={previas[i]} muted playsInline /> : <img src={previas[i]} alt="" />}
                    <button type="button" className="r-btn" aria-label="Tirar este arquivo" onClick={() => setArquivos((v) => v.filter((_, j) => j !== i))}><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg></button>
                  </div>
                ))}
                {arquivos.length < cabem ? <button type="button" className="r-btn mf-mais" onClick={() => seletor.current?.click()} aria-label="Pôr mais fotos"><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg></button> : null}
              </div>
            ) : (
              <button type="button" className="r-btn mf-foto" onClick={() => seletor.current?.click()} aria-label={`Adicionar ${rotuloFoto.toLowerCase()}`}>
                <span><svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>Fotos ou vídeos</span>
              </button>
            )}
            <input ref={seletor} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { escolher(e.target.files); e.target.value = ''; }} aria-label="Escolher fotos ou vídeos" />
          </div>


          <textarea ref={texto} className="r-input" maxLength={600} rows={2} value={comentario} onChange={(e) => setComentario(e.target.value)} aria-label="Comentário"
            placeholder="Conte como foi (opcional)" style={{ ...campo, marginTop: '14px', resize: 'none', overflow: 'hidden', minHeight: '64px' }} />
          {comentario.length > 450 ? <div style={{ fontSize: '12px', color: 'var(--texto-sec)', textAlign: 'right' }}>{comentario.length}/600</div> : null}
          {comida ? blocoPedidos : null}
          {comida ? blocoGasto : null}

          <Opcoes rotulo="Foi de" valor={periodo} aoMudar={setPeriodo} opcoes={PERIODOS} />
          <Opcoes rotulo="Com qual objetivo você foi?" valor={objetivo} aoMudar={setObjetivo} opcoes={OBJETIVOS} />
          {!comida && (objetivo || gasto) ? blocoGasto : null}
          <Opcoes rotulo="Wi-Fi livre?" valor={wifi} aoMudar={setWifi} opcoes={[['sim', 'Sim'], ['nao', 'Não'], ['nao_sei', 'Não sei']]} />
          <Opcoes rotulo="Dá para ir de cadeira de rodas?" valor={acessivel} aoMudar={setAcessivel} opcoes={[['sim', 'Sim'], ['em_parte', 'Em parte'], ['nao', 'Não'], ['nao_sei', 'Não sei']]} />

          <div className="mf-acoes" style={{ marginTop: '18px' }}>
            <button type="button" className="r-btn mf-cancelar" onClick={() => (setAberto(false), setArquivos([]), window.dispatchEvent(new Event('avaliacao-fechada')))}>Cancelar</button>
            <button type="button" className="r-btn mf-publicar" disabled={salvando} onClick={() => void salvar()}>{salvando ? 'Salvando…' : minha ? 'Salvar' : 'Publicar'}</button>
          </div>
        </div>
      )}

      {lista?.length ? (
        <ul style={{ listStyle: 'none', margin: '14px 0 0', padding: 0, display: 'grid', gap: '10px' }}>
          {lista.filter((a) => !(aberto && a.minha)).slice(0, 20).map((a) => {
            const fotos = midias.get(a.id) ?? [];
            const meta = [a.wifi ? (a.wifi === 'sim' ? 'Wi-Fi livre' : 'Sem Wi-Fi livre') : null, a.acessivel ? NOME_ACESSIVEL[a.acessivel] : null, a.gasto_centavos != null && a.gasto_moeda ? `gastou ${dinheiro(a.gasto_centavos, a.gasto_moeda)} por pessoa` : null].filter(Boolean);
            return (
              <li key={a.id} className="av-item">
                {/* 02/01 (fundadora): foto de quem avaliou ao lado do @ (só com conta; sem conta, a inicial). */}
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                <Avatar userId={(a.minha ? sessao?.user.id : a.user_id) ?? ''} nome={a.usuario ?? (a.minha ? 'Você' : 'Viajante')} tamanho={36} />
                <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'baseline' }}>
                  <b style={{ fontSize: '15px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.minha ? 'Você' : a.usuario ? `@${a.usuario}` : 'Viajante'}</b>
                  {a.minha && !aberto ? (
                    <span className="av-acoes">
                      <button type="button" className="r-btn" aria-label="Editar minha avaliação" onClick={editarMinha}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M14 6l4 4" /></svg></button>
                      <button type="button" className="r-btn" aria-label="Apagar minha avaliação" onClick={apagarMinha}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></svg></button>
                    </span>
                  ) : <span style={{ flex: 'none', fontSize: '13px', color: 'var(--texto-sec)' }}>{dataBR(a.created_at)}</span>}
                </div>
                <div style={{ marginTop: '2px' }}><Estrelas nota={a.nota} tamanho={14} /></div>
                </div>
                </div>
                {a.comentario ? <p style={{ margin: '6px 0 0', fontSize: '15px', lineHeight: '22px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{a.comentario}</p> : null}
                {fotos.length ? (
                  <div style={{ display: 'flex', gap: '6px', marginTop: '10px', overflowX: 'auto', scrollbarWidth: 'none' }}>
                    {fotos.map((m) => <a key={m.id} href={m.url} target="_blank" rel="noopener noreferrer"><Miniatura url={m.url} video={m.tipo === 'video'} /></a>)}
                  </div>
                ) : null}
                {consumos.get(a.id)?.length ? (
                  <div className="av-pediu"><b>Pediu</b> {consumos.get(a.id)!.map((i) => `${i.nome}${i.preco_centavos ? ` ${dinheiro(i.preco_centavos, i.moeda)}` : ''}`).join(' · ')}</div>
                ) : null}
                {meta.length ? <div style={{ fontSize: '13px', color: 'var(--texto-sec)', marginTop: '6px' }}>{meta.join(' · ')}</div> : null}
                {!a.minha && sessao ? (
                  <button type="button" className="r-btn" disabled={denunciadas.includes(a.id)}
                    onClick={() => { if (!window.confirm(fotos.length ? 'Denunciar esta avaliação e as fotos dela?' : 'Denunciar esta avaliação?')) return; void Promise.all([denunciar('avaliacao', a.id), ...fotos.map((m) => denunciar('foto', m.id, 'avaliação'))]).then((ok) => ok[0] && setDenunciadas((d) => [...d, a.id])); }}
                    style={{ fontSize: '12px', color: 'var(--texto-sec)', minHeight: '32px', marginTop: '4px' }}>{denunciadas.includes(a.id) ? 'Denúncia enviada' : 'Denunciar'}</button>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
