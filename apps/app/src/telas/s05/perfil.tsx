import { definirQuemMandaMensagem, meuQuemMandaMensagem, type QuemMandaMensagem } from '../../lib/mensagens';
import { Logo } from '../../ui/logo';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { escolherTema, escolhaTema, type EscolhaTema } from '../../lib/tema';
import { Check } from '../../ui/check';
import { Navigate, useNavigate } from 'react-router-dom';

import { carregarPerfil, emailValido, conferirSenhaAtual, enviarFoto, iniciais, pedirTrocaDeEmail, removerFoto, sair, salvarPerfil, useSessao, type Perfil } from '../../conta/servico';
import { useFluxoConta } from '../../conta/fluxo';
import { ANA, useDemo, useValorInicial } from '../../dev/demo';
import { ORIGEM_ANA, usePlano } from '../../state/plano';
import { paisPorCodigo } from '../../lib/moedas';
import { meuUsuario } from '../../lib/usuario';
import { compartilharPerfil, linkDoPerfil } from '../../lib/compartilharPerfil';
import { eu } from '../../lib/viagens';
import { definirPerfilPrivado, meuPerfilPrivado } from '../../lib/privacidadePerfil';
import { minhasAmizades, type Amizade } from '../../lib/social';
import { souModerador } from '../../lib/fotosEnviadas';
import { NOME_ESTILO } from '../../lib/planejador';
import { useViajante } from '../../state/viajante';
import { Abas } from '../../ui/abas';
import { Aviso, BotaoContorno, BotaoPrincipal, Campo, Rodape, Voltar } from '../../ui/pecas';
import { FotoDestino } from '../../ui/foto';
import { SugestoesCidade, useCampoCidade } from '../../ui/sugestoesCidade';
import { Nota, Titulo } from '../../ui/textos';

const PERFIL_ANA: Perfil = { display_name: ANA.nome, origin_city: ANA.cidade, origem: ORIGEM_ANA, email: ANA.email };

/** Perfil da conta: dados de exemplo no modo demonstração, do Supabase no app. */
function usePerfil(): Perfil | null | undefined {
  const demo = useDemo();
  const [perfil, setPerfil] = useState<Perfil | null | undefined>(demo ? PERFIL_ANA : undefined);
  useEffect(() => {
    if (demo) return;
    void carregarPerfil().then(setPerfil);
  }, [demo]);
  return perfil;
}

/** Quadrado amarelo com as iniciais (como no design) ou a foto da pessoa. */
function Avatar({ nome, foto, lado, fonte }: { nome: string; foto?: string | null; lado: string; fonte: string }) {
  return (
    <div className="avatar-perfil" style={{ width: lado, height: lado, flex: 'none', background: 'var(--amarelo)', color: 'var(--botao-principal-texto)', display: 'flex', alignItems: 'center', justifyContent: 'center', font: fonte, overflow: 'hidden' }} aria-hidden>
      {foto ? <img src={foto} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} /> : iniciais(nome)}
    </div>
  );
}

/** Tema (D-117): automático segue o aparelho; claro ou escuro fica fixo neste aparelho. */
function Aparencia() {
  const [tema, setTema] = useState<EscolhaTema>(escolhaTema());
  const opcoes: [EscolhaTema, string][] = [['auto', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro']];
  return (
    <div className="aparencia">
      <span id="aparencia-titulo">Aparência</span>
      <div role="radiogroup" aria-labelledby="aparencia-titulo">
        {opcoes.map(([v, nome]) => (
          <button key={v} type="button" role="radio" aria-checked={tema === v} className="r-btn" onClick={() => { escolherTema(v); setTema(v); }}>{nome}</button>
        ))}
      </div>
    </div>
  );
}

function Linha({ titulo, detalhe, onClick, minHeight = '42px', fixo = false }: { titulo: string; detalhe?: string; onClick?: () => void; minHeight?: string; fixo?: boolean }) {
  return (
    <button type="button" className="r-btn alvo-toque linha-lista" onClick={onClick} style={{ width: '100%', boxSizing: 'content-box', display: 'flex', alignItems: 'center', gap: '12px', minHeight, borderBottom: '1px solid var(--linha)' }}>
      <div style={{ flex: '1' }}>
        <div style={{ font: "600 16px 'Inter'" }}>{titulo}</div>
        {detalhe ? <div className={fixo ? 'linha-detalhe-fixo' : undefined} style={{ fontSize: '14px', lineHeight: '19px', color: 'var(--texto-sec)' }}>{detalhe}</div> : null}
      </div>
      <span className="linha-seta" style={{ color: 'var(--texto-sec)', font: "600 14px 'Inter'", textAlign: 'right' }} aria-hidden>
        ›
      </span>
    </button>
  );
}

function Cabecalho({ children }: { children?: ReactNode }) {
  const demo = useDemo();
  return (
    <>
      {/* No app, as configurações abrem a partir do perfil (feed): voltar leva a ele. */}
      <Voltar para={demo ? '/inicio' : '/pessoa/eu'} rotulo={demo ? undefined : 'Meu perfil'} />
      <div style={{ font: "600 15px 'Inter'", color: 'var(--azul)', marginTop: '2px' }}>Perfil</div>
      <Titulo marginTop="4px">{demo ? 'Seu perfil.' : 'Ajustes.'}</Titulo>
      {children}
    </>
  );
}

/** Exige sessão: sem conta, leva para entrar. */
function useExigirSessao(): 'carregando' | 'ok' | 'sem' {
  const demo = useDemo();
  const sessao = useSessao();
  if (demo) return 'ok';
  if (sessao === undefined) return 'carregando';
  return sessao ? 'ok' : 'sem';
}

/** Perfil de viajante, viagens e salvos da pessoa (dados do aparelho e do banco). */
function SecaoViajante() {
  const navegar = useNavigate();
  const { preferencias, salvos } = useViajante();
  const { paisResidencia, moedaReferencia, origem } = usePlano();
  const [usuario, setUsuario] = useState<string | null | undefined>(undefined);
  const [amizades, setAmizades] = useState<Amizade[] | null>(null);
  useEffect(() => void meuUsuario().then((m) => setUsuario(m?.username ?? null)), []);
  // A cidade de saída mora no perfil; se o aparelho ainda não tem, traz de lá.
  useEffect(() => { if (!origem) void carregarPerfil().then((pf) => pf?.origem && usePlano.getState().atualizar({ origem: pf.origem })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => void minhasAmizades().then(setAmizades), []);
  const demo = useDemo();
  const [moderadora, setModeradora] = useState(false);
  useEffect(() => void souModerador().then(setModeradora), []);
  const pedidos = amizades?.filter((a) => a.status === 'pendente' && !a.enviadaPorMim).length ?? 0;
  const nAmigos = amizades?.filter((a) => a.status === 'aceita').length ?? 0;
  const RITMO = { calm: 'tranquilo', balanced: 'equilibrado', intense: 'intenso' } as const;
  const [privado, setPrivado] = useState<boolean | null>(null);
  useEffect(() => void meuPerfilPrivado().then(setPrivado), []);
  const trocarPrivado = async () => {
    if (privado === null) return;
    const novo = !privado;
    setPrivado(novo);
    if (!(await definirPerfilPrivado(novo))) setPrivado(!novo);
  };
  const [quemMsg, setQuemMsg] = useState<QuemMandaMensagem | null>(null);
  useEffect(() => void meuQuemMandaMensagem().then(setQuemMsg), []);
  const trocarQuemMsg = async () => {
    if (quemMsg === null) return;
    const novo: QuemMandaMensagem = quemMsg === 'todos' ? 'amigos' : 'todos';
    setQuemMsg(novo);
    if (!(await definirQuemMandaMensagem(novo))) setQuemMsg(quemMsg);
  };
  // 28/12 (fundadora): compartilhar o próprio perfil por link (pelo @).
  const [copiado, setCopiado] = useState(false);
  const compartilhar = async () => {
    const id = await eu();
    if (!id) return;
    const nome = (await meuUsuario())?.nome ?? 'Meu perfil';
    if ((await compartilharPerfil(nome, linkDoPerfil(usuario ?? null, id))) === 'copiado') { setCopiado(true); setTimeout(() => setCopiado(false), 2500); }
  };
  // 28/12 (fundadora: "precisa de uma organização melhor"): grupos em cartões, sem repetição.
  return (
    <div className="ajustes">
      <h2>Seu perfil</h2>
      <div className="ajustes-grupo">
        <Linha minHeight="44px" titulo="Editar perfil" detalhe={usuario ? `Nome, foto e @${usuario}` : 'Nome, foto e @'} onClick={() => navegar('/perfil/nome')} />
        <Linha minHeight="44px" titulo="Compartilhar meu perfil" detalhe={copiado ? 'Link copiado.' : 'Mande o link para amigos'} onClick={() => void compartilhar()} />
        <button type="button" role="switch" aria-checked={Boolean(privado)} className="r-btn ajustes-chave" onClick={() => void trocarPrivado()} disabled={privado === null}>
          <span><b>Perfil privado</b><small>{privado ? 'Só amigos veem suas viagens e fotos.' : 'Qualquer pessoa com conta vê seu perfil.'}</small></span>
          <i aria-hidden="true" />
        </button>
        {/* 29/12 (fundadora): quem pode mandar mensagem direta. Desligado = só amigos. */}
        <button type="button" role="switch" aria-checked={quemMsg === 'todos'} className="r-btn ajustes-chave" onClick={() => void trocarQuemMsg()} disabled={quemMsg === null}>
          <span><b>Mensagens de qualquer pessoa</b><small>{quemMsg === 'todos' ? 'Qualquer pessoa com conta pode escrever.' : 'Só amigos podem escrever para você.'}</small></span>
          <i aria-hidden="true" />
        </button>
        <Linha minHeight="44px" titulo="Bio" detalhe="O que aparece no seu perfil" onClick={() => navegar('/pessoa/eu?bio=1')} />
        <Linha minHeight="44px" titulo={pedidos ? `Amigos · ${pedidos} ${pedidos === 1 ? 'pedido' : 'pedidos'}` : 'Amigos'}
          detalhe={amizades === null ? '…' : nAmigos ? `${nAmigos} ${nAmigos === 1 ? 'amigo' : 'amigos'}` : 'Encontre pelo nome ou @'} onClick={() => navegar('/perfil/amigos')} />
        <Linha minHeight="44px" titulo="Bloqueados" detalhe="Quem não vê nem fala com você" onClick={() => navegar('/perfil/bloqueados')} />
        {moderadora ? <Linha minHeight="44px" titulo="Moderação de fotos" detalhe="Aprovar fotos enviadas" fixo onClick={() => navegar('/perfil/moderar')} /> : null}
      </div>
      <h2>Suas viagens</h2>
      <div className="ajustes-grupo">
        <Linha minHeight="44px" titulo="Meu jeito de viajar" detalhe={preferencias ? `Ritmo ${RITMO[preferencias.ritmo as keyof typeof RITMO] ?? 'do seu jeito'}` : 'Responder em 1 minuto'} onClick={() => navegar('/perfil-viajante')} />
        <Linha minHeight="44px" titulo="Minhas viagens" detalhe="Roteiros, hospedagem e orçamento" fixo onClick={() => navegar('/viagens')} />
        <Linha minHeight="44px" titulo="Avaliações e fotos" detalhe="O que você postou" fixo onClick={() => navegar('/perfil/avaliacoes')} />
        <Linha minHeight="44px" titulo="Cidade de onde saio" detalhe={origem ? origem.nome : 'Para ver o preço da passagem'} onClick={() => navegar('/pessoa/eu')} />
        <Linha minHeight="44px" titulo="País e moeda" detalhe={`${paisPorCodigo(paisResidencia)?.nome ?? paisResidencia} · ${moedaReferencia}`} onClick={() => navegar('/perfil-moeda')} />
      </div>
      <h2>Guardados</h2>
      <div className="ajustes-grupo">
        <Linha minHeight="44px" titulo="Destinos que curti" detalhe="Cidades que quero conhecer" fixo onClick={() => navegar('/destinos')} />
        <Linha minHeight="44px" titulo="Lugares que quero ir" detalhe={salvos.length ? `${salvos.length} ${salvos.length === 1 ? 'lugar' : 'lugares'}` : 'Nenhum ainda'} onClick={() => navegar('/descobrir?ver=salvos')} />
        <Linha minHeight="44px" titulo="Trazer do Google Maps" detalhe="Cole links e guarde os lugares" fixo onClick={() => navegar('/importar-maps')} />
      </div>
      <h2>App</h2>
      <div className="ajustes-grupo">
        <Aparencia />
        <Linha minHeight="44px" titulo="Idiomas para viagem" detalhe="Frases prontas para o exterior" fixo onClick={() => navegar('/idiomas')} />
      </div>
    </div>
  );
}

/**
 * Perfil sem conta (26/12): quem é novo toca em Perfil procurando "Criar conta", não "Entrar".
 * Mantém a barra de baixo e mostra o que ganha com a conta.
 */
function PerfilSemConta() {
  const navegar = useNavigate();
  return (
    <main className="tela" data-tela="5.13-sem-conta">
      <div style={{ padding: '22px 20px 0' }}>
        <div style={{ position: 'relative', aspectRatio: '4 / 3', borderRadius: '12px', overflow: 'hidden', background: 'var(--cartao-2)' }}>
          <FotoDestino nome="Fernando de Noronha" credito={false} />
        </div>
        <h1 style={{ margin: '18px 0 0', font: "600 28px/33px 'Inter'", letterSpacing: '-0.02em' }}>Seu perfil de viajante.</h1>
        <p style={{ fontSize: '16px', lineHeight: '24px', margin: '6px 0 0', color: 'var(--texto-sec)' }}>Guarde viagens, fotos e lugares que quer ir.</p>
        <div style={{ marginTop: '20px' }}><BotaoPrincipal onClick={() => navegar('/conta/criar')}>Criar conta grátis</BotaoPrincipal></div>
        <div style={{ marginTop: '8px' }}><BotaoContorno onClick={() => navegar('/entrar')}>Já tenho conta · Entrar</BotaoContorno></div>
      </div>
    </main>
  );
}

/** 5.13 Meu perfil. */
export function Tela5_13() {
  const navegar = useNavigate();
  const demo = useDemo();
  const estado = useExigirSessao();
  const perfil = usePerfil();
  if (estado === 'sem') return <PerfilSemConta />;
  if (estado === 'carregando' || perfil === undefined) return <main className="tela" aria-busy="true" />;
  const p = perfil ?? { display_name: 'Viajante', origin_city: null, email: '' };
  const emBreve = (tela: string) => () => navegar(`/em-breve/${tela}`);
  return (
    <main className="tela" data-tela="5.13">
      <div style={{ padding: '22px 20px 0' }}>
        <Cabecalho />
        {demo ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginTop: '6px' }}>
            <Avatar nome={p.display_name} foto={p.foto} lado="60px" fonte="600 22px 'Inter'" />
            <div>
              <div style={{ font: "600 20px 'Inter'", letterSpacing: '-0.02em' }}>{p.display_name}</div>
              <div style={{ fontSize: '14px', color: 'var(--texto-sec)' }}>{p.email}</div>
            </div>
          </div>
        ) : (
          // No app: o topo abre o meu perfil como os outros veem (bio, fotos e viagens).
          <button type="button" className="r-btn" onClick={() => navegar('/pessoa/eu')} aria-label="Ver meu perfil"
            style={{ display: 'flex', alignItems: 'center', gap: '14px', marginTop: '6px', width: '100%', textAlign: 'left', padding: 0 }}>
            <Avatar nome={p.display_name} foto={p.foto} lado="60px" fonte="600 22px 'Inter'" />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', font: "600 20px 'Inter'", letterSpacing: '-0.02em' }}>{p.display_name}</span>
              <span style={{ display: 'block', fontSize: '14px', fontWeight: 600, color: 'var(--azul)' }}>Ver meu perfil ›</span>
            </span>
          </button>
        )}
        {/* Viagem e preferências da pessoa (no app; a comparação com o design mostra só a 5.13 original). */}
        {!demo ? <SecaoViajante /> : null}
        {!demo ? (
          <div className="ajustes">
            <h2>Conta</h2>
            <div className="ajustes-grupo">
              <Linha titulo="E-mail" onClick={() => navegar('/perfil/email')} />
              <Linha titulo="Senha" detalhe="Trocar" onClick={() => navegar('/perfil/senha')} />
              <Linha minHeight="44px" titulo="Privacidade e dados" detalhe="Baixar dados e excluir a conta" onClick={() => navegar('/perfil/privacidade')} />
              <Linha titulo="Ajuda e contato" onClick={() => navegar('/perfil/ajuda')} />
              <Linha minHeight="44px" titulo="Sobre o Voalar" detalhe="Termos e versão" onClick={() => navegar('/perfil/sobre')} />
            </div>
          </div>
        ) : null}
        {demo ? <div style={{ marginTop: '6px' }}>
          <Linha titulo="Nome e foto" onClick={() => navegar('/perfil/nome')} />
          {/* No app a cidade de saída fica na seção de cima (SecaoViajante); a comparação com o design mantém a linha aqui. */}
          {demo ? <Linha minHeight="44px" titulo="Cidade de onde saio" detalhe={p.origin_city ?? 'Escolher'} onClick={() => navegar('/perfil/nome')} /> : null}
          <Linha titulo="E-mail" onClick={() => navegar('/perfil/email')} />
          <Linha titulo="Senha" detalhe="Trocar" onClick={() => navegar('/perfil/senha')} />
          {/* Itens que ainda não existem (duas etapas, aparelhos, avisos) saem do app (D-028); a comparação com o design mantém a 5.13 original. */}
          {demo ? (
            <>
              <Linha titulo="Verificação em duas etapas" detalhe="Desligada" onClick={emBreve('5.20')} />
              <Linha titulo="Aparelhos conectados" onClick={emBreve('5.19')} />
              <Linha titulo="Idioma e avisos" onClick={emBreve('30.1')} />
            </>
          ) : null}
          <Linha minHeight="44px" titulo="Privacidade" detalhe={demo ? 'Dados, encontros e conta' : 'Baixar dados e excluir a conta'} onClick={demo ? emBreve('30.3') : () => navegar('/perfil/privacidade')} />
          <Linha titulo="Ajuda e contato" onClick={demo ? emBreve('29.1') : () => navegar('/perfil/ajuda')} />
          <Linha minHeight="44px" titulo="Sobre o Voalar" detalhe="Termos, privacidade e versão" onClick={demo ? emBreve('30.12') : () => navegar('/perfil/sobre')} />
        </div> : null}
        <button type="button" className="r-btn" onClick={() => navegar('/perfil/sair')} style={{ width: '100%', height: '48px', marginTop: '0px', font: "600 15px 'Inter'", color: 'var(--vermelho)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          Sair da conta
        </button>
      </div>
      <Abas ativa="passaporte" />
    </main>
  );
}

/** 5.14 Nome e foto. */
export function Tela5_14() {
  const navegar = useNavigate();
  const perfil = usePerfil();
  const [nome, setNome] = useState('');
  const campo = useCampoCidade('', null);
  const [erro, setErro] = useState(false);
  const [foto, setFoto] = useState<string | null>(null);
  const [fotoMsg, setFotoMsg] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const seletor = useRef<HTMLInputElement>(null);
  const [usuario, setUsuario] = useState<string | null>(null);
  useEffect(() => { void meuUsuario().then((m) => setUsuario(m?.username ?? null)); }, []);
  useEffect(() => {
    if (perfil) {
      setNome(perfil.display_name);
      campo.definir(perfil.origin_city ?? '', perfil.origem ?? null);
      setFoto(perfil.foto ?? null);
    }
  }, [perfil]);
  const escolherFoto = async (arquivo: File | undefined) => {
    if (!arquivo) return;
    setEnviando(true);
    setFotoMsg(null);
    const r = await enviarFoto(arquivo);
    if (r.ok) setFoto((await carregarPerfil())?.foto ?? null);
    else setFotoMsg(r.motivo === 'tipo' ? 'Escolha uma foto (JPG ou PNG).' : 'Não conseguimos enviar a foto. Confira a internet e tente de novo.');
    setEnviando(false);
  };
  const tirarFoto = async () => {
    setFotoMsg(null);
    if (await removerFoto()) setFoto(null);
    else setFotoMsg('Não conseguimos remover a foto agora. Tente de novo.');
  };
  const cidadeInvalida = campo.texto.trim().length > 0 && !campo.escolhida;
  const salvar = async () => {
    if (!nome.trim() || cidadeInvalida) return setErro(true);
    if (await salvarPerfil(nome, campo.escolhida)) navegar('/perfil', { replace: true });
    else setErro(true);
  };
  return (
    <main className="tela" data-tela="5.14">
      <form onSubmit={(e) => (e.preventDefault(), void salvar())}>
        {/* 28/12 (fundadora: "pode ficar mais profissional"): barra com título, foto no centro e um cartão só com os campos. */}
        <div className="ed-perfil">
          <div className="ed-barra"><Voltar /><h1 className="ed-titulo">Editar perfil</h1><span aria-hidden="true" /></div>
          <div className="ed-foto-centro">
            <button type="button" className="r-btn ed-foto-botao" disabled={enviando} onClick={() => seletor.current?.click()} aria-label={foto ? 'Trocar foto' : 'Pôr foto'}>
              <Avatar nome={nome || 'R'} foto={foto} lado="104px" fonte="600 34px 'Inter'" />
              <span className="ed-foto-camera" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
              </span>
            </button>
            <div className="ed-foto-links">
              <button type="button" className="r-btn ed-link" disabled={enviando} onClick={() => seletor.current?.click()}>{enviando ? 'Enviando…' : foto ? 'Trocar foto' : 'Pôr foto'}</button>
              {foto ? <><span aria-hidden="true">·</span><button type="button" className="r-btn ed-link ed-link-sec" disabled={enviando} onClick={() => void tirarFoto()}>Remover</button></> : null}
            </div>
          </div>
          <div className="ed-cartao">
            <label className="ed-linha" htmlFor="nome">
              <span>Nome</span>
              <input id="nome" className="ed-input" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} aria-invalid={erro && !nome.trim()} />
            </label>
            <button type="button" className="r-btn ed-linha ed-linha-botao" onClick={() => navegar('/perfil/usuario')} aria-label={usuario ? `Nome de usuário: @${usuario}. Trocar` : 'Escolher nome de usuário'}>
              <span>Nome de usuário</span>
              <b>{usuario ? `@${usuario}` : 'Escolher'}</b>
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="m9 6 6 6-6 6" /></svg>
            </button>
            <div className="ed-linha">
              <label htmlFor="cidade"><span>Cidade de onde saio</span></label>
              <input id="cidade" className="ed-input" value={campo.texto} onChange={(e) => campo.digitar(e.target.value)} onFocus={campo.focar} {...campo.atributos} aria-expanded={campo.sugestoes.length > 0} aria-invalid={erro && cidadeInvalida} />
              <SugestoesCidade campo={campo} />
            </div>
          </div>
          <p className="ed-ajuda">A cidade de saída define o preço das passagens.</p>
          {fotoMsg ? <Aviso>{fotoMsg}</Aviso> : null}
          {erro ? <Aviso>Não conseguimos salvar. Confira o nome e tente de novo.</Aviso> : null}
        </div>
        <Rodape padding="10px 20px 14px">
          {/*
           * Ajuste aprovado pela fundadora (16/11/2026, D-014): as ações da foto saíram do alto
           * da tela para perto do polegar. A foto fica em pasta privada (só a pessoa vê).
           */}
          <input ref={seletor} type="file" accept="image/*" className="visualmente-oculto" tabIndex={-1} aria-hidden onChange={(e) => void escolherFoto(e.target.files?.[0]).finally(() => (e.target.value = ''))} />
          <BotaoPrincipal type="submit">Salvar</BotaoPrincipal>
        </Rodape>
      </form>
    </main>
  );
}

/** 5.15 Trocar o e-mail — código vai para o e-mail novo (5.5). */
export function Tela5_15() {
  const navegar = useNavigate();
  const perfil = usePerfil();
  const setFluxo = useFluxoConta((s) => s.set);
  const [novo, setNovo] = useState('');
  const [senha, setSenha] = useState(useValorInicial('12345678', ''));
  const [erro, setErro] = useState<string | null>(null);
  const enviar = async () => {
    if (!emailValido(novo)) return setErro('Confira o e-mail novo.');
    if (!(await conferirSenhaAtual(senha))) return setErro('A senha não confere.');
    if (!(await pedirTrocaDeEmail(novo))) return setErro('Não conseguimos enviar o código agora. Tente de novo.');
    setFluxo({ email: novo, tipoCodigo: 'email_change', enviadoEm: Date.now(), erros: 0 });
    navegar('/conta/codigo');
  };
  return (
    <main className="tela" data-tela="5.15">
      <form onSubmit={(e) => (e.preventDefault(), void enviar())}>
        <div style={{ padding: '22px 20px 0' }}>
          <Voltar />
          <div style={{ font: "600 15px 'Inter'", color: 'var(--azul)', marginTop: '2px' }}>Meu perfil</div>
          <Titulo marginTop="6px">Trocar o e-mail.</Titulo>
          <div style={{ marginTop: '18px' }}>
            <Campo id="atual" rotulo="E-mail atual" valor={perfil?.email ?? ''} aoMudar={() => undefined} readOnly rotuloStyle={{ marginTop: 0 }} />
          </div>
          <div style={{ marginTop: '12px' }}>
            <Campo id="novo" rotulo="E-mail novo" type="email" inputMode="email" autoComplete="email" placeholder="nome@exemplo.com" valor={novo} aoMudar={setNovo} rotuloStyle={{ marginTop: 0 }} />
          </div>
          <div style={{ marginTop: '12px' }}>
            <Campo id="senha" rotulo="Sua senha" type="password" autoComplete="current-password" valor={senha} aoMudar={setSenha} rotuloStyle={{ marginTop: 0 }} />
          </div>
          {erro ? <Aviso>{erro}</Aviso> : null}
          <Nota marginTop="14px">Enviamos um código para o e-mail novo. Até você confirmar, o atual continua valendo.</Nota>
        </div>
        <Rodape padding="10px 20px 14px">
          <BotaoPrincipal type="submit">Enviar código</BotaoPrincipal>
        </Rodape>
      </form>
    </main>
  );
}

/** 5.17 Sair da conta? — diálogo sobre o perfil. */
export function Tela5_17() {
  const navegar = useNavigate();
  const [manterDocs, setManterDocs] = useState(true);
  const opcao = (marcado: boolean) =>
    marcado
      ? { height: '48px', padding: '0 14px', display: 'flex', alignItems: 'center', gap: '6px', font: "600 15px 'Inter'", boxSizing: 'border-box' as const, background: 'var(--fundo-escuro)', color: '#fff', width: '100%' }
      : { height: '48px', padding: '0 14px', display: 'flex', alignItems: 'center', gap: '6px', font: "500 15px 'Inter'", boxSizing: 'border-box' as const, border: '1px solid var(--linha)', width: '100%' };
  const confirmar = async () => {
    // A carteira de documentos (seção 17) ainda não existe: a escolha fica registrada para ela.
    localStorage.setItem('bovair.docs.manter', String(manterDocs));
    // Vai para "Até a próxima" antes de sair: assim a proteção de rotas não guarda esta tela para depois do login.
    navegar('/conta/saiu', { replace: true });
    await sair();
  };
  return (
    <main className="tela" data-tela="5.17">
      <div style={{ padding: '22px 20px 0', opacity: '.35' }} aria-hidden>
        <div style={{ width: '48px', height: '48px', display: 'flex', alignItems: 'center', fontSize: '24px', marginLeft: '-4px' }}>←</div>
        <div style={{ font: "600 15px 'Inter'", color: 'var(--azul)', marginTop: '2px' }}>Perfil</div>
        <div style={{ font: "600 28px/33px 'Inter'", letterSpacing: '-0.02em', marginTop: '4px' }}>Seu perfil.</div>
      </div>
      <div style={{ position: 'absolute', inset: '0', background: 'rgba(11,31,75,.55)' }} onClick={() => navegar(-1)} />
      <div role="dialog" aria-modal="true" aria-labelledby="sair-titulo" style={{ position: 'absolute', left: '20px', right: '20px', top: 'clamp(16px, calc(100% - 524px), 190px)', maxHeight: 'calc(100% - 32px)', overflowY: 'auto', background: 'var(--fundo)', padding: '20px', borderTop: '6px solid var(--faixa-design)' }}>
        <h2 id="sair-titulo" style={{ margin: 0, font: "600 22px/27px 'Inter'", letterSpacing: '-0.02em' }}>
          Sair do Voalar?
        </h2>
        <p style={{ fontSize: '15px', lineHeight: '22px', color: 'var(--texto-sec)', margin: '8px 0 0' }}>Seu plano e seu cofrinho ficam guardados na conta. É só entrar de novo.</p>
        <div style={{ marginTop: '12px', font: "600 14px 'Inter'", color: 'var(--texto-sec)' }} id="docs">
          Documentos da carteira
        </div>
        <div style={{ marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '6px' }} role="radiogroup" aria-labelledby="docs">
          <button type="button" className="r-btn" role="radio" aria-checked={manterDocs} onClick={() => setManterDocs(true)} style={opcao(manterDocs)}>
            {manterDocs ? <Check /> : ''}Manter neste aparelho
          </button>
          <button type="button" className="r-btn" role="radio" aria-checked={!manterDocs} onClick={() => setManterDocs(false)} style={opcao(!manterDocs)}>
            {!manterDocs ? <Check /> : ''}Remover deste aparelho
          </button>
        </div>
        <div style={{ marginTop: '12px', background: 'var(--cartao-1)', padding: '10px 12px', fontSize: '14px', lineHeight: '20px' }}>Viajando? Sem internet você não consegue entrar de novo. Vale ficar até voltar.</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '16px' }}>
          <button type="button" className="r-btn" autoFocus onClick={() => navegar(-1)} style={{ height: '52px', background: 'var(--amarelo)', color: 'var(--botao-principal-texto)', font: "600 16px 'Inter'", display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            Ficar
          </button>
          <button type="button" className="r-btn" onClick={() => void confirmar()} style={{ height: '52px', border: '2px solid var(--texto)', font: "600 16px 'Inter'", display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            Sair da conta
          </button>
        </div>
      </div>
    </main>
  );
}

/** 5.18 Você saiu. */
export function Tela5_18() {
  const navegar = useNavigate();
  return (
    <main className="tela" data-tela="5.18">
      <div style={{ padding: '22px 20px 0' }}>
        <Logo altura={20} style={{ marginTop: '2px' }} />
        <Titulo marginTop="60px">Até a próxima.</Titulo>
        <p style={{ margin: 0, fontSize: '16px', lineHeight: '24px', color: 'var(--texto-sec)', marginTop: '10px' }}>Você saiu desta conta. Seu plano continua guardado e volta quando você entrar.</p>
        <Nota>Se removeu os documentos deste aparelho, é só adicioná-los de novo depois.</Nota>
      </div>
      <Rodape padding="10px 20px 14px">
        <BotaoPrincipal onClick={() => navegar('/entrar', { replace: true })}>Entrar de novo</BotaoPrincipal>
        <button type="button" className="r-btn" onClick={() => navegar('/inicio', { replace: true })} style={{ width: '100%', height: '48px', border: '2px solid var(--texto)', marginTop: '8px', font: "600 16px 'Inter'", display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          Ver o que cabe hoje
        </button>
      </Rodape>
    </main>
  );
}
