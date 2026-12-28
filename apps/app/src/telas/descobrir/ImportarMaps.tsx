import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { lerLinkDoMaps, separarLinks, type Achado } from '../../lib/importarMaps';
import { useViajante } from '../../state/viajante';
import { BotaoPrincipal, Voltar } from '../../ui/pecas';
import { Check } from '../../ui/check';
import { Info } from '../../ui/info';

/** 28/12 (como no Roameo): cola links do Google Maps e os lugares vão para "Quero ir". */
export function ImportarMaps() {
  const navegar = useNavigate();
  const [texto, setTexto] = useState('');
  const [lendo, setLendo] = useState(false);
  const [achados, setAchados] = useState<Achado[] | null>(null);
  const links = separarLinks(texto);
  const trazer = async () => {
    setLendo(true);
    const r: Achado[] = [];
    for (const l of links) {
      const a = await lerLinkDoMaps(l).catch(() => ({ link: l, nome: null, lugar: null }));
      r.push(a);
      if (a.lugar && !useViajante.getState().salvos.includes(a.lugar.id)) await useViajante.getState().alternarSalvo(a.lugar.id);
      setAchados([...r]);
    }
    setLendo(false);
    setTexto('');
  };
  const guardados = achados?.filter((a) => a.lugar).length ?? 0;
  return (
    <main className="tela imp-maps" data-tela="importar-maps">
      <div style={{ padding: 'calc(20px + env(safe-area-inset-top)) 20px 24px' }}>
        <Voltar />
        <h1 style={{ margin: '10px 0 0' }}>Trazer do Google Maps.</h1>
        <p className="imp-sub">Cole os links dos lugares. Eles vão para "Quero ir".</p>
        <Info rotulo="Como pegar o link">No Google Maps, abra o lugar, toque em Compartilhar e em Copiar link. Pode colar vários de uma vez. Lemos só o nome e o ponto do link.</Info>
        <textarea className="imp-campo" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Cole aqui um ou vários links" rows={4} aria-label="Links do Google Maps" />
        <p className="imp-conta" role="status">{texto.trim() ? (links.length ? `${links.length} ${links.length === 1 ? 'link' : 'links'}` : 'Nenhum link do Google Maps aqui.') : ''}</p>
        <BotaoPrincipal onClick={() => void trazer()} disabled={!links.length || lendo}>{lendo ? 'Procurando…' : 'Trazer'}</BotaoPrincipal>
        {achados?.length ? (
          <section aria-label="Resultado" style={{ marginTop: '20px' }}>
            <h2 className="imp-h2">{guardados ? `${guardados} em "Quero ir"` : 'Nenhum guardado ainda'}</h2>
            <ul className="imp-lista">
              {achados.map((a) => (
                <li key={a.link}>
                  {a.lugar ? (
                    <button type="button" className="r-btn imp-item" onClick={() => navegar(`/lugar/${a.lugar!.id}`)}>
                      <span className="imp-ok"><Check /></span>
                      <span><b>{a.lugar.nome}</b><small>Guardado</small></span>
                    </button>
                  ) : (
                    <div className="imp-item">
                      <span className="imp-falta" aria-hidden="true">?</span>
                      <span><b>{a.nome ?? 'Lugar do link'}</b><small>Ainda não temos</small></span>
                      <button type="button" className="r-btn imp-cad" onClick={() => navegar(`/cadastrar-lugar?${new URLSearchParams({ nome: a.nome ?? '', link: a.link })}`)}>Cadastrar</button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {guardados ? <button type="button" className="r-btn imp-ver" onClick={() => navegar('/descobrir?ver=salvos')}>Ver meus "Quero ir"</button> : null}
          </section>
        ) : null}
      </div>
    </main>
  );
}
