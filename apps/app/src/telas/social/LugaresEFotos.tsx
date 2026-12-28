import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { fotosDaPessoa, type FotoDaPessoa } from '../../lib/fotosPessoa';
import { apagarComentarioFoto, comentarFoto, comentariosDaFoto, curtirFoto, MAX_COMENTARIO_FOTO, socialDasFotos, type ComentarioFoto, type SocialDaFoto } from '../../lib/fotoSocial';
import type { LugarAmado } from '../../lib/perfilVivido';
import { supabase } from '../../lib/supabase';
import { FotoLugar } from '../../ui/foto';

/**
 * 28/12 (fundadora): "lugares e fotos devem ser uma coisa só" e as fotos com mais evidência.
 * Cada cartão é um lugar com a foto de quem postou em destaque; foto sempre com o lugar dito.
 * Fotos antigas do álbum sem lugar aparecem com o nome da cidade da viagem.
 */
interface Item { chave: string; nome: string; placeId: string | null; tripId: string | null; nota: number | null; fotos: FotoDaPessoa[]; capa: string | null }

export function LugaresEFotos({ userId, eu, amados, primeiro, destinos }: { userId: string; eu: boolean; amados: LugarAmado[] | null; primeiro: string; destinos: string[] }) {
  const [fotos, setFotos] = useState<FotoDaPessoa[] | null>(null);
  const [nomes, setNomes] = useState<Map<string, string>>(new Map());
  const [vendo, setVendo] = useState<Item | null>(null);
  const [postar, setPostar] = useState(false);
  useEffect(() => { if (userId) void fotosDaPessoa(userId).then(setFotos).catch(() => setFotos([])); }, [userId]);
  // Fotos do álbum com lugar: o nome do lugar (a consulta traz o nome da cidade).
  useEffect(() => {
    const ids = [...new Set((fotos ?? []).filter((f) => f.origem === 'viagem' && f.place_id).map((f) => f.place_id as string))];
    if (!ids.length) return;
    void supabase.from('lugares').select('id, nome').in('id', ids.slice(0, 200)).then(({ data }) => setNomes(new Map(((data ?? []) as { id: string; nome: string }[]).map((l) => [l.id, l.nome]))));
  }, [fotos]);

  const itens = useMemo(() => {
    const m = new Map<string, Item>();
    for (const f of fotos ?? []) {
      const chave = f.place_id ? `l:${f.place_id}` : `v:${f.trip_id}`;
      const nome: string = f.place_id ? (f.origem === 'lugar' ? f.titulo : nomes.get(f.place_id)) ?? f.titulo ?? 'Lugar' : (f.titulo ?? 'Viagem').split(',')[0] ?? 'Viagem';
      const novo: Item = { chave, nome, placeId: f.place_id, tripId: f.place_id ? null : f.trip_id, nota: null, fotos: [], capa: null };
      const it = m.get(chave) ?? novo;
      it.fotos.push(f);
      if (!it.capa && f.tipo === 'foto') it.capa = f.url;
      m.set(chave, it);
    }
    for (const l of amados ?? []) {
      const it = m.get(`l:${l.id}`);
      if (it) { it.nota = l.nota; it.nome = l.nome; } else m.set(`l:${l.id}`, { chave: `l:${l.id}`, nome: l.nome, placeId: l.id, tripId: null, nota: l.nota, fotos: [], capa: l.foto });
    }
    // Com foto da pessoa primeiro (o que ela postou é o destaque), depois os lugares que amou.
    return [...m.values()].sort((a, b) => Number(b.fotos.length > 0) - Number(a.fotos.length > 0));
  }, [fotos, amados, nomes]);

  if (fotos === null || amados === null) return null;
  if (!itens.length && !eu) return null;
  const nFotos = fotos.length;
  return (
    <section aria-label="Lugares e fotos" className="perfil-bloco">
      <div className="perfil-secao-cab"><h2 className="perfil-h2">{eu ? 'Meus lugares' : `Lugares de ${primeiro}`}</h2>{nFotos ? <span className="qtd">{nFotos} {nFotos === 1 ? 'foto' : 'fotos'}</span> : null}</div>
      <ul className="lf-grade">
        {eu ? (
          <li>
            <button type="button" className="r-btn lf-postar" onClick={() => setPostar(true)}>
              <span aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" d="M12 5v14M5 12h14" /></svg></span>
              <b>Postar foto</b>
              <small>{nFotos ? 'De um lugar onde você foi' : 'Sua primeira foto aparece aqui'}</small>
            </button>
          </li>
        ) : null}
        {itens.map((it) => (
          <li key={it.chave}>
            <button type="button" className="r-btn lf-cartao" onClick={() => setVendo(it)} aria-label={`${it.nome}${it.fotos.length ? `, ${it.fotos.length} ${it.fotos.length === 1 ? 'foto' : 'fotos'}` : ''}${it.nota ? `, nota ${it.nota} de 5` : ''}`}>
              {it.capa ? <img src={it.capa} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /> : <span className="lf-sem"><FotoLugar id={it.nome} proporcao="4/5" credito={false} compacto /></span>}
              {it.fotos.length > 1 ? <span className="lf-qtd">{it.fotos.length}</span> : null}
              <span className="lf-rot">
                <b>{it.nome}</b>
                {it.nota ? <span className="lf-nota" aria-hidden="true">{Array.from({ length: 5 }, (_, i) => <i key={i} className={i < it.nota! ? 'cheia' : ''} />)}</span> : null}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {vendo ? <Ver item={vendo} aoFechar={() => setVendo(null)} /> : null}
      {postar ? <OndeFoi destinos={destinos} aoFechar={() => setPostar(false)} /> : null}
    </section>
  );
}

/** Fotos do lugar em tela cheia, uma embaixo da outra, cada uma com curtir e comentar. Sem foto da pessoa, abre o lugar. */
function Ver({ item, aoFechar }: { item: Item; aoFechar: () => void }) {
  const navegar = useNavigate();
  const [social, setSocial] = useState<Map<string, SocialDaFoto>>(new Map());
  useEffect(() => { if (!item.fotos.length && item.placeId) { aoFechar(); navegar(`/lugar/${item.placeId}`); } }, [item]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void socialDasFotos(item.fotos.map((f) => f.id)).then(setSocial); }, [item]);
  if (!item.fotos.length) return null;
  return (
    <div role="dialog" aria-label={`Fotos em ${item.nome}`} className="lf-ver">
      <div className="lf-ver-topo">
        <b>{item.nome}</b>
        {item.placeId ? <button type="button" className="r-btn" onClick={() => navegar(`/lugar/${item.placeId}`)}>Ver o lugar</button>
          : item.tripId ? <button type="button" className="r-btn" onClick={() => navegar(`/viagem/${item.tripId}?aba=roteiro`)}>Ver a viagem</button> : null}
        <button type="button" className="r-btn lf-ver-fechar" onClick={aoFechar} aria-label="Fechar">
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <div className="lf-ver-lista">
        {item.fotos.map((f) => (
          <article key={f.id} className="lf-post">
            {f.tipo === 'video' ? <video src={f.url} controls playsInline /> : <img src={f.url} alt={item.nome} />}
            <Reacoes foto={f.id} social={social.get(f.id) ?? { curtidas: 0, euCurti: false, comentarios: 0 }}
              aoMudar={(x) => setSocial((m) => new Map(m).set(f.id, x))} />
          </article>
        ))}
      </div>
    </div>
  );
}

/** Curtir (coração), contar e comentar uma foto. */
function Reacoes({ foto, social, aoMudar }: { foto: string; social: SocialDaFoto; aoMudar: (s: SocialDaFoto) => void }) {
  const [abertos, setAbertos] = useState(false);
  const [lista, setLista] = useState<ComentarioFoto[] | null>(null);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const carregar = () => void comentariosDaFoto(foto).then(setLista);
  useEffect(() => { if (abertos && lista === null) carregar(); }, [abertos]); // eslint-disable-line react-hooks/exhaustive-deps
  const curtir = async () => {
    const novo = { ...social, euCurti: !social.euCurti, curtidas: social.curtidas + (social.euCurti ? -1 : 1) };
    aoMudar(novo);
    if (!(await curtirFoto(foto, novo.euCurti))) aoMudar(social);
  };
  const enviar = async () => {
    if (!texto.trim() || enviando) return;
    setEnviando(true);
    if (await comentarFoto(foto, texto)) { setTexto(''); aoMudar({ ...social, comentarios: social.comentarios + 1 }); carregar(); }
    setEnviando(false);
  };
  return (
    <div className="lf-reacoes">
      <div className="lf-reacoes-botoes">
        <button type="button" className={`r-btn lf-curtir ${social.euCurti ? 'sim' : ''}`} aria-pressed={social.euCurti} onClick={() => void curtir()} aria-label={social.euCurti ? 'Descurtir' : 'Curtir'}>
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path fill={social.euCurti ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>
          {social.curtidas ? <span>{social.curtidas}</span> : null}
        </button>
        <button type="button" className="r-btn lf-comentar" aria-expanded={abertos} onClick={() => setAbertos(!abertos)}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" d="M4 5h16v11H9l-5 4z" /></svg>
          <span>{social.comentarios ? `${social.comentarios} ${social.comentarios === 1 ? 'comentário' : 'comentários'}` : 'Comentar'}</span>
        </button>
      </div>
      {abertos ? (
        <div className="lf-comentarios">
          {lista === null ? <p className="lf-c-vazio" aria-busy="true">Carregando…</p> : lista.length ? (
            <ul>
              {lista.map((c) => (
                <li key={c.id}>
                  <b>{c.username ? `@${c.username}` : c.nome ?? 'Viajante'}</b> <span>{c.texto}</span>
                  {c.posso_apagar ? <button type="button" className="r-btn" onClick={() => void apagarComentarioFoto(c.id).then((ok) => { if (ok) { aoMudar({ ...social, comentarios: Math.max(0, social.comentarios - 1) }); carregar(); } })}>Apagar</button> : null}
                </li>
              ))}
            </ul>
          ) : <p className="lf-c-vazio">Seja a primeira pessoa a comentar.</p>}
          <form className="lf-c-novo" onSubmit={(e) => { e.preventDefault(); void enviar(); }}>
            <input className="r-input" value={texto} maxLength={MAX_COMENTARIO_FOTO} onChange={(e) => setTexto(e.target.value)} placeholder="Escreva um comentário" aria-label="Comentário" />
            <button type="submit" className="r-btn" disabled={!texto.trim() || enviando}>Enviar</button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

/** Antes de postar: onde foi? A foto vai sempre para um lugar (fundadora, 28/12). */
function OndeFoi({ destinos, aoFechar }: { destinos: string[]; aoFechar: () => void }) {
  const navegar = useNavigate();
  const [texto, setTexto] = useState('');
  const [achados, setAchados] = useState<{ id: string; nome: string; cidade: string | null }[]>([]);
  useEffect(() => {
    const t = texto.trim().replace(/[,()%]/g, '');
    if (t.length < 2) return setAchados([]);
    const pronto = window.setTimeout(() => {
      const q = (perto: boolean) => {
        let c = supabase.from('lugares').select('id, nome, destinos(nome)').ilike('nome', `%${t}%`).limit(8);
        if (perto) c = c.in('destino_id', destinos);
        return c;
      };
      void (async () => {
        let { data } = destinos.length ? await q(true) : { data: null };
        if (!data?.length) ({ data } = await q(false));
        setAchados(((data ?? []) as unknown as { id: string; nome: string; destinos: { nome: string } | null }[]).map((l) => ({ id: l.id, nome: l.nome, cidade: l.destinos?.nome ?? null })));
      })();
    }, 250);
    return () => window.clearTimeout(pronto);
  }, [texto, destinos]);
  return (
    <div role="dialog" aria-label="Onde foi a foto?" className="lf-onde" onClick={aoFechar}>
      <div className="lf-onde-caixa" onClick={(e) => e.stopPropagation()}>
        <div className="perfil-trocar-topo"><label htmlFor="lf-onde">Onde foi a foto?</label><button type="button" className="r-btn" onClick={aoFechar}>Cancelar</button></div>
        <input id="lf-onde" className="r-input" autoFocus placeholder="Nome do lugar" value={texto} onChange={(e) => setTexto(e.target.value)} autoComplete="off" />
        <ul>
          {achados.map((l) => (
            <li key={l.id}><button type="button" className="r-btn" onClick={() => navegar(`/lugar/${l.id}?postar=1`)}><b>{l.nome}</b>{l.cidade ? <small>{l.cidade}</small> : null}</button></li>
          ))}
        </ul>
        {texto.trim().length >= 2 && !achados.length ? <p className="lf-onde-nada">Não achou? <button type="button" className="r-btn" onClick={() => navegar('/cadastrar-lugar')}>Cadastre o lugar</button></p> : null}
      </div>
    </div>
  );
}
