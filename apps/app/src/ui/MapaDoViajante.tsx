import 'maplibre-gl/dist/maplibre-gl.css';
import urlDoWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

import type { Map as MapaLibre } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { FotoLugar } from './foto';

/** Um ponto no mapa do viajante: a cidade, com a foto da viagem (se houver). */
export interface PontoViajante { id: string; lat: number; lon: number; cidade: string; foto?: string | null }

const ESTILO = 'https://tiles.openfreemap.org/styles/liberty';
/** Satélite aberto: Sentinel-2 cloudless 2016 (EOX, CC BY 4.0, pode uso comercial com crédito). */
const SATELITE = 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg';
type Vista = 'mapa' | 'satelite' | '3d';

/**
 * Mapa de onde a pessoa já esteve (D-120): fotos redondas nas cidades. 28/12 (fundadora: "sem graça, estático"):
 * dá para navegar (dois dedos no celular, para não brigar com a rolagem), com Mapa, Satélite e 3D. Tocar numa foto chama `aoEscolher`. Mapa do OpenFreeMap (OpenStreetMap), gratuito e sem chave.
 */
export function MapaDoViajante({ pontos, aoEscolher, resumo }: { pontos: PontoViajante[]; aoEscolher?: (id: string) => void; resumo: string }) {
  const caixa = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaLibre | null>(null);
  const [erro, setErro] = useState(false);
  const [vista, setVista] = useState<Vista>('mapa');
  // Cada pino é um elemento do mapa; a foto entra nele pelo React (foto da viagem ou, sem ela, a da cidade).
  const [pinos, setPinos] = useState<{ el: HTMLElement; p: PontoViajante }[]>([]);
  const chave = JSON.stringify(pontos.map((p) => [p.id, p.lat, p.lon, p.foto]));

  useEffect(() => {
    let vivo = true;
    void import('maplibre-gl').then((maplibregl) => {
      if (!vivo || !caixa.current) return;
      maplibregl.setWorkerUrl(urlDoWorker);
      try {
        const m = new maplibregl.Map({ container: caixa.current, style: ESTILO, center: [-47.9, -15.8], zoom: 2, maxPitch: 75, cooperativeGestures: true, attributionControl: false });
        m.addControl(new maplibregl.NavigationControl({ showCompass: true, visualizePitch: true }), 'bottom-right');
        m.on('load', () => {
          m.addSource('satelite', { type: 'raster', tiles: [SATELITE], tileSize: 256, maxzoom: 15 });
          const primeira = m.getStyle().layers?.find((l) => l.type === 'symbol')?.id;
          m.addLayer({ id: 'satelite', type: 'raster', source: 'satelite', layout: { visibility: 'none' } }, primeira);
          m.addSource('relevo', { type: 'raster-dem' as const, tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 14, encoding: 'terrarium' as const });
        });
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
        } else if (pontos[0]) m.jumpTo({ center: [pontos[0].lon, pontos[0].lat], zoom: 5 });
        mapa.current = m;
      } catch { setErro(true); }
    });
    return () => { vivo = false; mapa.current?.remove(); mapa.current = null; };
  }, [chave]); // eslint-disable-line react-hooks/exhaustive-deps

  const trocar = (v: Vista) => {
    setVista(v);
    const m = mapa.current;
    if (!m || !m.getLayer('satelite')) return;
    m.setLayoutProperty('satelite', 'visibility', v === 'mapa' ? 'none' : 'visible');
    if (v === '3d') {
      m.setTerrain({ source: 'relevo', exaggeration: 1.6 });
      const alvo = pontos[0];
      m.easeTo({ pitch: 65, bearing: -20, zoom: Math.max(m.getZoom(), 11), ...(alvo && m.getZoom() < 11 ? { center: [alvo.lon, alvo.lat] as [number, number] } : {}), duration: 2200 });
    } else {
      m.setTerrain(null);
      m.easeTo({ pitch: 0, bearing: 0, duration: 800 });
    }
  };

  return (
    <div className="mapa-viajante">
      <div ref={caixa} style={{ position: 'absolute', inset: 0 }} role="region" aria-label="Mapa de onde já esteve" />
      {erro ? <span className="mapa-viajante-erro">O mapa precisa de internet.</span> : null}
      <span className="mapa-viajante-resumo">{resumo}</span>
      <div className="mapa-viajante-vistas" role="radiogroup" aria-label="Vista do mapa">
        {(['mapa', 'satelite', '3d'] as const).map((v) => (
          <button key={v} type="button" role="radio" aria-checked={vista === v} className="r-btn" onClick={() => trocar(v)}>{v === 'mapa' ? 'Mapa' : v === 'satelite' ? 'Satélite' : '3D'}</button>
        ))}
      </div>
      <span className="mapa-viajante-credito">{vista === 'mapa' ? '© OpenStreetMap' : '© OpenStreetMap · Sentinel-2 2016 EOX (CC BY 4.0)'}</span>
      {pinos.map(({ el, p }) => createPortal(p.foto ? <img src={p.foto} alt="" /> : <FotoLugar id={p.cidade} proporcao="1" credito={false} compacto />, el, p.id))}
    </div>
  );
}
