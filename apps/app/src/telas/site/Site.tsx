import { Logo } from '../../ui/logo';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import '../../styles/site.css';
import FOTOS_EMBUTIDAS from '../../dados/fotos.json';
import { FotoDestino } from '../../ui/foto';
import { supabase } from '../../lib/supabase';

/**
 * Página de apresentação do site (22/11, pedido da fundadora): o que o app faz, com "Entrar" e "Criar conta"
 * no topo. Aparece só no navegador, para quem não tem conta aberta; no app do celular vai direto ao Início.
 * Não está no design do Fluxo Unificado: usa os mesmos tokens, fontes e textos curtos do app.
 */
// D-100: quatro coisas, frase curta. Avaliações de quem foi (estrelas, comentário e foto) é o foco do app.
const RECURSOS = [
  { t: 'Avaliações de quem foi', d: 'Notas e fotos de quem já esteve lá.', foto: 'bouillon-chartier' },
  { t: 'Roteiro do seu jeito', d: 'O que só existe em cada lugar, dia a dia.', foto: 'Paris', pos: '22% 50%' },
  { t: 'Quanto custa de verdade', d: 'Passagem, hotel, comida e quanto guardar.', foto: 'Florianópolis' },
  { t: 'Viagem com amigos', d: 'Planejem juntos e dividam os gastos.', foto: 'Fernando de Noronha' },
];
const FOTOS = ['Rio de Janeiro', 'Lisboa', 'Salvador'];
// Fotos que trocam no topo (pedido da fundadora, 25/12): todos os destinos com foto guardada no app (Wikimedia Commons,
// arquivo local), embaralhados; nenhum se repete até mostrar todos.
const EMBUTIDAS = FOTOS_EMBUTIDAS as Record<string, { arquivo?: string }>;
// Só as fotos que dão vontade de ir: coloridas, com luz e grandes o bastante para a tela cheia do celular
// (ficaram de fora as nubladas, escuras ou pequenas: Penedo, Ouro Preto, Santiago, Nova York, Itália...).
const DO_TOPO = ['Rio de Janeiro', 'Fernando de Noronha', 'Paris', 'Lisboa', 'Cascais', 'Florianópolis', 'Lagos', 'Barcelona',
  'Salvador', 'Roma', 'Bonito', 'Campos do Jordão', 'Foz do Iguaçu', 'São Paulo'];
// Sem as fotos dos recursos, para nenhuma aparecer duas vezes na página.
const CIDADES_COM_FOTO = DO_TOPO.filter((n) => EMBUTIDAS[n]?.arquivo && !RECURSOS.some((r) => r.foto === n));
const embaralhar = <T,>(l: T[]) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; } return a; };
const srcDe = (n: string) => `${import.meta.env.BASE_URL}${EMBUTIDAS[n]!.arquivo}`;

/** Peixes e anta num rio de água cristalina (vídeo do Pexels, escolhido pela fundadora em 25/12). Só carrega e roda
 *  quando a faixa aparece na tela; com "reduzir movimento", fica a foto parada. */
function VideoDoRio() {
  const ref = useRef<HTMLVideoElement>(null);
  const [ligado, setLigado] = useState(false);
  useEffect(() => {
    const v = ref.current;
    if (!v || typeof IntersectionObserver === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const obs = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting) { setLigado(true); v.muted = true; void v.play().catch(() => undefined); } else v.pause();
    }, { rootMargin: '200px' });
    obs.observe(v);
    return () => obs.disconnect();
  }, []);
  const base = import.meta.env.BASE_URL;
  return (
    <video ref={ref} className={`site-faixa-video${ligado ? ' ligado' : ''}`} muted loop playsInline preload="none" aria-hidden="true"
      onPlaying={(e) => e.currentTarget.classList.add('rodando')}>
      <source src={`${base}videos/peixes.mp4`} type="video/mp4" />
    </video>
  );
}

/** Três fotos; a cada 2,6 s uma delas troca (em rodízio), com fade e zoom lento. Respeita "reduzir movimento". */
function FotosQueTrocam({ aoTrocar }: { aoTrocar?: (cidade: string) => void }) {
  const [vis, setVis] = useState<string[]>(() => {
    const ini = FOTOS.filter((n) => CIDADES_COM_FOTO.includes(n));
    return ini.length === 3 ? ini : embaralhar(CIDADES_COM_FOTO).slice(0, 3);
  });
  const [ant, setAnt] = useState<(string | null)[]>([null, null, null]);
  const fila = useRef<string[]>([]);
  const vez = useRef(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || CIDADES_COM_FOTO.length < 4) return;
    const proxima = (agora: string[]) => {
      if (!fila.current.length) fila.current = embaralhar(CIDADES_COM_FOTO.filter((n) => !agora.includes(n)));
      const n = fila.current.shift()!;
      new Image().src = srcDe(fila.current[0] ?? n); // pré-carrega a seguinte
      return n;
    };
    // Celular: uma foto grande só (a primeira), que troca a cada 3,5 s. Computador: três, em rodízio.
    const umaSo = window.matchMedia?.('(max-width: 699px)').matches ?? false;
    const t = window.setInterval(() => {
      if (document.hidden) return;
      setVis((agora) => {
        const k = umaSo ? 0 : vez.current % 3; vez.current++;
        let n = proxima(agora); if (agora.includes(n)) n = proxima(agora);
        setAnt((a) => a.map((x, i) => (i === k ? agora[k]! : x)));
        return agora.map((x, i) => (i === k ? n : x));
      });
    }, umaSo ? 5000 : 2600);
    return () => window.clearInterval(t);
  }, []);
  useEffect(() => { if (vis[0]) aoTrocar?.(vis[0]); }, [vis, aoTrocar]);
  return (
    <div className="site-fotos" aria-hidden="true">
      {vis.map((n, k) => (
        <div key={k} className="site-foto">
          {ant[k] && ant[k] !== n ? <img key={`a-${ant[k]}`} className="site-foto-img sai" src={srcDe(ant[k]!)} alt="" /> : null}
          <img key={n} className="site-foto-img entra" src={srcDe(n)} alt="" />
          <span key={`t-${n}`} className="site-foto-nome">{n}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * 27/12 (pedido da fundadora, inspirado em telas de entrada com foto inteira): a cidade da foto já vira o começo
 * de uma viagem, com os lugares que mais aparecem na Wikipédia dela (dado real, da nossa base). Sem números inventados.
 */
const CATEGORIAS_CARTAO = ['atracoes', 'historico', 'natureza', 'praias', 'museus', 'parques', 'mirantes', 'cultura'];
const cacheCartao = new Map<string, string[]>();
function CartaoViagem({ cidade }: { cidade: string }) {
  const [lugares, setLugares] = useState<string[]>(cacheCartao.get(cidade) ?? []);
  useEffect(() => {
    let vivo = true;
    setLugares(cacheCartao.get(cidade) ?? []);
    if (cacheCartao.has(cidade)) return;
    void (async () => {
      const { data: d } = await supabase.from('destinos').select('id').eq('nome', cidade).limit(1).maybeSingle();
      if (!d) return;
      const { data } = await supabase.from('lugares').select('nome').eq('destino_id', (d as { id: string }).id).eq('ativo', true)
        .not('fama', 'is', null).in('categoria', CATEGORIAS_CARTAO).order('fama', { ascending: false }).limit(3);
      const nomes = ((data ?? []) as { nome: string }[]).map((l) => l.nome);
      cacheCartao.set(cidade, nomes);
      if (vivo) setLugares(nomes);
    })();
    return () => { vivo = false; };
  }, [cidade]);
  return (
    <div className="site-cartao" aria-label={`Viagem para ${cidade}`}>
      <span className="site-cartao-rotulo">Sua próxima viagem</span>
      <b key={cidade} className="site-cartao-cidade">{cidade}</b>
      {lugares.length ? (
        <ol key={cidade} className="site-cartao-lugares">
          {lugares.map((n, i) => <li key={n} style={{ animationDelay: `${i * 120}ms` }}><span>{i + 1}</span>{n}</li>)}
        </ol>
      ) : null}
    </div>
  );
}

export function Site() {
  const navegar = useNavigate();
  // O app fica numa coluna de celular no computador; a página do site usa a largura toda.
  useEffect(() => {
    document.documentElement.classList.add('modo-site');
    return () => document.documentElement.classList.remove('modo-site');
  }, []);
  const [cidade, setCidade] = useState<string | null>(null);
  const criar = () => navegar('/conta/criar');
  const entrar = () => navegar('/comecar');

  // Blocos aparecem suavemente ao rolar (D-100). Sem IntersectionObserver ou com "reduzir movimento", já aparecem.
  useEffect(() => {
    const els = [...document.querySelectorAll<HTMLElement>('.site .revela')];
    if (!('IntersectionObserver' in window) || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { els.forEach((e) => e.classList.add('visto')); return; }
    const obs = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('visto'); obs.unobserve(e.target); } }), { threshold: 0.15 });
    els.forEach((e) => obs.observe(e));
    return () => obs.disconnect();
  }, []);

  return (
    <div className="site" data-tela="site">
      <header className="site-topo">
        <Logo altura={26} className="site-logo" />
        <nav aria-label="Conta" className="site-conta">
          <button type="button" className="r-btn site-entrar" onClick={entrar}>Entrar</button>
          <button type="button" className="r-btn site-criar" onClick={criar}>Criar conta</button>
        </nav>
      </header>

      <main>
        <section className="site-hero">
          <div className="site-hero-txt">
            {cidade ? <CartaoViagem cidade={cidade} /> : null}
            <h1>Sua viagem inteira num lugar só.</h1>
            <p>Planeje, saiba quanto custa e vá.</p>
            <div className="site-acoes">
              <button type="button" className="r-btn site-criar grande" onClick={criar}>Começar grátis</button>
              <button type="button" className="r-btn site-explorar" onClick={entrar}>Já tenho conta ›</button>
            </div>
          </div>
          <FotosQueTrocam aoTrocar={setCidade} />
        </section>

        <section className="site-recursos" aria-label="O que o app faz">
          <h2>Tudo para a sua viagem.</h2>
          <ul>
            {RECURSOS.map((r) => (
              <li key={r.t} className="revela">
                <span className="site-recurso-foto"><img src={srcDe(r.foto)} alt="" decoding="async" style={{ objectPosition: r.pos }} /></span>
                <b>{r.t}</b><span>{r.d}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="site-faixa revela">
          <img className="site-faixa-foto" src={srcDe('Bonito')} alt="" loading="lazy" />
          <VideoDoRio />
          <h2>Para onde você quer ir?</h2>
          <button type="button" className="r-btn site-criar grande" onClick={criar}>Criar minha conta</button>
          <button type="button" className="r-btn site-entrar claro" onClick={entrar}>Já tenho conta</button>
        </section>
      </main>

      <footer className="site-rodape">
        <a href="#/privacidade">Privacidade</a>
        <a href="#/termos">Termos de uso</a>
        <span>Fotos: Wikimedia Commons · Vídeo: Pexels</span>
      </footer>
    </div>
  );
}

/** Painel ao lado das telas de conta no computador (some no celular, pelo CSS). */
export function PainelConta() {
  return (
    <aside className="painel-conta" aria-hidden="true">
      <FotoDestino nome="Recife" credito={false} />
      <div className="painel-conta-txt">
        <Logo altura={26} className="site-logo" />
        <b>Sua viagem inteira num lugar só.</b>
        <ul>
          {RECURSOS.slice(0, 4).map((r) => <li key={r.t}>{r.t}</li>)}
        </ul>
      </div>
    </aside>
  );
}
