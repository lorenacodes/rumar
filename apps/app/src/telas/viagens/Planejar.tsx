import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import DESTINOS from '../../dados/destinos.json';
import { listarViagens } from '../../lib/viagens';
import { meusFavoritos } from '../../lib/social';
import { cancelarExclusao, estadoExclusao } from '../../lib/privacidade';
import { DESTINOS_COM_FOTO, FotoDestino } from '../../ui/foto';
import { Info } from '../../ui/info';
import { carregarPerfil } from '../../conta/servico';
import { minhasCidadesVisitadas } from '../../lib/cidadesVisitadas';
import { destinoPorId, destinoPorNome } from '../../lib/lugares';
import { dinheiro } from '../../lib/moedas';
import { candidatas, emQueMes, ideiaComPassagem, type Ideia } from '../../lib/quandoDaParaIr';
import { noitesDoVoo } from '../../lib/voos';

const COM_FOTO = (DESTINOS as { destinos: { nome: string; pais: string; foto?: string | null }[] }).destinos
  .filter((d) => d.foto && DESTINOS_COM_FOTO.includes(d.foto));
/** Chave da foto embutida do destino (ou o próprio nome, se for a chave). */
const fotoDe = (nome: string): string | null => COM_FOTO.find((d) => d.nome === nome)?.foto ?? (DESTINOS_COM_FOTO.includes(nome) ? nome : null);
const temFotoDe = (nome: string) => Boolean(fotoDe(nome));

/**
 * "Planejar nova viagem" (28/12): sugere um destino que a pessoa quer conhecer. 01/01/2027: só cidades sem viagem e
 * onde ainda não foi, com a passagem real mais barata dos próximos meses saindo da cidade dela (quando há preço
 * visto); tocar abre a viagem nova já com a cidade e as datas desse voo. Usado no Início (perfil).
 */
export function PlanejarCartao() {
  const navegar = useNavigate();
  const [ideia, setIdeia] = useState<Ideia | null>(null);
  // 01/01/2027: enquanto procura, uma linha que pisca no lugar do texto (antes mostrava "Escolha o destino" e trocava depois).
  const [procurando, setProcurando] = useState(true);
  useEffect(() => {
    let vivo = true;
    void Promise.all([listarViagens(), meusFavoritos(), minhasCidadesVisitadas().catch(() => []), carregarPerfil().catch(() => null)])
      .then(async ([v, favsGuardadas, visitadas, perfil]) => {
        // Favoritas antigas guardavam só o nome: acha a cidade na base (as 6 primeiras, juntas).
        const favs = await Promise.all(favsGuardadas.map((f, k) => (f.destino_id || k > 5 ? f
          : destinoPorNome(f.nome, f.pais === 'Brasil' ? f.regiao : null).then((d) => ({ ...f, destino_id: d?.id ?? null }), () => f))));
        const lista = candidatas(favs, v.minhas, visitadas);
        // Sem favorita livre: um destino com foto que ainda não tem viagem (como antes), agora com o id da base.
        if (!lista.length) {
          const tem = new Set(v.minhas.map((x) => x.destino));
          const nome = COM_FOTO.map((d) => d.nome).find((n) => !tem.has(n));
          const d = nome ? await destinoPorNome(nome).catch(() => null) : null;
          if (d && !visitadas.some((c) => c.id === d.id)) lista.push({ destinoId: d.id, nome: d.nome });
        }
        // Com foto primeiro (o cartão mostra a foto); depois a ordem em que a pessoa marcou.
        lista.sort((a, b) => Number(!temFotoDe(a.nome)) - Number(!temFotoDe(b.nome)));
        const origem = perfil?.origem?.aeroportos?.[0]?.iata ?? null;
        const achou = await ideiaComPassagem(origem, lista, (id) => destinoPorId(id).then((d) => (d ? { lat: d.lat, lon: d.lon } : null)));
        if (vivo) setIdeia(achou);
      }).catch(() => undefined).finally(() => { if (vivo) setProcurando(false); });
    return () => { vivo = false; };
  }, []);
  const abrir = () => {
    if (!ideia) return navegar('/viagens/nova');
    if (!ideia.voo) return navegar(`/viagens/nova?d=${ideia.destinoId}`);
    navegar(`/viagens/nova?d=${ideia.destinoId}&ida=${ideia.voo.ida}&noites=${noitesDoVoo(ideia.voo)}`);
  };
  const foto = ideia ? fotoDe(ideia.nome) : null;
  return (
    <div className="vg-planejar">
      <button type="button" className="r-btn vg-planejar-linha" onClick={abrir}>
        <span className="vg-planejar-foto" aria-hidden="true">{foto ? <FotoDestino nome={foto} credito={false} /> : null}</span>
        <span className="vg-planejar-t"><b>Planejar nova viagem</b>{ideia ? <small>Que tal <b>{ideia.nome}</b>?</small> : procurando ? <small className="vg-procurando" aria-label="Procurando uma ideia" /> : <small>Escolha o destino</small>}</span>
        <span className="vg-mais" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg></span>
      </button>
      {ideia?.voo ? (
        <div className="vg-planejar-voo">
          <button type="button" className="r-btn" onClick={abrir}>
            Ida e volta por <b>{dinheiro(ideia.voo.preco, 'BRL', 0)}</b> {emQueMes(ideia.voo.ida)}
          </button>
          <Info rotulo="Fonte">
            Passagem mais barata vista no Aviasales nos últimos dias, por pessoa, saindo da sua cidade. O preço pode mudar.
          </Info>
        </div>
      ) : null}
    </div>
  );
}

/** Aviso de exclusão da conta (LGPD): fica na tela inicial enquanto o pedido estiver valendo. */
export function AvisoExclusao() {
  const [quando, setQuando] = useState<Date | null>(null);
  useEffect(() => { void estadoExclusao().then((e) => setQuando(e?.apagaEm ?? null)); }, []);
  if (!quando) return null;
  return (
    <div role="status" className="vg-exclusao">
      <span>Conta apagada em <b>{quando.toLocaleDateString('pt-BR')}</b></span>
      <button type="button" className="r-btn" aria-label="Desistir da exclusão" onClick={() => void cancelarExclusao().then(() => setQuando(null))}>Desistir</button>
    </div>
  );
}
