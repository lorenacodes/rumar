import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { cidadesEmDestaque } from '../../lib/lugares';
import { supabase } from '../../lib/supabase';
import { marcarCidadeVisitada, minhasCidadesVisitadas } from '../../lib/cidadesVisitadas';
import { BuscaGeral } from '../../ui/buscaGeral';
import { Check } from '../../ui/check';
import { FotoLugar, temFoto } from '../../ui/foto';
import { BotaoPrincipal, Rodape, Voltar } from '../../ui/pecas';

type Cidade = { id: string; nome: string };

/**
 * "Onde você já foi?" (31/12, ideia da primeira usuária nova): marca cidades sem foto e sem data,
 * porque às vezes a foto se perdeu. Cada cidade vira um carimbo no perfil; foto dá para pôr depois.
 */
export function JaFui({ primeiraVez = false }: { primeiraVez?: boolean }) {
  const navegar = useNavigate();
  const [marcadas, setMarcadas] = useState<Cidade[]>([]);
  const [grade, setGrade] = useState<Cidade[] | null>(null);
  const [busca, setBusca] = useState(0);
  useEffect(() => {
    // Brasil primeiro (fundadora, 31/12). Só cidades da curadoria com foto: sem ranking de visitas inventado.
    void (async () => {
      const [l, r] = await Promise.all([
        cidadesEmDestaque(60).catch(() => []),
        supabase.from('destinos').select('id, nome, pais, peso').eq('tipos_fonte', 'curadoria'),
      ]);
      const ordem = new Map(l.map((c, k) => [c.destino_id, k]));
      const lista = ((r.data ?? []) as { id: string; nome: string; pais: string; peso: number }[])
        .filter((d) => temFoto(d.nome)) // sem quadrado vazio
        .sort((a, b) => Number(b.pais === 'BR') - Number(a.pais === 'BR') || b.peso - a.peso || (ordem.get(a.id) ?? 999) - (ordem.get(b.id) ?? 999));
      setGrade(lista.slice(0, 24).map((d) => ({ id: d.id, nome: d.nome })));
    })();
    void minhasCidadesVisitadas().then(setMarcadas);
  }, []);
  const tem = (id: string) => marcadas.some((c) => c.id === id);
  const alternar = (c: Cidade) => {
    const sim = !tem(c.id);
    setMarcadas((x) => (sim ? [...x, c] : x.filter((y) => y.id !== c.id)));
    void marcarCidadeVisitada(c.id, sim);
  };
  const naGrade = new Set((grade ?? []).map((c) => c.id));
  const deFora = marcadas.filter((c) => !naGrade.has(c.id) && c.nome);

  return (
    <main className="tela" data-tela="ja-fui">
      <div style={{ padding: 'calc(20px + env(safe-area-inset-top)) 20px 0' }}>
        {!primeiraVez ? <Voltar /> : null}
        <h1 style={{ margin: '6px 0 0', font: "600 26px/31px 'Inter'", letterSpacing: '-0.02em' }}>Onde você já foi?</h1>
        <p style={{ fontSize: '15px', lineHeight: '22px', color: 'var(--texto-sec)', margin: '6px 0 0' }}>Cada cidade vira um carimbo. Foto não precisa.</p>
        <div style={{ marginTop: '12px' }}>
          <BuscaGeral key={busca} so="cidade" placeholder="Busque uma cidade" aoEscolher={(r) => { if (!tem(r.id)) alternar({ id: r.id, nome: r.nome }); setBusca((n) => n + 1); }} />
        </div>
        {deFora.length ? (
          <div role="group" aria-label="Outras cidades marcadas" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '12px' }}>
            {deFora.map((c) => (
              <button key={c.id} type="button" className="r-btn" aria-label={`Tirar ${c.nome}`} onClick={() => alternar(c)}
                style={{ minHeight: '44px', padding: '0 14px', borderRadius: '22px', background: 'var(--fundo-escuro)', color: '#fff', font: "600 15px 'Inter'" }}>
                {c.nome} ×
              </button>
            ))}
          </div>
        ) : null}
        <div role="group" aria-label="Cidades mais visitadas" className="viagens-destinos" style={{ marginTop: '16px' }} aria-busy={grade === null}>
          {(grade ?? []).map((c) => {
            const sim = tem(c.id);
            return (
              <button key={c.id} type="button" role="checkbox" aria-checked={sim} aria-label={c.nome} className="r-btn" onClick={() => alternar(c)}
                style={{ position: 'relative', width: '100%', aspectRatio: '4 / 5', overflow: 'hidden', borderRadius: '12px', background: 'var(--cartao-2)',
                  color: '#fff', isolation: 'isolate', outline: sim ? '3px solid var(--azul)' : 'none', outlineOffset: '-3px' }}>
                <span style={{ position: 'absolute', inset: 0 }}><FotoLugar id={c.nome} proporcao="4 / 5" credito={false} compacto /></span>
                <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 2, padding: '36px 12px 12px', background: 'linear-gradient(180deg, rgba(0,0,0,0), rgba(0,0,0,.82))', color: '#fff', textAlign: 'left' }}>
                  <b style={{ display: 'block', font: "600 17px/21px 'Inter'", letterSpacing: '-0.02em' }}>{c.nome}</b>
                </span>
                <span aria-hidden="true" style={{ position: 'absolute', top: '10px', right: '10px', zIndex: 3, width: '28px', height: '28px', borderRadius: '50%', display: 'grid', placeItems: 'center',
                  background: sim ? 'var(--azul)' : 'rgba(0,0,0,.35)', border: '2px solid #fff', color: '#fff' }}>{sim ? <Check /> : null}</span>
              </button>
            );
          })}
        </div>
        <div style={{ height: '16px' }} />
      </div>
      <Rodape>
        <BotaoPrincipal onClick={() => navegar(primeiraVez ? '/mapinha' : '/pessoa/eu', primeiraVez ? { replace: true } : undefined)}>
          {primeiraVez ? (marcadas.length ? 'Continuar' : 'Pular por agora') : 'Pronto'}
        </BotaoPrincipal>
      </Rodape>
    </main>
  );
}
