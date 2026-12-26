import 'maplibre-gl/dist/maplibre-gl.css';
import urlDoWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

import type { Map as MapaLibre } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { FotoLugar } from './foto';

/** Um ponto no mapa do viajante: a cidade, com a foto da viagem (se houver). */
export interface PontoViajante { id: string; lat: number; lon: number; cidade: string; foto?: string | null }

const ESTILO = 'https://tiles.openfreemap.org/styles/positron';

/**
 * Mapa de onde a pessoa já esteve (D-120): fotos redondas nas cidades, sem arrastar (não briga com a rolagem
 * da tela). Tocar numa foto chama `aoEscolher`. Mapa do OpenFreeMap (OpenStreetMap), gratuito e sem chave.
 */
export function MapaDoViajante({ pontos, aoEscolher, resumo }: { pontos: PontoViajante[]; aoEscolher?: (id: string) => void; resumo: string }) {
  const caixa = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaLibre | null>(null);
  const [erro, setErro] = useState(false);
  // Cada pino é um elemento do mapa; a foto entra nele pelo React (foto da viagem ou, sem ela, a da cidade).
  const [pinos, setPinos] = useState<{ el: HTMLElement; p: PontoViajante }[]>([]);
  const chave = JSON.stringify(pontos.map((p) => [p.id, p.lat, p.lon, p.foto]));

  useEffect(() => {
    let vivo = true;
    void import('maplibre-gl').then((maplibregl) => {
      if (!vivo || !caixa.current) return;
      maplibregl.setWorkerUrl(urlDoWorker);
      try {
        const m = new maplibregl.Map({ container: caixa.current, style: ESTILO, center: [-47.9, -15.8], zoom: 2, interactive: false, attributionControl: false });
        m.on('error', (e: { error?: { message?: string } }) => { if (String(e?.error?.message ?? '').includes('Failed to fetch')) setErro(true); });
        const novos: { el: HTMLElement; p: PontoViajante }[] = [];
        for (const p of pontos) {
          const el = document.createElement('button');
          el.type = 'button';
          el.className = 'mapa-viajante-pino';
          el.setAttribute('aria-label', `${p.cidade} no mapa`);
          el.addEventListener('click', (ev) => { ev.stopPropagation(); aoEscolher?.(p.id); });
          new maplibregl.Marker({ element: el }).setLngLat([p.lon, p.lat]).addTo(m);
          novos.push({ el, p });
        }
        setPinos(novos);
        if (pontos.length > 1) {
          const b = new maplibregl.LngLatBounds();
          for (const p of pontos) b.extend([p.lon, p.lat]);
          m.fitBounds(b, { padding: 44, maxZoom: 7, duration: 0 });
        } else if (pontos[0]) m.jumpTo({ center: [pontos[0].lon, pontos[0].lat], zoom: 4 });
        mapa.current = m;
      } catch { setErro(true); }
    });
    return () => { vivo = false; mapa.current?.remove(); mapa.current = null; };
  }, [chave]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mapa-viajante">
      <div ref={caixa} style={{ position: 'absolute', inset: 0 }} role="region" aria-label="Mapa de onde já esteve" />
      {erro ? <span className="mapa-viajante-erro">O mapa precisa de internet.</span> : null}
      <span className="mapa-viajante-resumo">{resumo}</span>
      <span className="mapa-viajante-credito">© OpenStreetMap</span>
      {pinos.map(({ el, p }) => createPortal(p.foto ? <img src={p.foto} alt="" /> : <FotoLugar id={p.cidade} proporcao="1" credito={false} compacto />, el, p.id))}
    </div>
  );
}
