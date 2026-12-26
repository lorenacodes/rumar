import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSessao } from '../../conta/servico';
import { entrarPorConvite, verConvite, type PreviaConvite } from '../../lib/convite';
import { guardarDepoisDaConta } from '../../lib/rascunhoViagem';
import { FotoDestino } from '../../ui/foto';
import { BotaoContorno, BotaoPrincipal } from '../../ui/pecas';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const dia = (iso: string) => `${Number(iso.slice(8, 10))} ${MESES[Number(iso.slice(5, 7)) - 1]}`;

/** Quem recebe o link de convite (26/12): vê para onde é, quem chamou, e entra com um toque. */
export function Convite() {
  const { codigo = '' } = useParams();
  const navegar = useNavigate();
  const sessao = useSessao();
  const [previa, setPrevia] = useState<PreviaConvite | null | undefined>(undefined);
  const [entrando, setEntrando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  useEffect(() => void verConvite(codigo).then(setPrevia), [codigo]);

  const entrar = async () => {
    if (!sessao) { guardarDepoisDaConta(`/convite/${encodeURIComponent(codigo)}?entrar=1`); return; }
    setEntrando(true);
    const id = await entrarPorConvite(codigo);
    setEntrando(false);
    if (id) navegar(`/viagem/${id}`, { replace: true });
    else setErro('Não deu para entrar. Peça um link novo.');
  };
  // Voltando do cadastro ou do entrar: entra sozinho.
  useEffect(() => {
    if (sessao && previa && new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('entrar') === '1') void entrar();
  }, [sessao, previa]); // eslint-disable-line react-hooks/exhaustive-deps

  if (previa === undefined || sessao === undefined) return <main className="tela" aria-busy="true" />;
  if (!previa) {
    return (
      <main className="tela" data-tela="convite">
        <div style={{ padding: 'calc(28px + env(safe-area-inset-top)) 20px 0' }}>
          <h1 style={{ margin: 0, font: "600 26px/31px 'Lexend Exa'", letterSpacing: '-0.02em' }}>Esse convite venceu.</h1>
          <p style={{ fontSize: '16px', lineHeight: '24px', color: 'var(--texto-sec)', margin: '6px 0 0' }}>Peça um link novo para quem chamou você.</p>
          <div style={{ marginTop: '20px' }}><BotaoPrincipal onClick={() => navegar('/inicio')}>Conhecer o Bo Vair</BotaoPrincipal></div>
        </div>
      </main>
    );
  }
  const quando = previa.data_ida ? `${dia(previa.data_ida)} · ${previa.noites} ${previa.noites === 1 ? 'noite' : 'noites'}` : `${previa.noites} noites`;
  return (
    <main className="tela" data-tela="convite">
      <div style={{ position: 'relative', height: '46vh', minHeight: '280px', overflow: 'hidden', background: 'var(--fundo-escuro)' }}>
        <FotoDestino nome={previa.destino} credito={false} />
        <div style={{ position: 'absolute', inset: 0, zIndex: 1, background: 'linear-gradient(180deg, rgba(0,0,0,0) 40%, rgba(0,0,0,.78))' }} />
        <div style={{ position: 'absolute', left: '20px', right: '20px', bottom: '20px', zIndex: 2, color: '#fff' }}>
          <div style={{ fontSize: '15px', opacity: 0.92 }}>{previa.quem} chamou você</div>
          <h1 style={{ margin: '4px 0 0', font: "600 30px/35px 'Lexend Exa'", letterSpacing: '-0.02em' }}>{previa.destino}</h1>
          <div style={{ fontSize: '15px', marginTop: '4px', opacity: 0.92 }}>{quando} · {previa.pessoas} {previa.pessoas === 1 ? 'pessoa' : 'pessoas'} no grupo</div>
        </div>
      </div>
      <div style={{ padding: '20px' }}>
        <p style={{ fontSize: '16px', lineHeight: '24px', margin: 0 }}>Planejem juntos o roteiro e dividam os gastos.</p>
        {erro ? <p role="alert" style={{ color: 'var(--vermelho)', fontSize: '14px', margin: '10px 0 0' }}>{erro}</p> : null}
        {sessao ? (
          <div style={{ marginTop: '16px' }}><BotaoPrincipal onClick={() => void entrar()} disabled={entrando}>{entrando ? 'Entrando…' : 'Entrar na viagem'}</BotaoPrincipal></div>
        ) : (
          <>
            <div style={{ marginTop: '16px' }}><BotaoPrincipal onClick={() => { void entrar(); navegar('/conta/criar'); }}>Criar conta e entrar</BotaoPrincipal></div>
            <div style={{ marginTop: '8px' }}><BotaoContorno onClick={() => { void entrar(); navegar('/entrar'); }}>Já tenho conta · Entrar</BotaoContorno></div>
          </>
        )}
      </div>
    </main>
  );
}

