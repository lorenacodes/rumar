import 'maplibre-gl/dist/maplibre-gl.css';
import urlDoWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

import type { GeoJSONSource, Map as MapaLibre } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { FotoLugar } from './foto';

/** Um ponto no mapa do viajante: a cidade, com a foto da viagem (se houver) e a data da ida (ordem da rota). */
export interface PontoViajante { id: string; lat: number; lon: number; cidade: string; foto?: string | null; data?: string | null }
export interface Casa { nome: string; lat: number; lon: number }

const ESTILO = 'https://tiles.openfreemap.org/styles/liberty';
/** Satélite aberto: Sentinel-2 cloudless 2016 (EOX, CC BY 4.0, pode uso comercial com crédito). */
const SATELITE = 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg';
type Vista = 'mapa' | 'satelite' | '3d';
type LonLat = [number, number];

/** Distância em linha reta (km), pela fórmula de haversine. */
export function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** Arco suave entre dois pontos (curva de Bézier), como o rastro de um avião. */
function arco(a: LonLat, b: LonLat, n = 48): LonLat[] {
  const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const c: LonLat = [mx - dy * 0.22, my + dx * 0.22];
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return [(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t ** 2 * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t ** 2 * b[1]] as LonLat;
  });
}

/**
 * Mapa de onde a pessoa já esteve (D-120). 28/12 (fundadora: "sem graça", "seja mais criativa"): conta a história —
 * a rota sai da cidade de casa e passa pelas viagens na ordem em que aconteceram, desenhada como o rastro de um avião;
 * cada cidade é uma polaroide com a foto e o nome; quilômetros em linha reta. Navegável (dois dedos no celular),
 * com Mapa, Satélite e 3D. Mapas abertos e grátis (OpenFreeMap, Sentinel-2, relevo da AWS).
 */
export function MapaDoViajante({ pontos, aoEscolher, resumo, casa }: { pontos: PontoViajante[]; aoEscolher?: (id: string) => void; resumo: string; casa?: Casa | null }) {
  const caixa = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaLibre | null>(null);
  const [erro, setErro] = useState(false);
  const [vista, setVista] = useState<Vista>('mapa');
  const [pinos, setPinos] = useState<{ el: HTMLElement; p: PontoViajante }[]>([]);
  const ordem = [...pontos].sort((a, b) => (a.data ?? '').localeCompare(b.data ?? ''));
  const paradas = [...(casa ? [casa] : []), ...ordem];
  const total = paradas.slice(1).reduce((s, p, i) => s + km(paradas[i]!, p), 0);
  const chave = JSON.stringify([ordem.map((p) => [p.id, p.lat, p.lon, p.foto]), casa]);

  useEffect(() => {
    let vivo = true;
    let quadro = 0;
    void import('maplibre-gl').then((maplibregl) => {
      if (!vivo || !caixa.current) return;
      maplibregl.setWorkerUrl(urlDoWorker);
      try {
        const m = new maplibregl.Map({ container: caixa.current, style: ESTILO, center: [-47.9, -15.8], zoom: 2, maxPitch: 75, cooperativeGestures: true, attributionControl: false });
        m.on('error', (e: { error?: { message?: string } }) => { if (String(e?.error?.message ?? '').includes('Failed to fetch')) setErro(true); });
        const rota: LonLat[] = paradas.slice(1).flatMap((p, i) => arco([paradas[i]!.lon, paradas[i]!.lat], [p.lon, p.lat]));
        m.on('load', () => {
          m.addSource('satelite', { type: 'raster', tiles: [SATELITE], tileSize: 256, maxzoom: 15 });
          const primeira = m.getStyle().layers?.find((l) => l.type === 'symbol')?.id;
          m.addLayer({ id: 'satelite', type: 'raster', source: 'satelite', layout: { visibility: 'none' } }, primeira);
          m.addSource('relevo', { type: 'raster-dem' as const, tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 14, encoding: 'terrarium' as const });
          // A rota se desenha aos poucos, do ponto de partida até a última viagem.
          m.addSource('rota', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: rota.slice(0, 2) } } });
          m.addLayer({ id: 'rota-sombra', type: 'line', source: 'rota', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': 6, 'line-opacity': 0.7 } });
          m.addLayer({ id: 'rota', type: 'line', source: 'rota', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#C9553B', 'line-width': 3, 'line-dasharray': [1.2, 1.6] } });
          if (rota.length > 2) {
            const inicio = performance.now();
            const passo = (agora: number) => {
              if (!vivo) return;
              const t = Math.min(1, (agora - inicio) / 2600);
              const n = Math.max(2, Math.round(rota.length * t));
              (m.getSource('rota') as GeoJSONSource | undefined)?.setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: rota.slice(0, n) } });
              if (t < 1) quadro = requestAnimationFrame(passo);
            };
            quadro = requestAnimationFrame(passo);
          }
        });
        const novos: { el: HTMLElement; p: PontoViajante }[] = [];
        ordem.forEach((p, i) => {
          const el = document.createElement('button');
          el.type = 'button';
          el.className = `mapa-polaroide g${i % 3}`;
          el.setAttribute('aria-label', `${p.cidade}: abrir a viagem`);
          el.addEventListener('click', (ev) => { ev.stopPropagation(); aoEscolher?.(p.id); });
          new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([p.lon, p.lat]).addTo(m);
          novos.push({ el, p });
        });
        if (casa) {
          const el = document.createElement('span');
          el.className = 'mapa-casa';
          el.setAttribute('aria-label', `Casa: ${casa.nome}`);
          el.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3 2.5 11h2.5v9h5v-6h4v6h5v-9h2.5z"/></svg>';
          new maplibregl.Marker({ element: el }).setLngLat([casa.lon, casa.lat]).addTo(m);
        }
        setPinos(novos);
        // Sobrevoo: começa longe e chega enquadrando toda a rota.
        if (paradas.length > 1) {
          const b = new maplibregl.LngLatBounds();
          for (const p of paradas) b.extend([p.lon, p.lat]);
          m.fitBounds(b, { padding: { top: 140, bottom: 60, left: 60, right: 60 }, maxZoom: 7, duration: 2400 });
        } else if (paradas[0]) m.flyTo({ center: [paradas[0].lon, paradas[0].lat], zoom: 6, duration: 2400 });
        mapa.current = m;
      } catch { setErro(true); }
    });
    return () => { vivo = false; cancelAnimationFrame(quadro); mapa.current?.remove(); mapa.current = null; };
  }, [chave]); // eslint-disable-line react-hooks/exhaustive-deps

  const trocar = (v: Vista) => {
    setVista(v);
    const m = mapa.current;
    if (!m || !m.getLayer('satelite')) return;
    m.setLayoutProperty('satelite', 'visibility', v === 'mapa' ? 'none' : 'visible');
    if (v === '3d') {
      m.setTerrain({ source: 'relevo', exaggeration: 1.6 });
      const alvo = ordem[ordem.length - 1];
      m.easeTo({ pitch: 65, bearing: -20, zoom: Math.max(m.getZoom(), 11), ...(alvo && m.getZoom() < 11 ? { center: [alvo.lon, alvo.lat] as LonLat } : {}), duration: 2200 });
    } else {
      m.setTerrain(null);
      m.easeTo({ pitch: 0, bearing: 0, duration: 800 });
    }
  };

  const kmTexto = total >= 1 ? `${Math.round(total).toLocaleString('pt-BR')} km` : null;
  return (
    <section className="mapa-viajante-bloco" aria-label="Meu mapa">
      <div className="mapa-viajante-cab">
        <h2 className="perfil-h2">Meu mapa</h2>
          <div className="mapa-viajante-vistas" role="radiogroup" aria-label="Vista do mapa">
          {(['mapa', 'satelite', '3d'] as const).map((v) => (
            <button key={v} type="button" role="radio" aria-checked={vista === v} className="r-btn" onClick={() => trocar(v)}>{v === 'mapa' ? 'Mapa' : v === 'satelite' ? 'Satélite' : '3D'}</button>
          ))}
          </div>
      </div>
      <div className="mapa-viajante">
        <div ref={caixa} style={{ position: 'absolute', inset: 0 }} role="region" aria-label="Mapa de onde já esteve" />
        {erro ? <span className="mapa-viajante-erro">O mapa precisa de internet.</span> : null}
        <div className="mapa-viajante-placa">
          <b>{resumo}</b>
          {kmTexto ? <span>{kmTexto}{casa ? ` desde ${casa.nome}` : ''}</span> : null}
        </div>
        <span className="mapa-viajante-credito">{vista === 'mapa' ? '© OpenStreetMap' : '© OpenStreetMap · Sentinel-2 2016 EOX (CC BY 4.0)'}</span>
        {pinos.map(({ el, p }) => createPortal(
          <>
            <span className="mapa-polaroide-foto">{p.foto ? <img src={p.foto} alt="" /> : <FotoLugar id={p.cidade} proporcao="1" credito={false} compacto />}</span>
            <span className="mapa-polaroide-nome">{p.cidade}</span>
          </>, el, p.id))}
      </div>
    </section>
  );
}
