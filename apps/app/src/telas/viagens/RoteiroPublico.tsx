import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { useSessao } from '../../conta/servico';
import { CATEGORIAS_LUGAR, type CategoriaLugar } from '../../lib/lugares';
import { guardarDepoisDaConta } from '../../lib/rascunhoViagem';
import { dadosStory, linkDoRoteiro, roteiroSalvo, salvarRoteiro, tirarRoteiro, verRoteiro, type ParadaPublica, type RoteiroPublico as Info } from '../../lib/roteiroPublico';
import { nomeLugar } from '../../lib/nomeLugar';
import { FotosQuePassam } from '../../ui/FotosQuePassam';
import { Abas } from '../../ui/abas';
import { Voltar } from '../../ui/pecas';
import { IconeCompartilhar, JanelaStory } from '../../ui/embarque';
import { enderecosDaFoto } from '../../lib/storyViagem';

/**
 * Roteiro por link (D-145): o que um influenciador posta. Abre sem conta e mostra o roteiro com fotos;
 * a conta só é pedida para salvar ou usar nas próprias datas. Sem datas, grupo ou gastos de quem fez.
 */
export function RoteiroPublico() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const navegar = useNavigate();
  const sessao = useSessao();
  const [dados, setDados] = useState<{ r: Info; paradas: ParadaPublica[] } | null | undefined>(undefined);
  const [salvo, setSalvo] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [story, setStory] = useState(false);

  useEffect(() => { void verRoteiro(id).then(setDados); }, [id]);
  useEffect(() => { if (sessao) void roteiroSalvo(id).then(setSalvo); }, [sessao, id]);
  // Voltou da conta nova com "salvar": salva na hora.
  useEffect(() => {
    if (sessao && dados && params.get('salvar') === '1' && !salvo) void salvarRoteiro(id).then((ok) => { if (ok) { setSalvo(true); setAviso('Roteiro salvo em Viagens.'); } });
  }, [sessao, dados]); // eslint-disable-line react-hooks/exhaustive-deps

  if (dados === undefined || sessao === undefined) return <main className="tela" aria-busy="true" />;
  if (!dados) {
    return (
      <main className="tela" data-tela="roteiro-publico">
        <div style={{ padding: 'calc(28px + env(safe-area-inset-top)) 20px 0' }}>
          <h1 style={{ margin: 0 }}>Este roteiro não está aberto.</h1>
          <p style={{ color: 'var(--texto-sec)' }}>Quem fez pode ter fechado o link.</p>
          <button type="button" className="r-btn botao-largo" onClick={() => navegar(sessao ? '/inicio' : '/site')} style={{ width: '100%', minHeight: '52px', borderRadius: '12px', background: 'var(--azul)', color: '#fff', font: "600 16px 'Open Sans'" }}>Conhecer o bo vair</button>
        </div>
      </main>
    );
  }
  const { r, paradas } = dados;
  const dias = [...new Set(paradas.map((p) => p.dia))].sort((a, b) => a - b);
  const titulo = `${r.noites + 1} ${r.noites + 1 === 1 ? 'dia' : 'dias'} em ${r.destino}`;
  const usar = `/viagens/nova?${r.destino_id ? `d=${r.destino_id}&` : ''}roteiro=${id}&noites=${r.noites}`;
  const pedirConta = (rota: string) => { guardarDepoisDaConta(rota); navegar('/conta/criar'); };
  const salvar = () => {
    if (!sessao) return pedirConta(`/r/${id}?salvar=1`);
    void (salvo ? tirarRoteiro(id) : salvarRoteiro(id)).then((ok) => { if (ok) { setSalvo(!salvo); setAviso(salvo ? null : 'Roteiro salvo em Viagens.'); } });
  };

  return (
    <main className="tela roteiro-publico" data-tela="roteiro-publico" style={{ paddingBottom: sessao ? undefined : '120px' }}>
      <div className="viagem-capa" style={{ position: 'relative', height: 'calc(340px + env(safe-area-inset-top))', background: 'var(--marinho)', overflow: 'hidden' }}>
        <FotosQuePassam destinoId={r.destino_id} nome={r.destino} lugares={paradas.map((p) => p.place_id)} />
        <span aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 1, pointerEvents: 'none', background: 'linear-gradient(0deg, rgba(11,31,75,.92) 0%, rgba(11,31,75,.3) 55%, rgba(11,31,75,.2) 100%)' }} />
        <div style={{ position: 'absolute', left: '16px', top: 'calc(14px + env(safe-area-inset-top))', zIndex: 3 }}>
          {sessao ? <Voltar para="/inicio" sobreFoto /> : <span style={{ display: 'inline-block', padding: '8px 4px', color: '#fff', font: "700 20px 'Lexend Exa'" }}>bo vair</span>}
        </div>
        <button type="button" className="r-btn embarque-compartilhar" aria-label="Compartilhar este roteiro" onClick={() => setStory(true)} style={{ top: 'calc(16px + env(safe-area-inset-top))', right: '16px' }}>
          <IconeCompartilhar />
        </button>
        <div style={{ position: 'absolute', left: '20px', right: '20px', bottom: '18px', zIndex: 2, color: '#fff' }}>
          <div style={{ font: "600 14px 'Open Sans'", color: 'var(--amarelo)' }}>Roteiro de {r.usuario ? `@${r.usuario}` : r.autor}</div>
          <h1 className="titulo-capa" style={{ margin: '2px 0 0' }}>{titulo}</h1>
          <div style={{ marginTop: '4px', fontSize: '14px', opacity: 0.92 }}>{paradas.length} lugares{r.salvos ? ` · salvo por ${r.salvos} ${r.salvos === 1 ? 'pessoa' : 'pessoas'}` : ''}</div>
        </div>
      </div>

      <div style={{ padding: '8px 20px 0' }}>
        {r.dono ? <p style={{ margin: '10px 0 0', fontSize: '14px', color: 'var(--texto-sec)' }}>Este é o seu roteiro. Quem tem o link vê, sem datas.</p> : null}
        {!r.dono ? (
          <div className="roteiro-publico-acoes">
            <button type="button" className="r-btn roteiro-salvar" aria-pressed={salvo} onClick={salvar}>{salvo ? 'Salvo' : 'Salvar roteiro'}</button>
            <button type="button" className="r-btn roteiro-usar" onClick={() => (sessao ? navegar(usar) : pedirConta(usar))}>Usar nas minhas datas</button>
          </div>
        ) : null}
        {aviso ? <p role="status" style={{ margin: '8px 0 0', fontSize: '14px', color: 'var(--verde)' }}>{aviso}</p> : null}

        {dias.map((d) => (
          <section key={d} aria-label={`Dia ${d}`} style={{ marginTop: '22px' }}>
            <h2 style={{ margin: '0 0 8px' }}>Dia {d}</h2>
            <ol className="roteiro-publico-lista">
              {paradas.filter((p) => p.dia === d).map((p) => (
                <li key={`${p.dia}-${p.ordem}-${p.place_id}`}>
                  {/* Sem conta, a linha não abre nada (a ficha do lugar pede conta); com conta, abre a ficha. */}
                  <button type="button" className="r-btn" onClick={() => sessao && navegar(`/lugar/${p.place_id}`)} tabIndex={sessao ? 0 : -1} aria-disabled={!sessao}>
                    <FotoMini url={p.foto} propria={p.fotoPropria} />
                    <span>
                      <b>{nomeLugar(p.nome)}</b>
                      <small>{[p.hora ? p.hora.slice(0, 5).replace(':', 'h') : null, p.categoria && p.categoria in CATEGORIAS_LUGAR ? CATEGORIAS_LUGAR[p.categoria as CategoriaLugar].nome : null].filter(Boolean).join(' · ')}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        ))}
        <div style={{ height: '28px' }} />
      </div>
      {story ? <JanelaStory dados={dadosStory(id, r, paradas)} destinoId={r.destino_id} link={linkDoRoteiro(id)} aoFechar={() => setStory(false)} /> : null}
      {sessao ? <Abas ativa="viagem" /> : null}
    </main>
  );
}

/** Miniatura leve (500 px do Wikimedia); se um endereço falhar, tenta o próximo; sem nenhum, fica o fundo cinza. */
function FotoMini({ url, propria }: { url: string | null; propria: string | null }) {
  const lista = [...(propria ? [propria] : []), ...(url ? [...enderecosDaFoto(url).filter((u) => /\/500px-/.test(u)), url] : [])];
  const [i, setI] = useState(0);
  const atual = lista[i];
  return atual ? <img src={atual} alt="" loading="lazy" onError={() => setI((n) => n + 1)} /> : <span className="roteiro-publico-semfoto" aria-hidden="true" />;
}

