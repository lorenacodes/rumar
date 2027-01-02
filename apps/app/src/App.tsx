import { Fragment, lazy, Suspense, useEffect, type ComponentType, type ReactNode } from 'react';
import { createHashRouter, Navigate, Outlet, RouterProvider, useLocation, useNavigate, useParams, type RouteObject } from 'react-router-dom';
import { TelaDeErro } from './ui/TelaDeErro';


import { App as CapApp } from '@capacitor/app';

import { ouvirLinks } from './conta/deepLink';
import { sessaoTerminouSozinha } from './conta/servico';
import { supabase } from './lib/supabase';
import { EmBreve } from './telas/provisorias';
import { AvisoAtualizar } from './ui/atualizar';
import { SemInternet } from './ui/semInternet';
import { InstalarApp } from './ui/instalarApp';
import { Viagens } from './telas/viagens/Viagens';
import { Capacitor } from '@capacitor/core';
import { useSessao } from './conta/servico';
import { PainelConta, Site } from './telas/site/Site';
import { guardarDepoisDaConta, temDepoisDaConta, tomarDepoisDaConta } from './lib/rascunhoViagem';

/** Rotas que abrem sem conta (D-128; 28/12: o app abre sem conta e pede a conta ao salvar a viagem). */
// 02/01/2027 (fundadora, "login com prévia"): sem conta só a porta, o baralho do Início, entrar/criar conta,
// termos e privacidade. Um link que alguém mandou (lugar, roteiro, cidade, convite) abre como prévia, só ele:
// qualquer outra tela pede conta. Substitui a regra de 28/12 (navegar e montar viagem sem conta).
const PUBLICAS = ['/inicio', '/site', '/comecar', '/entrar', '/conta', '/idade', '/menor-de-18', '/convite', '/privacidade', '/termos', '/sessao-terminou', '/dev'];
const PREVIA = ['/lugar/', '/r/', '/cidade/'];
/** Tela em que o app abriu (o link recebido). Só ela vale como prévia sem conta. */
const ENTRADA = typeof window === 'undefined' ? '' : (window.location.hash.slice(1).split('?')[0] || '/');
export const ehPrevia = (pathname: string) => pathname === ENTRADA && PREVIA.some((r) => pathname.startsWith(r));
import { perfilCompleto, temNascimento } from './lib/perfilCompleto';

/** Raiz: links dos e-mails e sessão que terminou sozinha (28.7). */
function Raiz() {
  const navegar = useNavigate();
  // Telas de conta (entrar, criar, código, senha): no computador ganham um painel com foto ao lado (22/11).
  const { pathname, search } = useLocation();
  const telaDeConta = pathname === '/entrar' || pathname.startsWith('/conta/');
  useEffect(() => {
    document.documentElement.classList.toggle('modo-conta', telaDeConta);
  }, [telaDeConta]);
  // Depois de criar a conta (o fluxo termina no Início), volta para a viagem que a pessoa começou sem conta.
  const sessaoRaiz = useSessao();
  useEffect(() => {
    if (sessaoRaiz && pathname === '/inicio' && temDepoisDaConta()) {
      const rota = tomarDepoisDaConta();
      if (rota) navegar(rota, { replace: true });
    }
  }, [sessaoRaiz, pathname, navegar]);
  // D-128 revisto de novo em 02/01/2027 (fundadora): sem conta, só a porta, o baralho e a prévia do link recebido.
  // Quem chega por um link (ex.: um lugar) volta para ele depois de entrar.
  const livre = PUBLICAS.some((r) => pathname === r || pathname.startsWith(r + '/')) || pathname === '/' || ehPrevia(pathname);
  useEffect(() => {
    if (sessaoRaiz === null && !livre) {
      if (pathname !== '/inicio') guardarDepoisDaConta(pathname + search);
      navegar(entradaSemConta(), { replace: true });
    }
  }, [sessaoRaiz, livre, pathname, search, navegar]);
  // 29/12 (fundadora): @ e cidade de onde sai são obrigatórios; conta antiga sem eles completa uma vez.
  useEffect(() => {
    if (!sessaoRaiz) return;
    const fora = ['/bem-vindo', '/conta', '/entrar', '/idade', '/privacidade', '/termos', '/sessao-terminou', '/dev'];
    if (pathname === '/' || fora.some((r) => pathname === r || pathname.startsWith(r + '/'))) return;
    void perfilCompleto(sessaoRaiz.user.id).then(async (ok) => {
      if (!ok) return navegar('/bem-vindo/usuario?completar=1', { replace: true });
      // 31/12 (fundadora): conta sem data de nascimento passa uma vez pelo "Seu jeito de viajar".
      if (!(await temNascimento(sessaoRaiz.user.id))) navegar('/bem-vindo/perfil?completar=1', { replace: true });
    });
  }, [sessaoRaiz, pathname, navegar]);
  useEffect(() => ouvirLinks(navegar), [navegar]);
  // Regra 16.6: o voltar do Android faz o mesmo que a seta ← e nunca fecha o app sem querer.
  useEffect(() => {
    const ouvinte = CapApp.addListener('backButton', () => {
      const raiz = ['/', '/inicio', '/descobrir', '/viagens', '/notificacoes', '/social', '/perfil'].includes(window.location.hash.slice(1) || '/');
      if (window.history.state?.idx > 0) navegar(-1);
      else if (!raiz) navegar('/inicio');
      else void CapApp.minimizeApp();
    });
    return () => void ouvinte.then((o) => o.remove());
  }, [navegar]);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === 'SIGNED_OUT' && sessaoTerminouSozinha()) navegar('/sessao-terminou');
    });
    return () => data.subscription.unsubscribe();
  }, [navegar]);
  return (
    <>
      {telaDeConta ? <PainelConta /> : null}
      <Suspense fallback={<main className="tela" aria-busy="true" />}>
        {livre || sessaoRaiz ? <Outlet /> : <main className="tela" aria-busy="true" />}
      </Suspense>
      {sessaoRaiz === null && ehPrevia(pathname) ? (
        <div className="barra-previa" role="region" aria-label="Crie sua conta">
          <span>Crie sua conta para ver tudo</span>
          <button type="button" className="barra-previa-btn" onClick={() => { guardarDepoisDaConta(pathname + search); navegar('/comecar'); }}>Criar conta</button>
        </div>
      ) : null}
      <AvisoAtualizar />
      <SemInternet />
      <InstalarApp />
    </>
  );
}

// Telas carregadas sob demanda (desempenho): baixam só quando a pessoa entra nelas.
const sob = <T extends Record<string, unknown>>(carregar: () => Promise<T>, nome: keyof T) =>
  lazy(async () => ({ default: (await carregar())[nome] as ComponentType<Record<string, unknown>> }));
// 29/12 (desempenho): telas que não são a primeira de ninguém saíram do arquivo principal.
const Tela1_1 = sob(() => import('./telas/s01/Tela1_1'), 'Tela1_1');
const Tela1_2 = sob(() => import('./telas/s01/Tela1_2'), 'Tela1_2');
const Tela1_3 = sob(() => import('./telas/s01/Tela1_3'), 'Tela1_3');
const Tela1_4 = sob(() => import('./telas/s01/Tela1_4'), 'Tela1_4');
const Tela1_5 = sob(() => import('./telas/s01/Tela1_5'), 'Tela1_5');
const Tela3_1 = sob(() => import('./telas/s03/Tela3_1'), 'Tela3_1');
const Tela5_1 = sob(() => import('./telas/s05/Tela5_1'), 'Tela5_1');
const Tela5_3 = sob(() => import('./telas/s05/Tela5_3'), 'Tela5_3');
const Tela5_4 = sob(() => import('./telas/s05/Tela5_4'), 'Tela5_4');
const Tela5_5 = sob(() => import('./telas/s05/Tela5_5'), 'Tela5_5');
const Tela5_7 = sob(() => import('./telas/s05/Tela5_7'), 'Tela5_7');
const Tela5_13 = sob(() => import('./telas/s05/perfil'), 'Tela5_13');
const Tela5_14 = sob(() => import('./telas/s05/perfil'), 'Tela5_14');
const Tela5_15 = sob(() => import('./telas/s05/perfil'), 'Tela5_15');
const Tela5_17 = sob(() => import('./telas/s05/perfil'), 'Tela5_17');
const Tela5_18 = sob(() => import('./telas/s05/perfil'), 'Tela5_18');
const Tela5_10 = sob(() => import('./telas/s05/senha'), 'Tela5_10');
const Tela5_11 = sob(() => import('./telas/s05/senha'), 'Tela5_11');
const Tela5_12 = sob(() => import('./telas/s05/senha'), 'Tela5_12');
const Tela5_16 = sob(() => import('./telas/s05/senha'), 'Tela5_16');
const Tela5_8 = sob(() => import('./telas/s05/senha'), 'Tela5_8');
const Tela5_9 = sob(() => import('./telas/s05/senha'), 'Tela5_9');
const Tela28_7 = sob(() => import('./telas/s28/Tela28_7'), 'Tela28_7');
const Inicio = sob(() => import('./telas/s25/Inicio'), 'Inicio');
const Moeda = sob(() => import('./telas/s05/Moeda'), 'Moeda');
const Usuario = sob(() => import('./telas/s05/Usuario'), 'Usuario');
const Bloqueados = sob(() => import('./telas/social/Bloqueados'), 'Bloqueados');
const ConversaDireta = sob(() => import('./telas/social/Mensagens'), 'ConversaDireta');
const Mensagens = sob(() => import('./telas/social/Mensagens'), 'Mensagens');
const Ajuda = sob(() => import('./telas/s05/Conta'), 'Ajuda');
const AvisoPrivacidade = sob(() => import('./telas/s05/Conta'), 'AvisoPrivacidade');
const Privacidade = sob(() => import('./telas/s05/Conta'), 'Privacidade');
const Sobre = sob(() => import('./telas/s05/Conta'), 'Sobre');
const Termos = sob(() => import('./telas/s05/Conta'), 'Termos');
const Descobrir = sob(() => import('./telas/descobrir/Descobrir'), 'Descobrir');
const Lugar = sob(() => import('./telas/descobrir/Lugar'), 'Lugar');
const CadastrarLugar = sob(() => import('./telas/descobrir/CadastrarLugar'), 'CadastrarLugar');
const ImportarMaps = sob(() => import('./telas/descobrir/ImportarMaps'), 'ImportarMaps');
const Avisos = sob(() => import('./telas/avisos/Avisos'), 'Avisos');
const Cidade = sob(() => import('./telas/cidade/Cidade'), 'Cidade');
const Destinos = sob(() => import('./telas/destinos/Destinos'), 'Destinos');
const JaFui = sob(() => import('./telas/destinos/JaFui'), 'JaFui');
const Mapinha = sob(() => import('./telas/mapinha/Mapinha'), 'Mapinha');
const Porta = sob(() => import('./telas/porta/Porta'), 'Porta');
const Convite = sob(() => import('./telas/convite/Convite'), 'Convite');
const RoteiroPublico = sob(() => import('./telas/viagens/RoteiroPublico'), 'RoteiroPublico');
const Pessoa = sob(() => import('./telas/social/Pessoa'), 'Pessoa');
const Social = sob(() => import('./telas/social/Social'), 'Social');
const FeedViagens = sob(() => import('./telas/social/FeedViagens'), 'FeedViagens');
const MinhasFotos = sob(() => import('./telas/social/MinhasFotos'), 'MinhasFotos');
const Curiosos = sob(() => import('./telas/curiosos/Curiosos'), 'Curiosos');
const Moderar = sob(() => import('./telas/s05/Moderar'), 'Moderar');
const NovaViagem = sob(() => import('./telas/viagens/NovaViagem'), 'NovaViagem');
const ParaOndeDa = sob(() => import('./telas/paraOndeDa/ParaOndeDa'), 'ParaOndeDa');
const JaFiz = sob(() => import('./telas/viagens/JaFiz'), 'JaFiz');
const MinhasAvaliacoes = sob(() => import('./telas/s05/MinhasAvaliacoes'), 'MinhasAvaliacoes');
const Viagem = sob(() => import('./telas/viagens/Viagem'), 'Viagem');
const Montar = sob(() => import('./telas/viagem/Montar'), 'Montar');
const JeitoDeViajar = sob(() => import('./telas/s05/JeitoDeViajar'), 'JeitoDeViajar');
const Idioma = sob(() => import('./telas/viagens/Idioma'), 'Idioma');
const Escolher = sob(() => import('./telas/viagens/Escolher'), 'Escolher');
const Idiomas = sob(() => import('./telas/idiomas/Idiomas'), 'Idiomas');
const IdiomasInicio = sob(() => import('./telas/idiomas/Idiomas'), 'IdiomasInicio');
const DevIndice = sob(() => import('./dev/DevTelas'), 'DevIndice');
const DevTela = sob(() => import('./dev/DevTelas'), 'DevTela');
/** Telas geradas do design, pelo id (/tela/2.1): o registro (grande) também vem sob demanda. */
const TelaDoRegistro = lazy(async () => {
  const { TELAS } = await import('./telas/registro');
  return { default: function TelaDoRegistro({ id }: { id: string }) { const Tela = TELAS[id]; return Tela ? <Tela key={id} /> : <Navigate to={`/em-breve/${id}`} replace />; } };
});

/** 29/12: tela com id no endereço recomeça do zero quando o id muda (de uma pessoa para outra, de um lugar para outro).
 *  Sem isso, a mesma tela era reaproveitada e uma resposta atrasada do anterior podia aparecer no novo. */
function PorEndereco({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <Fragment key={pathname}>{children}</Fragment>;
}

/** Telas geradas do design, pelo id (/tela/2.1). */
function TelaPorId({ id: fixo }: { id?: string }) {
  const { id: daRota = '' } = useParams();
  const id = fixo ?? daRota;
  return <TelaDoRegistro id={id} />;
}

/** Entrada de quem está sem conta: no app instalado e no celular, a porta (D-157); no computador, o site. */
function entradaSemConta(): '/comecar' | '/site' {
  const nativo = Capacitor.isNativePlatform();
  const celular = window.matchMedia?.('(max-width: 760px)').matches;
  return nativo || celular ? '/comecar' : '/site';
}

/** Primeira tela: conferência de idade, ou o início se ela já foi feita. */
function Comeco() {
  // A idade agora é pedida só ao criar a conta (a pessoa navega antes). A 1.1 continua em /idade.
  // No navegador, quem não tem conta aberta vê primeiro a página de apresentação do site (22/11).
  const sessao = useSessao();
  if (sessao === undefined) return null;
  // Sem conta, no app instalado ou no celular (navegador), começa pela porta de entrada (D-157). No computador, pelo site.
  // Com conta vai direto ao perfil; passa pelo Início só se há uma viagem a retomar depois de criar a conta.
  return sessao ? <Navigate to={temDepoisDaConta() ? '/inicio' : '/pessoa/eu'} replace /> : <Navigate to={entradaSemConta()} replace />;
}

const filhos: RouteObject[] = [
  { path: '/', element: <Comeco /> },
  { path: '/idade', element: <Tela1_1 /> },
  { path: '/site', element: <Site /> },
  { path: '/menor-de-18', element: <Tela1_2 /> },
  { path: '/boas-vindas', element: <Tela1_3 /> },
  { path: '/seu-plano', element: <Tela1_4 /> },
  { path: '/sonho', element: <Tela3_1 /> },
  { path: '/avisos', element: <Tela1_5 /> },
  { path: '/inicio', element: <Inicio /> },
  { path: '/entrar', element: <Tela5_1 /> },
  { path: '/conta/criar', element: <Tela5_3 /> },
  { path: '/conta/ja-existe', element: <Tela5_4 /> },
  { path: '/conta/codigo', element: <Tela5_5 /> },
  { path: '/conta/plano-deste-aparelho', element: <Tela5_7 /> },
  { path: '/conta/esqueci', element: <Tela5_8 /> },
  { path: '/conta/confira-email', element: <Tela5_9 /> },
  { path: '/conta/senha-nova', element: <Tela5_10 /> },
  { path: '/conta/senha-trocada', element: <Tela5_11 /> },
  { path: '/conta/link-vencido', element: <Tela5_12 /> },
  { path: '/conta/saiu', element: <Tela5_18 /> },
  { path: '/perfil', element: <Tela5_13 /> },
  { path: '/perfil/nome', element: <Tela5_14 /> },
  { path: '/perfil/email', element: <Tela5_15 /> },
  { path: '/perfil/senha', element: <Tela5_16 /> },
  { path: '/perfil/sair', element: <Tela5_17 /> },
  { path: '/sessao-terminou', element: <Tela28_7 /> },
  { path: '/conta/indisponivel/:tela', element: <EmBreve /> },
  { path: '/em-breve/:tela', element: <EmBreve /> },
  { path: '/tela/:id', element: <TelaPorId /> },
  { path: '/minha-viagem', element: <Navigate to="/viagens" replace /> },
  { path: '/viagens', element: <Viagens /> },
  { path: '/viagens/nova', element: <NovaViagem /> },
  { path: '/para-onde-da', element: <ParaOndeDa /> },
  { path: '/viagens/ja-fiz', element: <JaFiz /> },
  { path: '/viagens/galera', element: <FeedViagens /> },
  { path: '/viagem/:id', element: <PorEndereco><Viagem /></PorEndereco> },
  { path: '/convite/:codigo', element: <Convite /> },
  { path: '/r/:id', element: <PorEndereco><RoteiroPublico /></PorEndereco> },
  { path: '/perfil/amigos', element: <Social /> },
  { path: '/perfil/avaliacoes', element: <MinhasAvaliacoes /> },
  { path: '/perfil/fotos', element: <MinhasFotos /> },
  { path: '/perfil/moderar', element: <Moderar /> },
  { path: '/social', element: <Navigate to="/perfil/amigos" replace /> },
  { path: '/pessoa/:id', element: <PorEndereco><Pessoa /></PorEndereco> },
  { path: '/destinos', element: <Destinos /> },
  { path: '/cidade/:id', element: <PorEndereco><Cidade /></PorEndereco> },
  { path: '/notificacoes', element: <Avisos /> },
  { path: '/mensagens', element: <Mensagens /> },
  { path: '/mensagens/:outro', element: <PorEndereco><ConversaDireta /></PorEndereco> },
  { path: '/mapinha', element: <Mapinha /> },
  { path: '/comecar', element: <Porta /> },
  { path: '/bem-vindo', element: <Destinos primeiraVez /> },
  { path: '/bem-vindo/usuario', element: <Usuario primeiraVez /> },
  { path: '/bem-vindo/ja-fui', element: <JaFui primeiraVez /> },
  { path: '/ja-fui', element: <JaFui /> },
  { path: '/bem-vindo/jeito', element: <Navigate to="/bem-vindo/perfil" replace /> },
  { path: '/bem-vindo/perfil', element: <JeitoDeViajar /> },
  { path: '/perfil/usuario', element: <Usuario /> },
  { path: '/perfil/bloqueados', element: <Bloqueados /> },
  { path: '/perfil/privacidade', element: <Privacidade /> },
  { path: '/perfil/ajuda', element: <Ajuda /> },
  { path: '/perfil/sobre', element: <Sobre /> },
  { path: '/privacidade', element: <AvisoPrivacidade /> },
  { path: '/termos', element: <Termos /> },
  { path: '/montar', element: <Navigate to="/viagens/nova" replace /> },
  { path: '/perfil-viajante', element: <Montar soPerfil /> },
  { path: '/perfil-moeda', element: <Moeda /> },
  { path: '/viagem/:id/idioma', element: <PorEndereco><Idioma /></PorEndereco> },
  { path: '/viagem/:id/escolher', element: <PorEndereco><Escolher /></PorEndereco> },
  { path: '/idiomas', element: <IdiomasInicio /> },
  { path: '/idiomas/:idioma', element: <Idiomas /> },
  { path: '/idiomas/:idioma/m/:modulo', element: <Idiomas /> },
  { path: '/idiomas/:idioma/aula/:aula', element: <Idiomas /> },
  { path: '/descobrir', element: <Descobrir /> },
  { path: '/curiosos', element: <Curiosos /> },
  { path: '/lugar/:id', element: <PorEndereco><Lugar /></PorEndereco> },
  { path: '/cadastrar-lugar', element: <CadastrarLugar /> },
  { path: '/importar-maps', element: <ImportarMaps /> },
  { path: '/roteiro', element: <Navigate to="/viagens" replace /> },
  { path: '*', element: <Navigate to="/" replace /> },
];

if (__DEV_TELAS__) {
  filhos.unshift({ path: '/dev/telas', element: <DevIndice /> }, { path: '/dev/telas/:id', element: <DevTela /> });
}

// Hash router: funciona igual dentro do Capacitor (arquivos locais) e no navegador.
const router = createHashRouter([{ element: <Raiz />, errorElement: <TelaDeErro />, children: filhos.map((f) => ({ ...f, errorElement: <TelaDeErro /> })) }]);

export function App() {
  return <RouterProvider router={router} />;
}
