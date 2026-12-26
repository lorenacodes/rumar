import { useEffect, useState } from 'react';

import { climaDaViagem, resumoDoClima, type Clima } from '../../lib/clima';
import type { Destino } from '../../lib/lugares';
import { levarPeloClima } from '../../lib/mala';
import { Info } from '../../ui/info';

/** Clima na data escolhida (D-116): ajuda a decidir quando ir e já pensar na mala. Sem dado, não aparece. */
export function ClimaDaData({ destino, dataIda, noites }: { destino: Destino; dataIda: string; noites: number }) {
  const [clima, setClima] = useState<Clima | null>(null);
  useEffect(() => {
    setClima(null);
    let valida = true;
    const t = setTimeout(() => void climaDaViagem(destino.lat, destino.lon, dataIda, noites).then((c) => { if (valida) setClima(c); }), 400);
    return () => { valida = false; clearTimeout(t); };
  }, [destino.lat, destino.lon, dataIda, noites]);
  if (!clima?.dias.length) return null;
  const r = resumoDoClima(clima);
  const levar = levarPeloClima(clima, noites, destino.pais !== 'BR');
  return (
    <section className="clima-data" aria-label="Clima nessas datas">
      <b>{clima.fonte === 'previsao' ? 'Previsão' : 'Nessas datas'}: {r.faixa}</b>
      <span>{r.chuva}</span>
      {levar.length ? <span className="clima-levar">Leve {levar.join(', ').replace(/, ([^,]*)$/, ' e $1')}.</span> : null}
      <Info rotulo="De onde vem">
        {clima.fonte === 'previsao' ? 'Previsão da Open-Meteo para os dias da viagem.' : 'Como foi nas mesmas datas no ano passado (Open-Meteo). É uma referência, não previsão.'} A lista completa da mala fica na viagem.
      </Info>
    </section>
  );
}
