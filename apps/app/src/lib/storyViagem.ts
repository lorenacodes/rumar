import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

import { enderecosDaFoto } from './fotoCommons';
import { guardado } from './guardado';
import { supabase } from './supabase';

/**
 * Story da viagem (D-143): imagem 1080 x 1920 feita no próprio aparelho, no formato dos stories.
 * Assinatura visual do voalar: o cartão de embarque (canhoto picotado, avião, selo amarelo) e um código de barras
 * único de cada viagem. Nada sai do aparelho até a pessoa escolher onde postar.
 */
export type DadosStory = {
  id: string; destino: string; origem?: string | null; dataIda: string; noites: number;
  numero: string; legenda: string; foto?: { url: string; credito?: string | null } | null;
  /** Fim de viagem (D-144): até 4 números reais da viagem no lugar da contagem, e o carimbo com o mês. */
  numeros?: { valor: string; rotulo: string }[]; carimbo?: string;
  /** Roteiro por link (D-145): no lugar de datas, quem fez e os lugares de cada dia. Datas nunca entram. */
  roteiro?: { autor: string; dias: string[][]; fotos?: string[] };
};

const W = 1080;
const H = 1920;
const MARINHO = '#0b1f4b';
const AZUL = '#1f4fd8';
const AMARELO = '#ffc845';
const TEXTO = '#14171f';
const SEC = '#5f6672';

/**
 * Foto bonita do destino para o story e os cartões (a mesma ordem: praia, parque, atração...), com o crédito.
 * 01/01/2027, desempenho: os pedidos da mesma hora viram um só (fotos_dos_destinos, até 60 cidades; o Descobrir
 * fazia uns 30) e a resposta fica no aparelho por 7 dias (a capa de uma cidade quase não muda).
 */
export function fotoDoDestino(destinoId: string | null): Promise<DadosStory['foto']> {
  if (!destinoId) return Promise.resolve(null);
  // 01/01/2027: "sem foto" confirmado pelo banco também fica guardado (false), por 12 h (a coleta ainda traz fotos);
  // antes a cidade sem foto era pedida de novo a cada abertura e o "Hoje" esperava por ela. Erro não fica guardado.
  return guardado<Capa | false>(`capa:${destinoId}`, (v) => (v ? 7 * 86_400_000 : 12 * 3_600_000), () => pedirCapa(destinoId).then((c) => c ?? false))
    .then((c) => c || null);
}

type Capa = NonNullable<DadosStory['foto']>;
let fila: Map<string, { ok: (c: Capa | null) => void; erro: (e: unknown) => void }[]> | null = null;

function pedirCapa(id: string): Promise<Capa | null> {
  return new Promise((ok, erro) => {
    if (!fila) {
      fila = new Map();
      setTimeout(() => { const lote = fila!; fila = null; void buscarCapas(lote); }, 20); // junta os pedidos do mesmo desenho da tela
    }
    fila.set(id, [...(fila.get(id) ?? []), { ok, erro }]);
  });
}

async function buscarCapas(lote: Map<string, { ok: (c: Capa | null) => void; erro: (e: unknown) => void }[]>) {
  const ids = [...lote.keys()];
  for (let i = 0; i < ids.length; i += 60) {
    const parte = ids.slice(i, i + 60);
    const { data, error } = await supabase.rpc('fotos_dos_destinos', { ids: parte });
    // Falha do banco: quem pediu recebe o erro (não fica guardado "sem foto"); a próxima abertura tenta de novo.
    const porId = new Map(((data ?? []) as { destino_id: string; foto: string; foto_credito: string | null }[]).map((r) => [r.destino_id, r]));
    for (const id of parte) {
      for (const q of lote.get(id) ?? []) {
        if (error) { q.erro(error); continue; }
        const r = porId.get(id);
        q.ok(r ? { url: r.foto, credito: r.foto_credito } : null);
      }
    }
  }
}

export { enderecosDaFoto } from './fotoCommons';

async function carregarFoto(url: string): Promise<HTMLImageElement | null> {
  for (const u of enderecosDaFoto(url)) { const img = await carregar(u); if (img) return img; }
  return null;
}

function carregar(url: string): Promise<HTMLImageElement | null> {
  return new Promise((ok) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = url;
  });
}

/** Código de barras da viagem: as barras saem do id, então cada viagem tem o seu. */
function barras(id: string): number[] {
  let h = 2166136261;
  const out: number[] = [];
  for (let i = 0; i < 46; i++) {
    h ^= id.charCodeAt(i % id.length) + i;
    h = Math.imul(h, 16777619) >>> 0;
    out.push(1 + (h % 4));
  }
  return out;
}

function caber(ctx: CanvasRenderingContext2D, texto: string, max: number, peso: number, tam: number, fonte: string): number {
  let t = tam;
  ctx.font = `${peso} ${t}px ${fonte}`;
  while (t > 28 && ctx.measureText(texto).width > max) { t -= 2; ctx.font = `${peso} ${t}px ${fonte}`; }
  return t;
}

export async function gerarStory(d: DadosStory): Promise<Blob> {
  await document.fonts?.ready;
  const fonte = getComputedStyle(document.body).fontFamily || 'sans-serif';
  const titulo = (document.querySelector('.tela h1') && getComputedStyle(document.querySelector('.tela h1')!).fontFamily) || fonte;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = MARINHO; ctx.fillRect(0, 0, W, H);

  // Roteiro (D-146): os lugares quebram linha (nunca cortam); o cartão cresce para cima, até um limite.
  const X = 72; const CW = W - 144; const IN = X + 60; const FIM = X + CW - 60;
  let Y = 1020; let CH = 800; let P = Y + 380;
  let blocos: string[][] = []; let resto = 0;
  if (d.roteiro) {
    ctx.font = `600 32px ${fonte}`;
    blocos = d.roteiro.dias.map((lugares) => {
      const linhas: string[] = []; let atual = '';
      for (const l of lugares) {
        const tenta = atual ? `${atual} · ${l}` : l;
        if (atual && ctx.measureText(tenta).width > CW - 120) { linhas.push(atual); atual = l; } else atual = tenta;
      }
      if (atual) linhas.push(atual);
      return linhas;
    });
    const alto = (b: string[][]) => b.reduce((t, x) => t + 40 + x.length * 44 + 22, 0);
    while (blocos.length > 1 && alto(blocos) > 900) { blocos.pop(); }
    resto = d.roteiro.dias.length - blocos.length;
    CH = 330 + 40 + alto(blocos) + (resto ? 40 : 0) + 140;
    Y = Math.max(560, H - 100 - CH); P = Y + 330;
  }

  // Foto no alto, sumindo no azul-marinho. No roteiro, as fotos que a pessoa tirou vêm primeiro.
  const proprias = d.roteiro?.fotos?.length ? (await Promise.all(d.roteiro.fotos.slice(0, 3).map(carregar))).filter((x): x is HTMLImageElement => Boolean(x)) : [];
  const img = proprias.length ? null : d.foto ? await carregarFoto(d.foto.url) : null;
  const FH = Math.max(Y + 220, 1240);
  const cobrir = (im: HTMLImageElement, x: number, y: number, w: number, h: number) => {
    const r = Math.max(w / im.width, h / im.height); const iw = im.width * r; const ih = im.height * r;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); ctx.restore();
  };
  if (proprias.length === 1) cobrir(proprias[0]!, 0, 0, W, FH);
  else if (proprias.length === 2) { cobrir(proprias[0]!, 0, 0, W / 2 - 4, FH); cobrir(proprias[1]!, W / 2 + 4, 0, W / 2 - 4, FH); }
  else if (proprias.length >= 3) { cobrir(proprias[0]!, 0, 0, 640, FH); cobrir(proprias[1]!, 648, 0, W - 648, FH / 2 - 4); cobrir(proprias[2]!, 648, FH / 2 + 4, W - 648, FH / 2 - 4); }
  if (img) {
    const r = Math.max(W / img.width, FH / img.height);
    const w = img.width * r; const h = img.height * r;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, FH); ctx.clip();
    ctx.drawImage(img, (W - w) / 2, (FH - h) / 2, w, h);
    ctx.restore();
  }
  const g = ctx.createLinearGradient(0, Math.min(640, Y - 300), 0, FH);
  g.addColorStop(0, 'rgba(11,31,75,0)'); g.addColorStop(1, MARINHO);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, FH);
  const topo = ctx.createLinearGradient(0, 0, 0, 420);
  topo.addColorStop(0, 'rgba(11,31,75,.55)'); topo.addColorStop(1, 'rgba(11,31,75,0)');
  ctx.fillStyle = topo; ctx.fillRect(0, 0, W, 420);

  if (!img && !proprias.length) {
    // Sem foto: o nome do destino, grande, com a rota pontilhada (sem inventar imagem).
    ctx.fillStyle = '#fff'; const tt = caber(ctx, d.destino, W - 144, 700, 190, titulo);
    ctx.fillText(d.destino, 72, 560 + tt * 0.4);
    ctx.strokeStyle = 'rgba(255,200,69,.85)'; ctx.lineWidth = 5; ctx.setLineDash([2, 22]); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(80, 900); ctx.quadraticCurveTo(W / 2, 700, W - 120, 820); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  ctx.font = `600 30px ${fonte}`;
  ctx.letterSpacing = '6px';
  ctx.fillText(d.roteiro ? 'ROTEIRO' : d.numeros ? 'VIAGEM FEITA' : 'CARTÃO DE EMBARQUE', 72, 300);
  ctx.letterSpacing = '0px';
  if (img || proprias.length) {
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.font = `500 22px ${fonte}`;
    ctx.fillText((proprias.length ? `Fotos: ${d.roteiro!.autor}` : `Foto: ${d.foto?.credito || 'Wikimedia Commons'}`).slice(0, 80), 72, Y - 30);
  }

  // Canhoto: branco, cantos de 12 (x3 na escala do story), picote com recortes laterais.
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.roundRect(X, Y, CW, CH, 36); ctx.fill();
  ctx.fillStyle = MARINHO;
  ctx.beginPath(); ctx.arc(X, P, 30, 0, Math.PI * 2); ctx.arc(X + CW, P, 30, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#d6dae2'; ctx.lineWidth = 4; ctx.setLineDash([16, 14]);
  ctx.beginPath(); ctx.moveTo(X + 50, P); ctx.lineTo(X + CW - 50, P); ctx.stroke(); ctx.setLineDash([]);

  if (d.roteiro) {
    const n = d.noites + 1;
    const total = d.roteiro.dias.reduce((t, x) => t + x.length, 0);
    ctx.fillStyle = SEC; ctx.font = `600 26px ${fonte}`; ctx.letterSpacing = '4px';
    ctx.fillText(`ROTEIRO DE ${d.roteiro.autor.toUpperCase()}`.slice(0, 40), IN, Y + 90); ctx.letterSpacing = '0px';
    const t1 = `${n} ${n === 1 ? 'dia' : 'dias'} em`;
    ctx.fillStyle = TEXTO; ctx.font = `700 64px ${titulo}`; ctx.fillText(t1, IN, Y + 180);
    caber(ctx, d.destino, CW - 120, 700, 96, titulo); ctx.fillText(d.destino, IN, Y + 275);
    ctx.fillStyle = AMARELO; ctx.font = `700 30px ${fonte}`;
    const sel = `${total} lugares`; const sw = ctx.measureText(sel).width + 40;
    ctx.beginPath(); ctx.roundRect(FIM - sw, Y + 60, sw, 54, 24); ctx.fill();
    ctx.fillStyle = TEXTO; ctx.fillText(sel, FIM - sw + 20, Y + 97);
  } else {
    ctx.fillStyle = SEC; ctx.font = `600 26px ${fonte}`; ctx.letterSpacing = '4px';
    ctx.fillText('DE', IN, Y + 90);
    ctx.textAlign = 'right'; ctx.fillText('PARA', FIM, Y + 90); ctx.textAlign = 'left';
    ctx.fillText('IDA', IN, Y + 250); ctx.fillText('NOITES', IN + 300, Y + 250);
    ctx.letterSpacing = '0px';
    ctx.fillStyle = TEXTO;
    const origem = d.origem ?? 'Minha cidade';
    caber(ctx, origem, 330, 700, 64, titulo); ctx.fillText(origem, IN, Y + 170);
    ctx.textAlign = 'right'; caber(ctx, d.destino, 330, 700, 64, titulo); ctx.fillText(d.destino, FIM, Y + 170); ctx.textAlign = 'left';
    // Avião no meio da rota.
    ctx.save(); ctx.translate(W / 2, Y + 148); ctx.scale(2.6, 2.6); ctx.rotate(Math.PI / 2); ctx.translate(-12, -12);
    ctx.fillStyle = AZUL; ctx.fill(new Path2D('M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z')); ctx.restore();
    const ida = new Date(`${d.dataIda}T12:00:00Z`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '').replace(' de ', ' ');
    ctx.fillStyle = TEXTO; ctx.font = `600 44px ${fonte}`;
    ctx.fillText(ida, IN, Y + 310); ctx.fillText(String(d.noites), IN + 300, Y + 310);
  }

  if (d.roteiro) {
    // Os dias: rótulo azul e os lugares, quebrando linha (nada cortado).
    let cy = P + 64;
    blocos.forEach((linhas, k) => {
      ctx.fillStyle = AZUL; ctx.font = `700 26px ${fonte}`; ctx.letterSpacing = '3px'; ctx.fillText(`DIA ${k + 1}`, IN, cy); ctx.letterSpacing = '0px';
      ctx.fillStyle = TEXTO; ctx.font = `600 32px ${fonte}`;
      linhas.forEach((l, j) => ctx.fillText(l, IN, cy + 44 + j * 44));
      cy += 40 + linhas.length * 44 + 22;
    });
    if (resto > 0) { ctx.fillStyle = SEC; ctx.font = `600 26px ${fonte}`; ctx.fillText(`+ ${resto} ${resto === 1 ? 'dia' : 'dias'} no link`, IN, cy + 10); }
  } else if (d.numeros?.length) {
    // Os números da viagem em grade de 2 colunas (só o que existe; nada de zero).
    d.numeros.slice(0, 4).forEach((n, k) => {
      const cx = IN + (k % 2) * 420; const cy = P + 28 + Math.floor(k / 2) * 135;
      ctx.fillStyle = TEXTO; caber(ctx, n.valor, 380, 700, 72, titulo); ctx.fillText(n.valor, cx, cy + 66);
      ctx.fillStyle = SEC; ctx.font = `600 27px ${fonte}`; ctx.fillText(n.rotulo, cx, cy + 102);
    });
  } else {
    // Contagem: o número grande e, ao lado, o selo amarelo (a marca do cartão).
    const tn = caber(ctx, d.numero, CW - 120, 700, 200, titulo);
    const base = P + 50 + tn * 0.74;
    ctx.fillStyle = TEXTO; ctx.fillText(d.numero, IN, base);
    const nw = ctx.measureText(d.numero).width;
    ctx.font = `700 32px ${fonte}`;
    const lw = ctx.measureText(d.legenda).width + 44;
    const lado = IN + nw + 28 + lw <= FIM;
    const lx = lado ? IN + nw + 28 : IN;
    const ly = lado ? base - 64 : base + 30;
    ctx.fillStyle = AMARELO; ctx.beginPath(); ctx.roundRect(lx, ly, lw, 62, 24); ctx.fill();
    ctx.fillStyle = TEXTO; ctx.fillText(d.legenda, lx + 22, ly + 42);
  }

  // Código de barras único e a marca.
  let bx = IN; const by = Y + CH - 110;
  ctx.fillStyle = TEXTO;
  barras(d.id).forEach((b, i) => { if (i % 2 === 0) ctx.fillRect(bx, by, b * 4, 72); bx += b * 4 + 3; });
  ctx.textAlign = 'right'; ctx.font = `700 40px ${titulo}`; ctx.fillStyle = MARINHO;
  ctx.fillText('voalar', FIM, by + 52); ctx.textAlign = 'left';

  if (d.carimbo) {
    // Carimbo de passaporte: círculo duplo azul, girado, meio sobre a foto e meio sobre o canhoto.
    ctx.save(); ctx.translate(W - 220, Y - 110); ctx.rotate(-0.22); ctx.globalAlpha = 0.92;
    ctx.strokeStyle = AMARELO; ctx.fillStyle = AMARELO; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, 0, 118, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 100, 0, Math.PI * 2); ctx.stroke();
    ctx.textAlign = 'center'; ctx.font = `700 26px ${fonte}`; ctx.letterSpacing = '4px';
    ctx.fillText('VISITADO', 0, -28); ctx.letterSpacing = '0px';
    caber(ctx, d.destino.toUpperCase(), 170, 700, 34, titulo); ctx.fillText(d.destino.toUpperCase(), 0, 14);
    ctx.font = `600 24px ${fonte}`; ctx.fillText(d.carimbo, 0, 52);
    ctx.restore(); ctx.textAlign = 'left';
  }

  return new Promise((ok, erro) => c.toBlob((b) => (b ? ok(b) : erro(new Error('sem imagem'))), 'image/png'));
}

/** Abre o compartilhar do aparelho com a imagem (o Instagram aparece na lista). */
export async function compartilharImagem(blob: Blob, nome: string): Promise<'ok' | 'baixou' | 'cancelou'> {
  try {
    if (Capacitor.isNativePlatform()) {
      const base64 = await new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.readAsDataURL(blob); });
      const f = await Filesystem.writeFile({ path: nome, data: base64, directory: Directory.Cache });
      await Share.share({ files: [f.uri], dialogTitle: 'Compartilhar' });
      return 'ok';
    }
    const arquivo = new File([blob], nome, { type: 'image/png' });
    if (navigator.canShare?.({ files: [arquivo] })) { await navigator.share({ files: [arquivo] }); return 'ok'; }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError' || /cancel/i.test(String((e as Error)?.message))) return 'cancelou';
  }
  baixar(blob, nome);
  return 'baixou';
}

export function baixar(blob: Blob, nome: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nome;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
