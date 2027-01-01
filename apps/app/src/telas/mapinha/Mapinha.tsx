import 'maplibre-gl/dist/maplibre-gl.css';
import { useCapaEnviada } from '../../ui/foto';
import urlDoWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

import type { Map as MapaLibre, Marker } from 'maplibre-gl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { destinoPorId, type Destino } from '../../lib/lugares';
import { cidadeInicial, favoritasDoMapinha, fotoPequena, nucleo, colocarNaViagem, fraseDoLugar, guardarPendentes, lugaresDoMapinha, NOME_FILTRO, proximaViagem, ROTULO_TIPO, type LugarMapinha, type TipoMapinha } from '../../lib/mapinha';
import type { Viagem } from '../../lib/viagens';
import { EscolherDestino } from '../../ui/escolherDestino';
import { Info } from '../../ui/info';
import { Check } from '../../ui/check';
import { desenhoDoLugar } from '../../lib/desenhos';
import { Globo } from './Globo';
import '../../styles/mapinha.css';
import { mapaQuandoVisivel } from '../../lib/mapaQuandoVisivel';

const ESTILO = 'https://tiles.openfreemap.org/styles/liberty';
const GIRO = ['-6deg', '5deg', '-4deg', '6deg', '-5deg', '4deg', '-3deg', '5deg'];
/** Centro de gravidade: o mapa fica onde há mais lugares, não no meio do retângulo. */
const media = (v: { lat: number; lon: number }[]): [number, number] => [v.reduce((a, l) => a + l.lon, 0) / v.length, v.reduce((a, l) => a + l.lat, 0) / v.length];
const calmo = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Mapinha (D-155): a primeira tela depois de entrar. O mapa da cidade gira devagar, inclinado, com fotos
 * reais dos lugares; a pessoa toca nos que quer ver e eles vão para a viagem. Serve para qualquer destino.
 */
/** "Farol Da Barra" vira "Farol da Barra": da, de, do, das, dos e "e" em minúscula no meio do nome. */
const nomeBonito = (n: string) => n.replace(/(?<=\S\s)(Da|De|Do|Das|Dos|E)(?=\s)/g, (x) => x.toLowerCase());

export function Mapinha() {
  const navegar = useNavigate();
  const [params] = useSearchParams();
  const deDescobrir = params.get('de') === 'descobrir';
  const [destino, setDestino] = useState<Destino | null>(null);
  const [viagem, setViagem] = useState<Viagem | null>(null);
  const [escolher, setEscolher] = useState(false);
  const [sugestoes, setSugestoes] = useState<Destino[]>([]);
  const [lugares, setLugares] = useState<LugarMapinha[] | null>(null);
  const [filtro, setFiltro] = useState<TipoMapinha | 'todos'>('todos');
  const [aberto, setAberto] = useState<number | null>(null);
  const [guardados, setGuardados] = useState<number[]>([]);
  const [festa, setFesta] = useState(false);
  const [salvando, setSalvando] = useState(false);

  // Cidade: a do link, senão a da próxima viagem, senão a primeira favorita; sem nenhuma, pede para escolher.
  useEffect(() => {
    let vivo = true;
    void (async () => {
      const d = params.get('d');
      if (d) {
        const [dest, v] = await Promise.all([destinoPorId(d), proximaViagem().catch(() => null)]);
        if (!vivo) return;
        if (dest) { setDestino(dest); setViagem(v?.destino_id === d ? v : null); return; }
      }
      const ini = await cidadeInicial();
      if (!vivo) return;
      // 28/12 (fundadora: "nem me pergunta pra onde eu quero ir e já vem Salvador"): sem cidade no link, sempre pergunta.
      // A cidade da próxima viagem vira a primeira sugestão, a um toque.
      setEscolher(true);
      void favoritasDoMapinha().then((f) => { if (!vivo) return; const da = ini?.viagem ? [ini.destino] : []; setSugestoes([...da, ...f.filter((x) => !da.some((y) => y.id === x.id))]); });
    })();
    return () => { vivo = false; };
  }, [params]);

  useEffect(() => {
    if (!destino) return;
    setLugares(null); setGuardados([]); setAberto(null); setFiltro('todos');
    let vivo = true;
    void lugaresDoMapinha(destino.id).then((l) => vivo && setLugares(l.map((x) => ({ ...x, nome: nomeBonito(x.nome) }))));
    return () => { vivo = false; };
  }, [destino]);

  const tipos = useMemo(() => (['viajantes', 'famoso', 'praia', 'escondido', 'noite', 'gratis'] as const).filter((t) => lugares?.some((l) => l.tipo === t)), [lugares]);
  const visivel = (l: LugarMapinha) => filtro === 'todos' || l.tipo === filtro;

  // Tocar no lugar só abre o cartão; quem decide é o botão "Adicionar ao roteiro" (D-164).
  const abrir = (i: number) => setAberto(i);
  const alternar = (i: number) => {
    if (guardados.includes(i)) { setGuardados(guardados.filter((x) => x !== i)); return; }
    const novos = [...guardados, i];
    setGuardados(novos);
    if (novos.length === 3) { setFesta(true); window.setTimeout(() => setFesta(false), 2900); }
  };

  const terminar = async () => {
    if (!destino || !lugares) return;
    const escolhidos = guardados.map((i) => lugares[i]!);
    if (!escolhidos.length) return navegar('/inicio', { replace: true });
    setSalvando(true);
    if (viagem) {
      await colocarNaViagem(viagem.id, viagem.noites, escolhidos, { porSemEncaixe: true }); // escolha manual: o roteiro avisa
      return navegar(`/viagem/${viagem.id}?aba=roteiro`, { replace: true });
    }
    guardarPendentes(destino.id, escolhidos);
    navegar(`/viagens/nova?d=${destino.id}`, { replace: true });
  };

  return (
    <main className="tela mapinha" data-tela="mapinha" data-real="mapinha">
      <div className="mapinha-sol" aria-hidden="true" />
      <header className="mapinha-topo">
        {/* Vindo do Descobrir (de=descobrir): o botão volta, não "pula". */}
        <button type="button" className="r-btn mapinha-pular" onClick={() => (deDescobrir ? navegar(-1) : navegar('/inicio', { replace: true }))}>{deDescobrir ? 'Voltar' : 'Pular'}</button>
        {destino ? (
          <h1 key={destino.id} aria-label={destino.nome}>
            {[...destino.nome].map((c, i) => <span key={i} aria-hidden="true" style={{ animationDelay: `${120 + i * 55}ms` }}>{c === ' ' ? ' ' : c}</span>)}
          </h1>
        ) : <h1>Para onde você quer ir?</h1>}
        {destino ? <span key={'f' + destino.id} className="mapinha-frase">como quem mora lá</span> : null}
        {destino ? (
          <p>
            Toque no que quer ver
            {' · '}<button type="button" className="r-btn mapinha-trocar" onClick={() => { setAberto(null); setEscolher(true); }}>Trocar cidade</button>
          </p>
        ) : null}
      </header>

      {escolher || (!destino && !lugares) ? (
        <div className="mapinha-escolher">
          <EscolherDestino rotulo="Buscar cidade" placeholder="Busque uma cidade" autoFoco={escolher} aoEscolher={(d) => { setDestino(d); setViagem(null); setEscolher(false); }} />
          {sugestoes.length && !destino ? (
            <div className="mapinha-sugestoes" role="group" aria-label="Suas cidades favoritas">
              {sugestoes.map((d) => <button key={d.id} type="button" className="r-btn" onClick={() => { setDestino(d); setViagem(null); setEscolher(false); }}>{d.nome}</button>)}
            </div>
          ) : null}
        </div>
      ) : null}

      {lugares && tipos.length > 1 ? (
        <div className="mapinha-filtros" role="group" aria-label="Filtrar lugares">
          {(['todos', ...tipos] as const).map((t) => (
            <button key={t} type="button" className={`r-btn mapinha-chip ${t} ${filtro === t ? 'on' : ''}`} aria-pressed={filtro === t} onClick={() => setFiltro(t)}>
              {NOME_FILTRO[t]}{t !== 'todos' ? <i>{lugares.filter((l) => l.tipo === t).length}</i> : null}
            </button>
          ))}
        </div>
      ) : null}

      {!escolher && aberto !== null && lugares?.[aberto] ? <Cartao key={aberto} l={lugares[aberto]!} noRoteiro={guardados.includes(aberto)} aoAlternar={() => alternar(aberto)} /> : null}

      {destino && lugares && lugares.length ? (
        <MapaGirando lugares={lugares} visivel={lugares.map(visivel)} guardados={guardados} aberto={aberto} aoTocar={abrir} chave={destino.id} />
      ) : destino && lugares ? (
        <p className="mapinha-vazio">Ainda não temos fotos de lugares aqui. Já pedimos a coleta.</p>
      ) : null}

      {!destino ? <Globo aoEscolher={(id) => void destinoPorId(id).then((d) => { if (d) { setDestino(d); setViagem(null); setEscolher(false); } })} /> : null}

      {festa && destino ? <Festa cidade={destino.nome} n={guardados.length} /> : null}

      <div className="mapinha-base">
        {lugares?.length ? <div className="mapinha-dica">Arraste e gire com dois dedos</div> : null}
        <button type="button" className="r-btn mapinha-acao" disabled={salvando || !destino || (deDescobrir && !guardados.length)} onClick={() => void terminar()}>
          {salvando ? 'Guardando…' : guardados.length ? (viagem ? 'Guardar na viagem' : 'Montar minha viagem') : deDescobrir ? 'Toque nos lugares que quer ver' : 'Ver depois'}
          {guardados.length ? <span key={guardados.length} className="mapinha-cont">{guardados.length}</span> : null}
        </button>
      </div>
    </main>
  );
}

// Foto do lugar; sem foto (ou se ela falhar), o desenho próprio do tipo de lugar.
function FotoDoCartao({ l }: { l: LugarMapinha }) {
  const [falhou, setFalhou] = useState(false);
  // 01/01/2027: sem foto da base, a foto de quem foi; só sem nenhuma, o desenho.
  const enviada = useCapaEnviada(l.place_id ?? '', !l.foto && Boolean(l.place_id));
  if (!l.foto && enviada) return <div className={`f ${l.tipo}`}><img src={enviada} alt="" loading="lazy" /></div>;
  if (!l.foto || falhou) return <div className={`f ${l.tipo} desenho`} dangerouslySetInnerHTML={{ __html: desenhoDoLugar(l.nome, l.categoria, l.categoria) }} />;
  return <div className={`f ${l.tipo}`}><img src={fotoPequena(l.foto)} alt="" onError={(e) => { if (e.currentTarget.src !== l.foto) e.currentTarget.src = l.foto!; else setFalhou(true); }} /></div>;
}

function Cartao({ l, noRoteiro, aoAlternar }: { l: LugarMapinha; noRoteiro: boolean; aoAlternar: () => void }) {
  return (
    <div className="mapinha-cartao" role="group" aria-label={l.nome}>
      <FotoDoCartao l={l} />
      <div className="t">
        <span className={`mapinha-carimbo ${l.tipo}`}>{ROTULO_TIPO[l.tipo]}</span>
        <b>{l.nome}</b>
        <span className="frase">{fraseDoLugar(l)}</span>
        <Info>
          {l.tipo === 'viajantes' ? '' : l.tipo === 'gratis' ? 'Grátis segundo ' : l.tipo === 'escondido' || l.tipo === 'noite' ? 'Escolha da ' : l.tipo === 'praia' ? 'Praia segundo o ' : 'Fama: '}
          {l.fonte_url ? <a href={l.fonte_url} target="_blank" rel="noreferrer">{l.fonte ?? 'fonte'}</a> : (l.fonte ?? 'Curadoria Voalar')}.
          {l.foto ? ' Foto: Wikimedia Commons.' : ''}
        </Info>
        <button type="button" className={`r-btn mapinha-add ${noRoteiro ? 'dentro' : ''}`} aria-pressed={noRoteiro} onClick={aoAlternar}>
          {noRoteiro ? <><Check /> No roteiro</> : '+ Adicionar ao roteiro'}
        </button>
      </div>
    </div>
  );
}

function Festa({ cidade, n }: { cidade: string; n: number }) {
  const cores = ['#C8553D', '#F2C9A0', '#2F7D5B', '#E9A23B', '#F6F1E9'];
  return (
    <div className="mapinha-festa" aria-live="polite">
      {calmo() ? null : Array.from({ length: 36 }, (_, k) => (
        <i key={k} style={{ background: cores[k % 5], ['--x' as string]: `${Math.round(Math.cos(k) * 180 + ((k % 7) - 3) * 20)}px`, ['--y' as string]: `${Math.round(Math.sin(k) * 260 - 60)}px`, ['--g' as string]: `${k * 47}deg`, animationDelay: `${(k % 6) * 30}ms` }} />
      ))}
      <div className="selo">Seu roteiro de {cidade} começou<small>{n} lugares guardados</small></div>
    </div>
  );
}

/** O mapa em si: voa até a cidade, inclina, gira devagar e mostra os lugares como fotos que flutuam. */
function MapaGirando({ lugares, visivel, guardados, aberto, aoTocar, chave }: { lugares: LugarMapinha[]; visivel: boolean[]; guardados: number[]; aberto: number | null; aoTocar: (i: number) => void; chave: string }) {
  const caixa = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaLibre | null>(null);
  const marcadores = useRef<{ m: Marker; pin: HTMLButtonElement; el: HTMLDivElement }[]>([]);
  const alvo = useRef<{ center: [number, number]; zoom: number } | null>(null);
  const parado = useRef(false);
  const volta = useRef<number>(0);
  const tocar = useRef(aoTocar);
  tocar.current = aoTocar;
  const [pronto, setPronto] = useState(false);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let vivo = true;
    let quadro = 0;
    let passo = 0;
    let intervalo = 0;
    let observador: ResizeObserver | null = null;
    void mapaQuandoVisivel(caixa.current).then((maplibregl) => {
      if (!vivo || !caixa.current) return;
      maplibregl.setWorkerUrl(urlDoWorker);
      // Enquadra o miolo da cidade; um lugar longe (ex.: uma lagoa a 20 km) não afasta o mapa todo.
      const perto = nucleo(lugares);
      const lons = perto.map((l) => l.lon), lats = perto.map((l) => l.lat);
      const limites: [[number, number], [number, number]] = [[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]];
      const meio: [number, number] = [(limites[0][0] + limites[1][0]) / 2, (limites[0][1] + limites[1][1]) / 2];
      let m: MapaLibre;
      try {
        m = new maplibregl.Map({ container: caixa.current, style: ESTILO, center: [meio[0], meio[1] - 1.2], zoom: 5.2, maxPitch: 78, attributionControl: { compact: true } });
      } catch { setErro(true); return; }
      mapa.current = m;
      // A área do mapa pode mudar de tamanho (filtros, cartão): o mapa acompanha.
      observador = new ResizeObserver(() => m.resize());
      observador.observe(caixa.current);
      m.on('error', (e: { error?: { message?: string } }) => { if (String(e?.error?.message ?? '').includes('Failed to fetch')) setErro(true); });
      m.on('load', () => {
        if (!vivo) return;
        // Créditos do mapa ficam no botão (i), recolhidos, para não cobrir os lugares.
        caixa.current?.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
        for (const c of m.getStyle().layers) {
          if (c.type === 'fill' && /water/.test(c.id)) m.setPaintProperty(c.id, 'fill-color', '#9fd3df');
          if (c.type === 'background') m.setPaintProperty(c.id, 'background-color', '#f3eadb');
          if (c.type === 'symbol' && /poi/.test(c.id)) m.setLayoutProperty(c.id, 'visibility', 'none');
        }
        // Visual 3D gratuito: relevo real (dados abertos de elevação na AWS, Terrarium), sombra dos morros,
        // prédios em volume e céu com névoa no horizonte.
        try {
          m.addSource('relevo', { type: 'raster-dem', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, maxzoom: 14, attribution: 'Relevo: Mapzen/AWS Terrain Tiles' });
          m.addSource('relevo-sombra', { type: 'raster-dem', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, maxzoom: 14 });
          const primeiroRotulo = m.getStyle().layers.find((c) => c.type === 'symbol')?.id;
          m.addLayer({ id: 'sombra-morros', type: 'hillshade', source: 'relevo-sombra', paint: { 'hillshade-shadow-color': '#5b4a3a', 'hillshade-highlight-color': '#fff6e6', 'hillshade-accent-color': '#7a6a55', 'hillshade-exaggeration': 0.55 } }, primeiroRotulo);
          m.setTerrain({ source: 'relevo', exaggeration: 2 });
          if (m.getLayer('building-3d')) {
            m.setLayerZoomRange('building-3d', 13, 24);
            m.setPaintProperty('building-3d', 'fill-extrusion-color', ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 0], 0, '#efe2cc', 30, '#e6cfae', 120, '#d9b98f']);
            m.setPaintProperty('building-3d', 'fill-extrusion-opacity', 0.95);
            m.setPaintProperty('building-3d', 'fill-extrusion-height', ['*', 1.4, ['coalesce', ['get', 'render_height'], 6]]);
            m.setPaintProperty('building-3d', 'fill-extrusion-vertical-gradient', true);
          }
          m.setSky({ 'sky-color': '#9fc9e6', 'horizon-color': '#f7dcc0', 'fog-color': '#f3eadb', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.5, 'fog-ground-blend': 0.4 });
        } catch { /* sem 3D: o mapa plano continua funcionando */ }
        m.addSource('rota', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [] } } });
        m.addLayer({ id: 'rota', type: 'line', source: 'rota', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#C8553D', 'line-width': 5, 'line-dasharray': [2, 2] } });
        // Lugares muito próximos se espalham em roda (só no desenho; a posição real não muda).
        const desvio = lugares.map((a, i) => {
          const viz = lugares.map((_, j) => j).filter((j) => Math.hypot(lugares[j]!.lat - a.lat, lugares[j]!.lon - a.lon) < 0.0035);
          if (viz.length < 2) return [0, 0] as [number, number];
          const ang = (viz.indexOf(i) / viz.length) * Math.PI * 2 - Math.PI / 2;
          return [Math.round(Math.cos(ang) * 52), Math.round(Math.sin(ang) * 44)] as [number, number];
        });
        marcadores.current = lugares.map((l, i) => {
          const el = document.createElement('div');
          el.className = 'mapinha-marca';
          const pin = document.createElement('button');
          pin.type = 'button';
          pin.className = `mapinha-pino ${l.tipo}${l.foto ? '' : ' sem'}`;
          pin.setAttribute('aria-label', `${l.nome}, ${ROTULO_TIPO[l.tipo]}`);
          pin.style.setProperty('--r', GIRO[i % GIRO.length]!);
          pin.style.visibility = 'hidden';
          // Sem foto: desenho nosso do tipo de lugar + nome curto.
          const semFoto = () => {
            pin.innerHTML = desenhoDoLugar(l.nome, l.categoria, l.categoria);
            const n = document.createElement('span'); n.textContent = l.nome.split(' ').slice(0, 2).join(' '); pin.appendChild(n);
          };
          if (l.foto) {
            const img = document.createElement('img');
            img.src = fotoPequena(l.foto); img.alt = ''; img.loading = 'lazy';
            img.onerror = () => { if (img.src !== l.foto) { img.src = l.foto!; return; } img.remove(); pin.classList.add('sem'); semFoto(); };
            pin.appendChild(img);
          } else semFoto();
          pin.onclick = () => {
            tocar.current(i);
            parado.current = true;
            m.easeTo({ center: [l.lon, l.lat], zoom: 16.4, pitch: 72, bearing: m.getBearing() + 25, duration: calmo() ? 0 : 1600 });
            window.clearTimeout(volta.current);
            volta.current = window.setTimeout(() => { if (alvo.current) m.easeTo({ ...alvo.current, duration: calmo() ? 0 : 1400 }); parado.current = false; }, 1900);
          };
          el.appendChild(pin);
          if (l.tipo !== 'famoso') { const t = document.createElement('span'); t.className = `mapinha-tag ${l.tipo}`; t.textContent = ROTULO_TIPO[l.tipo]; el.appendChild(t); }
          const r = document.createElement('span'); r.className = 'mapinha-rot'; r.textContent = l.nome.length > 20 ? l.nome.split(/[,(]/)[0]!.slice(0, 22) : l.nome; el.appendChild(r);
          return { m: new maplibregl.Marker({ element: el, offset: desvio[i] }).setLngLat([l.lon, l.lat]).addTo(m), pin, el };
        });
        const cam = m.cameraForBounds(limites, { padding: { top: 70, bottom: 50, left: 60, right: 60 } });
        alvo.current = { center: media(perto), zoom: Math.min((cam?.zoom ?? 12) + 0.8, 14.5) };
        const chegou = () => {
          marcadores.current.forEach(({ pin }, k) => { pin.style.animationDelay = `${k * 110}ms, ${k * 110 + 700}ms`; pin.style.visibility = 'visible'; });
          setPronto(true);
          if (calmo()) return;
          let b = m.getBearing();
          let mexendo = false;
          let retoma = 0;
          // O mapa é da pessoa: ao tocar, o giro automático para e ela arrasta, gira e aproxima à vontade.
          const pausa = () => { mexendo = true; window.clearTimeout(retoma); };
          const solta = (e: { originalEvent?: unknown }) => { if (!e.originalEvent) return; window.clearTimeout(retoma); retoma = window.setTimeout(() => { mexendo = false; b = m.getBearing(); }, 6000); };
          m.on('touchstart', pausa); m.on('mousedown', pausa); m.on('wheel', pausa);
          m.on('moveend', solta);
          const gira = () => { if (!parado.current && !mexendo) { b += 0.08; m.setBearing(b); } quadro = requestAnimationFrame(gira); };
          gira();
        };
        if (calmo()) { m.jumpTo({ ...alvo.current, pitch: 50, bearing: -20 }); chegou(); }
        else {
          // Tempo fixo: o resize do mapa também dispara "moveend" e começaria o giro no meio do voo.
          window.setTimeout(() => { if (vivo) m.flyTo({ ...alvo.current!, pitch: 70, bearing: -20, duration: 3000, curve: 1.6, essential: true }); }, 300);
          window.setTimeout(() => { if (vivo) { m.jumpTo({ ...alvo.current!, pitch: 70, bearing: -20 }); chegou(); } }, 3400);
        }
        // A linha do caminho "anda" (formiguinhas).
        const passos = [[0, 4, 3], [0.5, 4, 2.5], [1, 4, 2], [1.5, 4, 1.5], [2, 4, 1], [2.5, 4, 0.5], [3, 4, 0], [0, 0.5, 3, 3.5], [0, 1, 3, 3], [0, 1.5, 3, 2.5], [0, 2, 3, 2], [0, 2.5, 3, 1.5], [0, 3, 3, 1], [0, 3.5, 3, 0.5]];
        if (!calmo()) intervalo = window.setInterval(() => { if (!vivo) return; passo = (passo + 1) % passos.length; m.setPaintProperty('rota', 'line-dasharray', passos[passo]); }, 70);
      });
    });
    return () => { vivo = false; observador?.disconnect(); cancelAnimationFrame(quadro); window.clearInterval(intervalo); window.clearTimeout(volta.current); mapa.current?.remove(); mapa.current = null; marcadores.current = []; };
  }, [chave]); // eslint-disable-line react-hooks/exhaustive-deps

  // Filtro: quem não entra encolhe e some; o mapa se ajusta aos que ficaram.
  useEffect(() => {
    const m = mapa.current;
    if (!m || !pronto) return;
    marcadores.current.forEach(({ pin, el }, i) => { const fora = !visivel[i]; pin.classList.toggle('fora', fora); el.classList.toggle('fora', fora); pin.tabIndex = fora ? -1 : 0; });
    const v = nucleo(lugares.filter((_, i) => visivel[i]));
    if (!v.length) return;
    const cam = m.cameraForBounds([[Math.min(...v.map((l) => l.lon)), Math.min(...v.map((l) => l.lat))], [Math.max(...v.map((l) => l.lon)), Math.max(...v.map((l) => l.lat))]], { padding: { top: 70, bottom: 50, left: 60, right: 60 } });
    if (!cam?.center) return;
    alvo.current = { center: media(v), zoom: Math.min((cam.zoom ?? 12) + 0.8, 14.5) };
    parado.current = true;
    m.easeTo({ ...alvo.current, duration: calmo() ? 0 : 1200 });
    const t = window.setTimeout(() => { parado.current = false; }, 1300);
    return () => window.clearTimeout(t);
  }, [visivel.join(), pronto]); // eslint-disable-line react-hooks/exhaustive-deps

  // Guardados: bolinha no lugar e o caminho tracejado ligando um ao outro, na ordem em que foram tocados.
  useEffect(() => {
    const m = mapa.current;
    marcadores.current.forEach(({ pin, el }, i) => { pin.classList.toggle('guardado', guardados.includes(i)); el.classList.toggle('ativo', aberto === i); });
    if (!m || !pronto) return;
    const coords = guardados.map((i) => [lugares[i]!.lon, lugares[i]!.lat]);
    (m.getSource('rota') as { setData?: (d: unknown) => void } | undefined)?.setData?.({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords.length > 1 ? coords : [] } });
  }, [guardados, aberto, pronto, lugares]);

  return (
    <div className="mapinha-disco">
      <div ref={caixa} className="mapinha-mapa" aria-label="Mapa da cidade com os lugares" />
      {erro ? <p className="mapinha-vazio">Não conseguimos abrir o mapa agora. Confira a internet.</p> : null}
    </div>
  );
}
