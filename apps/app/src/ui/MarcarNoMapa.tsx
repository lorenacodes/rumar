import 'maplibre-gl/dist/maplibre-gl.css';
import '../styles/perfil.css';
import urlDoWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

import type { Map as MapaLibre, Marker } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';

const ESTILO = 'https://tiles.openfreemap.org/styles/positron';

/** Mapa para marcar um ponto: toque no mapa (ou arraste o marcador) para dizer onde fica o lugar. */
export function MarcarNoMapa({ centro, ponto, aoMarcar, altura = '280px' }: { centro: { lat: number; lon: number }; ponto: { lat: number; lon: number } | null; aoMarcar: (p: { lat: number; lon: number }) => void; altura?: string }) {
  const caixa = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaLibre | null>(null);
  const marcador = useRef<Marker | null>(null);
  const lib = useRef<typeof import('maplibre-gl') | null>(null);
  const aviso = useRef(aoMarcar);
  aviso.current = aoMarcar;
  const [erro, setErro] = useState(false);
  const [satelite, setSatelite] = useState(false);
  const trocarVista = (sim: boolean) => { setSatelite(sim); const m = mapa.current; if (m?.getLayer('satelite')) m.setLayoutProperty('satelite', 'visibility', sim ? 'visible' : 'none'); };

  useEffect(() => {
    let vivo = true;
    void import('maplibre-gl').then((maplibregl) => {
      if (!vivo || !caixa.current || mapa.current) return;
      lib.current = maplibregl;
      maplibregl.setWorkerUrl(urlDoWorker);
      try {
        const m = new maplibregl.Map({ container: caixa.current, style: ESTILO, center: [centro.lon, centro.lat], zoom: 14, attributionControl: { compact: true } });
        m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
        m.on('click', (e) => aviso.current({ lat: e.lngLat.lat, lon: e.lngLat.lng }));
        m.on('error', (e: { error?: { message?: string } }) => { if (String(e?.error?.message ?? '').includes('Failed to fetch')) setErro(true); });
        // Satélite aberto (Sentinel-2 2016, EOX, CC BY 4.0), embaixo dos nomes das ruas.
        m.on('load', () => {
          m.addSource('satelite', { type: 'raster', tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'], tileSize: 256, maxzoom: 15, attribution: 'Sentinel-2 cloudless 2016 by EOX (CC BY 4.0)' });
          const primeiroNome = m.getStyle().layers.find((l) => l.type === 'symbol')?.id;
          m.addLayer({ id: 'satelite', type: 'raster', source: 'satelite', layout: { visibility: 'none' } }, primeiroNome);
        });
        mapa.current = m;
      } catch {
        setErro(true);
      }
    });
    return () => { vivo = false; mapa.current?.remove(); mapa.current = null; marcador.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const m = mapa.current; const L = lib.current;
    if (!m || !L) return;
    if (!ponto) { marcador.current?.remove(); marcador.current = null; return; }
    if (!marcador.current) {
      marcador.current = new L.Marker({ color: '#0B1F4B', draggable: true }).setLngLat([ponto.lon, ponto.lat]).addTo(m);
      marcador.current.on('dragend', () => { const p = marcador.current!.getLngLat(); aviso.current({ lat: p.lat, lon: p.lng }); });
    } else marcador.current.setLngLat([ponto.lon, ponto.lat]);
    // Ponto fora da vista (ex.: veio do link colado): leva o mapa até ele.
    const px = m.project([ponto.lon, ponto.lat]); const c = m.getContainer();
    const noMeio = px.x > c.clientWidth * 0.2 && px.x < c.clientWidth * 0.8 && px.y > c.clientHeight * 0.2 && px.y < c.clientHeight * 0.8;
    if (!noMeio || m.getZoom() < 15) m.easeTo({ center: [ponto.lon, ponto.lat], zoom: Math.max(m.getZoom(), 16), duration: 900 });
  }, [ponto]);

  if (erro) return <p style={{ fontSize: '14px', color: 'var(--texto-sec)' }}>O mapa não abriu. Confira a internet e tente de novo.</p>;
  return (
    <div>
      <div className="mapa-viajante-vistas marcar-vistas" role="radiogroup" aria-label="Vista do mapa">
        <button type="button" role="radio" aria-checked={!satelite} className="r-btn" onClick={() => trocarVista(false)}>Mapa</button>
        <button type="button" role="radio" aria-checked={satelite} className="r-btn" onClick={() => trocarVista(true)}>Satélite</button>
      </div>
      <div ref={caixa} role="application" aria-label="Mapa: toque onde fica o lugar" style={{ width: '100%', height: altura, borderRadius: '16px', overflow: 'hidden', background: 'var(--cartao-2)' }} />
    </div>
  );
}
