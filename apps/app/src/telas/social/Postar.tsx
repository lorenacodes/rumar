import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { PERIODOS, salvarAvaliacao, TEMPOS, type Acessivel, type Objetivo, type PeriodoVisita, type Wifi } from '../../lib/avaliacoes';
import { Opcoes } from '../descobrir/Avaliacoes';
import { enviarFoto } from '../../lib/fotosEnviadas';
import { supabase } from '../../lib/supabase';
import { enderecosDaFoto } from '../../lib/fotoCommons';
import { fotoDoDestino } from '../../lib/storyViagem';
import { EscolherEstrelas } from '../../ui/estrelas';

/**
 * 29/12 (fundadora): postar foto é uma experiência, não um formulário.
 * 1) abertura animada "Vamos registrar sua viagem"; 2) a foto vem primeiro; 3) onde foi, nota e legenda.
 * A legenda é a avaliação do lugar; a foto fica sempre ligada a um lugar (regra de 28/12).
 */
const MAX = 10;
const BASE = import.meta.env.BASE_URL;
const PADRAO = [
  { url: `${BASE}fotos/destaque-salvador.jpg`, nome: 'Salvador' },
  { url: `${BASE}fotos/destaque-fernando-de-noronha.jpg`, nome: 'Noronha' },
  { url: `${BASE}fotos/destaque-gramado.jpg`, nome: 'Gramado' },
];
type Achado = { id: string; nome: string; cidade: string | null };

/** Busca do lugar: palavra por palavra; se uma palavra é uma cidade (ex.: "Olinda art"), procura o resto dentro dela. */
export function useBuscaLugar(texto: string, destinos: string[]) {
  const [achados, setAchados] = useState<Achado[]>([]);
  const [cidadeAchada, setCidadeAchada] = useState<{ id: string; nome: string } | null>(null);
  useEffect(() => {
    const t = texto.trim().replace(/[,()%]/g, '');
    if (t.length < 2) { setAchados([]); return; }
    let vivo = true;
    const pronto = window.setTimeout(() => {
      void (async () => {
        const palavras = t.split(/\s+/).filter((w) => w.length >= 2);
        const { data: cids } = await supabase.from('destinos').select('id, nome').in('nome', palavras.map((w) => w[0]!.toUpperCase() + w.slice(1).toLowerCase())).limit(3);
        const cidade = ((cids ?? []) as { id: string; nome: string }[])[0] ?? null;
        if (!vivo) return;
        setCidadeAchada(cidade);
        const resto = cidade ? palavras.filter((w) => w.toLowerCase() !== cidade.nome.toLowerCase()) : palavras;
        const q = (filtro: string[] | null, termos: string[]) => {
          let c = supabase.from('lugares').select('id, nome, destinos(nome)').limit(8);
          for (const w of termos) c = c.or(`nome.ilike.${w}%,nome.ilike.% ${w}%`);
          if (filtro) c = c.in('destino_id', filtro);
          return c;
        };
        let data: unknown[] | null = null;
        if (cidade && resto.length) ({ data } = await q([cidade.id], resto));
        if (!data?.length && destinos.length) ({ data } = await q(destinos, palavras));
        if (!data?.length) ({ data } = await q(null, palavras));
        // Quem tem o que foi digitado inteiro no nome vem primeiro; mesmo nome na mesma cidade aparece uma vez só.
        const sem = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        const alvo = sem(resto.join(' '));
        // Palavra inteira ("art" em "Olinda Art & Grill") vale mais que começo de palavra ("art" em "Arte Sacra").
        const nota = (n: string) => { const x = sem(n); return (new RegExp(`(^|[^a-z0-9])${alvo.replace(/[^a-z0-9 ]/g, '')}([^a-z0-9]|$)`).test(x) ? 2 : 0) + (x.includes(alvo) ? 1 : 0); };
        const vistos = new Set<string>();
        const lista = ((data ?? []) as unknown as { id: string; nome: string; destinos: { nome: string } | null }[])
          .map((l) => ({ id: l.id, nome: l.nome, cidade: l.destinos?.nome ?? null }))
          .filter((l) => { const k = `${sem(l.nome)}|${l.cidade}`; if (vistos.has(k)) return false; vistos.add(k); return true; })
          .sort((a, b) => nota(b.nome) - nota(a.nome));
        if (vivo) setAchados(lista);
      })();
    }, 250);
    return () => { vivo = false; window.clearTimeout(pronto); };
  }, [texto, destinos]);
  return { achados, cidadeAchada };
}

export function Postar({ destinos, aoFechar, aoPublicar }: { destinos: string[]; aoFechar: () => void; aoPublicar: () => void }) {
  const navegar = useNavigate();
  const seletor = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [capas, setCapas] = useState<{ url: string; nome: string | null }[]>(PADRAO);
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [previas, setPrevias] = useState<string[]>([]);
  const [texto, setTexto] = useState('');
  const [lugar, setLugar] = useState<Achado | null>(null);
  const [nota, setNota] = useState(0);
  const [legenda, setLegenda] = useState('');
  // 29/12 (fundadora): duas perguntas de um toque que ensinam o roteiro (tempo real e quando abre).
  const [tempo, setTempo] = useState<string | null>(null);
  const [periodo, setPeriodo] = useState<PeriodoVisita | null>(null);
  const [declaro, setDeclaro] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [pronto, setPronto] = useState(false);
  const { achados, cidadeAchada } = useBuscaLugar(lugar ? '' : texto, destinos);

  // Abertura: fotos reais das cidades das viagens da pessoa (sem viagem: três destinos do Brasil).
  useEffect(() => {
    if (!destinos.length) return;
    let vivo = true;
    void (async () => {
      const ids = destinos.slice(0, 6);
      const [{ data }, fotos] = await Promise.all([
        supabase.from('destinos').select('id, nome').in('id', ids),
        Promise.all(ids.map((d) => fotoDoDestino(d).catch(() => null))),
      ]);
      const nome = new Map(((data ?? []) as { id: string; nome: string }[]).map((d) => [d.id, d.nome]));
      const minhas = ids.map((d, k) => (fotos[k] ? { url: fotos[k]!.url, nome: nome.get(d) ?? null } : null)).filter((x): x is { url: string; nome: string | null } => Boolean(x));
      // Foto de reserva entra sem nome: não pode parecer uma viagem que a pessoa não fez.
      if (vivo) setCapas([...minhas, ...PADRAO.filter((p) => !minhas.some((m) => m.nome === p.nome)).map((p) => ({ ...p, nome: null }))].slice(0, 3));
    })();
    return () => { vivo = false; };
  }, [destinos]);
  useEffect(() => {
    const urls = arquivos.map((f) => URL.createObjectURL(f));
    setPrevias(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [arquivos]);
  useEffect(() => {
    const fechar = (e: KeyboardEvent) => { if (e.key === 'Escape') aoFechar(); };
    window.addEventListener('keydown', fechar);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', fechar); document.body.style.overflow = ''; };
  }, [aoFechar]);

  const escolher = (fs: FileList | null) => {
    const novos = [...(fs ?? [])].filter((f) => f.type.startsWith('image/') || f.type.startsWith('video/'));
    if (novos.length) setArquivos((a) => [...a, ...novos].slice(0, MAX));
  };

  const publicar = async () => {
    if (!lugar) return setMsg('Diga onde foi a foto.');
    if (!nota) return setMsg('Dê sua nota de 1 a 5.');
    if (!declaro) return setMsg('Confirme que as fotos são suas.');
    setEnviando(true); setMsg(null);
    // Se já avaliou o lugar, mantém o que já tinha (gasto, wifi, objetivo) e só troca nota e legenda.
    const { data: s } = await supabase.auth.getSession();
    const { data: antes } = s.session ? await supabase.from('avaliacoes').select('comentario, acessivel, wifi, objetivo, gasto_centavos, gasto_moeda, visitou_em')
      .eq('place_id', lugar.id).eq('user_id', s.session.user.id).maybeSingle() : { data: null };
    const a = antes as { comentario: string | null; acessivel: Acessivel | null; wifi: Wifi | null; objetivo: Objetivo | null; gasto_centavos: number | null; gasto_moeda: string | null; visitou_em: string | null } | null;
    const r = await salvarAvaliacao(lugar.id, {
      nota, comentario: legenda.trim() || a?.comentario || '', acessivel: a?.acessivel ?? null, wifi: a?.wifi ?? null, objetivo: a?.objetivo ?? null,
      gastoCentavos: a?.gasto_centavos ?? null, moeda: a?.gasto_moeda ?? 'BRL', visitouEm: a?.visitou_em ?? null,
      ...(tempo ? { tempoMin: Number(tempo) } : {}), ...(periodo ? { periodo } : {}),
    });
    if (!r.ok) { setEnviando(false); return setMsg(r.mensagem); }
    let falhou = 0;
    for (const f of arquivos) { const e = await enviarFoto(lugar.id, f, 'lugar', '', r.id); if (!e.ok) falhou++; }
    setEnviando(false);
    if (falhou === arquivos.length) return setMsg('Não deu para enviar as fotos. Confira a internet e tente de novo.');
    setPronto(true);
    window.setTimeout(() => { aoPublicar(); aoFechar(); }, 1400);
  };

  const cadastrar = () => {
    const nomeLugar = cidadeAchada ? texto.replace(new RegExp(`\\b${cidadeAchada.nome}\\b`, 'i'), '').trim() : texto.trim();
    const q = new URLSearchParams({ nome: nomeLugar || texto.trim(), postar: '1', ...(cidadeAchada ? { d: cidadeAchada.id } : destinos.length === 1 ? { d: destinos[0]! } : {}) });
    navegar(`/cadastrar-lugar?${q}`);
  };

  const input = <input ref={seletor} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { escolher(e.target.files); e.target.value = ''; }} aria-label="Escolher fotos ou vídeos" />;

  if (pronto) {
    return (
      <div role="dialog" aria-label="Publicado" className="pst pst-abertura">
        <div className="pst-carimbo" aria-hidden="true"><span>{lugar?.nome}</span></div>
        <h2 className="pst-titulo">Viagem registrada</h2>
      </div>
    );
  }

  if (!arquivos.length) {
    return (
      <div role="dialog" aria-label="Vamos registrar sua viagem" className="pst pst-abertura">
        <button type="button" className="r-btn pst-x" aria-label="Fechar" onClick={aoFechar}><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg></button>
        <div className="pst-mesa" aria-hidden="true">
          <svg className="pst-rota" viewBox="0 0 360 330" preserveAspectRatio="none">
            <path className="pst-linha" d="M70 250 C 120 150, 160 120, 190 150 S 270 120, 300 60" fill="none" />
            <g className="pst-aviao"><path d="M-10 0 L10 0 M3 -7 L10 0 L3 7 M-6 -4 L-3 0 L-6 4" stroke="#C8553D" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>
          </svg>
          {capas.map((c, k) => (
            <figure key={c.url} className={`pst-polaroid p${k}`}>
              <img src={enderecosDaFoto(c.url)[0] ?? c.url} alt="" onError={(e) => {
                const outro = enderecosDaFoto(c.url)[1];
                if (outro && e.currentTarget.src !== outro) { e.currentTarget.src = outro; return; }
                // Foto que não abre: entra um destino bonito no lugar (nunca polaroid em branco).
                setCapas((v) => { const livre = PADRAO.find((p) => !v.some((x) => x.url === p.url)); return livre ? v.map((x, j) => (j === k ? { ...livre, nome: destinos.length ? null : livre.nome } : x)) : v.filter((_, j) => j !== k); });
              }} />
              {c.nome ? <figcaption>{c.nome}</figcaption> : null}
            </figure>
          ))}
        </div>
        <div className="pst-chamada">
          <h2 className="pst-titulo">Vamos registrar sua viagem</h2>
          <p className="pst-sub">A foto vem primeiro. O resto é rapidinho.</p>
          <button type="button" className="r-btn pst-escolher" onClick={() => seletor.current?.click()}>
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M3 16l5-5 4 4 3-3 6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /><circle cx="16" cy="9" r="1.8" fill="currentColor" /></svg>
            Escolher da galeria
          </button>
          <button type="button" className="r-btn pst-camera" onClick={() => camera.current?.click()}>
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /><circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
            Tirar foto agora
          </button>
        </div>
        {input}
        <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { escolher(e.target.files); e.target.value = ''; }} aria-label="Tirar foto" />
      </div>
    );
  }

  return (
    <div role="dialog" aria-label="Postar foto" className="pst pst-form">
      <div className="pst-topo">
        <button type="button" className="r-btn pst-x" aria-label="Cancelar" onClick={aoFechar}><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg></button>
        <b>Nova foto</b>
        <span />
      </div>
      <div className="pst-fotos" aria-label={`${arquivos.length} ${arquivos.length === 1 ? 'arquivo' : 'arquivos'}`}>
        {previas.map((u, i) => (
          <figure key={u}>
            {arquivos[i]?.type.startsWith('video/') ? <video src={u} muted playsInline /> : <img src={u} alt="" />}
            <button type="button" className="r-btn pst-tirar" aria-label="Tirar esta foto" onClick={() => setArquivos((v) => v.filter((_, j) => j !== i))}><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg></button>
          </figure>
        ))}
        {arquivos.length < MAX ? <button type="button" className="r-btn pst-mais" aria-label="Pôr mais fotos" onClick={() => seletor.current?.click()}><svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg></button> : null}
        {input}
      </div>

      <div className="pst-campos">
        {lugar ? (
          <button type="button" className="r-btn pst-lugar" onClick={() => { setLugar(null); setTexto(''); }} aria-label={`Lugar: ${lugar.nome}. Trocar`}>
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21z" fill="#C8553D" /><circle cx="12" cy="9.5" r="2.5" fill="#fff" /></svg>
            <span><b>{lugar.nome}</b>{lugar.cidade ? <small>{lugar.cidade}</small> : null}</span>
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>
          </button>
        ) : (
          <div className="pst-busca">
            <label htmlFor="pst-onde">Onde foi?</label>
            <input id="pst-onde" className="r-input" placeholder="Nome do lugar" value={texto} onChange={(e) => setTexto(e.target.value)} autoComplete="off" />
            {achados.length ? (
              <ul>
                {achados.map((l) => <li key={l.id}><button type="button" className="r-btn" onClick={() => { setLugar(l); setMsg(null); }}><b>{l.nome}</b>{l.cidade ? <small>{l.cidade}</small> : null}</button></li>)}
              </ul>
            ) : null}
            {texto.trim().length >= 2 ? <p className="pst-nada">Não achou? <button type="button" className="r-btn" onClick={cadastrar}>Cadastre o lugar</button></p> : null}
          </div>
        )}

        <div className="pst-nota"><span>Sua nota</span><EscolherEstrelas valor={nota} aoMudar={(n) => { setNota(n); setMsg(null); }} /></div>
        <Opcoes rotulo="Quanto tempo ficou?" valor={tempo} aoMudar={setTempo} opcoes={TEMPOS} />
        <Opcoes rotulo="Foi de" valor={periodo} aoMudar={setPeriodo} opcoes={PERIODOS} />
        <textarea className="r-input pst-legenda" rows={3} maxLength={1000} placeholder="Legenda: como foi lá?" value={legenda} onChange={(e) => setLegenda(e.target.value)} aria-label="Legenda (vira sua avaliação do lugar)" />
        <label className="pst-declaro"><input type="checkbox" checked={declaro} onChange={(e) => { setDeclaro(e.target.checked); setMsg(null); }} />As fotos são minhas.</label>
        {msg ? <p className="pst-msg" role="alert">{msg}</p> : null}
      </div>
      <div className="pst-rodape">
        <button type="button" className="r-btn pst-publicar" disabled={enviando} onClick={() => void publicar()}>{enviando ? 'Publicando…' : 'Publicar'}</button>
      </div>
    </div>
  );
}
