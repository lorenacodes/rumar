import 'maplibre-gl/dist/maplibre-gl.css';
import urlDoWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

import type { Map as MapaLibre, Marker } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';

import { rotaPelasRuas } from '../lib/rotas';
import { mapaQuandoVisivel } from '../lib/mapaQuandoVisivel';

/**
 * Todos os dias da viagem num mapa só (29/12, fundadora): cada dia com sua cor, o caminho pelas ruas
 * e uma etiqueta "Dia N" que abre aquele dia. Mapa aberto (OpenFreeMap / OpenStreetMap), sem chave.
 */
export const CORES_DOS_DIAS = ['#C8553D', '#2F6FB0', '#3E8E5E', '#8E5BB5', '#C9941A', '#2A9D8F', '#D0587E'] as const;
export const corDoDia = (n: number) => CORES_DOS_DIAS[(n - 1) % CORES_DOS_DIAS.length]!;

export interface DiaNoMapa { dia: number; pontos: { lat: number; lon: number }[] }

const ESTILO = 'https://tiles.openfreemap.org/styles/positron';

export function MapaPorDia({ dias, hotel, altura = '420px', aoDia }: { dias: DiaNoMapa[]; hotel?: { lat: number; lon: number } | null; altura?: string; aoDia: (n: number) => void }) {
  const caixa = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaLibre | null>(null);
  const marcas = useRef<Marker[]>([]);
  const [pronto, setPronto] = useState(false);
  const [erro, setErro] = useState(false);
  const chave = JSON.stringify(dias) + JSON.stringify(hotel ?? null);

  useEffect(() => {
    let vivo = true;
    void mapaQuandoVisivel(caixa.current).then((maplibregl) => {
      if (!vivo || !caixa.current || mapa.current) return;
      maplibregl.setWorkerUrl(urlDoWorker);
      try {
        const m = new maplibregl.Map({ container: caixa.current, style: ESTILO, center: [-38.5, -12.97], zoom: 11, attributionControl: { compact: true } });
        m.on('load', () => { if (!vivo) return; m.getContainer().querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'); setPronto(true); });
        m.on('error', (e: { error?: { message?: string } }) => { if (String(e?.error?.message ?? '').includes('Failed to fetch')) setErro(true); });
        mapa.current = m;
      } catch { setErro(true); }
    });
    return () => { vivo = false; mapa.current?.remove(); mapa.current = null; };
  }, []);

  useEffect(() => {
    const m = mapa.current;
    if (!m || !pronto) return;
    let vivo = true;
    void import('maplibre-gl').then((maplibregl) => {
      for (const mk of marcas.current) mk.remove();
      marcas.current = [];
      const linha = (n: number, c: [number, number][], ruas: boolean) => {
        const id = `dia-${n}`;
        const dados = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: c } };
        const fonte = m.getSource(id) as { setData?: (d: unknown) => void } | undefined;
        if (fonte?.setData) fonte.setData(dados);
        else {
          m.addSource(id, { type: 'geojson', data: dados as never });
          m.addLayer({ id, type: 'line', source: id, layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': corDoDia(n), 'line-width': 4, 'line-opacity': 0.9 } });
        }
        void ruas;
      };
      const b = new maplibregl.LngLatBounds();
      // Etiqueta no ponto do dia mais longe do centro de tudo: os dias se espalham e as etiquetas não se cobrem.
      const todos = dias.flatMap((d) => d.pontos);
      const cx = todos.reduce((t, p) => t + p.lon, 0) / Math.max(1, todos.length);
      const cy = todos.reduce((t, p) => t + p.lat, 0) / Math.max(1, todos.length);
      const usadas: [number, number][] = [];
      const vao = Math.max(0.004, 0.32 * Math.max(...todos.map((p) => Math.hypot(p.lon - cx, p.lat - cy)), 0));
      for (const d of dias) {
        const c = d.pontos.map((p) => [p.lon, p.lat] as [number, number]);
        if (!c.length) continue;
        // Só o caminho pelas ruas (29/12, fundadora): linha reta atravessa mar e prédios e não é trajeto.
        if (c.length >= 2) void rotaPelasRuas(c).then((r) => { if (vivo && r && mapa.current) linha(d.dia, r.coords, true); });
        for (const p of c) {
          b.extend(p);
          const ponto = document.createElement('span');
          Object.assign(ponto.style, { width: '14px', height: '14px', borderRadius: '50%', background: corDoDia(d.dia), border: '2.5px solid #fff', boxShadow: '0 1px 3px rgba(0,0,0,.35)' });
          marcas.current.push(new maplibregl.Marker({ element: ponto }).setLngLat(p).addTo(m));
        }
        // Etiqueta do dia no ponto mais "de fora" (o primeiro do dia), deslocada para não cobrir o ponto.
        const et = document.createElement('button');
        et.type = 'button';
        et.className = 'mapa-dia-etiqueta';
        et.style.background = corDoDia(d.dia);
        et.setAttribute('aria-label', `Abrir o dia ${d.dia}`);
        et.innerHTML = `Dia ${d.dia} <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M3 1.5 6.5 5 3 8.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
        et.addEventListener('click', (ev) => (ev.stopPropagation(), aoDia(d.dia)));
        // O ponto mais longe das etiquetas já postas (no empate, o mais longe do centro). Se ainda ficar perto, a etiqueta vai para baixo do ponto.
        const folga = (q: [number, number]) => (usadas.length ? Math.min(...usadas.map((u) => Math.hypot(u[0] - q[0], u[1] - q[1]))) : Infinity);
        const ponto0 = [...c].sort((x, y) => folga(y) - folga(x) || Math.hypot(y[0] - cx, y[1] - cy) - Math.hypot(x[0] - cx, x[1] - cy))[0]!;
        const embaixo = folga(ponto0) < vao;
        usadas.push(ponto0);
        marcas.current.push(new maplibregl.Marker({ element: et, anchor: embaixo ? 'top' : 'bottom', offset: [0, embaixo ? 12 : -12] }).setLngLat(ponto0).addTo(m));
      }
      if (hotel) {
        const h = document.createElement('span');
        h.className = 'mapa-dia-hotel';
        h.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20V9l9-5 9 5v11M9 20v-6h6v6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>';
        h.setAttribute('aria-label', 'Hospedagem');
        marcas.current.push(new maplibregl.Marker({ element: h }).setLngLat([hotel.lon, hotel.lat]).addTo(m));
        b.extend([hotel.lon, hotel.lat]);
      }
      if (!b.isEmpty()) m.fitBounds(b, { padding: { top: 56, bottom: 40, left: 40, right: 40 }, maxZoom: 15, duration: 0 });
    });
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, pronto]);

  return (
    <div className="mapa-dias" style={{ height: altura }}>
      <div ref={caixa} style={{ position: 'absolute', inset: 0 }} role="region" aria-label="Mapa de todos os dias" />
      {erro ? <div className="mapa-dias-erro">O mapa precisa de internet. Os lugares continuam na lista.</div> : null}
    </div>
  );
}
