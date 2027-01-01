import { useEffect, useMemo, useRef, useState } from 'react';

import { useSessao } from '../../conta/servico';
import { acompanharConversa, apagarDaConversa, escrever, linkValido, listarConversa, marcar, type ItemConversa } from '../../lib/conversa';
import type { ViagemCompleta } from '../../lib/viagens';
import { Check } from '../../ui/check';
import '../../styles/grupo.css';

/** Conversa, mural e lista do grupo (D-161), ao vivo. Uma carga só para as três partes. */
export function useConversa(tripId: string) {
  const [itens, setItens] = useState<ItemConversa[] | null>(null);
  useEffect(() => {
    let vivo = true;
    const carregar = () => void listarConversa(tripId).then((l) => vivo && setItens(l));
    carregar();
    const parar = acompanharConversa(tripId, carregar);
    return () => { vivo = false; parar(); };
  }, [tripId]);
  return [itens, setItens] as const;
}

const iniciais = (n: string) => (n.trim().charAt(0) || '?').toUpperCase();
const CORES = ['#C8553D', '#2F7D5B', '#E9A23B', '#7A5A86', '#5E8C8A', '#A74630'];
const hora = (s: string) => new Date(s).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
function diaDe(s: string): string {
  const d = new Date(s), hoje = new Date(), ontem = new Date(Date.now() - 864e5);
  const mesmo = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  return mesmo(d, hoje) ? 'Hoje' : mesmo(d, ontem) ? 'Ontem' : d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
}

function useNomes(v: ViagemCompleta) {
  return useMemo(() => {
    const m = new Map<string, { nome: string; cor: string }>();
    v.membros.forEach((x, i) => m.set(x.user_id, { nome: x.nome.split(' ')[0] || 'Alguém', cor: CORES[i % CORES.length]! }));
    return m;
  }, [v.membros]);
}

const Enviar = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
);

/** Conversa do grupo: balões, dia separado, envio na hora. */
export function Conversa({ v, itens, setItens }: { v: ViagemCompleta; itens: ItemConversa[] | null; setItens: (f: (l: ItemConversa[] | null) => ItemConversa[] | null) => void }) {
  const sessao = useSessao();
  const euId = sessao?.user.id;
  const nomes = useNomes(v);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const fim = useRef<HTMLDivElement>(null);
  const msgs = (itens ?? []).filter((x) => x.tipo === 'mensagem');
  useEffect(() => { fim.current?.scrollIntoView({ block: 'end' }); }, [msgs.length]);
  const mandar = async () => {
    if (!texto.trim() || enviando) return;
    setEnviando(true);
    const novo = await escrever(v.viagem.id, 'mensagem', texto);
    setEnviando(false);
    if (novo) { setTexto(''); setItens((l) => (l?.some((x) => x.id === novo.id) ? l : [...(l ?? []), novo])); }
  };
  let ultimoDia = '';
  return (
    <div className="gr-conversa">
      <div className="gr-msgs" role="log" aria-label="Conversa do grupo" aria-live="polite">
        {itens === null ? <p className="gr-vazio">Carregando…</p> : !msgs.length ? (
          <div className="gr-vazio-bloco">
            <b>Combinem tudo aqui.</b>
            <span>Só quem está na viagem lê.</span>
          </div>
        ) : msgs.map((m, i) => {
          const dia = diaDe(m.created_at);
          const sep = dia !== ultimoDia ? (ultimoDia = dia) : null;
          const meu = m.user_id === euId;
          const quem = nomes.get(m.user_id) ?? { nome: 'Alguém', cor: '#75675b' };
          const seguida = i > 0 && msgs[i - 1]!.user_id === m.user_id && diaDe(msgs[i - 1]!.created_at) === dia;
          return (
            <div key={m.id}>
              {sep ? <div className="gr-dia"><span>{sep}</span></div> : null}
              <div className={`gr-linha${meu ? ' meu' : ''}${seguida ? ' seguida' : ''}`}>
                {!meu ? <span className="gr-avatar" aria-hidden="true" style={{ background: seguida ? 'transparent' : quem.cor }}>{seguida ? '' : iniciais(quem.nome)}</span> : null}
                <div className="gr-balao">
                  {!meu && !seguida ? <b style={{ color: quem.cor }}>{quem.nome}</b> : null}
                  <p>{m.texto}</p>
                  <time dateTime={m.created_at}>{hora(m.created_at)}</time>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={fim} />
      </div>
      <form className="gr-escrever" onSubmit={(e) => { e.preventDefault(); void mandar(); }}>
        <label htmlFor="gr-msg" className="visualmente-oculto">Mensagem para o grupo</label>
        <input id="gr-msg" className="r-input" placeholder="Escreva para o grupo" value={texto} maxLength={2000} onChange={(e) => setTexto(e.target.value)} autoComplete="off" />
        <button type="submit" className="r-btn gr-enviar" aria-label="Enviar" disabled={!texto.trim() || enviando}><Enviar /></button>
      </form>
    </div>
  );
}

/** Mural: notas e links fixados, com cara de quadro de recados. */
export function Mural({ v, itens, setItens }: { v: ViagemCompleta; itens: ItemConversa[] | null; setItens: (f: (l: ItemConversa[] | null) => ItemConversa[] | null) => void }) {
  const sessao = useSessao();
  const nomes = useNomes(v);
  const [texto, setTexto] = useState('');
  const [link, setLink] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const notas = (itens ?? []).filter((x) => x.tipo === 'nota' || x.tipo === 'link').sort((a, b) => Number(b.fixada) - Number(a.fixada) || b.created_at.localeCompare(a.created_at));
  const pregar = async () => {
    setErro(null);
    const url = link.trim() ? linkValido(link) : null;
    if (link.trim() && !url) return setErro('Esse link não abre. Confira.');
    const t = texto.trim() || (url ? new URL(url).hostname.replace(/^www\./, '') : '');
    if (!t) return;
    const novo = await escrever(v.viagem.id, url ? 'link' : 'nota', t, url);
    if (!novo) return setErro('Não deu para pregar. Tente de novo.');
    setTexto(''); setLink('');
    setItens((l) => (l?.some((x) => x.id === novo.id) ? l : [...(l ?? []), novo]));
  };
  const dono = v.papel === 'dono';
  return (
    <div>
      <form className="gr-pregar" onSubmit={(e) => { e.preventDefault(); void pregar(); }}>
        <label htmlFor="gr-nota" className="visualmente-oculto">Recado para o mural</label>
        <textarea id="gr-nota" className="r-input" rows={2} placeholder="Recado, endereço, horário do voo…" value={texto} maxLength={2000} onChange={(e) => setTexto(e.target.value)} />
        <div className="gr-pregar-linha">
          <label htmlFor="gr-link" className="visualmente-oculto">Link (opcional)</label>
          <input id="gr-link" className="r-input" placeholder="Link (opcional)" inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} autoComplete="off" />
          <button type="submit" className="r-btn gr-botao" disabled={!texto.trim() && !link.trim()}>Pregar</button>
        </div>
        {erro ? <p className="gr-erro" role="alert">{erro}</p> : null}
      </form>
      {itens === null ? <p className="gr-vazio">Carregando…</p> : !notas.length ? (
        <div className="gr-vazio-bloco"><b>O mural está vazio.</b><span>Pregue o que todos precisam achar rápido.</span></div>
      ) : (
        <ul className="gr-mural">
          {notas.map((n, i) => {
            const quem = nomes.get(n.user_id)?.nome ?? 'Alguém';
            const meu = n.user_id === sessao?.user.id;
            return (
              <li key={n.id} className={`gr-nota${n.fixada ? ' fixada' : ''}`} style={{ ['--giro' as string]: `${(i % 3) - 1}deg` }}>
                <span className="gr-alfinete" aria-hidden="true" />
                {n.tipo === 'link' && n.url ? <a href={n.url} target="_blank" rel="noopener noreferrer">{n.texto}<small>{new URL(n.url).hostname.replace(/^www\./, '')}</small></a> : <p>{n.texto}</p>}
                <footer>
                  <span>{quem} · {diaDe(n.created_at).toLowerCase()}</span>
                  <span>
                    <button type="button" className="r-btn" aria-pressed={n.fixada} onClick={() => { setItens((l) => l?.map((x) => (x.id === n.id ? { ...x, fixada: !x.fixada } : x)) ?? l); void marcar(n.id, { fixada: !n.fixada }); }}>{n.fixada ? 'Desafixar' : 'Fixar no topo'}</button>
                    {meu || dono ? <button type="button" className="r-btn" onClick={() => { setItens((l) => l?.filter((x) => x.id !== n.id) ?? l); void apagarDaConversa(n.id); }} aria-label={`Tirar do mural: ${n.texto}`}>Tirar</button> : null}
                  </span>
                </footer>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Lista do grupo: o que falta fazer, quem anotou, marca de feito. */
export function ListaDoGrupo({ v, itens, setItens }: { v: ViagemCompleta; itens: ItemConversa[] | null; setItens: (f: (l: ItemConversa[] | null) => ItemConversa[] | null) => void }) {
  const nomes = useNomes(v);
  const sessao = useSessao();
  const [texto, setTexto] = useState('');
  const lista = (itens ?? []).filter((x) => x.tipo === 'tarefa').sort((a, b) => Number(a.feita) - Number(b.feita) || a.created_at.localeCompare(b.created_at));
  const feitas = lista.filter((x) => x.feita).length;
  const anotar = async () => {
    const novo = await escrever(v.viagem.id, 'tarefa', texto);
    if (novo) { setTexto(''); setItens((l) => (l?.some((x) => x.id === novo.id) ? l : [...(l ?? []), novo])); }
  };
  return (
    <div>
      {lista.length ? (
        <div className="gr-progresso" aria-label={`${feitas} de ${lista.length} feitas`}>
          <span><b>{feitas} de {lista.length}</b> feitas</span>
          <i><em style={{ width: `${Math.round((feitas / lista.length) * 100)}%` }} /></i>
        </div>
      ) : null}
      <form className="gr-escrever gr-escrever-lista" onSubmit={(e) => { e.preventDefault(); void anotar(); }}>
        <label htmlFor="gr-tarefa" className="visualmente-oculto">Nova tarefa do grupo</label>
        <input id="gr-tarefa" className="r-input" placeholder="Ex.: reservar o barco" value={texto} maxLength={300} onChange={(e) => setTexto(e.target.value)} autoComplete="off" />
        <button type="submit" className="r-btn gr-enviar" aria-label="Anotar" disabled={!texto.trim()}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        </button>
      </form>
      {itens === null ? <p className="gr-vazio">Carregando…</p> : !lista.length ? (
        <div className="gr-vazio-bloco"><b>Nada pendente.</b><span>Anote o que alguém precisa fazer.</span></div>
      ) : (
        <ul className="gr-lista cartao-app">
          {lista.map((t) => (
            <li key={t.id} className={t.feita ? 'feita' : ''}>
              <button type="button" className="r-btn gr-marca" role="checkbox" aria-checked={t.feita} aria-label={t.texto}
                onClick={() => { setItens((l) => l?.map((x) => (x.id === t.id ? { ...x, feita: !x.feita } : x)) ?? l); void marcar(t.id, { feita: !t.feita }); }}>
                <span className="gr-caixa">{t.feita ? <Check /> : null}</span>
              </button>
              <span className="gr-tarefa"><span>{t.texto}</span><small>{nomes.get(t.user_id)?.nome ?? 'Alguém'}</small></span>
              {t.user_id === sessao?.user.id || v.papel === 'dono' ? (
                <button type="button" className="r-btn gr-tirar" aria-label={`Apagar: ${t.texto}`} onClick={() => { setItens((l) => l?.filter((x) => x.id !== t.id) ?? l); void apagarDaConversa(t.id); }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
