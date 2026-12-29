// Sem importar do planejador (que usa este arquivo).
function distanciaKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const r = Math.PI / 180; const dLat = (b.lat - a.lat) * r; const dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

type P = { lat: number; lon: number };

/** Comprimento do caminho, na ordem, saindo de `inicio` (hospedagem) se houver. */
export function comprimento(pts: P[], inicio?: P | null): number {
  let t = inicio && pts[0] ? distanciaKm(inicio, pts[0]) : 0;
  for (let i = 0; i < pts.length - 1; i++) t += distanciaKm(pts[i]!, pts[i + 1]!);
  return t;
}

/**
 * Melhor ordem das paradas de um dia (29/12, fundadora: "não parece um trajeto real"): o caminho mais curto
 * saindo da hospedagem. `fixo[i]` = a parada i não muda de lugar (refeição na hora certa). `pode(i, pos)` diz se
 * a parada i cabe na posição pos (horário de funcionamento). Até 8 livres: testa todas; acima: vizinho mais perto + 2-opt.
 */
export function melhorOrdem(pts: P[], opc: { inicio?: P | null; fixo?: boolean[]; pode?: (i: number, pos: number) => boolean } = {}): number[] {
  const n = pts.length;
  const base = Array.from({ length: n }, (_, i) => i);
  if (n < 3 && !opc.inicio) return base;
  const fixo = opc.fixo ?? [];
  const pode = opc.pode ?? (() => true);
  const livresPos = base.filter((i) => !fixo[i]);
  const livres = [...livresPos];
  const custo = (ordem: number[]) => comprimento(ordem.map((i) => pts[i]!), opc.inicio);
  const montar = (perm: number[]) => { const o = [...base]; livresPos.forEach((pos, k) => { o[pos] = perm[k]!; }); return o; };
  const valida = (perm: number[]) => perm.every((i, k) => pode(i, livresPos[k]!));
  let melhor = base; let melhorCusto = custo(base);
  if (livres.length <= 8) {
    const usado = new Array<boolean>(n).fill(false); const atual: number[] = [];
    const busca = () => {
      if (atual.length === livres.length) {
        if (!valida(atual)) return;
        const o = montar(atual); const c = custo(o);
        if (c < melhorCusto - 1e-9) { melhor = o; melhorCusto = c; }
        return;
      }
      for (const i of livres) {
        if (usado[i] || !pode(i, livresPos[atual.length]!)) continue;
        usado[i] = true; atual.push(i); busca(); atual.pop(); usado[i] = false;
      }
    };
    busca();
    return melhor;
  }
  // Muitas paradas: 2-opt sobre as posições livres.
  let perm = [...livres]; let melhorou = true;
  while (melhorou) {
    melhorou = false;
    for (let a = 0; a < perm.length - 1; a++) for (let b = a + 1; b < perm.length; b++) {
      const nova = [...perm.slice(0, a), ...perm.slice(a, b + 1).reverse(), ...perm.slice(b + 1)];
      if (!valida(nova)) continue;
      const c = custo(montar(nova));
      if (c < melhorCusto - 1e-9) { perm = nova; melhorCusto = c; melhor = montar(nova); melhorou = true; }
    }
  }
  return melhor;
}
