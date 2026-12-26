import { useEffect, useState } from 'react';
import { desligarAlertaPassagem, meusAvisosPassagem, type AvisoPassagem } from '../../lib/alertaPassagem';
import { dinheiro } from '../../lib/moedas';
import { FotosQuePassam } from '../../ui/FotosQuePassam';
import { Info } from '../../ui/info';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const dm = (d: string) => `${Number(d.slice(8, 10))} ${MESES[Number(d.slice(5, 7)) - 1]}`;

/** Início (D-129): passagem pelo menos 20% abaixo do comum para uma viagem da pessoa. A checagem roda de hora em hora. */
export function AvisosPassagem() {
  const [avisos, setAvisos] = useState<AvisoPassagem[]>([]);
  // Um aviso por destino (o mais barato), no máximo dois no Início.
  useEffect(() => { void meusAvisosPassagem().then((l) => {
    const porDestino = new Map<string, AvisoPassagem>();
    for (const a of [...l].sort((x, y) => x.preco_centavos - y.preco_centavos)) if (!porDestino.has(a.destino)) porDestino.set(a.destino, a);
    setAvisos([...porDestino.values()].slice(0, 2));
  }); }, []);
  if (!avisos.length) return null;
  const desligar = async (a: AvisoPassagem) => {
    if (await desligarAlertaPassagem(a.trip_id)) setAvisos((l) => l.filter((x) => x.id !== a.id));
  };
  return (
    <>
      {avisos.map((a) => {
        const menos = Math.round((1 - a.preco_centavos / a.comum_centavos) * 100);
        return (
          <section key={a.id} aria-label={`Passagem barata para ${a.destino}`} data-aviso-passagem
            style={{ position: 'relative', marginTop: '14px', borderRadius: '12px', overflow: 'hidden', background: 'var(--fundo-escuro)', color: '#fff', minHeight: '250px' }}>
            <FotosQuePassam destinoId={a.destino_id} nome={a.destino} />
            <span aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 1, background: 'linear-gradient(180deg, rgba(0,0,0,.1) 0%, rgba(0,0,0,.85) 70%)' }} />
            <div style={{ position: 'relative', zIndex: 2, padding: '86px 20px 18px' }}>
              <span style={{ display: 'inline-block', padding: '4px 10px', borderRadius: '8px', background: 'var(--amarelo)', color: '#14171f', font: "700 13px 'Open Sans'" }}>{menos}% abaixo do comum</span>
              <h2 style={{ margin: '8px 0 0', font: "700 24px/29px 'Lexend Exa'", letterSpacing: '-0.03em' }}>Passagem barata para {a.destino}</h2>
              <p style={{ margin: '4px 0 0', font: "500 15px/21px 'Open Sans'" }}>
                <b style={{ font: "700 20px 'Open Sans'" }}>{dinheiro(a.preco_centavos, 'BRL', 0)}</b> ida e volta · {dm(a.ida)} a {dm(a.volta)}{a.companhia ? ` · ${a.companhia}` : ''}
              </p>
              <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                <a href={a.link} target="_blank" rel="noopener noreferrer" className="r-btn"
                  style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', height: '48px', borderRadius: '12px', background: '#fff', color: '#14171f', font: "600 15px 'Open Sans'", textDecoration: 'none' }}>Ver passagem</a>
                <button type="button" className="r-btn" onClick={() => void desligar(a)}
                  style={{ flex: 'none', height: '48px', padding: '0 16px', borderRadius: '12px', background: 'rgba(255,255,255,.16)', color: '#fff', font: "600 15px 'Open Sans'" }}>Já comprei</button>
              </div>
              <Info rotulo="Como sabemos que está barata" escuro style={{ marginTop: '6px' }}>
                O comum em {MESES_LONGOS[Number(a.ida.slice(5, 7)) - 1]} é {dinheiro(a.comum_centavos, 'BRL', 0)} (meio de {a.amostras} preços ida e volta vistos no Aviasales).
                Preço por pessoa, visto nas últimas horas; pode mudar até a compra. Procuramos de hora em hora.
              </Info>
            </div>
          </section>
        );
      })}
    </>
  );
}
