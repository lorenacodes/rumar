/**
 * "Por que eu viajaria para conhecer esse lugar?" (01/01/2027, fundadora). O motivo vem do trecho da Wikipédia
 * gravado em `lugares.porque`; aqui só passam os que respondem a essa pergunta: algo de alcance amplo (do mundo, do
 * Brasil, da América Latina, UNESCO, cartão-postal). "Maior área verde do bairro", texto cortado ("... do Brasil
 * que.") ou frase com negação ficam de fora. Nada é reescrito: mostramos o trecho como está, com a fonte no (i).
 */
const AMPLO = /\b(d[oa]s?|n[oa]s?) (mundo|planeta|brasil|pa[ií]s|hemisf[eé]rio \w+|continente|am[eé]rica( latina| do sul)?)\b|unesco|patrim[oô]nio (mundial|da humanidade)|cart(ão|ões)[- ]postais?|maravilhas?\b/i;
const FORA = /\bn[ãa]o\b|\b(do|no) (bairro|parque|pr[eé]dio)\b|\bselo\b|\bca[cç]a\b|\bmotor\b|\best[aá] a \w+ quil[oô]metros|\b(que|e|de|da|do|com|por)\.$|,$/i;

/** Tipos de lugar que ninguém pega um avião para ver (fundadora: "ninguém viaja pra ver ponte"). */
const NAO_E_DESTINO = /\b(ponte|viaduto|elevado|t[uú]nel|edif[ií]cio|pr[eé]dio|arranha-c[eé]u|tower|business|corporate|est[aá]dio|arena|gin[aá]sio|esta[cç][aã]o|terminal|aeroporto|rodovi[aá]ria|porto de|shopping|avenida|rua|rodovia|hospital|universidade|faculdade|escola|col[eé]gio|instituto|f[oó]rum|tribunal|pal[aá]cio do governo|assembleia|c[aâ]mara|prefeitura|banco|sede|caça|p-\d+)\b/i;

export function motivoDeViagem(texto: string | null | undefined, nome?: string | null): boolean {
  const t = (texto ?? '').trim();
  if (nome && NAO_E_DESTINO.test(nome)) return false;
  return t.length >= 20 && t.length <= 170 && AMPLO.test(t) && !FORA.test(t);
}
