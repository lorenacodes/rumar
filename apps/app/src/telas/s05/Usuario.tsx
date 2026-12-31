import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { meuUsuario, normalizarUsuario, podeTrocarEm, problemaNoFormato, salvarUsuario, situacao, sugerir, type Situacao } from '../../lib/usuario';
import { Aviso, BotaoPrincipal, Rodape, Voltar } from '../../ui/pecas';
import { carregarPerfil, salvarCidadeDeSaida } from '../../conta/servico';
import { Info } from '../../ui/info';
import { SugestoesCidade, useCampoCidade } from '../../ui/sugestoesCidade';
import { perfilCompletoMudou } from '../../lib/perfilCompleto';

const MENSAGEM: Record<Situacao, string> = {
  livre: 'está livre',
  seu: 'é o seu nome de usuário atual',
  em_uso: 'já está em uso. Tente outro ou escolha uma sugestão.',
  reservado: 'é reservado. Tente outro.',
  invalido: 'não segue as regras.',
};

/** Escolher ou trocar o nome de usuário (@). primeiraVez: logo depois de criar a conta. */
export function Usuario({ primeiraVez = false }: { primeiraVez?: boolean }) {
  const navegar = useNavigate();
  const [params] = useSearchParams();
  const completar = params.get('completar') === '1';
  const [valor, setValor] = useState('');
  const [nome, setNome] = useState('');
  const [atual, setAtual] = useState<string | null>(null);
  const [bloqueadoAte, setBloqueadoAte] = useState<Date | null>(null);
  const [sit, setSit] = useState<Situacao | null>(null);
  const [conferindo, setConferindo] = useState(false);
  const [sugestoes, setSugestoes] = useState<string[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  // 29/12 (fundadora): no começo, @ e cidade de onde sai são obrigatórios (sem "Agora não").
  const cidade = useCampoCidade('', null);
  useEffect(() => {
    if (!primeiraVez) return;
    void carregarPerfil().then((p) => { if (p?.origin_city && p.origem) cidade.definir(p.origin_city, p.origem); });
  }, [primeiraVez]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void meuUsuario().then((m) => {
      if (!m) return navegar('/entrar', { replace: true });
      setNome(m.nome);
      setAtual(m.username);
      setBloqueadoAte(m.username ? podeTrocarEm(m.alteradoEm) : null);
      if (m.username) setValor(m.username);
      else {
        const inicial = normalizarUsuario(m.nome).replace(/^\.+|\.+$/g, '');
        setValor(inicial);
      }
    });
  }, [navegar]);

  // Confere a disponibilidade enquanto a pessoa digita (sem expor quem usa o nome).
  useEffect(() => {
    setSit(null);
    setSugestoes([]);
    if (problemaNoFormato(valor)) return;
    setConferindo(true);
    // Resposta de um @ que a pessoa já apagou não pode dizer "disponível" para o @ de agora.
    let vivo = true;
    const t = setTimeout(() => {
      void situacao(valor)
        .then(async (s) => {
          if (!vivo) return;
          setSit(s);
          if (s === 'em_uso' || s === 'reservado') { const l = await sugerir(nome, valor); if (vivo) setSugestoes(l); }
        })
        .catch(() => { if (vivo) { setSit(null); setErro('Não conseguimos conferir agora. Confira a internet e tente de novo.'); } })
        .finally(() => { if (vivo) setConferindo(false); });
    }, 400);
    return () => { vivo = false; clearTimeout(t); };
  }, [valor, nome]);

  const formato = valor ? problemaNoFormato(valor) : null;
  // Quem já tem @ e só veio completar a cidade mantém o @ (sem a regra dos 14 dias).
  const jaTemArroba = primeiraVez && Boolean(atual) && valor === atual;
  const podeSalvar = (jaTemArroba || (!bloqueadoAte && !formato && (sit === 'livre' || (sit === 'seu' && primeiraVez)))) && !salvando && (!primeiraVez || Boolean(cidade.escolhida));
  // Conta antiga que só veio completar volta para o Início; conta nova segue o começo.
  const seguir = () => (primeiraVez ? navegar(completar ? '/inicio' : '/bem-vindo/perfil', { replace: true }) : navegar(-1));

  const salvar = async () => {
    setSalvando(true);
    if (primeiraVez && cidade.escolhida && !(await salvarCidadeDeSaida(cidade.escolhida))) {
      setSalvando(false);
      return setErro('Não deu para salvar a cidade. Confira a internet.');
    }
    if (sit === 'seu' || jaTemArroba) { setSalvando(false); perfilCompletoMudou(); return seguir(); }
    const r = await salvarUsuario(valor);
    setSalvando(false);
    if (r.ok) { perfilCompletoMudou(); return seguir(); }
    setErro({ em_uso: 'Alguém acabou de pegar esse nome. Escolha outro.', reservado: 'Esse nome é reservado.', troca_recente: 'Você trocou de nome há menos de 14 dias.', invalido: 'Esse nome não segue as regras.', rede: 'Não conseguimos salvar. Confira a internet e tente de novo.' }[r.motivo]);
    if (r.motivo === 'em_uso') setSit('em_uso');
  };

  return (
    <main className="tela" data-tela="usuario" data-real="usuario">
      <div style={{ padding: 'calc(20px + env(safe-area-inset-top)) 20px 0' }}>
        {!primeiraVez ? <Voltar para="/perfil" /> : null}
        <h1 style={{ margin: '6px 0 0', font: "600 26px/31px 'Inter'", letterSpacing: '-0.02em' }}>{primeiraVez ? 'Quem é você no voalar?' : atual ? 'Seu nome de usuário' : 'Escolha seu nome de usuário'}</h1>
        <p style={{ fontSize: '15px', lineHeight: '22px', color: 'var(--texto-sec)', margin: '6px 0 0' }}>{primeiraVez ? 'Seu @ e a cidade de onde você sai.' : 'É assim que amigos acham você.'}</p>

        <label htmlFor="usuario" className="visualmente-oculto">Nome de usuário</label>
        <div style={{ display: 'flex', alignItems: 'center', borderBottom: '2px solid var(--texto)', marginTop: '18px' }}>
          <span aria-hidden="true" style={{ font: "600 22px 'Inter'", color: 'var(--texto-sec)', paddingRight: '2px' }}>@</span>
          <input id="usuario" className="r-input" value={valor} disabled={Boolean(bloqueadoAte) || jaTemArroba} autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={24}
            onChange={(e) => { setErro(null); setValor(normalizarUsuario(e.target.value)); }}
            aria-describedby="usuario-situacao usuario-regras"
            style={{ flex: 1, minWidth: 0, padding: '10px 0', font: "600 22px 'Inter'", color: 'var(--texto)', background: 'transparent', border: 0 }} />
        </div>
        <div id="usuario-situacao" role="status" aria-live="polite" style={{ minHeight: '22px', fontSize: '14px', marginTop: '6px', fontWeight: 600, color: formato || sit === 'em_uso' || sit === 'reservado' ? 'var(--vermelho)' : sit === 'livre' || sit === 'seu' ? 'var(--verde)' : 'var(--texto-sec)' }}>
          {jaTemArroba ? '' : bloqueadoAte ? `Você poderá trocar a partir de ${bloqueadoAte.toLocaleDateString('pt-BR')} (uma troca a cada 14 dias).`
            : formato ?? (conferindo ? 'Conferindo…' : sit ? `@${valor} ${MENSAGEM[sit]}` : '')}
        </div>
        {sugestoes.length ? (
          <div role="group" aria-label="Sugestões livres" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px' }}>
            {sugestoes.map((s) => (
              <button key={s} type="button" className="r-btn" onClick={() => setValor(s)} style={{ minHeight: '44px', padding: '0 12px', border: '1px solid var(--linha)', font: "600 14px 'Inter'" }}>@{s}</button>
            ))}
          </div>
        ) : null}
        <div id="usuario-regras" style={{ marginTop: '6px' }}>
          <Info rotulo="regras do @">3 a 24 caracteres: letras sem acento, números, ponto e sublinhado. Pelo menos uma letra. Dá para trocar a cada 14 dias.</Info>
        </div>
        {primeiraVez ? (
          <div style={{ marginTop: '26px' }}>
            <label htmlFor="cidade-saida" style={{ display: 'block', font: "600 17px 'Inter'", color: 'var(--texto)' }}>De onde você sai?</label>
            <input id="cidade-saida" className="r-input" placeholder="Busque sua cidade" value={cidade.texto}
              onChange={(e) => cidade.digitar(e.target.value)} onFocus={cidade.focar} {...cidade.atributos} aria-expanded={cidade.sugestoes.length > 0}
              style={{ display: 'block', width: '100%', boxSizing: 'border-box', marginTop: '8px', minHeight: '50px', padding: '0 14px', borderRadius: '12px', border: '1px solid var(--linha)', background: '#fff', font: "500 16px 'Inter'", color: 'var(--texto)' }} />
            <SugestoesCidade campo={cidade} />
          </div>
        ) : null}
        {erro ? <Aviso>{erro}</Aviso> : null}
        <div style={{ height: '16px' }} />
      </div>
      <Rodape>
        <BotaoPrincipal onClick={() => void salvar()} disabled={!podeSalvar}>{salvando ? 'Salvando…' : primeiraVez ? 'Continuar' : 'Salvar'}</BotaoPrincipal>
      </Rodape>
    </main>
  );
}
