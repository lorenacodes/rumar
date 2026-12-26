import { useEffect, useState } from 'react';

import { dinheiro } from '../../lib/moedas';
import { contarOnibus, ONDE_ONIBUS, onibusDeQuemFoi, type OndeOnibus, type OnibusQuemFoi } from '../../lib/quemFoi';
import { CampoDinheiro, centavosDoTexto } from '../../ui/CampoDinheiro';
import { Info } from '../../ui/info';

/** D-126: quanto quem fez o trecho pagou de ônibus (só a ida) e onde comprou. Quem tem conta pode contar o seu. */
export function OnibusQuemFoi({ de, para, logado, usar }: { de: string; para: string; logado: boolean; usar: (idaEVolta: number) => void }) {
  const [lista, setLista] = useState<OnibusQuemFoi[] | null>(null);
  const [contar, setContar] = useState(false);
  const [onde, setOnde] = useState<OndeOnibus | null>(null);
  const [valor, setValor] = useState('');
  const [salvo, setSalvo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const carregar = () => void onibusDeQuemFoi(de, para).then(setLista);
  useEffect(carregar, [de, para]); // eslint-disable-line react-hooks/exhaustive-deps
  const salvar = async () => {
    const c = centavosDoTexto(valor);
    if (!onde || c < 500) return;
    if (c > 500000) return setErro('Confira o valor: só a ida, por pessoa.');
    if (await contarOnibus(de, para, c, onde)) { setErro(null); setSalvo(true); setContar(false); setValor(''); carregar(); }
    else setErro('Não deu para salvar. Tente de novo.');
  };
  return (
    <div className="onibus">
      {lista?.length ? (
        <>
          <b className="onibus-titulo">Quem já foi pagou, só a ida</b>
          <ul className="onibus-lista">
            {lista.map((x) => (
              <li key={x.onde}>
                <span><b>{ONDE_ONIBUS[x.onde] ?? x.onde}</b><small>{x.pessoas === 1 ? '1 pessoa' : `${x.pessoas} pessoas`}</small></span>
                <b className="onibus-valor">{dinheiro(x.menorIda, 'BRL', 0)}</b>
                <button type="button" className="r-btn tarefa-acao" aria-label={`Usar ${dinheiro(x.menorIda * 2, 'BRL', 0)} ida e volta`} onClick={() => usar(x.menorIda * 2)}>Usar</button>
              </li>
            ))}
          </ul>
          <Info rotulo="De onde vem">Valores contados por quem fez o trecho nos últimos 12 meses; o menor de cada lugar. "Usar" põe ida e volta (o dobro) na conta.</Info>
        </>
      ) : null}
      {salvo ? <span className="onibus-ok" role="status">Obrigado. Seu valor ajuda quem vem depois.</span> : null}
      {logado && !salvo ? (
        contar ? (
          <div className="onibus-form">
            <b>Onde você comprou?</b>
            <div role="group" aria-label="Onde comprou" className="custo-chips">
              {(Object.keys(ONDE_ONIBUS) as OndeOnibus[]).map((k) => <button key={k} type="button" className="r-btn" aria-pressed={onde === k} onClick={() => setOnde(k)}>{ONDE_ONIBUS[k]}</button>)}
            </div>
            <CampoDinheiro rotulo="Quanto pagou só a ida, por pessoa" valor={valor} aoMudar={setValor} />
            {erro ? <span role="alert" style={{ color: 'var(--vermelho)', fontSize: '14px' }}>{erro}</span> : null}
            <button type="button" className="r-btn tarefa-acao" disabled={!onde || centavosDoTexto(valor) < 500} onClick={() => void salvar()} style={{ height: '44px' }}>Contar</button>
          </div>
        ) : <button type="button" className="r-btn onibus-link" onClick={() => setContar(true)}>Já fez esse trecho? Conte quanto pagou</button>
      ) : null}
    </div>
  );
}
