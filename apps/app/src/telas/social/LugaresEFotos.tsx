import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { apagarMinhaFotoQualquer, fotosDaPessoa, type FotoDaPessoa } from '../../lib/fotosPessoa';
import { apagarComentarioFoto, comentarFoto, comentariosDaFoto, curtirFoto, MAX_COMENTARIO_FOTO, socialDasFotos, type ComentarioFoto, type SocialDaFoto } from '../../lib/fotoSocial';
import type { LugarAmado } from '../../lib/perfilVivido';
import { NOME_OBJETIVO, type Objetivo } from '../../lib/avaliacoes';
import { supabase } from '../../lib/supabase';
import { FotoLugar } from '../../ui/foto';

/**
 * 28/12 (fundadora): "lugares e fotos devem ser uma coisa só" e as fotos com mais evidência.
 * Cada cartão é um lugar com a foto de quem postou em destaque; foto sempre com o lugar dito.
 * Fotos antigas do álbum sem lugar aparecem com o nome da cidade da viagem.
 */
interface Item { chave: string; nome: string; placeId: string | null; tripId: string | null; nota: number | null; selo?: string | null; fotos: FotoDaPessoa[]; capa: string | null }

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
      const selo = l.objetivo ? NOME_OBJETIVO[l.objetivo as Objetivo] ?? null : l.categoria ? NOME_CATEGORIA[l.categoria] ?? null : null;
      if (it) { it.nota = l.nota; it.nome = l.nome; it.selo = selo; } else m.set(`l:${l.id}`, { chave: `l:${l.id}`, nome: l.nome, placeId: l.id, tripId: null, nota: l.nota, selo, fotos: [], capa: l.foto });
    }
    // Com foto da pessoa primeiro (o que ela postou é o destaque), depois os lugares que amou.
    return [...m.values()].sort((a, b) => Number(b.fotos.length > 0) - Number(a.fotos.length > 0));
  }, [fotos, amados, nomes]);

  if (fotos === null || amados === null) return null;
  if (!itens.length && !eu) return null;
  const nFotos = fotos.length;
  return (
    <section aria-label="Lugares e fotos" className="perfil-bloco">
      {/* 29/12 (fundadora): sem título; as fotos falam por si. */}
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
              {it.selo ? <span className="lf-selo">{it.selo}</span> : null}
              <span className="lf-rot">
                <b>{it.nome}</b>
                {it.nota ? <Estrelas nota={it.nota} /> : null}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {vendo ? <Ver item={vendo} eu={eu} aoFechar={() => setVendo(null)} aoApagar={(f) => {
        setFotos((l) => (l ?? []).filter((x) => x.id !== f.id));
        const resto = vendo.fotos.filter((x) => x.id !== f.id);
        setVendo(resto.length ? { ...vendo, fotos: resto, capa: resto.find((x) => x.tipo === 'foto')?.url ?? null } : null);
      }} /> : null}
      {postar ? <OndeFoi destinos={destinos} aoFechar={() => setPostar(false)} /> : null}
    </section>
  );
}

/** Fotos do lugar em tela cheia, uma embaixo da outra, cada uma com curtir e comentar. Sem foto da pessoa, abre o lugar. */
function Ver({ item, eu, aoFechar, aoApagar }: { item: Item; eu: boolean; aoFechar: () => void; aoApagar: (f: FotoDaPessoa) => void }) {
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const navegar = useNavigate();
  const [social, setSocial] = useState<Map<string, SocialDaFoto>>(new Map());
  const [abriu] = useState(item.fotos.length > 0);
  useEffect(() => { if (!abriu && item.placeId) { aoFechar(); navegar(`/lugar/${item.placeId}`); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const apagar = async (f: FotoDaPessoa) => {
    setErro(null);
    if (await apagarMinhaFotoQualquer(f)) { setConfirmar(null); aoApagar(f); } else setErro(f.id);
  };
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
              aoMudar={(x) => setSocial((m) => new Map(m).set(f.id, x))}
              lixeira={eu ? () => setConfirmar(f.id) : undefined} />
            {confirmar === f.id ? (
              <div className="lf-apagar" role="alertdialog" aria-label="Excluir foto">
                <span>Excluir esta foto?</span>
                <button type="button" className="r-btn" onClick={() => setConfirmar(null)}>Cancelar</button>
                <button type="button" className="r-btn lf-apagar-sim" onClick={() => void apagar(f)}>Excluir</button>
              </div>
            ) : null}
            {erro === f.id ? <p role="alert" className="lf-apagar-erro">Não deu para excluir. Tente de novo.</p> : null}
          </article>
        ))}
      </div>
    </div>
  );
}

/** Curtir (coração), contar e comentar uma foto. */
function Reacoes({ foto, social, aoMudar, lixeira }: { foto: string; social: SocialDaFoto; aoMudar: (s: SocialDaFoto) => void; lixeira?: () => void }) {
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
        {lixeira ? (
          <button type="button" className="r-btn lf-lixeira" onClick={lixeira} aria-label="Excluir foto">
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" /></svg>
          </button>
        ) : null}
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
  const [cidadeAchada, setCidadeAchada] = useState<{ id: string; nome: string } | null>(null);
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
        // 28/12: palavra por palavra; se uma palavra é uma cidade (ex.: "Olinda art"), procura o resto dentro dela.
        const palavras = t.split(/\s+/).filter((w) => w.length >= 2);
        const { data: cids } = await supabase.from('destinos').select('id, nome').in('nome', palavras.map((w) => w[0]!.toUpperCase() + w.slice(1).toLowerCase())).limit(3);
        const cidade = ((cids ?? []) as { id: string; nome: string }[])[0] ?? null;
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
        {texto.trim().length >= 2 ? <p className="lf-onde-nada">Não está na lista? <button type="button" className="r-btn" onClick={() => {
          const nomeLugar = cidadeAchada ? texto.replace(new RegExp(`\\b${cidadeAchada.nome}\\b`, 'i'), '').trim() : texto.trim();
          const q = new URLSearchParams({ nome: nomeLugar || texto.trim(), postar: '1', ...(cidadeAchada ? { d: cidadeAchada.id } : destinos.length === 1 ? { d: destinos[0]! } : {}) });
          navegar(`/cadastrar-lugar?${q}`);
        }}>Cadastre o lugar</button></p> : null}
      </div>
    </div>
  );
}

/** Estrelas da nota que a pessoa deu (desenhadas, sem emoji). */
function Estrelas({ nota }: { nota: number }) {
  return (
    <span className="lf-estrelas" role="img" aria-label={`Nota ${nota} de 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <svg key={i} width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><path fill={i < nota ? '#F2B544' : 'rgba(255,255,255,.4)'} d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z" /></svg>
      ))}
      <b>{nota.toFixed(1).replace('.', ',')}</b>
    </span>
  );
}

const NOME_CATEGORIA: Record<string, string> = { restaurantes: 'Restaurante', bares: 'Bar', cafes: 'Café', passeios: 'Passeio', museus: 'Museu', praias: 'Praia', natureza: 'Natureza', trabalho: 'Trabalho', compras: 'Compras', 'vida-noturna': 'Noite', hospedagem: 'Hospedagem', mercados: 'Mercado', cultura: 'Cultura' };
