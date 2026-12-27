import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { entrarComGoogle, googleDisponivel } from '../../conta/servico';
import FOTOS from '../../dados/fotos.json';
import { supabase } from '../../lib/supabase';
import { usePlano } from '../../state/plano';
import { Info } from '../../ui/info';
import '../../styles/porta.css';

/**
 * Porta de entrada (D-157): primeira tela de quem ainda não tem conta aberta no app.
 * Fotos reais de cidades do Brasil se revezando, cartão-postal com selo e carimbo do dia,
 * números reais da nossa base e as formas de entrar.
 */

type Foto = { arquivo: string; autor: string; licenca: string; pagina: string };
const CIDADES: { nome: string; uf: string }[] = [
  { nome: 'Salvador', uf: 'BA' },
  { nome: 'Rio de Janeiro', uf: 'RJ' },
  { nome: 'Recife', uf: 'PE' },
  { nome: 'Ouro Preto', uf: 'MG' },
  { nome: 'Fernando de Noronha', uf: 'PE' },
  { nome: 'Foz do Iguaçu', uf: 'PR' },
];
const fotoDe = (nome: string) => (FOTOS as Record<string, Foto>)[nome]!;
const MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
const calmo = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const TEMPO = 4200;

export function Porta() {
  const navegar = useNavigate();
  const maior18 = usePlano((p) => p.maior18);
  const [i, setI] = useState(0);
  const [google, setGoogle] = useState(false);
  const [numeros, setNumeros] = useState<{ cidades: number; gratis: number; escondidos: number } | null>(null);
  const [saindo, setSaindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    void googleDisponivel().then(setGoogle);
    void supabase.rpc('numeros_da_porta').then(({ data }) => { const n = (data as typeof numeros[] | null)?.[0]; if (n) setNumeros(n); });
    if (calmo()) return;
    const t = window.setInterval(() => setI((x) => (x + 1) % CIDADES.length), TEMPO);
    return () => window.clearInterval(t);
  }, []);

  const cidade = CIDADES[i]!;
  const proxima = CIDADES[(i + 1) % CIDADES.length]!;
  const hoje = new Date();
  const data = `${String(hoje.getDate()).padStart(2, '0')} ${MESES[hoje.getMonth()]} ${hoje.getFullYear()}`;

  // O carimbo "bate" no cartão antes de seguir: um gesto curto que confirma o toque.
  const seguir = (para: () => void) => {
    if (calmo()) return para();
    setSaindo(true);
    window.setTimeout(para, 520);
  };
  const comGoogle = () => seguir(() => {
    if (!maior18) return navegar('/conta/criar');
    void entrarComGoogle().then((ok) => { if (!ok) { setSaindo(false); setErro('Não deu para abrir o Google agora. Tente de novo.'); } });
  });

  return (
    <main className="porta" data-tela="porta">
      <div className="porta-fotos" aria-hidden="true">
        {CIDADES.map((c, k) => (
          <div key={c.nome} className={`porta-foto${k === i ? ' on' : ''}`} style={{ backgroundImage: `url(${import.meta.env.BASE_URL}${fotoDe(c.nome).arquivo})` }} />
        ))}
      </div>

      <div className="porta-barras" aria-hidden="true">
        {CIDADES.map((c, k) => <span key={c.nome} className={k < i ? 'cheia' : k === i ? 'agora' : ''} style={{ animationDuration: `${TEMPO}ms` }} />)}
      </div>

      <header className="porta-topo">
        <span className="porta-marca" aria-label="Voalá">Voal<span className="porta-a">á<i /></span></span>
        <span key={cidade.nome} className="porta-cidade">{cidade.nome}, {cidade.uf}
          <Info rotulo="Foto">{`${fotoDe(cidade.nome).autor}, ${fotoDe(cidade.nome).licenca}, via Wikimedia Commons.`}</Info>
        </span>
      </header>

      <section className={`porta-postal${saindo ? ' batido' : ''}`}>
        <div className="porta-postal-tras" aria-hidden="true" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}${fotoDe(proxima.nome).arquivo})` }} />
        <div className="porta-postal-frente">
          <div className="porta-selo" aria-hidden="true">
            <div key={cidade.nome} style={{ backgroundImage: `url(${import.meta.env.BASE_URL}${fotoDe(cidade.nome).arquivo})` }} />
            <small>BRASIL</small>
          </div>
          <svg key={'c' + cidade.nome} className="porta-carimbo" viewBox="0 0 120 120" aria-hidden="true">
            <defs><path id="porta-arco" d="M60 60 m-40 0 a40 40 0 1 1 80 0 a40 40 0 1 1 -80 0" /></defs>
            <circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" strokeWidth="3" />
            <circle cx="60" cy="60" r="30" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <text><textPath href="#porta-arco" startOffset="2%">{cidade.nome.toUpperCase().slice(0, 18)} · {cidade.uf} ·</textPath></text>
            <text x="60" y="57" textAnchor="middle" className="d">{data.slice(0, 6)}</text>
            <text x="60" y="71" textAnchor="middle" className="a">{data.slice(7)}</text>
          </svg>
          <svg className="porta-ondas" viewBox="0 0 90 40" aria-hidden="true">
            {[6, 16, 26, 36].map((y) => <path key={y} d={`M0 ${y} q11 -6 22 0 t22 0 t22 0 t22 0`} fill="none" stroke="currentColor" strokeWidth="2" />)}
          </svg>
          <span className="porta-voala" aria-hidden="true">Voalá!</span>

          <h1>Viaje como<br /><em>quem mora lá</em></h1>
          <p className="porta-sub">O famoso, o escondido e o grátis.</p>
          {numeros ? (
            <p className="porta-numeros">
              <span><b>{numeros.gratis.toLocaleString('pt-BR')}</b> grátis · <b>{numeros.escondidos.toLocaleString('pt-BR')}</b> pouco conhecidos<br /><b>{numeros.cidades.toLocaleString('pt-BR')}</b> cidades no Brasil e no mundo</span>
              <Info rotulo="Fonte">Contagem ao vivo da nossa base: lugares com foto do OpenStreetMap e da Wikimedia, e experiências da curadoria Voalá com fonte.</Info>
            </p>
          ) : <p className="porta-numeros vazio" aria-hidden="true" />}

          <div className="porta-botoes">
            {google ? (
              <button type="button" className="r-btn porta-btn branco" onClick={comGoogle}>
                <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>
                Continuar com Google
              </button>
            ) : null}
            <button type="button" className="r-btn porta-btn principal" onClick={() => seguir(() => navegar('/conta/criar'))}>Criar conta grátis</button>
            <button type="button" className="r-btn porta-btn linha" onClick={() => seguir(() => navegar('/entrar'))}>Já tenho conta</button>
          </div>
          {erro ? <p className="porta-erro" role="alert">{erro}</p> : null}
        </div>
      </section>

      <footer className="porta-pe">
        <button type="button" className="r-btn" onClick={() => navegar('/termos')}>Termos</button>
        <span aria-hidden="true">·</span>
        <button type="button" className="r-btn" onClick={() => navegar('/privacidade')}>Privacidade</button>
        <span aria-hidden="true">·</span>
        <button type="button" className="r-btn" onClick={() => navegar('/site')}>Conhecer o app</button>
      </footer>
    </main>
  );
}
