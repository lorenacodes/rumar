import { useEffect, useRef, useState } from 'react';
import { hojeLocal } from '../../lib/datas';
import { useNavigate, useParams } from 'react-router-dom';

import { useSessao } from '../../conta/servico';
import { acompanharMensagens, apagarMensagem, mensagensNaoLidas, conversaCom, enviarMensagem, marcarLidas, MAX_MENSAGEM, mensagensDaConversa, minhasConversas, podeMandarMensagem, type Conversa, type MensagemDireta } from '../../lib/mensagens';
import { perfilPublico } from '../../lib/social';
import { eu, viagensDoPerfil } from '../../lib/viagens';
import { fotoDoDestino } from '../../lib/storyViagem';
import { Avatar } from '../../ui/avatar';
import { Voltar } from '../../ui/pecas';
import '../../styles/mensagens.css';

/**
 * Mensagens diretas (29/12/2026, pedido da fundadora). Lista de conversas e a conversa com uma pessoa.
 * Quem pode escrever é escolha de cada um (Ajustes); bloqueio corta tudo. Regras no banco.
 */
function quando(iso: string): string {
  const d = new Date(iso);
  const hoje = new Date();
  if (d.toDateString() === hoje.toDateString()) return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const ontem = new Date(hoje.getTime() - 86_400_000);
  if (d.toDateString() === ontem.toDateString()) return 'ontem';
  return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '');
}

/** Quantas mensagens não lidas (bolinha no ícone do topo). Ao vivo. */
export function useMensagensNaoLidas(): number {
  const sessao = useSessao();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!sessao) return;
    const contar = () => void mensagensNaoLidas().then(setN);
    contar();
    window.addEventListener('voalar-mensagens', contar);
    const parar = acompanharMensagens(contar);
    return () => { window.removeEventListener('voalar-mensagens', contar); parar(); };
  }, [sessao]);
  return n;
}

export function Mensagens() {
  const navegar = useNavigate();
  const sessao = useSessao();
  const [lista, setLista] = useState<Conversa[] | null>(null);
  useEffect(() => {
    if (sessao === null) { navegar('/entrar'); return; }
    if (!sessao) return;
    const carregar = () => void minhasConversas().then(setLista);
    carregar();
    return acompanharMensagens(carregar);
  }, [sessao]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <main className="tela dm" data-tela="mensagens">
      <div className="dm-corpo">
        <Voltar para="/pessoa/eu" rotulo="Início" />
        <h1>Mensagens</h1>
        {lista === null ? <div className="dm-lista carregando" aria-busy="true" /> : lista.length ? (
          <ul className="dm-lista">
            {lista.map((c) => (
              <li key={c.conversa_id}>
                <button type="button" className="r-btn" onClick={() => navegar(`/mensagens/${c.outro}`)}>
                  <Avatar userId={c.outro} nome={c.nome} tamanho={48} />
                  <span className="t">
                    <b>{c.nome}</b>
                    <small className={c.nao_lidas ? 'nova' : ''}>{c.ultima_minha ? 'Você: ' : ''}{c.ultima_texto}</small>
                  </span>
                  <span className="lado">
                    <time dateTime={c.ultima_em}>{quando(c.ultima_em)}</time>
                    {c.nao_lidas ? <span className="dm-qtd" aria-label={`${c.nao_lidas} não lidas`}>{c.nao_lidas > 9 ? '9+' : c.nao_lidas}</span> : null}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="dm-vazio">
            <b>Nenhuma conversa ainda</b>
            <span>Abra o perfil de um amigo e toque em Mensagem.</span>
            <button type="button" className="r-btn dm-vazio-ir" onClick={() => navegar('/perfil/amigos')}>Ver meus amigos</button>
          </div>
        )}
      </div>
    </main>
  );
}

export function ConversaDireta() {
  const { outro = '' } = useParams();
  const navegar = useNavigate();
  const sessao = useSessao();
  const [meuId, setMeuId] = useState<string | null>(null);
  const [nome, setNome] = useState('');
  const [conversa, setConversa] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<MensagemDireta[] | null>(null);
  const [pode, setPode] = useState<boolean | null>(null);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [apagar, setApagar] = useState<string | null>(null);
  const fim = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  // 29/12 (fundadora: "toda parte é uma experiência"): a conversa começa como um cartão-postal da última cidade dela.
  const [ultima, setUltima] = useState<{ cidade: string; foto: string | null } | null>(null);
  const [voou, setVoou] = useState(false);

  useEffect(() => { if (sessao === null) navegar('/entrar'); }, [sessao]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!sessao || !outro) return;
    void eu().then(setMeuId);
    void perfilPublico(outro).then((p) => setNome(p?.display_name ?? 'Viajante'));
    void podeMandarMensagem(outro).then(setPode);
    void conversaCom(outro).then((c) => { setConversa(c); if (!c) setMsgs([]); });
    void viagensDoPerfil(outro).then(async (vs) => {
      const hoje = hojeLocal();
      const v = vs.filter((x) => x.data_ida <= hoje).sort((a, b) => b.data_ida.localeCompare(a.data_ida))[0];
      if (!v) return;
      const f = await fotoDoDestino(v.destino_id ?? null).catch(() => null);
      setUltima({ cidade: v.destino.split(',')[0]!.trim(), foto: f?.url ?? null });
    }).catch(() => undefined);
  }, [sessao, outro]);
  useEffect(() => {
    if (!conversa) return;
    const carregar = () => void mensagensDaConversa(conversa).then((m) => { setMsgs(m); void marcarLidas(conversa); });
    carregar();
    return acompanharMensagens(carregar, conversa);
  }, [conversa]);
  useEffect(() => { fim.current?.scrollIntoView({ block: 'end' }); }, [msgs?.length]);

  const enviar = async () => {
    const t = texto.trim();
    if (!t || enviando) return;
    setEnviando(true); setAviso(null);
    const r = await enviarMensagem(outro, t);
    setEnviando(false);
    if (r.ok) {
      setTexto(''); setVoou(true); setTimeout(() => setVoou(false), 650);
      if (!conversa) { const c = await conversaCom(outro); setConversa(c); }
      else setMsgs((m) => [...(m ?? []), { id: r.id, conversa_id: conversa, autor: meuId ?? '', texto: t, criada_em: new Date().toISOString(), lida_em: null }]);
    } else setAviso(r.motivo === 'nao_pode' ? 'Não dá para mandar mensagem para esta pessoa.' : r.motivo === 'devagar' ? 'Muitas mensagens seguidas. Espere um pouco.' : 'Não foi. Tente de novo.');
  };
  const tirar = async (id: string) => {
    if (await apagarMensagem(id)) setMsgs((m) => (m ?? []).filter((x) => x.id !== id));
    setApagar(null);
  };
  const primeiro = nome.split(' ')[0] || 'esta pessoa';

  return (
    <main className="tela dm dm-conversa" data-tela="mensagem">
      <header className="dm-topo">
        <button type="button" className="r-btn dm-voltar" onClick={() => (window.history.length > 1 ? navegar(-1) : navegar('/mensagens'))} aria-label="Voltar">
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <button type="button" className="r-btn dm-quem" onClick={() => navegar(`/pessoa/${outro}`)}>
          <span className="dm-quem-selo">{nome ? <Avatar userId={outro} nome={nome} tamanho={38} /> : null}</span>
          <span className="dm-quem-t"><b>{nome}</b>{ultima ? <small>Esteve em {ultima.cidade}</small> : <small>Ver perfil</small>}</span>
        </button>
      </header>
      <div className="dm-fio" aria-live="polite">
        {msgs === null ? <p className="dm-carregando" aria-busy="true">Carregando…</p> : msgs.length ? msgs.map((m, i) => {
          const minha = m.autor === meuId;
          const dia = new Date(m.criada_em).toDateString();
          const novoDia = i === 0 || new Date(msgs[i - 1]!.criada_em).toDateString() !== dia;
          return (
            <div key={m.id}>
              {novoDia ? <p className="dm-dia">{new Date(m.criada_em).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}</p> : null}
              <div className={`dm-bolha ${minha ? 'minha' : 'dela'}`}>
                <button type="button" className="r-btn raio-proprio" onClick={() => minha && setApagar(apagar === m.id ? null : m.id)} aria-label={minha ? 'Sua mensagem. Toque para apagar' : `Mensagem de ${primeiro}`} tabIndex={minha ? 0 : -1}>
                  <span className="txt">{m.texto}</span>
                  <time dateTime={m.criada_em}>{new Date(m.criada_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</time>
                </button>
                {apagar === m.id ? <button type="button" className="r-btn dm-apagar" onClick={() => void tirar(m.id)}>Apagar</button> : null}
              </div>
            </div>
          );
        }) : (
          <div className="dm-comeco">
            <div className="dm-postal">
              <div className="dm-postal-foto" style={ultima?.foto ? { backgroundImage: `url("${ultima.foto}")` } : undefined}>
                <span className="dm-postal-carimbo" aria-hidden="true"><i>voalar</i><b>{new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')}</b></span>
                <span className="dm-postal-cidade">{ultima ? `Saudações de ${ultima.cidade}` : 'Boa viagem'}</span>
              </div>
              <div className="dm-postal-verso">
                <span className="dm-postal-selo">{nome ? <Avatar userId={outro} nome={nome} tamanho={44} /> : null}</span>
                <span className="dm-postal-para">Para <b>{primeiro}</b></span>
                <span className="dm-postal-linha" /><span className="dm-postal-linha" />
              </div>
            </div>
            {pode !== false ? (
              <div className="dm-ideias" role="group" aria-label="Ideias para começar">
                {[ultima ? `Como foi em ${ultima.cidade}?` : 'Oi! Para onde vai a próxima viagem?', 'Me indica um lugar?', 'Bora viajar junto?'].map((t) => (
                  <button key={t} type="button" className="r-btn raio-proprio" onClick={() => { setTexto(t); campo.current?.focus(); }}>{t}</button>
                ))}
              </div>
            ) : null}
          </div>
        )}
        <div ref={fim} />
      </div>
      {pode === false ? (
        <p className="dm-fechado">{primeiro} recebe mensagens só de amigos.</p>
      ) : (
        <form className="dm-escrever" onSubmit={(e) => { e.preventDefault(); void enviar(); }}>
          {aviso ? <p role="alert">{aviso}</p> : null}
          <div>
            <textarea ref={campo} value={texto} maxLength={MAX_MENSAGEM} rows={1} placeholder={`Escreva para ${primeiro}`} aria-label="Escreva sua mensagem"
              onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void enviar(); } }} />
            <button type="submit" className={`r-btn dm-enviar raio-proprio${voou ? ' voou' : ''}`} disabled={!texto.trim() || enviando || pode === null} aria-label="Enviar">
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3L10 14M21 3l-7 18-4-7-7-4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /></svg>
            </button>
          </div>
        </form>
      )}
    </main>
  );
}
