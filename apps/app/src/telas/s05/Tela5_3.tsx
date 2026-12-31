import { lazy, Suspense, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { criarConta, emailValido, entrarComGoogle, googleDisponivel, regrasSenha, senhaValida, sugerirEmail } from '../../conta/servico';
import { dataPlausivel, lerData, maiorDe18, mascararData, paraIso } from '../../lib/idade';
import { useFluxoConta } from '../../conta/fluxo';
import { ANA, useDemo, useValorInicial } from '../../dev/demo';
import { usePlano } from '../../state/plano';
import { Aviso, BotaoPrincipal, Caixa, Campo, Rodape, Voltar } from '../../ui/pecas';
import { BotaoGoogle } from '../../ui/botaoGoogle';

const Globo = lazy(() => import('../mapinha/Globo').then((m) => ({ default: m.Globo })));

/** Cartão com o plano deste aparelho enquanto o destino ainda não foi escolhido. */
function CartaoPlano({ mensal, guardado }: { mensal: number; guardado: number }) {
  const reais = (c: number) => `R$ ${Math.round(c / 100).toLocaleString('pt-BR')}`;
  return (
    <div style={{ background: 'var(--fundo-escuro)', borderTop: '6px solid var(--faixa-design)', color: '#fff', marginTop: '14px', padding: '12px 16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <b style={{ font: "600 26px/34px 'Inter'" }}>{reais(mensal)}</b>
        <span style={{ fontSize: '14px', color: '#AEBBE0' }}>por mês</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px', fontSize: '14px', color: '#AEBBE0' }}>
        <span>Já guardado</span>
        <b style={{ color: 'var(--amarelo)' }}>{reais(guardado)}</b>
      </div>
    </div>
  );
}

/** Cartão da viagem do plano (aparece quando o plano já tem destino). */
function CartaoViagem() {
  return (
    <div style={{ background: 'var(--fundo-escuro)', borderTop: '6px solid var(--faixa-design)', color: '#fff', marginTop: '14px', padding: '12px 16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <b style={{ font: "600 32px/34px 'Inter'" }}>AJU</b>
        <span style={{ color: 'var(--amarelo)' }}>→</span>
        <b style={{ font: "600 32px/34px 'Inter'" }}>CDG</b>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px', fontSize: '14px', color: '#AEBBE0' }}>
        <span>jul de 2027</span>
        <b style={{ color: 'var(--amarelo)' }}>26% pronta</b>
      </div>
    </div>
  );
}

/** Rótulo só para leitor de tela: no app o nome do campo aparece dentro dele (limpo, como Instagram; 26/12). */
const ROTULO_OCULTO = { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' } as const;

/** 5.3 Guardar o plano — criar conta. Nada é pré-marcado (seção 8). */
export function Tela5_3() {
  const navegar = useNavigate();
  const demo = useDemo();
  const maior18 = usePlano((p) => p.maior18);
  const atualizarPlano = usePlano((p) => p.atualizar);
  // A idade é pedida aqui, só na hora de criar a conta (antes a pessoa navega à vontade).
  const [nascimento, setNascimento] = useState('');
  // 31/12 (fundadora, D-184): a data exata é pedida e guardada no perfil. Quem já informou antes não repete.
  const nascimentoGuardado = usePlano((p) => p.nascimento);
  const pedirData = demo ? !maior18 : !nascimentoGuardado;
  const [google, setGoogle] = useState(false);
  // 31/12 (fundadora): ao criar a conta, a passagem é emitida (carimbo + avião decolando) antes de seguir.
  const [embarque, setEmbarque] = useState<string | null>(null);
  useEffect(() => { void googleDisponivel().then(setGoogle); }, []);
  /** Confere a idade (se ainda não foi conferida). false = parou (erro ou menor de 18). */
  const conferirIdade = (): boolean => {
    if (!pedirData) {
      if (maior18) return true;
      navegar('/menor-de-18', { replace: true });
      return false;
    }
    const d = lerData(nascimento);
    if (!d || !dataPlausivel(d, new Date())) { setErro('Confira a data de nascimento.'); return false; }
    const maior = maiorDe18(d, new Date());
    atualizarPlano({ maior18: maior, nascimento: paraIso(d) });
    if (!maior) { navegar('/menor-de-18', { replace: true }); return false; }
    return true;
  };
  const comGoogle = async () => {
    if (demo && !(termos && privacidade)) { setErro('Marque que aceita os Termos e a Política de Privacidade.'); return; }
    if (!conferirIdade()) return;
    if (!(await entrarComGoogle())) setErro('Não deu para abrir o Google agora. Tente de novo.');
  };
  const mensal = usePlano((p) => p.mensal);
  const guardadoPlano = usePlano((p) => p.guardado);
  const setFluxo = useFluxoConta((s) => s.set);
  const [nome, setNome] = useState(useValorInicial<string>(ANA.nome, ''));
  const [email, setEmail] = useState(useValorInicial<string>(ANA.email, ''));
  const [senha, setSenha] = useState('');
  const [termos, setTermos] = useState(useValorInicial(true, false));
  const [privacidade, setPrivacidade] = useState(useValorInicial(true, false));
  const [novidades, setNovidades] = useState(false);
  const [verSenha, setVerSenha] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const regras = regrasSenha(senha);
  // No app, o aceite é o próprio toque em "Criar conta" (texto logo abaixo do botão); no design, as caixas da 5.3.
  const aceitou = demo ? termos && privacidade : true;
  const pronto = nome.trim() && emailValido(email) && senhaValida(senha) && aceitou;

  const enviar = async () => {
    if (!pronto) {
      // Diz exatamente o que falta (um item por vez).
      setErro(!nome.trim() ? 'Escreva seu nome.' : !emailValido(email) ? 'Confira o e-mail.' : !senhaValida(senha) ? 'A senha precisa ter pelo menos 8 caracteres, com uma letra e um número.' : 'Marque que aceita os Termos e a Política de Privacidade.');
      return;
    }
    if (!conferirIdade()) return;
    setEnviando(true);
    const r = await criarConta({ nome, email, senha, novidades });
    setEnviando(false);
    setFluxo({ email, tipoCodigo: 'signup', ...(r.ok ? { enviadoEm: Date.now(), erros: 0 } : {}) });
    if (r.ok) {
      if (demo || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return navegar('/conta/codigo');
      setEmbarque(nome.trim().split(' ')[0] || 'você');
      window.setTimeout(() => navegar('/conta/codigo'), 1700);
      return;
    }
    if (r.motivo === 'existe') return navegar('/conta/ja-existe');
    const mensagens: Record<string, string> = {
      email_invalido: 'Esse e-mail não existe ou tem um erro de digitação. Confira o endereço (por exemplo, gmail.com).',
      limite_email: 'Enviamos muitos e-mails em pouco tempo. Espere alguns minutos e tente de novo.',
      email_nao_autorizado: 'Ainda não conseguimos enviar e-mail para esse endereço. Tente com outro e-mail.',
      invalido: 'Confira o e-mail e a senha.',
      vazada: 'Essa senha já vazou na internet. Escolha outra.',
    };
    setErro(mensagens[r.motivo] ?? 'Não conseguimos criar a conta agora. Confira a internet e tente de novo.');
  };

  // 31/12 (fundadora: "não parece uma tela de criação de conta"): foto real no alto, rótulos à vista,
  // botão logo abaixo dos campos e "Já tem conta? Entrar". O modo demonstração segue o design.
  const paradas = pedirData ? 4 : 3;
  const feitos = [nome.trim().length >= 2, emailValido(email), senhaValida(senha), ...(pedirData ? [lerData(nascimento) !== null] : [])].filter(Boolean).length;
  if (!demo) return (
    <main className="tela criar-conta" data-tela="5.3">
      <div className="criar-conta-capa">
        <div className="criar-conta-topo">
          <Voltar />
          <div className="criar-conta-titulo">
            <h1>Crie sua conta</h1>
            <p>5 mil cidades esperando por você.</p>
          </div>
        </div>
        {/* 31/12 (fundadora): o planeta girando com as cidades. Só enfeite aqui (sem toque); carrega depois do formulário. */}
        <div className="criar-conta-globo" aria-hidden="true">
          <Suspense fallback={null}><Globo baixo zoom={0.55} aoEscolher={() => undefined} /></Suspense>
        </div>
      </div>
      <form className="criar-conta-form" onSubmit={(e) => { e.preventDefault(); void enviar(); }}>
        <div style={{ padding: '0 20px calc(32px + env(safe-area-inset-bottom))' }}>
        {/* O cadastro é a passagem: de você para o mundo. O avião anda a cada campo pronto. */}
        <div className={embarque ? 'criar-conta-bilhete emitido' : 'criar-conta-bilhete'}>
          {embarque ? <div className="criar-conta-carimbo" role="status">Boa viagem, {embarque}.<small>Passagem emitida</small></div> : null}
          <div className="criar-conta-trecho">
            <span><small>De</small>{nome.trim().split(' ')[0] || 'Você'}</span>
            <span className="criar-conta-trecho-para"><small>Para</small>O mundo</span>
          </div>
              <div className="criar-conta-rota" role="progressbar" aria-label="Cadastro" aria-valuemin={0} aria-valuemax={paradas} aria-valuenow={feitos}>
                <span className="criar-conta-rota-linha" />
                <span className="criar-conta-rota-feita" style={{ width: `${(embarque ? 1 : feitos / paradas) * 100}%` }} />
                {Array.from({ length: paradas + 1 }, (_, k) => <span key={k} className={k <= feitos ? 'criar-conta-parada feita' : 'criar-conta-parada'} style={{ left: `${(k / paradas) * 100}%` }} />)}
                <span className="criar-conta-aviao" style={{ left: `${(embarque ? 1 : feitos / paradas) * 100}%` }}>
                  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15.5v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0v5l-8 5v2l8-2.5V18l-2 1.5V21l3.5-1 3.5 1v-1.5L13 18v-5z" fill="#fff" transform="rotate(90 12 12)" /></svg>
                </span>
              </div>
          <div className="criar-conta-picote" />
        {google ? (
          <>
            <BotaoGoogle aoTocar={() => void comGoogle()} />
            <p className="criar-conta-ou"><span>ou com e-mail</span></p>
          </>
        ) : null}
        {mensal > 0 ? <CartaoPlano mensal={mensal} guardado={guardadoPlano} /> : null}
        <Campo id="nome" rotulo="Nome" autoComplete="name" placeholder="Como quer ser chamado" valor={nome} aoMudar={setNome} />
        <Campo id="email" rotulo="E-mail" type="email" inputMode="email" autoComplete="email" placeholder="nome@email.com" valor={email} aoMudar={setEmail} />
        {sugerirEmail(email) ? (
          <button type="button" className="r-btn" onClick={() => setEmail(sugerirEmail(email)!)} style={{ fontSize: '14px', lineHeight: '20px', color: 'var(--azul)', fontWeight: 600, marginTop: '6px' }}>
            Você quis dizer {sugerirEmail(email)}?
          </button>
        ) : null}
        <div className="campo-com-acao" style={{ position: 'relative' }}>
          <Campo id="senha" rotulo="Senha" type={verSenha ? 'text' : 'password'} autoComplete="new-password" placeholder="Mínimo 8, com letra e número" valor={senha} aoMudar={setSenha} aria-describedby="regras-senha" />
          {senha ? (
            <button type="button" className="r-btn campo-acao" aria-pressed={verSenha} aria-label={verSenha ? 'Esconder senha' : 'Mostrar senha'} onClick={() => setVerSenha(!verSenha)}
              style={{ position: 'absolute', right: '6px', bottom: '2px', minHeight: '44px', padding: '0 12px', color: 'var(--azul)', fontWeight: 600, fontSize: '14px' }}>{verSenha ? 'Esconder' : 'Mostrar'}</button>
          ) : null}
        </div>
        {senha ? (
          <div id="regras-senha" style={{ fontSize: '13px', lineHeight: '20px', marginTop: '4px' }}>
            <span style={{ color: regras.tamanho ? 'var(--verde)' : 'var(--texto-sec)' }}>{regras.tamanho ? <span className="visualmente-oculto">Atendido: </span> : null}Pelo menos 8 caracteres</span>
            {' · '}
            <span style={{ color: regras.letraENumero ? 'var(--verde)' : 'var(--texto-sec)' }}>{regras.letraENumero ? <span className="visualmente-oculto">Atendido: </span> : null}Uma letra e um número</span>
          </div>
        ) : null}
        {pedirData ? (
          <>
            <Campo id="nascimento" rotulo="Data de nascimento" inputMode="numeric" autoComplete="bday" placeholder="dd/mm/aaaa" valor={nascimento} aoMudar={(v) => setNascimento(mascararData(v))} aria-describedby="nascimento-ajuda" />
            <span id="nascimento-ajuda" className="criar-conta-ajuda">Para conferir os 18 anos e adaptar o app a você.</span>
          </>
        ) : null}
        {erro ? <div style={{ marginTop: '14px' }}><Aviso>{erro}</Aviso></div> : null}
        <div style={{ marginTop: '20px' }}>
          <BotaoPrincipal type="submit" disabled={enviando}>{enviando ? 'Criando sua conta…' : 'Criar conta'}</BotaoPrincipal>
        </div>
        </div>
        <p className="criar-conta-entrar">Já tem conta? <button type="button" className="r-btn" onClick={() => navegar('/entrar')}>Entrar</button></p>
        <p className="aceite-legal criar-conta-legal">
          Ao criar a conta, você aceita os{' '}
          <button type="button" className="r-btn" onClick={() => navegar('/termos')}>Termos</button>
          {' '}e a{' '}
          <button type="button" className="r-btn" onClick={() => navegar('/privacidade')}>Política de Privacidade</button>.
        </p>
        </div>
      </form>
    </main>
  );

  return (
    <main className="tela" data-tela="5.3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void enviar();
        }}>
        <div style={{ padding: '20px 20px 0' }}>
          <Voltar />
          <h1 style={{ margin: 0, font: "600 28px/33px 'Inter'", letterSpacing: '-0.02em', marginTop: '6px' }}>{demo ? 'Guarde seu plano.' : 'Crie sua conta.'}</h1>
          {/* O destino entra com a Fase 1 (Descobrir); até lá o cartão só aparece no modo demonstração. */}
          {demo ? <CartaoViagem /> : mensal > 0 ? <CartaoPlano mensal={mensal} guardado={guardadoPlano} /> : null}
          <Campo id="nome" rotulo="Seu nome" autoComplete="name" valor={nome} aoMudar={setNome} {...(demo ? {} : { placeholder: 'Seu nome', rotuloStyle: ROTULO_OCULTO })} />
          <Campo id="email" rotulo="E-mail" type="email" inputMode="email" autoComplete="email" placeholder={demo ? 'nome@exemplo.com' : 'E-mail'} valor={email} aoMudar={setEmail} {...(demo ? {} : { rotuloStyle: ROTULO_OCULTO })} />
          {sugerirEmail(email) ? (
            <button type="button" className="r-btn" onClick={() => setEmail(sugerirEmail(email)!)} style={{ fontSize: '14px', lineHeight: '20px', color: 'var(--azul)', fontWeight: 600, marginTop: '6px' }}>
              Você quis dizer {sugerirEmail(email)}?
            </button>
          ) : null}
          <div className="campo-com-acao" style={{ position: 'relative' }}>
            <Campo id="senha" rotulo="Senha" type={verSenha ? 'text' : 'password'} autoComplete="new-password" placeholder={demo ? '••••••••' : 'Senha'} valor={senha} aoMudar={setSenha} aria-describedby="regras-senha" {...(demo ? {} : { rotuloStyle: ROTULO_OCULTO })} />
            {!demo && senha ? (
              <button type="button" className="r-btn campo-acao" aria-pressed={verSenha} aria-label={verSenha ? 'Esconder senha' : 'Mostrar senha'} onClick={() => setVerSenha(!verSenha)}
                style={{ position: 'absolute', right: '6px', top: '50%', transform: 'translateY(-50%)', minHeight: '44px', padding: '0 12px', color: 'var(--azul)', fontWeight: 600, fontSize: '14px' }}>{verSenha ? 'Esconder' : 'Mostrar'}</button>
            ) : null}
          </div>
          {senha ? (
            <div id="regras-senha" style={{ fontSize: '13px', lineHeight: '20px', marginTop: '4px' }}>
              <span style={{ color: regras.tamanho ? 'var(--verde)' : 'var(--texto-sec)' }}>{regras.tamanho ? <span className="visualmente-oculto">Atendido: </span> : null}Pelo menos 8 caracteres</span>
              {demo ? '  ' : ' · '}
              <span style={{ color: regras.letraENumero ? 'var(--verde)' : 'var(--texto-sec)' }}>{regras.letraENumero ? <span className="visualmente-oculto">Atendido: </span> : null}Uma letra e um número</span>
            </div>
          ) : null}
          {!maior18 && !demo ? (
            <>
              <Campo id="nascimento" rotulo="Data de nascimento" inputMode="numeric" autoComplete="bday" placeholder="Data de nascimento (dd/mm/aaaa)" valor={nascimento} aoMudar={(v) => setNascimento(mascararData(v))} aria-describedby="nascimento-ajuda" rotuloStyle={ROTULO_OCULTO} />
              <span id="nascimento-ajuda" style={ROTULO_OCULTO}>O Voalar é para maiores de 18. Guardamos só isso, não a data.</span>
            </>
          ) : null}
          {demo ? (
            <>
              <div style={{ marginTop: '8px' }}>
                <Caixa marcada={termos} aoMudar={setTermos}>
                  Li e concordo com os Termos de uso.
                </Caixa>
                <Caixa marcada={privacidade} aoMudar={setPrivacidade}>
                  Li a Política de Privacidade.
                </Caixa>
                <Caixa marcada={novidades} aoMudar={setNovidades}>
                  Quero receber novidades por e-mail (opcional).
                </Caixa>
              </div>
              <div style={{ fontSize: '14px', lineHeight: '18px', color: 'var(--texto-sec)' }}>O Voalar não guarda nem movimenta seu dinheiro.</div>
            </>
          ) : null}
        </div>
        <Rodape>
          {/* Aviso logo acima do botão: sempre à vista, sem precisar rolar. */}
          {erro ? (
            <div style={{ marginBottom: '8px', marginTop: '-8px' }}>
              <Aviso>{erro}</Aviso>
            </div>
          ) : null}
          <BotaoPrincipal type="submit" disabled={enviando}>
            {enviando ? 'Criando sua conta…' : demo ? 'Criar conta e guardar' : 'Criar conta'}
          </BotaoPrincipal>
          {!demo ? (
            <p className="aceite-legal" style={{ margin: '10px 0 0', fontSize: '13px', lineHeight: '18px', color: 'var(--texto-sec)', textAlign: 'center' }}>
              Ao criar a conta, você aceita os{' '}
              <button type="button" className="r-btn" onClick={() => navegar('/termos')} style={{ display: 'inline', minHeight: 0, padding: 0, color: 'var(--azul)', fontWeight: 600, fontSize: '13px' }}>Termos</button>
              {' '}e a{' '}
              <button type="button" className="r-btn" onClick={() => navegar('/privacidade')} style={{ display: 'inline', minHeight: 0, padding: 0, color: 'var(--azul)', fontWeight: 600, fontSize: '13px' }}>Política de Privacidade</button>.
            </p>
          ) : null}
          {google && !demo ? (
            <BotaoGoogle aoTocar={() => void comGoogle()} />
          ) : null}
        </Rodape>
      </form>
    </main>
  );
}
