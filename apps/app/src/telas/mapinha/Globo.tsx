import 'maplibre-gl/dist/maplibre-gl.css';
import urlDoWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

import type { Map as MapaLibre } from 'maplibre-gl';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import '../../styles/mapinha.css';
import FOTOS from '../../dados/fotos.json';
import { supabase } from '../../lib/supabase';

/**
 * Planeta girando com as cidades que têm foto de destaque (D-163): "Para onde você quer ir?" vira um mundo de
 * possibilidades. Toque numa foto para escolher. Vale para qualquer cidade com foto na nossa base (fotos.json).
 */
type Ponto = { id: string; nome: string; lat: number; lon: number; foto: string };
const ESTILO = 'https://tiles.openfreemap.org/styles/liberty';
const calmo = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const COM_FOTO = Object.entries(FOTOS as Record<string, { arquivo: string }>).filter(([, f]) => f.arquivo.startsWith('fotos/destaque-'));

export function Globo({ aoEscolher, foco = null, baixo = false, sobre }: { aoEscolher: (id: string) => void; foco?: { lat: number; lon: number; nome: string } | null; baixo?: boolean; sobre?: ReactNode }) {
  const caixa = useRef<HTMLDivElement>(null);
  // 28/12 (fundadora): na nova viagem, ao escolher a cidade, o planeta para de girar e voa até ela.
  const focoRef = useRef(foco);
  focoRef.current = foco;
  const mapaRef = useRef<MapaLibre | null>(null);
  const alvoRef = useRef<{ remove: () => void } | null>(null);
  const libRef = useRef<typeof import('maplibre-gl') | null>(null);
  const [pronto, setPronto] = useState(false);
  const escolher = useRef(aoEscolher);
  escolher.current = aoEscolher;
  const [n, setN] = useState(0);

  useEffect(() => {
    let vivo = true;
    let quadro = 0;
    let m: MapaLibre | null = null;
    void (async () => {
      const nomes = COM_FOTO.map(([nome]) => nome);
      const { data } = await supabase.from('destinos').select('id, nome, lat, lon').in('nome', nomes).not('lat', 'is', null).order('peso', { ascending: false }); // homônimos (Barcelona, RN x Espanha): fica o mais visitado
      const vistos = new Set<string>();
      const pontos: Ponto[] = [];
      for (const d of (data ?? []) as { id: string; nome: string; lat: number; lon: number }[]) {
        if (vistos.has(d.nome)) continue; // nomes repetidos (ex.: Santiago): fica o primeiro com coordenada
        vistos.add(d.nome);
        pontos.push({ ...d, foto: (FOTOS as Record<string, { arquivo: string }>)[d.nome]!.arquivo });
      }
      if (!vivo || !caixa.current) return;
      setN(pontos.length);
      const maplibregl = await import('maplibre-gl');
      libRef.current = maplibregl;
      if (!vivo || !caixa.current) return;
      maplibregl.setWorkerUrl(urlDoWorker);
      try {
        m = new maplibregl.Map({ container: caixa.current, style: ESTILO, center: [-45, -12], zoom: 1.15, maxPitch: 78, attributionControl: { compact: true }, renderWorldCopies: false });
      } catch { return; }
      const mapa = m;
      mapaRef.current = m;
      mapa.on('style.load', () => {
        try { mapa.setProjection({ type: 'globe' }); } catch { /* sem globo: mapa plano */ }
        for (const c of mapa.getStyle().layers) {
          if (c.type === 'fill' && /water/.test(c.id)) mapa.setPaintProperty(c.id, 'fill-color', '#9fd3df');
          if (c.type === 'background') mapa.setPaintProperty(c.id, 'background-color', '#f3eadb');
          if (c.type === 'symbol') mapa.setLayoutProperty(c.id, 'visibility', 'none');
        }
        try { mapa.setSky({ 'sky-color': '#FBF4E9', 'horizon-color': '#f7dcc0', 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 0.6, 7, 0] } as never); } catch { /* opcional */ }
      });
      mapa.on('load', () => {
        caixa.current?.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
        pontos.forEach((p, i) => {
          const el = document.createElement('button');
          el.type = 'button';
          el.className = 'globo-pino';
          el.setAttribute('aria-label', `Ir para ${p.nome}`);
          el.style.animationDelay = `${300 + i * 60}ms`;
          el.innerHTML = `<img src="${import.meta.env.BASE_URL}${p.foto}" alt="" loading="lazy" /><span></span>`;
          el.querySelector('span')!.textContent = p.nome;
          el.onclick = (e) => { e.stopPropagation(); mapa.easeTo({ center: [p.lon, p.lat], zoom: 4, duration: calmo() ? 0 : 900 }); window.setTimeout(() => escolher.current(p.id), calmo() ? 0 : 700); };
          new maplibregl.Marker({ element: el }).setLngLat([p.lon, p.lat]).addTo(mapa);
        });
        // Sem amontoado: esconde a foto que cairia em cima de outra já mostrada.
        const pinos = [...(caixa.current?.querySelectorAll<HTMLElement>('.globo-pino') ?? [])];
        const limpa = () => {
          const usados: { x: number; y: number }[] = [];
          pinos.forEach((el, i) => {
            const q = mapa.project([pontos[i]!.lon, pontos[i]!.lat]);
            const perto = usados.some((u) => Math.abs(u.x - q.x) < 62 && Math.abs(u.y - q.y) < 70);
            el.classList.toggle('escondido', perto);
            if (!perto) usados.push({ x: q.x, y: q.y });
          });
        };
        mapa.on('render', limpa);
        limpa();
        setPronto(true);
        if (calmo()) return;
        // Gira sozinho; ao tocar, para e a pessoa gira com o dedo. Volta a girar depois de 5 s.
        let mexendo = false; let retoma = 0;
        const pausa = () => { mexendo = true; window.clearTimeout(retoma); };
        const solta = () => { window.clearTimeout(retoma); retoma = window.setTimeout(() => { mexendo = false; }, 5000); };
        mapa.on('touchstart', pausa); mapa.on('mousedown', pausa); mapa.on('wheel', pausa);
        mapa.on('touchend', solta); mapa.on('mouseup', solta);
        const gira = () => {
          if (!mexendo && !mapa.isMoving()) { if (focoRef.current) { if (mapa.getZoom() > 10) mapa.setBearing(mapa.getBearing() + 0.04); } else { const c = mapa.getCenter(); mapa.setCenter([c.lng + 0.12, c.lat]); } }
          quadro = requestAnimationFrame(gira);
        };
        gira();
      });
    })();
    return () => { vivo = false; cancelAnimationFrame(quadro); m?.remove(); mapaRef.current = null; };
  }, []);

  useEffect(() => {
    const mapa = mapaRef.current; const lib = libRef.current;
    if (!pronto || !mapa || !lib) return;
    alvoRef.current?.remove(); alvoRef.current = null;
    const rotulos = (ver: boolean) => { for (const c of mapa.getStyle().layers) if (c.type === 'symbol' && !/poi/.test(c.id)) mapa.setLayoutProperty(c.id, 'visibility', ver ? 'visible' : 'none'); };
    if (!foco) { try { mapa.setTerrain(null); if (mapa.getLayer('satelite')) mapa.setPaintProperty('satelite', 'raster-opacity', 0); } catch { /* sem relevo */ } rotulos(false); mapa.easeTo({ zoom: 1.15, pitch: 0, bearing: 0, duration: calmo() ? 0 : 900 }); return; }
    // 3D realista (o mesmo do mapinha, grátis): relevo real, sombra dos morros, prédios em volume e nomes dos bairros.
    try {
      if (!mapa.getSource('relevo')) {
        const dem = { type: 'raster-dem' as const, tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium' as const, tileSize: 256, maxzoom: 14 };
        mapa.addSource('relevo', { ...dem, attribution: 'Relevo: Mapzen/AWS Terrain Tiles' });
        mapa.addSource('relevo-sombra', dem);
        const primeiroRotulo = mapa.getStyle().layers.find((c) => c.type === 'symbol')?.id;
        // 28/12 (fundadora: "vista de satélite", realista): imagem de satélite aberta Sentinel-2 cloudless 2016
        // (EOX, CC BY 4.0, grátis), abaixo dos nomes; as ruas e os bairros continuam por cima.
        mapa.addSource('satelite', { type: 'raster', tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'], tileSize: 256, maxzoom: 15, attribution: 'Satélite: Sentinel-2 cloudless 2016 por EOX (CC BY 4.0), dados Copernicus' });
        mapa.addLayer({ id: 'satelite', type: 'raster', source: 'satelite', paint: { 'raster-opacity': 0, 'raster-opacity-transition': { duration: 900 }, 'raster-saturation': 0.15, 'raster-contrast': 0.08 } }, primeiroRotulo);
        mapa.addLayer({ id: 'sombra-morros', type: 'hillshade', source: 'relevo-sombra', paint: { 'hillshade-shadow-color': '#5b4a3a', 'hillshade-highlight-color': '#fff6e6', 'hillshade-accent-color': '#7a6a55', 'hillshade-exaggeration': 0.55 } }, primeiroRotulo);
        if (mapa.getLayer('building-3d')) {
          mapa.setLayerZoomRange('building-3d', 13, 24);
          mapa.setPaintProperty('building-3d', 'fill-extrusion-color', ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 0], 0, '#efe2cc', 30, '#e6cfae', 120, '#d9b98f']);
          mapa.setPaintProperty('building-3d', 'fill-extrusion-height', ['*', 1.4, ['coalesce', ['get', 'render_height'], 6]]);
          mapa.setPaintProperty('building-3d', 'fill-extrusion-vertical-gradient', true);
        }
      }
      mapa.setTerrain({ source: 'relevo', exaggeration: 1.8 });
      mapa.setPaintProperty('satelite', 'raster-opacity', 1);
    } catch { /* sem 3D: segue plano */ }
    rotulos(true);
    const el = document.createElement('div');
    el.className = 'globo-alvo';
    el.innerHTML = '<i></i><span></span>';
    el.querySelector('span')!.textContent = foco.nome;
    alvoRef.current = new lib.Marker({ element: el }).setLngLat([foco.lon, foco.lat]).addTo(mapa);
    mapa.flyTo({ center: [foco.lon, foco.lat], zoom: 12.6, pitch: 62, bearing: -20, duration: calmo() ? 0 : 4200, curve: 1.6, essential: true });
  }, [pronto, foco?.lat, foco?.lon]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`globo${baixo ? ' globo--baixo' : ''}${foco ? ' globo--foco' : ''}`}>
      <div ref={caixa} className="globo-mapa" aria-label="Planeta com cidades para escolher" />
      {sobre ? <div className="globo-sobre">{sobre}</div> : null}
      {n && !foco ? <p className="globo-dica">Gire o planeta e toque numa cidade</p> : null}
    </div>
  );
}
