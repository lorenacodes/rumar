import { guardado } from '../../lib/guardado';
import 'maplibre-gl/dist/maplibre-gl.css';
import urlDoWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

import type { Map as MapaLibre } from 'maplibre-gl';
import { lugaresDoMapinha, fotoPequena } from '../../lib/mapinha';
import { desenhoDoLugar } from '../../lib/desenhos';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import '../../styles/mapinha.css';
import FOTOS from '../../dados/fotos.json';
import { supabase } from '../../lib/supabase';
import { fotoMini } from '../../ui/foto';

/**
 * Planeta girando com as cidades que têm foto de destaque (D-163): "Para onde você quer ir?" vira um mundo de
 * possibilidades. Toque numa foto para escolher. Vale para qualquer cidade com foto na nossa base (fotos.json).
 */
type Ponto = { id: string; nome: string; lat: number; lon: number; foto: string };
const ESTILO = 'https://tiles.openfreemap.org/styles/liberty';
const calmo = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const COM_FOTO = Object.entries(FOTOS as Record<string, { arquivo: string }>).filter(([, f]) => f.arquivo.startsWith('fotos/destaque-'));

export function Globo({ aoEscolher, foco = null, baixo = false, sobre, zoom = 1.15 }: { zoom?: number; aoEscolher: (id: string) => void; foco?: { lat: number; lon: number; nome: string; id?: string } | null; baixo?: boolean; sobre?: ReactNode }) {
  const caixa = useRef<HTMLDivElement>(null);
  // 28/12 (fundadora): na nova viagem, ao escolher a cidade, o planeta para de girar e voa até ela.
  const focoRef = useRef(foco);
  focoRef.current = foco;
  const mapaRef = useRef<MapaLibre | null>(null);
  const passeio = useRef<number | undefined>(undefined);
  const pinosRef = useRef<{ remove: () => void }[]>([]);
  const alvoRef = useRef<{ remove: () => void } | null>(null);
  const libRef = useRef<typeof import('maplibre-gl') | null>(null);
  const [pronto, setPronto] = useState(false);
  const escolher = useRef(aoEscolher);
  escolher.current = aoEscolher;
  const [n, setN] = useState(0);
  const pontinhosRef = useRef<{ id: string; nome: string; lat: number; lon: number }[]>([]);

  useEffect(() => {
    let vivo = true;
    let quadro = 0;
    let m: MapaLibre | null = null;
    void (async () => {
      const nomes = COM_FOTO.map(([nome]) => nome);
      // 28/12 (fundadora: "infinitas possibilidades"): além das 26 fotos de destaque, toda cidade da base entra.
      // Com foto de um lugar famoso dela vira foto no planeta; as outras viram pontinhos que também se tocam.
      const [{ data }, { data: todas }] = await Promise.all([
        supabase.from('destinos').select('id, nome, lat, lon').in('nome', nomes).not('lat', 'is', null).order('peso', { ascending: false }),
        guardado('globo-cidades', 12 * 3600e3, async () => { const r = await supabase.rpc('globo_cidades', { limite: 2500 }); if (r.error) throw r.error; return r.data ?? []; }).then((data) => ({ data }), () => ({ data: [] })),
      ]);
      const vistos = new Set<string>();
      const pontos: Ponto[] = [];
      for (const d of (data ?? []) as { id: string; nome: string; lat: number; lon: number }[]) {
        if (vistos.has(d.nome)) continue; // nomes repetidos (ex.: Santiago): fica o primeiro com coordenada
        vistos.add(d.nome);
        pontos.push({ ...d, foto: fotoMini((FOTOS as Record<string, { arquivo: string }>)[d.nome]!.arquivo) });
      }
      const usados = new Set(pontos.map((p) => p.id));
      const pontinhos: { id: string; nome: string; lat: number; lon: number }[] = [];
      for (const d of (todas ?? []) as { id: string; nome: string; lat: number; lon: number; foto: string | null }[]) {
        if (usados.has(d.id) || vistos.has(d.nome)) continue;
        usados.add(d.id);
        if (d.foto) { vistos.add(d.nome); pontos.push({ id: d.id, nome: d.nome, lat: d.lat, lon: d.lon, foto: fotoPequena(d.foto) }); }
        else pontinhos.push(d);
      }
      pontinhosRef.current = pontinhos;
      if (!vivo || !caixa.current) return;
      setN(pontos.length);
      const maplibregl = await import('maplibre-gl');
      libRef.current = maplibregl;
      if (!vivo || !caixa.current) return;
      maplibregl.setWorkerUrl(urlDoWorker);
      try {
        m = new maplibregl.Map({ container: caixa.current, style: ESTILO, center: [-45, -12], zoom, maxPitch: 78, attributionControl: { compact: true }, renderWorldCopies: false });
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
        try {
          mapa.addSource('pontinhos', { type: 'geojson', data: { type: 'FeatureCollection', features: pontinhosRef.current.map((d) => ({ type: 'Feature', properties: { id: d.id, nome: d.nome }, geometry: { type: 'Point', coordinates: [d.lon, d.lat] } })) } });
          mapa.addLayer({ id: 'pontinhos', type: 'circle', source: 'pontinhos', paint: {
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 1.8, 4, 3.5, 7, 5],
            'circle-color': '#C8553D', 'circle-opacity': 0.75, 'circle-stroke-color': '#fff', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 1, 0.4, 5, 1.2] } });
          mapa.addLayer({ id: 'pontinhos-nome', type: 'symbol', source: 'pontinhos', minzoom: 4.2, layout: { 'text-field': ['get', 'nome'], 'text-size': 12, 'text-offset': [0, 1.1], 'text-anchor': 'top', 'text-font': ['Noto Sans Regular'] }, paint: { 'text-color': '#4a3b2f', 'text-halo-color': '#fff', 'text-halo-width': 1.2 } });
          mapa.on('click', 'pontinhos', (e) => {
            const f = e.features?.[0]; if (!f) return;
            const [lon, lat] = (f.geometry as { coordinates: [number, number] }).coordinates;
            mapa.easeTo({ center: [lon, lat], zoom: 5, duration: calmo() ? 0 : 900 });
            window.setTimeout(() => escolher.current(String(f.properties?.id)), calmo() ? 0 : 700);
          });
          mapa.on('mouseenter', 'pontinhos', () => { mapa.getCanvas().style.cursor = 'pointer'; });
          mapa.on('mouseleave', 'pontinhos', () => { mapa.getCanvas().style.cursor = ''; });
        } catch { /* sem pontinhos: só as fotos */ }
        pontos.forEach((p, i) => {
          const el = document.createElement('button');
          el.type = 'button';
          el.className = 'globo-pino';
          el.setAttribute('aria-label', `Ir para ${p.nome}`);
          el.style.animationDelay = `${300 + i * 60}ms`;
          // Montado sem innerHTML: o endereço da foto vem do banco e não pode virar HTML.
          const img = document.createElement('img'); img.src = p.foto; img.alt = ''; img.loading = 'lazy';
          el.append(img, document.createElement('span'));
          el.querySelector('img')!.onerror = () => el.remove();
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
    pinosRef.current.forEach((x) => x.remove()); pinosRef.current = [];
    const rotulos = (ver: boolean) => { for (const c of mapa.getStyle().layers) if (c.type === 'symbol' && !/poi|^pontinhos/.test(c.id)) mapa.setLayoutProperty(c.id, 'visibility', ver ? 'visible' : 'none'); };
    for (const c of ['pontinhos', 'pontinhos-nome']) if (mapa.getLayer(c)) mapa.setLayoutProperty(c, 'visibility', foco ? 'none' : 'visible');
    if (!foco) { try { mapa.setTerrain(null); } catch { /* sem relevo */ } rotulos(false); mapa.easeTo({ zoom, pitch: 0, bearing: 0, duration: calmo() ? 0 : 900 }); return; }
    // 3D realista (o mesmo do mapinha, grátis): relevo real, sombra dos morros, prédios em volume e nomes dos bairros.
    try {
      if (!mapa.getSource('relevo')) {
        const dem = { type: 'raster-dem' as const, tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium' as const, tileSize: 256, maxzoom: 14 };
        mapa.addSource('relevo', { ...dem, attribution: 'Relevo: Mapzen/AWS Terrain Tiles' });
        mapa.addSource('relevo-sombra', dem);
        const primeiroRotulo = mapa.getStyle().layers.find((c) => c.type === 'symbol')?.id;
        mapa.addLayer({ id: 'sombra-morros', type: 'hillshade', source: 'relevo-sombra', paint: { 'hillshade-shadow-color': '#5b4a3a', 'hillshade-highlight-color': '#fff6e6', 'hillshade-accent-color': '#7a6a55', 'hillshade-exaggeration': 0.55 } }, primeiroRotulo);
        if (mapa.getLayer('building-3d')) {
          mapa.setLayerZoomRange('building-3d', 13, 24);
          mapa.setPaintProperty('building-3d', 'fill-extrusion-color', ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 0], 0, '#efe2cc', 30, '#e6cfae', 120, '#d9b98f']);
          mapa.setPaintProperty('building-3d', 'fill-extrusion-height', ['*', 1.4, ['coalesce', ['get', 'render_height'], 6]]);
          mapa.setPaintProperty('building-3d', 'fill-extrusion-vertical-gradient', true);
          mapa.setPaintProperty('building-3d', 'fill-extrusion-opacity', 0.95);
        }
      }
      mapa.setTerrain({ source: 'relevo', exaggeration: 1.8 });
    } catch { /* sem 3D: segue plano */ }
    rotulos(true);
    const el = document.createElement('div');
    el.className = 'globo-alvo';
    el.innerHTML = '<i></i><span></span>';
    el.querySelector('span')!.textContent = foco.nome;
    alvoRef.current = new lib.Marker({ element: el }).setLngLat([foco.lon, foco.lat]).addTo(mapa);
    mapa.flyTo({ center: [foco.lon, foco.lat], zoom: 13.6, pitch: 62, bearing: -20, duration: calmo() ? 0 : 4200, curve: 1.6, essential: true });
    // 28/12 (fundadora): os mesmos pinos do mapinha: foto do lugar ou, sem foto, o desenho do monumento.
    // O mapa gira com dois dedos (ou arrastando com o botão direito) e se inclina.
    let vivo = true;
    if (foco.id) void lugaresDoMapinha(foco.id).then((ls) => {
      if (!vivo || !mapaRef.current) return;
      pinosRef.current = ls.slice(0, 12).map((l, i) => {
        const el = document.createElement('div');
        el.className = 'mapinha-marca';
        const pin = document.createElement('div');
        pin.className = `mapinha-pino ${l.tipo}${l.foto ? '' : ' sem'}`;
        pin.style.setProperty('--r', ['-6deg', '5deg', '-4deg', '6deg'][i % 4]!);
        pin.style.animationDelay = `${1800 + i * 110}ms, ${2500 + i * 110}ms`;
        const semFoto = () => { pin.innerHTML = desenhoDoLugar(l.nome, l.categoria, l.categoria); const n = document.createElement('span'); n.textContent = l.nome.split(' ').slice(0, 2).join(' '); pin.appendChild(n); };
        if (l.foto) {
          const img = document.createElement('img'); img.src = fotoPequena(l.foto); img.alt = ''; img.loading = 'lazy';
          img.onerror = () => { img.remove(); pin.classList.add('sem'); semFoto(); };
          pin.appendChild(img);
        } else semFoto();
        el.appendChild(pin);
        const r = document.createElement('span'); r.className = 'mapinha-rot'; r.textContent = l.nome.length > 22 ? l.nome.slice(0, 21) + '…' : l.nome; el.appendChild(r);
        return new lib.Marker({ element: el, anchor: 'bottom' }).setLngLat([l.lon, l.lat]).addTo(mapa);
      });
      // Passeio de perto, como no mapinha: chega em cada lugar com os prédios em volume, inclinado e girando.
      const lista = ls.slice(0, 12);
      if (!lista.length || calmo()) return;
      let k = 0;
      const proximo = () => {
        if (!vivo || !mapaRef.current) return;
        const l = lista[k % lista.length]!; k++;
        mapa.easeTo({ center: [l.lon, l.lat], zoom: 16.2, pitch: 70, bearing: mapa.getBearing() + 40, duration: 2600 });
        passeio.current = window.setTimeout(proximo, 6000);
      };
      // Quando a pessoa mexe no mapa, o passeio para e ela gira à vontade.
      const parar = () => { window.clearTimeout(passeio.current); vivo = false; };
      mapa.once('touchstart', parar); mapa.once('mousedown', parar);
      if (mapa.isMoving()) mapa.once('moveend', () => { passeio.current = window.setTimeout(proximo, 800); }); else proximo();
    });
    return () => { vivo = false; window.clearTimeout(passeio.current); };
  }, [pronto, foco?.lat, foco?.lon]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`globo${baixo ? ' globo--baixo' : ''}${foco ? ' globo--foco' : ''}`}>
      <div ref={caixa} className="globo-mapa" role="region" aria-label="Planeta com cidades para escolher" />
      {sobre ? <div className="globo-sobre">{sobre}</div> : null}
      {n && !foco ? <p className="globo-dica">Gire o planeta e toque numa cidade</p> : null}
    </div>
  );
}
