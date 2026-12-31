import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { useSessao } from '../../conta/servico';
import { dataPlausivel, deIso, idadeEm, lerData, maiorDe18, mascararData, paraIso } from '../../lib/idade';
import { linhaDoMeuPerfil } from '../../lib/meuPerfil';
import { perfilCompletoMudou } from '../../lib/perfilCompleto';
import type { Dieta } from '../../lib/comida';
import type { Preferencias } from '../../lib/planejador';
import { supabase } from '../../lib/supabase';
import { usePlano } from '../../state/plano';
import { useViajante } from '../../state/viajante';
import { FotoDestino } from '../../ui/foto';
import { BotaoPrincipal } from '../../ui/pecas';
import '../../styles/jeito.css';

/**
 * "Seu jeito de viajar" (31/12, D-184). Uma pergunta por tela, um toque para responder, todas puláveis
 * menos a data de nascimento. As perguntas mudam com a idade, com quem viaja e o gênero, a partir das
 * maiores dores de cada faixa (pesquisa de 31/12). Toda resposta muda algo no app: vira preferência
 * (ordem do Descobrir, roteiro, restaurantes) e fica crua em travel_preferences.respostas.
 */

type Resp = {
  genero?: 'mulher' | 'homem' | 'outro' | 'nao_dizer';
  companhia?: 'sozinho' | 'casal' | 'amigos' | 'criancas' | 'idosos';
  viagem?: ('praia' | 'historia' | 'natureza' | 'comida')[];
  gasto?: 'ate100' | 'ate250' | 'ate500' | 'mais';
  escondido?: 'famosos' | 'escondidos';
  trabalho?: 'nao' | 'horas' | 'todo_dia';
  planejado?: 'tudo' | 'meio' | 'improviso';
  escadas?: 'sem_problema' | 'evitar' | 'acessibilidade';
  ritmo?: 'pausas' | 'cheio';
  voltar_cedo?: 'sim' | 'tanto_faz';
  dieta?: Dieta;
};

type Op = { id: string; nome: string };
type Passo =
  | { id: 'nascimento' }
  | { id: 'viagem' }
  | { id: 'fim' }
  | { id: 'q'; campo: Exclude<keyof Resp, 'viagem'>; pergunta: string; para: string; ops: Op[] };

const PADRAO: Preferencias = {
  estilo: 'equilibrado', gostos: [], ritmo: 'balanced', evitar: [], orcamento: 'intermediario',
  gratuitos: false, periodo: 'ambos', local: false, deslocamento: 'ambos',
  dieta: 'tudo', cozinhasAmo: [], cozinhasEvito: [], provar: true, networking: false, area: null,
  refeicoes: ['cafe', 'almoco', 'jantar'],
};

const VIAGENS: { id: NonNullable<Resp['viagem']>[number]; nome: string; foto: string }[] = [
  { id: 'praia', nome: 'Praia', foto: 'Fernando de Noronha' },
  { id: 'historia', nome: 'História', foto: 'Ouro Preto' },
  { id: 'natureza', nome: 'Natureza', foto: 'Foz do Iguaçu' },
  { id: 'comida', nome: 'Comida', foto: 'aligre' },
];

const GASTO: Op[] = [{ id: 'ate100', nome: 'Até R$ 100' }, { id: 'ate250', nome: 'Até R$ 250' }, { id: 'ate500', nome: 'Até R$ 500' }, { id: 'mais', nome: 'Mais que isso' }];

/** As perguntas de cada pessoa, na ordem. A idade decide o miolo (dores de cada faixa). */
function passos(idade: number | null, r: Resp, pedirNascimento: boolean): Passo[] {
  const ela = r.genero === 'mulher';
  const lista: Passo[] = [];
  if (pedirNascimento) lista.push({ id: 'nascimento' });
  lista.push({ id: 'q', campo: 'genero', pergunta: 'Como você se identifica?', para: 'Ajusta as dicas de segurança.', ops: [
    { id: 'mulher', nome: 'Mulher' }, { id: 'homem', nome: 'Homem' }, { id: 'outro', nome: 'Outro' }, { id: 'nao_dizer', nome: 'Prefiro não dizer' }] });
  lista.push({ id: 'q', campo: 'companhia', pergunta: 'Com quem você costuma viajar?', para: 'Com amigos, a divisão de gastos já vem pronta.', ops: [
    { id: 'sozinho', nome: ela ? 'Sozinha' : 'Sozinho' }, { id: 'casal', nome: 'Em casal' }, { id: 'amigos', nome: 'Com amigos' },
    { id: 'criancas', nome: 'Com crianças' }, { id: 'idosos', nome: 'Com pais ou avós' }] });
  lista.push({ id: 'viagem' });
  const faixa = idade == null ? 'adulto' : idade <= 26 ? 'jovem' : idade <= 40 ? 'adulto' : idade <= 59 ? 'meio' : 'senior';
  if (faixa !== 'senior') lista.push({ id: 'q', campo: 'gasto', pergunta: 'Quanto dá para gastar por dia?', para: 'O roteiro cabe nesse valor.', ops: GASTO });
  if (faixa === 'jovem') lista.push({ id: 'q', campo: 'escondido', pergunta: 'Famosos do feed ou escondidos?', para: 'Muda os lugares que aparecem primeiro.', ops: [
    { id: 'famosos', nome: 'Os famosos' }, { id: 'escondidos', nome: 'Os que pouca gente conhece' }] });
  if (faixa === 'adulto') lista.push({ id: 'q', campo: 'trabalho', pergunta: 'Vai trabalhar durante a viagem?', para: 'O roteiro deixa horas livres.', ops: [
    { id: 'nao', nome: 'Não' }, { id: 'horas', nome: 'Umas horas' }, { id: 'todo_dia', nome: 'Todo dia' }] });
  if (faixa === 'meio') lista.push({ id: 'q', campo: 'planejado', pergunta: 'Na viagem, você é:', para: 'Roteiro completo ou só sugestões do dia.', ops: [
    { id: 'tudo', nome: 'Tudo planejado' }, { id: 'meio', nome: 'Meio a meio' }, { id: 'improviso', nome: 'De improviso' }] });
  if (faixa === 'senior' || r.companhia === 'idosos') lista.push({ id: 'q', campo: 'escadas', pergunta: 'Escadas e caminhadas longas?', para: 'O roteiro anda menos e evita subidas.', ops: [
    { id: 'sem_problema', nome: 'Sem problema' }, { id: 'evitar', nome: 'Prefiro evitar' }, { id: 'acessibilidade', nome: 'Preciso de acessibilidade' }] });
  if (faixa === 'senior') lista.push({ id: 'q', campo: 'ritmo', pergunta: 'Qual ritmo é o seu?', para: 'Menos paradas por dia, com descanso.', ops: [
    { id: 'pausas', nome: 'Com pausas' }, { id: 'cheio', nome: 'Dia cheio' }] });
  if (ela && r.companhia === 'sozinho') lista.push({ id: 'q', campo: 'voltar_cedo', pergunta: 'Sozinha, prefere voltar antes de escurecer?', para: 'O roteiro termina com a luz do dia.', ops: [
    { id: 'sim', nome: 'Prefiro' }, { id: 'tanto_faz', nome: 'Tanto faz' }] });
  lista.push({ id: 'q', campo: 'dieta', pergunta: 'Tem algo que você não come?', para: 'Restaurantes que não servem somem da lista.', ops: [
    { id: 'tudo', nome: 'Como de tudo' }, { id: 'vegetariana', nome: ela ? 'Sou vegetariana' : 'Sou vegetariano' },
    { id: 'vegana', nome: ela ? 'Sou vegana' : 'Sou vegano' }, { id: 'pescetariana', nome: 'Peixe sim, carne não' }] });
  lista.push({ id: 'fim' });
  return lista;
}

/** As respostas viram as preferências que o app já usa (Descobrir, roteiro, restaurantes). */
export function aplicarRespostas(base: Preferencias, r: Resp): Preferencias {
  const p: Preferencias = { ...base, gostos: [...base.gostos], evitar: [...base.evitar] };
  const gosto = (...g: Preferencias['gostos']) => { for (const x of g) if (!p.gostos.includes(x)) p.gostos.push(x); };
  const evitar = (...e: Preferencias['evitar']) => { for (const x of e) if (!p.evitar.includes(x)) p.evitar.push(x); };
  if (r.companhia === 'criancas') { gosto('parques'); evitar('festas'); }
  if (r.companhia === 'idosos') evitar('longos');
  if (r.viagem?.length) {
    const estilo = { praia: 'praia', historia: 'cultural', natureza: 'aventureiro', comida: 'gastronomico' } as const;
    p.estilo = r.viagem.length >= 3 ? 'equilibrado' : estilo[r.viagem[0]!];
    if (r.viagem.includes('historia')) gosto('museus');
    if (r.viagem.includes('natureza')) gosto('parques');
    if (r.viagem.includes('comida')) gosto('comer', 'feiras');
  }
  if (r.gasto) { p.orcamento = r.gasto === 'ate100' ? 'economico' : r.gasto === 'ate250' ? 'intermediario' : 'conforto'; p.gratuitos = r.gasto === 'ate100'; }
  if (r.escondido) { p.diferente = r.escondido === 'escondidos'; if (p.diferente) evitar('lotados'); }
  if (r.trabalho) p.ritmo = r.trabalho === 'todo_dia' ? 'calm' : 'balanced';
  if (r.planejado) p.ritmo = r.planejado === 'tudo' ? 'intense' : r.planejado === 'meio' ? 'balanced' : 'calm';
  if (r.escadas && r.escadas !== 'sem_problema') { evitar('longos'); if (r.escadas === 'acessibilidade') p.deslocamento = 'transporte'; }
  if (r.ritmo) p.ritmo = r.ritmo === 'pausas' ? 'calm' : 'balanced';
  if (r.voltar_cedo === 'sim') p.periodo = 'dia';
  if (r.dieta) p.dieta = r.dieta;
  return p;
}

/** O nome do perfil no fim: conta a história em duas palavras. */
function nomeDoPerfil(r: Resp): { titulo: string; foto: string } {
  const a = r.genero === 'mulher';
  const v = r.viagem ?? [];
  if (v.length === 1 && v[0] === 'praia') return { titulo: 'Pé na areia', foto: 'Fernando de Noronha' };
  if (v.length === 1 && v[0] === 'historia') return { titulo: a ? 'Caçadora de história' : 'Caçador de história', foto: 'Ouro Preto' };
  if (v.length === 1 && v[0] === 'natureza') return { titulo: a ? 'Exploradora da natureza' : 'Explorador da natureza', foto: 'Foz do Iguaçu' };
  if (v.length === 1 && v[0] === 'comida') return { titulo: a ? 'Boa de garfo' : 'Bom de garfo', foto: 'aligre' };
  return { titulo: a ? 'Curiosa do mundo' : 'Curioso do mundo', foto: VIAGENS.find((x) => x.id === v[0])?.foto ?? 'Rio de Janeiro' };
}

export function JeitoDeViajar() {
  const navegar = useNavigate();
  const [params] = useSearchParams();
  const completar = params.get('completar') === '1';
  const sessao = useSessao();
  const plano = usePlano();
  const { preferencias, definirPreferencias } = useViajante();
  const [nascimentoBanco, setNascimentoBanco] = useState<string | null | undefined>(undefined);
  const [r, setR] = useState<Resp>({});
  const [i, setI] = useState(0);
  const [data, setData] = useState('');
  const [erro, setErro] = useState('');
  const [tocado, setTocado] = useState<string | null>(null);

  useEffect(() => {
    if (!sessao) { setNascimentoBanco(null); return; }
    void linhaDoMeuPerfil(sessao.user.id).then(({ data: d }) => {
      const p = d as { birth_date?: string | null; gender?: Resp['genero'] | null } | null;
      setNascimentoBanco(p?.birth_date ?? null);
      if (p?.gender) setR((x) => ({ ...x, genero: x.genero ?? p.gender ?? undefined }));
    });
  }, [sessao]);

  const nascIso = nascimentoBanco ?? plano.nascimento;
  const nasc = deIso(nascIso);
  const idade = nasc ? idadeEm(nasc, new Date()) : null;
  // A data só é pedida aqui se o perfil ainda não a tem (conta antiga, Google). Fica guardada já na resposta.
  const lista = useMemo(() => passos(idade, r, nascimentoBanco === null && !plano.nascimento), [idade, r, nascimentoBanco, plano.nascimento]);
  const passo = lista[Math.min(i, lista.length - 1)]!;

  // Conta nova: a data veio do cadastro e ainda não está no perfil. Grava já.
  useEffect(() => {
    if (sessao && nascimentoBanco === null && plano.nascimento) {
      void supabase.from('profiles').update({ birth_date: plano.nascimento }).eq('user_id', sessao.user.id).then(() => perfilCompletoMudou());
      setNascimentoBanco(plano.nascimento);
    }
  }, [sessao, nascimentoBanco, plano.nascimento]);

  const avancar = () => setI((x) => Math.min(x + 1, lista.length - 1));
  const voltar = () => setI((x) => Math.max(x - 1, 0));

  const guardarNascimento = async () => {
    const d = lerData(data);
    if (!d || !dataPlausivel(d, new Date())) { setErro('Confira a data.'); return; }
    plano.atualizar({ nascimento: paraIso(d), maior18: maiorDe18(d, new Date()) });
    if (sessao) await supabase.from('profiles').update({ birth_date: paraIso(d) }).eq('user_id', sessao.user.id);
    perfilCompletoMudou();
    if (!maiorDe18(d, new Date())) { navegar('/menor-de-18', { replace: true }); return; }
    setNascimentoBanco(paraIso(d));
    setErro('');
    setI(0);
  };

  const escolher = (campo: keyof Resp, valor: string) => {
    setTocado(valor);
    setR((x) => ({ ...x, [campo]: valor }));
    if (campo === 'genero' && sessao) void supabase.from('profiles').update({ gender: valor }).eq('user_id', sessao.user.id);
    // Um toque e já segue (o cartão marcado aparece por um instante).
    window.setTimeout(() => { setTocado(null); avancar(); }, 260);
  };

  const concluir = async () => {
    await definirPreferencias(aplicarRespostas(preferencias ?? PADRAO, r));
    if (sessao) await supabase.from('travel_preferences').update({ respostas: { ...r, versao: 1 } }).eq('user_id', sessao.user.id);
    navegar(completar ? '/inicio' : '/bem-vindo', { replace: true });
  };

  if (nascimentoBanco === undefined) return <main className="tela jeito" data-tela="jeito" />;

  const total = lista.length - 1; // o fim não conta
  const pulavel = passo.id !== 'nascimento' && passo.id !== 'fim';

  return (
    <main className="tela jeito" data-tela="jeito">
      {passo.id !== 'fim' ? (
        <div className="jeito-topo">
          {i > 0 && passo.id !== 'nascimento' ? (
            <button type="button" className="r-btn jeito-volta" aria-label="Pergunta anterior" onClick={voltar}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
            </button>
          ) : <span className="jeito-volta" />}
          <div className="jeito-trilha" role="progressbar" aria-label="Seu jeito de viajar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={i}>
            {Array.from({ length: total }, (_, k) => <span key={k} className={k < i ? 'feito' : k === i ? 'agora' : ''} />)}
          </div>
          {pulavel ? <button type="button" className="r-btn jeito-pular" onClick={avancar}>Pular</button> : <span className="jeito-pular" />}
        </div>
      ) : null}

      {passo.id === 'nascimento' ? (
        <section className="jeito-passo" key="nascimento">
          <h1>Quando você nasceu?</h1>
          <p className="jeito-para">As perguntas mudam com a sua idade. Só você vê.</p>
          <input id="jeito-nascimento" className="jeito-data" inputMode="numeric" autoComplete="bday" placeholder="dd / mm / aaaa" aria-label="Data de nascimento"
            value={data} onChange={(e) => { setData(mascararData(e.target.value)); setErro(''); }} onKeyDown={(e) => { if (e.key === 'Enter') void guardarNascimento(); }} />
          {erro ? <p className="jeito-erro" role="alert">{erro}</p> : null}
          <div className="jeito-acao"><BotaoPrincipal onClick={() => void guardarNascimento()} disabled={data.replace(/\D/g, '').length !== 8}>Continuar</BotaoPrincipal></div>
        </section>
      ) : passo.id === 'viagem' ? (
        <section className="jeito-passo" key="viagem">
          <h1>Qual dessas é a sua viagem?</h1>
          <p className="jeito-para">Escolha quantas quiser. Muda o que você vê primeiro.</p>
          <div className="jeito-fotos">
            {VIAGENS.map((v) => {
              const marcada = r.viagem?.includes(v.id) ?? false;
              return (
                <button key={v.id} type="button" className={marcada ? 'r-btn jeito-foto marcada' : 'r-btn jeito-foto'} aria-pressed={marcada}
                  onClick={() => setR((x) => ({ ...x, viagem: marcada ? (x.viagem ?? []).filter((y) => y !== v.id) : [...(x.viagem ?? []), v.id] }))}>
                  <FotoDestino nome={v.foto} credito={false} />
                  <span className="jeito-foto-nome">{v.nome}</span>
                  <span className="jeito-foto-marca" aria-hidden="true" />
                </button>
              );
            })}
          </div>
          <div className="jeito-acao"><BotaoPrincipal onClick={avancar} disabled={!r.viagem?.length}>Continuar</BotaoPrincipal></div>
        </section>
      ) : passo.id === 'fim' ? (
        (() => {
          const perfil = nomeDoPerfil(r);
          const linha = [
            r.companhia ? { sozinho: r.genero === 'mulher' ? 'Sozinha' : 'Sozinho', casal: 'Em casal', amigos: 'Com amigos', criancas: 'Com crianças', idosos: 'Com pais ou avós' }[r.companhia] : null,
            r.gasto ? GASTO.find((g) => g.id === r.gasto)?.nome + ' por dia' : null,
            r.escadas && r.escadas !== 'sem_problema' ? 'Sem subidas' : null,
            r.dieta && r.dieta !== 'tudo' ? { vegetariana: 'Vegetariano', vegana: 'Vegano', pescetariana: 'Peixe sim', tudo: '' }[r.dieta] : null,
          ].filter(Boolean) as string[];
          return (
            <section className="jeito-fim" key="fim">
              <div className="jeito-fim-foto"><FotoDestino nome={perfil.foto} credito={false} prioridade /></div>
              <div className="jeito-fim-texto">
                <p className="jeito-fim-rotulo">Seu jeito de viajar</p>
                <h1>{perfil.titulo}</h1>
                {linha.length ? <ul className="jeito-fim-tags">{linha.map((t) => <li key={t}>{t}</li>)}</ul> : null}
                <div className="jeito-acao"><BotaoPrincipal onClick={() => void concluir()}>Ver lugares para mim</BotaoPrincipal></div>
              </div>
            </section>
          );
        })()
      ) : (
        <section className="jeito-passo" key={passo.campo}>
          <h1>{passo.pergunta}</h1>
          <p className="jeito-para">{passo.para}</p>
          <div className="jeito-ops" role="radiogroup" aria-label={passo.pergunta}>
            {passo.ops.map((o) => {
              const marcada = tocado === o.id || (tocado === null && (r as Record<string, unknown>)[passo.campo] === o.id);
              return (
                <button key={o.id} type="button" role="radio" aria-checked={marcada} className={marcada ? 'r-btn jeito-op marcada' : 'r-btn jeito-op'} onClick={() => escolher(passo.campo, o.id)}>
                  {o.nome}
                </button>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
