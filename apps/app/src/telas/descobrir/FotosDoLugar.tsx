import '../../styles/perfil.css';
import { supabase } from '../../lib/supabase';
import { CampoDinheiro, centavosDoTexto } from '../../ui/CampoDinheiro';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useSessao } from '../../conta/servico';
import { linkSeguro } from '../../lib/seguro';
import { fotoIlustrativa, ILUSTRATIVAS_LIGADAS } from '../../lib/ilustrativa';
import { basePorId } from '../../lib/lugares';
import { FotoLugar } from '../../ui/foto';
import { denunciar } from '../../lib/avaliacoes';
import { apagarMinhaFoto, enviarFoto, fotoGoogle, fotosAprovadas, minhasFotos, type FotoEnviada, type FotoGoogle } from '../../lib/fotosEnviadas';

/** Capa da página do lugar quando não há foto livre: 1º foto aprovada de quem foi, 2º Google (se ligado), 3º ilustrativa. */
export function CapaAlternativa({ placeId, nome }: { placeId: string; nome: string }) {
  const [enviada, setEnviada] = useState<FotoEnviada | null | undefined>(undefined);
  const [g, setG] = useState<FotoGoogle | null | undefined>(undefined);
  useEffect(() => {
    void fotosAprovadas([placeId]).then((m) => {
      const f = m.get(placeId)?.find((x) => x.tipo !== 'video') ?? null;
      setEnviada(f);
      if (!f) void fotoGoogle(placeId).then((x) => setG(x ?? null)).catch(() => setG(null));
    });
  }, [placeId]);
  if (enviada) {
    return (
      <figure style={{ margin: 0 }}>
        <img src={enviada.url} alt={`Foto de ${nome}`} style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', display: 'block' }} />
        <figcaption style={{ fontSize: '12px', color: 'var(--texto-sec)', padding: '2px 20px 0', textAlign: 'right' }}>Foto: {enviada.usuario ? `@${enviada.usuario}` : 'quem foi'}, enviada por quem foi</figcaption>
      </figure>
    );
  }
  if (g?.url) {
    return (
      <figure style={{ margin: 0 }}>
        <img src={g.url} alt={`Foto de ${nome}`} referrerPolicy="no-referrer" style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', display: 'block' }} />
        <figcaption style={{ fontSize: '12px', color: 'var(--texto-sec)', padding: '2px 20px 0', textAlign: 'right' }}>
          Foto: {g.autores.length ? g.autores.map((a, i) => <span key={a.nome}>{i ? ', ' : ''}{linkSeguro(a.link) ? <a href={linkSeguro(a.link)!} target="_blank" rel="noreferrer" style={{ color: 'var(--texto-sec)' }}>{a.nome}</a> : a.nome}</span>) : 'autor no Google'} · Google
        </figcaption>
      </figure>
    );
  }
  // 3º restaurante, café ou bar: foto ilustrativa do tipo de comida, marcada (D-093).
  const base = enviada === null && g === null ? basePorId(placeId) : null;
  if (base && ILUSTRATIVAS_LIGADAS && fotoIlustrativa(base)) return <FotoLugar id={placeId} proporcao="4 / 3" />;
  return null;
}

/** "Fotos de quem foi": galeria aprovada + enviar (lugar ou prato), com declarações; denúncia leva à moderação. */
export function FotosDeQuemFoi({ placeId, nome, comida }: { placeId: string; nome: string; comida: boolean }) {
  const sessao = useSessao();
  const navegar = useNavigate();
  const [fotos, setFotos] = useState<FotoEnviada[]>([]);
  const [minhas, setMinhas] = useState<{ id: string; status: string; caminho: string }[]>([]);
  // 28/12: vindo de "Postar foto" no perfil (?postar=1), o envio já abre aqui.
  const [aberto, setAberto] = useState(() => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('postar') === '1');
  const caixaEnvio = useRef<HTMLDivElement>(null);
  useEffect(() => { if (aberto) window.setTimeout(() => caixaEnvio.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 400); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [previas, setPrevias] = useState<string[]>([]);
  const [progresso, setProgresso] = useState<string | null>(null);
  const [gasto, setGasto] = useState('');
  const tipo: 'lugar' | 'prato' = comida ? 'prato' : 'lugar';
  const [legenda, setLegenda] = useState('');
  const [declaro, setDeclaro] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [denunciadas, setDenunciadas] = useState<string[]>([]);
  const campo = useRef<HTMLInputElement>(null);
  const carregar = () => {
    void fotosAprovadas([placeId]).then((m) => setFotos(m.get(placeId) ?? []));
    void minhasFotos(placeId).then(setMinhas);
  };
  useEffect(carregar, [placeId, sessao]); // eslint-disable-line react-hooks/exhaustive-deps
  // Convite vindo da avaliação (D-069): abre o envio e já pede a foto.
  useEffect(() => {
    const abrir = () => { setAberto(true); setMsg(null); setTimeout(() => { document.getElementById('mandar-foto')?.scrollIntoView({ block: 'center' }); campo.current?.click(); }, 150); };
    window.addEventListener('bovair:mandar-foto', abrir);
    return () => window.removeEventListener('bovair:mandar-foto', abrir);
  }, []);
  useEffect(() => { const u = arquivos.map((a) => URL.createObjectURL(a)); setPrevias(u); return () => u.forEach((x) => URL.revokeObjectURL(x)); }, [arquivos]);

  const enviar = async () => {
    if (!arquivos.length || !declaro) return;
    setEnviando(true);
    let ok = 0; let erro: string | null = null;
    for (let i = 0; i < arquivos.length; i++) {
      setProgresso(`Enviando ${i + 1} de ${arquivos.length}…`);
      const r = await enviarFoto(placeId, arquivos[i]!, tipo, legenda);
      if (r.ok) ok++; else { erro = r.mensagem; break; }
    }
    const centavos = centavosDoTexto(gasto);
    if (ok && comida && centavos != null && centavos > 0) await supabase.rpc('registrar_gasto', { p_lugar: placeId, p_centavos: centavos, p_moeda: 'BRL' });
    setEnviando(false); setProgresso(null); setGasto('');
    if (ok) { setMsg(`Foto publicada. Obrigado!${ok > 1 ? ` (${ok})` : ''}${erro ? ` ${erro}` : ''}`); setArquivos([]); setLegenda(''); setDeclaro(false); setAberto(false); carregar(); }
    else if (erro) setMsg(erro);
  };
  // Abriu a avaliação: entrega as fotos escolhidas a ela e fecha esta caixa (uma pergunta só).
  const [avaliando, setAvaliando] = useState(false);
  const atuais = useRef<File[]>([]);
  atuais.current = arquivos;
  useEffect(() => {
    const ao = (e: Event) => {
      const receber = (e as CustomEvent<(fs: File[]) => void>).detail;
      if (atuais.current.length) receber(atuais.current);
      setArquivos([]); setAberto(false); setAvaliando(true);
    };
    const fechou = () => setAvaliando(false);
    window.addEventListener('avaliacao-aberta', ao);
    window.addEventListener('avaliacao-fechada', fechou);
    return () => { window.removeEventListener('avaliacao-aberta', ao); window.removeEventListener('avaliacao-fechada', fechou); };
  }, []);
  const pendentes = minhas.filter((m) => m.status === 'pendente').length;
  const recusadas = minhas.filter((m) => m.status === 'recusada');

  if (avaliando) return null;
  return (
    <section aria-label="Fotos de quem foi" style={{ marginTop: '20px' }}>
      <h2 style={{ margin: 0, font: "600 18px 'Lexend Exa'", letterSpacing: '-0.02em' }}>Fotos de quem foi</h2>
      {fotos.length ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px', marginTop: '8px' }}>
          {fotos.filter((f) => !denunciadas.includes(f.id)).slice(0, 12).map((f) => (
            <figure key={f.id} style={{ margin: 0, position: 'relative' }}>
              {f.tipo === 'video'
                ? <video src={f.url} controls playsInline preload="metadata" aria-label={f.legenda ?? `Vídeo em ${nome}`} style={{ width: '100%', aspectRatio: '1 / 1', objectFit: 'cover', display: 'block', background: '#000' }} />
                : <img src={f.url} alt={f.legenda ?? `${f.tipo === 'prato' ? 'Prato' : 'Foto'} em ${nome}`} loading="lazy" style={{ width: '100%', aspectRatio: '1 / 1', objectFit: 'cover', display: 'block' }} />}
              <figcaption style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '10px 4px 2px', background: 'linear-gradient(transparent, rgba(0,0,0,.6))', color: '#fff', fontSize: '10px', lineHeight: '13px' }}>{f.tipo === 'prato' ? 'Prato · ' : ''}{f.usuario ? `@${f.usuario}` : ''}</figcaption>
              {sessao && !minhas.some((m) => m.id === f.id) ? (
                <button type="button" className="r-btn" aria-label="Denunciar foto"
                  onClick={() => { if (window.confirm('Denunciar esta foto? A moderação vai olhar.')) void denunciar('foto', f.id, 'página do lugar').then((ok) => ok && setDenunciadas((d) => [...d, f.id])); }}
                  style={{ position: 'absolute', top: '2px', right: '2px', minHeight: '28px', padding: '0 6px', borderRadius: '6px', background: 'rgba(0,0,0,.55)', color: '#fff', fontSize: '10px', fontWeight: 600 }}>Denunciar</button>
              ) : null}
            </figure>
          ))}
        </div>
      ) : <p style={{ fontSize: '14px', lineHeight: '20px', color: 'var(--texto-sec)', margin: '4px 0 0' }}>{comida ? 'Mostre o que você comeu.' : 'Mande a primeira foto daqui.'}</p>}

      {pendentes ? <p role="status" style={{ fontSize: '13px', color: 'var(--texto-sec)', margin: '6px 0 0' }}>{pendentes === 1 ? '1 foto sua está em análise.' : `${pendentes} fotos suas estão em análise.`}</p> : null}
      {recusadas.length ? <p style={{ fontSize: '13px', color: 'var(--texto-sec)', margin: '4px 0 0' }}>{recusadas.length === 1 ? '1 foto sua não foi aprovada.' : `${recusadas.length} fotos suas não foram aprovadas.`} <button type="button" className="r-btn" onClick={() => void Promise.all(recusadas.map((r) => apagarMinhaFoto(r.id, r.caminho))).then(carregar)} style={{ color: 'var(--azul)', fontWeight: 600 }}>Apagar</button></p> : null}
      {msg ? <p role="status" style={{ fontSize: '14px', fontWeight: 600, color: msg.startsWith('Foto publicada') ? 'var(--verde)' : 'var(--vermelho)', margin: '6px 0 0' }}>{msg}</p> : null}

      {!aberto ? (
        <button type="button" className="r-btn" onClick={() => (sessao ? (setAberto(true), setMsg(null)) : navegar('/entrar'))}
          style={{ width: '100%', height: '48px', marginTop: '10px', border: '2px solid var(--texto)', font: "600 15px 'Open Sans'" }}>
          {sessao ? 'Mandar foto ou vídeo' : 'Entre para mandar fotos'}
        </button>
      ) : (
        <div id="mandar-foto" ref={caixaEnvio} className="mf">
          <input ref={campo} type="file" accept="image/*,video/mp4,video/quicktime,video/webm" multiple onChange={(e) => { const novos = [...(e.target.files ?? [])]; setArquivos((v) => [...v, ...novos].slice(0, 10)); e.target.value = ''; }} style={{ display: 'none' }} aria-label="Escolher foto" />
          {/* 28/12 (fundadora: "mal formatada e muito texto"): uma caixa de foto, duas pílulas, um campo. */}
          {/* 28/12 (fundadora): várias fotos e vídeos de uma vez (até 10). */}
          {arquivos.length ? (
            <div className="mf-grade">
              {arquivos.map((a, i) => (
                <div key={`${a.name}-${i}`} className="mf-mini">
                  {a.type.startsWith('video/') ? <video src={previas[i]} muted playsInline /> : <img src={previas[i]} alt="" />}
                  <button type="button" className="r-btn" aria-label="Tirar esta" onClick={() => setArquivos((v) => v.filter((_, j) => j !== i))}><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg></button>
                </div>
              ))}
              {arquivos.length < 10 ? <button type="button" className="r-btn mf-mais" onClick={() => campo.current?.click()} aria-label="Pôr mais fotos"><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg></button> : null}
            </div>
          ) : (
            <button type="button" className="r-btn mf-foto" onClick={() => campo.current?.click()} aria-label="Escolher fotos ou vídeos">
              <span><svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>Fotos ou vídeos</span>
            </button>
          )}
          <input className="r-input mf-legenda" maxLength={140} value={legenda} onChange={(e) => setLegenda(e.target.value)} placeholder="Legenda (opcional)" aria-label="Legenda" />
          {/* 28/12 (fundadora): em restaurante, bar e café, quanto gastou por pessoa. */}
          {comida ? <label htmlFor="mf-gasto" style={{ display: 'block', margin: '12px 0 4px', font: "600 14px 'Open Sans'" }}>Gastou por pessoa <span style={{ fontWeight: 400, color: 'var(--texto-sec)' }}>(opcional)</span></label> : null}
          {comida ? <CampoDinheiro id="mf-gasto" valor={gasto} aoMudar={setGasto} rotulo="Quanto gastou por pessoa" /> : null}
          <label className="mf-declaro">
            <input type="checkbox" checked={declaro} onChange={(e) => setDeclaro(e.target.checked)} />
            <span>É minha e não mostra rostos de outros. <a href="#/termos">Regras</a></span>
          </label>
          <div className="mf-acoes">
            <button type="button" className="r-btn mf-cancelar" onClick={() => (setAberto(false), setArquivos([]))}>Cancelar</button>
            <button type="button" className="r-btn mf-publicar" disabled={!arquivos.length || !declaro || enviando} onClick={() => void enviar()}>{progresso ?? (arquivos.length > 1 ? `Publicar ${arquivos.length}` : 'Publicar')}</button>
          </div>
        </div>
      )}
    </section>
  );
}
