import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { destinoPorId, lugaresPorIds, CATEGORIAS_LUGAR } from '../../lib/lugares';
import { ondeEstou } from '../../lib/localizacao';
import { distanciaKm } from '../../lib/planejador';
import { lugaresPerto, textoDistancia, type LugarPerto } from '../../lib/perto';
import { nomeLugar } from '../../lib/nomeLugar';
import { FotoMini } from '../../ui/fotoMini';

/**
 * "Perto de você" (27/12, quem acabou de chegar): no lugar das ideias de outros destinos, o que dá para fazer a pé agora.
 * Usa a localização só se a pessoa já deixou (ou tocar no botão); senão, o ponto de partida é a próxima parada do dia.
 * A localização fica só neste aparelho (lib/localizacao).
 */
export function PertoDeVoce({ destinoId, proxima, tirar }: { destinoId: string; proxima: string | null; tirar: string[] }) {
  const navegar = useNavigate();
  const [ponto, setPonto] = useState<{ lat: number; lon: number; de: 'voce' | 'parada' | 'centro' } | null>(null);
  const [lista, setLista] = useState<LugarPerto[] | null>(null);
  const [parada, setParada] = useState<{ lat: number; lon: number; nome: string } | null>(null);
  // "parada" guarda o ponto de referência: a próxima parada ou, sem ela, a cidade.

  const usarLocalizacao = async () => {
    const eu = await ondeEstou();
    // Longe do destino (ainda não chegou): segue pela parada.
    if (eu && (!parada || distanciaKm(eu, parada) < 30)) setPonto({ ...eu, de: 'voce' });
  };

  useEffect(() => {
    let vivo = true;
    void (async () => {
      const p = proxima ? (await lugaresPorIds([proxima]))[0] : undefined;
      // Sem parada no roteiro: o centro da cidade (nunca deixar o Início sem o que descobrir).
      const centro = p ? null : await destinoPorId(destinoId);
      if (!vivo) return;
      const ref = p ? { lat: p.lat, lon: p.lon, nome: p.nome } : centro?.lat != null && centro.lon != null ? { lat: centro.lat, lon: centro.lon, nome: centro.nome } : null;
      setParada(ref);
      const ja = await navigator.permissions?.query({ name: 'geolocation' as PermissionName }).then((r) => r.state === 'granted').catch(() => false);
      const eu = ja ? await ondeEstou() : null;
      if (!vivo) return;
      if (eu && (!ref || distanciaKm(eu, ref) < 30)) setPonto({ ...eu, de: 'voce' });
      else if (ref) setPonto({ lat: ref.lat, lon: ref.lon, de: p ? 'parada' : 'centro' });
      else setLista([]);
    })();
    return () => { vivo = false; };
  }, [proxima]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (ponto) void lugaresPerto(destinoId, ponto, tirar).then(setLista); }, [ponto, destinoId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!lista?.length) return null;
  return (
    <section aria-label="Perto de você" style={{ marginTop: '26px' }}>
      <h2 style={{ margin: 0 }}>{ponto?.de === 'voce' ? 'Perto de você' : ponto?.de === 'parada' ? 'Perto da próxima parada' : `Para conhecer em ${parada?.nome ?? 'volta'}`}</h2>
      {ponto?.de !== 'voce' && parada ? (
        <p style={{ margin: '2px 0 0', fontSize: '14px', color: 'var(--texto-sec)' }}>
          {ponto?.de === 'parada' ? `Em volta de ${nomeLugar(parada.nome)}.` : 'Perto do centro.'}{' '}
          {'geolocation' in navigator ? <button type="button" className="r-btn" onClick={() => void usarLocalizacao()} style={{ padding: 0, color: 'var(--azul)', font: "600 14px 'Open Sans'" }}>Usar onde estou</button> : null}
        </p>
      ) : null}
      <div role="list" className="fileira perto-fileira">
        {lista.map((l) => (
          <button key={l.id} role="listitem" type="button" className="r-btn perto-cartao" onClick={() => navegar(`/lugar/${l.id}`)} aria-label={`${nomeLugar(l.nome)}, ${textoDistancia(l.km)}`}>
            <FotoMini url={l.foto} className="perto-foto" />
            <b>{nomeLugar(l.nome)}</b>
            <small>{textoDistancia(l.km)}</small>
            <small>{CATEGORIAS_LUGAR[l.categoria].nome}</small>
          </button>
        ))}
      </div>
    </section>
  );
}
