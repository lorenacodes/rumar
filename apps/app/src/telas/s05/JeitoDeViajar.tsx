import { useEffect, useMemo, useState, type ReactNode } from 'react';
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
import { Check } from '../../ui/check';
import { FotoDestino } from '../../ui/foto';
import '../../styles/jeito.css';

/**
 * "Seu jeito de viajar" (31/12, D-184). Uma pergunta por tela, cada uma com a sua cor da paleta, um toque
 * para responder, todas puláveis menos a data de nascimento. As perguntas mudam com a idade, com quem viaja
 * e o gênero (maiores dores de cada faixa, pesquisa de 31/12). Toda resposta muda algo no app: vira
 * preferência (Descobrir, roteiro, restaurantes) e fica crua em travel_preferences.respostas.
 * No fim: cidades com a cara da pessoa e o que já mudou no app.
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

type Tema = 'terracota' | 'amarelo' | 'verde' | 'noite' | 'creme';
type Op = { id: string; nome: string; sub?: string; icone?: ReactNode };
type Campo = Exclude<keyof Resp, 'viagem'>;
type Passo =
  | { id: 'nascimento' }
  | { id: 'viagem' }
  | { id: 'fim' }
  | { id: 'q'; campo: Campo; pergunta: string; para: string; ops: Op[]; grade?: boolean };

const TEMA: Record<string, Tema> = {
  nascimento: 'terracota', genero: 'creme', companhia: 'amarelo', viagem: 'creme', gasto: 'verde', escondido: 'noite',
  trabalho: 'noite', planejado: 'noite', escadas: 'verde', ritmo: 'amarelo', voltar_cedo: 'noite', dieta: 'terracota', fim: 'creme',
};

const tr = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
const I = {
  um: <svg viewBox="0 0 32 32" {...tr}><circle cx="16" cy="10" r="4.5" /><path d="M8 27c.8-6 4-9 8-9s7.2 3 8 9" /></svg>,
  dois: <svg viewBox="0 0 32 32" {...tr}><circle cx="11.5" cy="11" r="4" /><circle cx="21" cy="11" r="4" /><path d="M4 27c.6-5 3.6-8 7.5-8 2 0 3.5.6 4.5 1.6M28 27c-.6-5-3.4-8-7-8-3.8 0-6.6 3-7.2 8" /></svg>,
  grupo: <svg viewBox="0 0 32 32" {...tr}><circle cx="16" cy="9.5" r="3.6" /><circle cx="7" cy="13" r="3" /><circle cx="25" cy="13" r="3" /><path d="M9.5 27c.5-5 3-8 6.5-8s6 3 6.5 8M2 26c.3-3.5 2-5.6 5-5.6M30 26c-.3-3.5-2-5.6-5-5.6" /></svg>,
  crianca: <svg viewBox="0 0 32 32" {...tr}><circle cx="11" cy="8.5" r="3.8" /><circle cx="22" cy="15" r="2.8" /><path d="M4 27c.7-5.4 3.3-8.6 7-8.6 2.4 0 4.3 1.3 5.5 3.6M17 27c.4-3.3 2.2-5.3 5-5.3s4.6 2 5 5.3" /></svg>,
  avos: <svg viewBox="0 0 32 32" {...tr}><circle cx="13" cy="9" r="4" /><path d="M6 27c.7-5.6 3.3-8.8 7-8.8s6.3 3.2 7 8.8" /><path d="M24 14v13M24 14c0-2 1.2-3 2.6-3" /></svg>,
  mulher: <svg viewBox="0 0 32 32" {...tr}><circle cx="16" cy="12" r="6" /><path d="M16 18v10M11.5 23.5h9" /></svg>,
  homem: <svg viewBox="0 0 32 32" {...tr}><circle cx="13" cy="19" r="6" /><path d="M17.5 14.5L26 6M19.5 6H26v6.5" /></svg>,
  outro: <svg viewBox="0 0 32 32" {...tr}><circle cx="16" cy="16" r="6" /><path d="M16 4v6M16 22v6M4 16h6M22 16h6" /></svg>,
  sigilo: <svg viewBox="0 0 32 32" {...tr}><rect x="8" y="14" width="16" height="12" rx="3" /><path d="M11.5 14v-3.5a4.5 4.5 0 0 1 9 0V14" /></svg>,
  prato: <svg viewBox="0 0 32 32" {...tr}><circle cx="16" cy="17" r="8.5" /><circle cx="16" cy="17" r="4.5" /><path d="M4 6v7M6.5 6v7M4 9.5h2.5M5.2 13v13M28 6c-2 1.6-2.6 4-2.6 7h2.6v13" /></svg>,
  folha: <svg viewBox="0 0 32 32" {...tr}><path d="M7 25C7 13 14 6 26 6c0 12-7 19-19 19z" /><path d="M7 25L19 13" /></svg>,
  broto: <svg viewBox="0 0 32 32" {...tr}><path d="M16 27V15M16 15c0-5-3.5-8-9-8 0 5 3.5 8 9 8zM16 18c0-4.5 3-7.5 8.5-7.5 0 4.5-3 7.5-8.5 7.5z" /></svg>,
  peixe: <svg viewBox="0 0 32 32" {...tr}><path d="M4 16c4-5 9-7 14-7 4 0 7 3 9 7-2 4-5 7-9 7-5 0-10-2-14-7zM4 16l-1-5M4 16l-1 5" /><circle cx="21" cy="14.5" r="1.2" /></svg>,
};

const VIAGENS: { id: NonNullable<Resp['viagem']>[number]; nome: string; foto: string }[] = [
  { id: 'praia', nome: 'Praia', foto: 'Fernando de Noronha' },
  { id: 'historia', nome: 'História', foto: 'Ouro Preto' },
  { id: 'natureza', nome: 'Natureza', foto: 'Foz do Iguaçu' },
  { id: 'comida', nome: 'Comida', foto: 'aligre' },
];

/** Cidades com foto no app, por tipo de viagem (curadoria do voalar). Brasil primeiro. */
const CIDADES: Record<NonNullable<Resp['viagem']>[number], { id: string; nome: string; fora?: boolean }[]> = {
  praia: [{ id: 'br-2605459', nome: 'Fernando de Noronha' }, { id: 'br-2704302', nome: 'Maceió' }, { id: 'br-4205407', nome: 'Florianópolis' }, { id: 'br-2800308', nome: 'Aracaju' }],
  historia: [{ id: 'br-3146107', nome: 'Ouro Preto' }, { id: 'br-2927408', nome: 'Salvador' }, { id: 'br-2706703', nome: 'Penedo' }, { id: 'pt-lisboa', nome: 'Lisboa', fora: true }, { id: 'it-roma', nome: 'Roma', fora: true }],
  natureza: [{ id: 'br-4108304', nome: 'Foz do Iguaçu' }, { id: 'br-5002209', nome: 'Bonito' }, { id: 'br-4309100', nome: 'Gramado' }, { id: 'cl-santiago', nome: 'Santiago', fora: true }],
  comida: [{ id: 'br-2611606', nome: 'Recife' }, { id: 'br-3550308', nome: 'São Paulo' }, { id: 'fr-paris', nome: 'Paris', fora: true }, { id: 'ar-buenos-aires', nome: 'Buenos Aires', fora: true }],
};

function cidadesPara(r: Resp): { id: string; nome: string }[] {
  const tipos = r.viagem?.length ? r.viagem : (['praia', 'historia', 'natureza'] as const);
  // Orçamento curto: só Brasil (passagem para fora pesa mais que o dia).
  const soBrasil = r.gasto === 'ate100' || r.gasto === 'ate250';
  const filas = tipos.map((t) => CIDADES[t].filter((c) => !soBrasil || !c.fora));
  const saida: { id: string; nome: string }[] = [];
  for (let k = 0; saida.length < 3 && k < 6; k++) for (const f of filas) { const c = f[k]; if (c && saida.length < 3 && !saida.some((x) => x.id === c.id)) saida.push(c); }
  return saida;
}

const GASTO: Op[] = [
  { id: 'ate100', nome: 'R$ 100', sub: 'por dia, ou menos' }, { id: 'ate250', nome: 'R$ 250', sub: 'por dia' },
  { id: 'ate500', nome: 'R$ 500', sub: 'por dia' }, { id: 'mais', nome: 'Mais', sub: 'sem contar muito' }];

/** As perguntas de cada pessoa, na ordem. A idade decide o miolo (dores de cada faixa). */
function passos(idade: number | null, r: Resp, pedirNascimento: boolean): Passo[] {
  const ela = r.genero === 'mulher';
  const lista: Passo[] = [];
  if (pedirNascimento) lista.push({ id: 'nascimento' });
  lista.push({ id: 'q', campo: 'genero', pergunta: 'Como você se identifica?', para: 'Ajusta as dicas de segurança.', grade: true, ops: [
    { id: 'mulher', nome: 'Mulher', icone: I.mulher }, { id: 'homem', nome: 'Homem', icone: I.homem }, { id: 'outro', nome: 'Outro', icone: I.outro }, { id: 'nao_dizer', nome: 'Prefiro não dizer', icone: I.sigilo }] });
  lista.push({ id: 'q', campo: 'companhia', pergunta: 'Com quem você costuma viajar?', para: 'Muda o roteiro e os lugares sugeridos.', grade: true, ops: [
    { id: 'sozinho', nome: ela ? 'Sozinha' : 'Sozinho', icone: I.um }, { id: 'casal', nome: 'Em casal', icone: I.dois }, { id: 'amigos', nome: 'Com amigos', icone: I.grupo },
    { id: 'criancas', nome: 'Com crianças', icone: I.crianca }, { id: 'idosos', nome: 'Com pais ou avós', icone: I.avos }] });
  lista.push({ id: 'viagem' });
  const faixa = idade == null ? 'adulto' : idade <= 26 ? 'jovem' : idade <= 40 ? 'adulto' : idade <= 59 ? 'meio' : 'senior';
  if (faixa !== 'senior') lista.push({ id: 'q', campo: 'gasto', pergunta: 'Quanto dá para gastar por dia?', para: 'Sem passagem e hotel. O roteiro cabe nisso.', grade: true, ops: GASTO });
  if (faixa === 'jovem') lista.push({ id: 'q', campo: 'escondido', pergunta: 'Famosos do feed ou escondidos?', para: 'Muda os lugares que aparecem primeiro.', ops: [
    { id: 'famosos', nome: 'Os famosos', sub: 'Quero a foto que todo mundo tira' }, { id: 'escondidos', nome: 'Os escondidos', sub: 'Onde pouca gente vai' }] });
  if (faixa === 'adulto') lista.push({ id: 'q', campo: 'trabalho', pergunta: 'Vai trabalhar durante a viagem?', para: 'O roteiro deixa horas livres.', ops: [
    { id: 'nao', nome: 'Não, é férias', sub: 'Dia livre para passear' }, { id: 'horas', nome: 'Umas horas', sub: 'Passeios de manhã ou à tarde' }, { id: 'todo_dia', nome: 'Todo dia', sub: 'Roteiro leve, fim do dia livre' }] });
  if (faixa === 'meio') lista.push({ id: 'q', campo: 'planejado', pergunta: 'Na viagem, você é:', para: 'Roteiro completo ou só o essencial.', ops: [
    { id: 'tudo', nome: 'Tudo planejado', sub: 'Cada hora no lugar' }, { id: 'meio', nome: 'Meio a meio', sub: 'O principal e espaço livre' }, { id: 'improviso', nome: 'De improviso', sub: 'Só sugestões do dia' }] });
  if (faixa === 'senior' || r.companhia === 'idosos') lista.push({ id: 'q', campo: 'escadas', pergunta: 'Escadas e caminhadas longas?', para: 'O roteiro anda menos e evita subidas.', ops: [
    { id: 'sem_problema', nome: 'Sem problema', sub: 'Pode andar à vontade' }, { id: 'evitar', nome: 'Prefiro evitar', sub: 'Menos caminhada, mais transporte' }, { id: 'acessibilidade', nome: 'Preciso de acessibilidade', sub: 'Sem escadas no caminho' }] });
  if (faixa === 'senior') lista.push({ id: 'q', campo: 'ritmo', pergunta: 'Qual ritmo é o seu?', para: 'Menos paradas por dia, com descanso.', ops: [
    { id: 'pausas', nome: 'Com pausas', sub: 'Descanso depois do almoço' }, { id: 'cheio', nome: 'Dia cheio', sub: 'Aproveitar cada hora' }] });
  if (ela && r.companhia === 'sozinho') lista.push({ id: 'q', campo: 'voltar_cedo', pergunta: 'Sozinha, prefere voltar antes de escurecer?', para: 'O roteiro termina com a luz do dia.', ops: [
    { id: 'sim', nome: 'Prefiro', sub: 'Programas de noite ficam de fora' }, { id: 'tanto_faz', nome: 'Tanto faz', sub: 'Pode ter programa à noite' }] });
  lista.push({ id: 'q', campo: 'dieta', pergunta: 'O que vai no seu prato?', para: 'Restaurantes que não servem somem da lista.', grade: true, ops: [
    { id: 'tudo', nome: 'De tudo', icone: I.prato }, { id: 'vegetariana', nome: ela ? 'Vegetariana' : 'Vegetariano', icone: I.folha },
    { id: 'vegana', nome: ela ? 'Vegana' : 'Vegano', icone: I.broto }, { id: 'pescetariana', nome: 'Peixe sim, carne não', icone: I.peixe }] });
  lista.push({ id: 'fim' });
  return lista;
}

const PADRAO: Preferencias = {
  estilo: 'equilibrado', gostos: [], ritmo: 'balanced', evitar: [], orcamento: 'intermediario',
  gratuitos: false, periodo: 'ambos', local: false, deslocamento: 'ambos',
  dieta: 'tudo', cozinhasAmo: [], cozinhasEvito: [], provar: true, networking: false, area: null,
  refeicoes: ['cafe', 'almoco', 'jantar'],
};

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

/** O que mudou no app com as respostas (só o que de fato muda). */
function ajustes(r: Resp): string[] {
  const nomes = { praia: 'praia', historia: 'história', natureza: 'natureza', comida: 'comida' };
  const a: string[] = [];
  if (r.viagem?.length) a.push(`Descobrir abre com ${r.viagem.map((v) => nomes[v]).join(', ').replace(/, ([^,]*)$/, ' e $1')}`);
  if (r.gasto === 'ate100') a.push('Programas grátis e baratos primeiro');
  else if (r.gasto) a.push('Lugares no seu orçamento');
  if (r.escondido === 'escondidos') a.push('Menos lugares lotados');
  if (r.companhia === 'criancas') a.push('Parques e nada de balada');
  if (r.escadas && r.escadas !== 'sem_problema') a.push('Menos caminhada e subida');
  else if (r.companhia === 'idosos') a.push('Caminhadas mais curtas');
  if (r.ritmo === 'pausas' || r.trabalho === 'todo_dia' || r.planejado === 'improviso') a.push('Roteiro mais leve, com pausas');
  if (r.planejado === 'tudo') a.push('Roteiro completo, hora a hora');
  if (r.voltar_cedo === 'sim') a.push('Roteiro termina antes de escurecer');
  if (r.dieta && r.dieta !== 'tudo') a.push({ vegetariana: 'Restaurantes com prato sem carne', vegana: 'Restaurantes com prato vegano', pescetariana: 'Restaurantes com peixe e sem carne', tudo: '' }[r.dieta]);
  return a.slice(0, 4);
}

function nomeDoPerfil(r: Resp): string {
  const a = r.genero === 'mulher';
  const v = r.viagem ?? [];
  if (v.length === 1 && v[0] === 'praia') return 'Pé na areia';
  if (v.length === 1 && v[0] === 'historia') return a ? 'Caçadora de história' : 'Caçador de história';
  if (v.length === 1 && v[0] === 'natureza') return a ? 'Exploradora da natureza' : 'Explorador da natureza';
  if (v.length === 1 && v[0] === 'comida') return a ? 'Boa de garfo' : 'Bom de garfo';
  return a ? 'Curiosa do mundo' : 'Curioso do mundo';
}

export function JeitoDeViajar() {
  const navegar = useNavigate();
  const [params] = useSearchParams();
  const completar = params.get('completar') === '1';
  const sessao = useSessao();
  const plano = usePlano();
  const { preferencias, definirPreferencias } = useViajante();
  const [nascimentoBanco, setNascimentoBanco] = useState<string | null | undefined>(undefined);
  const [nome, setNome] = useState('');
  const [r, setR] = useState<Resp>({});
  const [i, setI] = useState(0);
  const [data, setData] = useState('');
  const [erro, setErro] = useState('');
  const [tocado, setTocado] = useState<string | null>(null);

  useEffect(() => {
    if (!sessao) { setNascimentoBanco(null); return; }
    void linhaDoMeuPerfil(sessao.user.id).then(({ data: d }) => {
      const p = d as { birth_date?: string | null; gender?: Resp['genero'] | null; display_name?: string | null } | null;
      setNascimentoBanco(p?.birth_date ?? null);
      setNome((p?.display_name ?? '').split(' ')[0] ?? '');
      if (p?.gender) setR((x) => ({ ...x, genero: x.genero ?? p.gender ?? undefined }));
    });
  }, [sessao]);

  const nasc = deIso(nascimentoBanco ?? plano.nascimento);
  const idade = nasc ? idadeEm(nasc, new Date()) : null;
  // A data só é pedida aqui se o perfil ainda não a tem (conta antiga, Google).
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

  const escolher = (campo: Campo, valor: string) => {
    setTocado(valor);
    setR((x) => ({ ...x, [campo]: valor }));
    if (campo === 'genero' && sessao) void supabase.from('profiles').update({ gender: valor }).eq('user_id', sessao.user.id);
    window.setTimeout(() => { setTocado(null); avancar(); }, 280);
  };

  const guardar = async () => {
    await definirPreferencias(aplicarRespostas(preferencias ?? PADRAO, r));
    if (sessao) await supabase.from('travel_preferences').update({ respostas: { ...r, versao: 1 } }).eq('user_id', sessao.user.id);
  };
  const concluir = async (destino?: string) => {
    await guardar();
    navegar(destino ?? (completar ? '/inicio' : '/bem-vindo'), { replace: true });
  };

  if (nascimentoBanco === undefined) return <main className="tela jeito" data-tela="jeito" data-tema="terracota" />;

  const chave = passo.id === 'q' ? passo.campo : passo.id;
  const tema = TEMA[chave] ?? 'creme';
  const total = lista.length - 1;
  const pulavel = passo.id !== 'nascimento' && passo.id !== 'fim';

  if (passo.id === 'fim') {
    const cidades = cidadesPara(r);
    const feitos = ajustes(r);
    return (
      <main className="tela jeito jeito--fim" data-tela="jeito" data-tema="creme">
        <section className="jeito-fim" key="fim">
          <p className="jeito-fim-rotulo">{nome ? `Pronto, ${nome}. Você é` : 'Pronto. Você é'}</p>
          <h1>{nomeDoPerfil(r)}</h1>
          <h2 className="jeito-fim-sub">Cidades com a sua cara</h2>
          <ul className="jeito-cidades">
            {cidades.map((c, k) => (
              <li key={c.id} style={{ animationDelay: `${0.15 + k * 0.12}s` }}>
                <button type="button" className="r-btn" onClick={() => void concluir(`/descobrir?d=${c.id}`)} aria-label={`Ver ${c.nome}`}>
                  <FotoDestino nome={c.nome} credito={false} prioridade={k === 0} />
                  <span>{c.nome}</span>
                </button>
              </li>
            ))}
          </ul>
          {feitos.length ? (
            <>
              <h2 className="jeito-fim-sub">Já ajustamos para você</h2>
              <ul className="jeito-ajustes">
                {feitos.map((t, k) => <li key={t} style={{ animationDelay: `${0.5 + k * 0.1}s` }}><span aria-hidden="true"><Check /></span>{t}</li>)}
              </ul>
            </>
          ) : null}
          <div className="jeito-acao"><button type="button" className="r-btn jeito-cta" onClick={() => void concluir()}>Começar a explorar</button></div>
        </section>
      </main>
    );
  }

  return (
    <main className="tela jeito" data-tela="jeito" data-tema={tema}>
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

      {passo.id === 'nascimento' ? (
        <section className="jeito-passo" key="nascimento">
          <h1>Quando você nasceu?</h1>
          <p className="jeito-para">As perguntas mudam com a sua idade. Só você vê.</p>
          <input id="jeito-nascimento" className="jeito-data" inputMode="numeric" autoComplete="bday" placeholder="dd / mm / aaaa" aria-label="Data de nascimento"
            value={data} onChange={(e) => { setData(mascararData(e.target.value)); setErro(''); }} onKeyDown={(e) => { if (e.key === 'Enter') void guardarNascimento(); }} />
          {erro ? <p className="jeito-erro" role="alert">{erro}</p> : null}
          {nasc === null && data.replace(/\D/g, '').length === 8 && lerData(data) ? <p className="jeito-idade">{idadeEm(lerData(data)!, new Date())} anos</p> : null}
          <div className="jeito-acao"><button type="button" className="r-btn jeito-cta" onClick={() => void guardarNascimento()} disabled={data.replace(/\D/g, '').length !== 8}>Continuar</button></div>
        </section>
      ) : passo.id === 'viagem' ? (
        <section className="jeito-passo" key="viagem">
          <h1>Qual dessas é a sua viagem?</h1>
          <p className="jeito-para">Escolha quantas quiser.</p>
          <div className="jeito-fotos">
            {VIAGENS.map((v, k) => {
              const marcada = r.viagem?.includes(v.id) ?? false;
              return (
                <button key={v.id} type="button" className={marcada ? 'r-btn jeito-foto marcada' : 'r-btn jeito-foto'} aria-pressed={marcada} style={{ animationDelay: `${k * 0.06}s` }}
                  onClick={() => setR((x) => ({ ...x, viagem: marcada ? (x.viagem ?? []).filter((y) => y !== v.id) : [...(x.viagem ?? []), v.id] }))}>
                  <FotoDestino nome={v.foto} credito={false} />
                  <span className="jeito-foto-nome">{v.nome}</span>
                  <span className="jeito-foto-marca" aria-hidden="true" />
                </button>
              );
            })}
          </div>
          <div className="jeito-acao"><button type="button" className="r-btn jeito-cta" onClick={avancar} disabled={!r.viagem?.length}>Continuar</button></div>
        </section>
      ) : (
        <section className="jeito-passo" key={passo.campo}>
          <h1>{passo.pergunta}</h1>
          <p className="jeito-para">{passo.para}</p>
          <div className={passo.grade ? 'jeito-ops jeito-ops--grade' : 'jeito-ops'} role="radiogroup" aria-label={passo.pergunta}>
            {passo.ops.map((o, k) => {
              const marcada = tocado === o.id || (tocado === null && (r as Record<string, unknown>)[passo.campo] === o.id);
              return (
                <button key={o.id} type="button" role="radio" aria-checked={marcada} style={{ animationDelay: `${k * 0.05}s` }}
                  className={marcada ? 'r-btn jeito-op marcada' : 'r-btn jeito-op'} onClick={() => escolher(passo.campo, o.id)}>
                  {o.icone ? <span className="jeito-op-icone" aria-hidden="true">{o.icone}</span> : null}
                  <span className="jeito-op-nome">{o.nome}</span>
                  {o.sub ? <small>{o.sub}</small> : null}
                </button>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
