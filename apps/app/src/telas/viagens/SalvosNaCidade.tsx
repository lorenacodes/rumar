import { useEffect, useState } from 'react';

import { colocarNaViagem, queroIrNaCidade, type SalvoDaCidade } from '../../lib/mapinha';
import { FotoMini } from '../../ui/fotoMini';
import { Check } from '../../ui/check';
import { encaixeNaViagem } from '../../lib/horario';
import { feriadosDoDestino } from '../../lib/feriados';
import '../../styles/salvos.css';

/**
 * "Salvos nesta cidade" (01/01/2027): os lugares que a pessoa marcou "Quero ir" (e os do "+" da cidade) aparecem
 * no planejamento para ela escolher quais entram no roteiro. Nada entra sem ela ver: cada um tem um toque para tirar.
 * Usado no resumo da nova viagem (entram ao criar) e na aba Roteiro (botão "Pôr no roteiro").
 */
export function SalvosNaCidade({ lugares, escolhidos, aoAlternar, titulo, sub, acao, semDia }: {
  lugares: { place_id: string; nome: string; foto?: string | null }[];
  escolhidos: Set<string>;
  /** D-187: os que, pelo horário que temos, não abrem em nenhum dia da viagem (começam desmarcados, com o motivo). */
  semDia?: Set<string>;
  aoAlternar: (id: string) => void;
  titulo: string;
  sub?: string;
  acao?: React.ReactNode;
}) {
  if (!lugares.length) return null;
  return (
    <section className="salvos-cidade" aria-label={titulo}>
      <h3>{titulo}</h3>
      {sub ? <p className="salvos-cidade-sub">{sub}</p> : null}
      <div role="group" className="salvos-cidade-lista">
        {lugares.map((l) => {
          const sim = escolhidos.has(l.place_id);
          return (
            <button key={l.place_id} type="button" role="checkbox" aria-checked={sim} className={`r-btn salvos-cidade-item${sim ? ' sim' : ''}`} onClick={() => aoAlternar(l.place_id)}>
              <FotoMini url={l.foto ?? null} className="salvos-cidade-foto" />
              <span className="salvos-cidade-texto">
                <span className="salvos-cidade-nome">{l.nome}</span>
                {semDia?.has(l.place_id) ? <span className="salvos-cidade-aviso">Não abre nos dias da viagem</span> : null}
              </span>
              <span className="salvos-cidade-marca" aria-hidden="true">{sim ? <Check cor="#fff" /> : null}</span>
            </button>
          );
        })}
      </div>
      {acao}
    </section>
  );
}

/**
 * Aba Roteiro (01/01/2027): salvos desta cidade que ainda não estão no roteiro. Some quando todos já estão.
 * Não mostra o que a pessoa tirou do roteiro (roteiro_tirados): ela já decidiu. colocarNaViagem não repete lugar.
 */
export function SalvosForaDoRoteiro({ tripId, destinoId, cidade, noites, dataIda, noRoteiro, tirados, recarregar }: {
  tripId: string; destinoId: string | null; cidade: string; noites: number; dataIda: string; noRoteiro: string[]; tirados: string[]; recarregar: () => void;
}) {
  const [salvos, setSalvos] = useState<SalvoDaCidade[]>([]);
  const [fora, setFora] = useState<Set<string>>(new Set());
  const [pondo, setPondo] = useState(false);
  const [feito, setFeito] = useState<number | null>(null);
  useEffect(() => {
    if (!destinoId) return;
    let vivo = true;
    void queroIrNaCidade(destinoId).then((l) => { if (vivo) setSalvos(l); }).catch(() => undefined);
    return () => { vivo = false; };
  }, [destinoId]);
  const [mesmoAssim, setMesmoAssim] = useState<Set<string>>(new Set());
  const tem = new Set([...noRoteiro, ...tirados]);
  const faltam = salvos.filter((l) => !tem.has(l.place_id));
  const semDia = semDiaNaViagem(faltam, dataIda, noites, destinoId);
  // Quem não abre nos dias da viagem começa desmarcado; marcar é escolha consciente (entra mesmo assim).
  const marcados = faltam.filter((l) => (semDia.has(l.place_id) ? mesmoAssim.has(l.place_id) : !fora.has(l.place_id)));
  if (!faltam.length) return feito ? <p role="status" className="salvos-cidade-feito"><Check />{feito === 1 ? 'Entrou no roteiro.' : `Entraram ${feito} no roteiro.`}</p> : null;
  const por = async () => {
    setPondo(true);
    const r = await colocarNaViagem(tripId, noites, marcados, { mesmoAssim }).catch(() => null);
    setPondo(false);
    if (r?.postos) { setFeito(marcados.length); recarregar(); }
  };
  return (
    <SalvosNaCidade lugares={faltam} titulo={`Seus salvos em ${cidade}`} sub="Ainda fora do roteiro."
      escolhidos={new Set(marcados.map((l) => l.place_id))}
      semDia={semDia}
      aoAlternar={(id) => (semDia.has(id) ? setMesmoAssim : setFora)((x) => { const n = new Set(x); if (n.has(id)) n.delete(id); else n.add(id); return n; })}
      acao={<button type="button" className="r-btn salvos-cidade-acao" disabled={!marcados.length || pondo} onClick={() => void por()}>
        {pondo ? 'Pondo no roteiro...' : marcados.length === 1 ? 'Pôr 1 no roteiro' : `Pôr ${marcados.length} no roteiro`}
      </button>} />
  );
}

/** D-187: salvos que, pelo horário que temos, não abrem em nenhum dia da viagem. Sem horário não entra aqui. */
export function semDiaNaViagem(lugares: { place_id: string; horario?: string | null }[], dataIda: string, noites: number, destinoId: string | null | undefined): Set<string> {
  const feriado = feriadosDoDestino(destinoId);
  return new Set(lugares.filter((l) => encaixeNaViagem(l.horario, dataIda, noites, feriado) === 'nenhum').map((l) => l.place_id));
}
