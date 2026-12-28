// Desenhos próprios do Voalar para lugares sem foto no mapinha (SVG simples, cores da marca).
// Escolhe pelo nome e pela categoria; vale para qualquer cidade.

const T = '#C8553D', A = '#F3E6D2', V = '#2F7D5B', O = '#E9A23B', Z = '#9fd3df', E = '#2A211B';

const SVG: Record<string, string> = {
  igreja: `<path d="M20 4v6M17 7h6" stroke="${E}" stroke-width="2"/><path d="M12 18l8-8 8 8v18H12z" fill="${A}"/><path d="M12 18l8-8 8 8" fill="${T}"/><rect x="17" y="26" width="6" height="10" rx="3" fill="${E}"/><circle cx="20" cy="20" r="2.5" fill="${O}"/>`,
  forte: `<path d="M6 36V20h4v-3h4v3h4v-3h4v3h4v-3h4v3h4v16z" fill="${A}"/><rect x="6" y="20" width="28" height="4" fill="${T}"/><path d="M17 36v-6a3 3 0 016 0v6z" fill="${E}"/><path d="M20 4v10" stroke="${E}" stroke-width="1.6"/><path d="M20 4l7 3-7 3z" fill="${V}"/>`,
  praia: `<circle cx="29" cy="11" r="5" fill="${O}"/><path d="M2 28c6-4 10 4 18 0s12 4 18 0v10H2z" fill="${Z}"/><path d="M2 34h36v4H2z" fill="${A}"/><path d="M13 30c0-10 2-16 3-18" stroke="${V}" stroke-width="2" fill="none"/><path d="M16 12c-5-2-9 0-10 3 4-2 7-1 10-3zm0 0c4-3 9-2 10 1-4-1-7-1-10-1z" fill="${V}"/>`,
  museu: `<path d="M6 14L20 5l14 9z" fill="${T}"/><rect x="6" y="14" width="28" height="3" fill="${A}"/><path d="M9 17h3v14H9zm7 0h3v14h-3zm6 0h3v14h-3zm6 0h3v14h-3z" fill="${A}"/><rect x="5" y="31" width="30" height="5" rx="1" fill="${E}"/>`,
  mercado: `<path d="M5 14h30l-3 6H8z" fill="${T}"/><path d="M5 14l3-7h24l3 7" fill="${O}"/><rect x="8" y="20" width="24" height="16" fill="${A}"/><circle cx="14" cy="28" r="3" fill="${V}"/><circle cx="21" cy="29" r="3" fill="${T}"/><circle cx="27" cy="28" r="3" fill="${O}"/>`,
  mirante: `<path d="M2 36l12-18 7 9 6-6 11 15z" fill="${V}"/><path d="M14 18l-3 5h6z" fill="${A}"/><circle cx="29" cy="10" r="5" fill="${O}"/><path d="M2 36h36" stroke="${E}" stroke-width="2"/>`,
  farol: `<path d="M16 14h8l2 22H14z" fill="${A}"/><path d="M15.5 20h9l.5 5h-10zM14.8 29h10.4l.5 5H14.3z" fill="${T}"/><rect x="15" y="8" width="10" height="6" rx="1" fill="${O}"/><path d="M20 4l-4 4h8z" fill="${E}"/><path d="M25 11l10-4M25 11l10 4M15 11L5 7M15 11L5 15" stroke="${O}" stroke-width="1.5"/>`,
  teatro: `<path d="M8 10h24v4H8z" fill="${T}"/><path d="M8 14c4 8 4 16 0 22h24c-4-6-4-14 0-22z" fill="${A}"/><path d="M8 14c3 6 3 14 1 22M32 14c-3 6-3 14-1 22" stroke="${T}" stroke-width="3" fill="none"/><circle cx="20" cy="24" r="4" fill="${O}"/>`,
  comida: `<path d="M6 22h28a14 14 0 01-28 0z" fill="${T}"/><path d="M4 22h32" stroke="${E}" stroke-width="2.5" stroke-linecap="round"/><path d="M14 16c0-3 3-3 3-6M20 16c0-3 3-3 3-6M26 16c0-3 3-3 3-6" stroke="${O}" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  parque: `<circle cx="14" cy="17" r="8" fill="${V}"/><circle cx="26" cy="14" r="9" fill="#3d9a70"/><path d="M14 24v10M26 22v12" stroke="${E}" stroke-width="2.5"/><path d="M2 35h36" stroke="${O}" stroke-width="3" stroke-linecap="round"/>`,
  festa: `<path d="M8 36L14 12l14 14z" fill="${O}"/><path d="M11 25l3-13 6 6M10 30l4 4" stroke="${T}" stroke-width="2"/><circle cx="28" cy="8" r="2.5" fill="${T}"/><circle cx="33" cy="16" r="2" fill="${V}"/><circle cx="22" cy="6" r="1.8" fill="${V}"/><path d="M30 24l4-2M26 12l2-5" stroke="${T}" stroke-width="2" stroke-linecap="round"/>`,
  ponto: `<path d="M20 4c-7 0-12 5-12 12 0 9 12 20 12 20s12-11 12-20c0-7-5-12-12-12z" fill="${T}"/><circle cx="20" cy="16" r="5" fill="${A}"/>`,
};

const REGRAS: [RegExp, string][] = [
  [/igreja|bas[ií]lica|catedral|capela|mosteiro|convento|santu[aá]rio|par[oó]quia/i, 'igreja'],
  [/forte|fortaleza|castelo|bateria|muralha/i, 'forte'],
  [/farol/i, 'farol'],
  [/praia|ilha|piscina natural|enseada|baía|lagoa|cachoeira|rio /i, 'praia'],
  [/museu|memorial|galeria|pinacoteca|casa de cultura|centro cultural|arquivo/i, 'museu'],
  [/mercado|feira|bazar|shopping/i, 'mercado'],
  [/mirante|morro|serra|pico|vista|trilha/i, 'mirante'],
  [/teatro|cinema|audit[oó]rio|concha/i, 'teatro'],
  [/vida-noturna|boate|balada|\bbares\b|\bpub\b|boteco|botequim|cervejaria|choperia/i, 'festa'],
  [/restaurante|moqueca|acaraj[eé]|bar |caf[eé]|comida|cozinha|sorvet|padaria|gastronom/i, 'comida'],
  [/parque|jardim|bosque|horto|pra[cç]a/i, 'parque'],
  [/samba|forr[oó]|festa|show|roda|ensaio|noite|carnaval|frevo/i, 'festa'],
];

export function desenhoDoLugar(nome: string, categoria?: string | null, tipoExperiencia?: string | null): string {
  const texto = `${nome} ${categoria ?? ''} ${tipoExperiencia ?? ''}`;
  const chave = REGRAS.find(([r]) => r.test(texto))?.[1]
    ?? (tipoExperiencia === 'gastronomia' ? 'comida' : tipoExperiencia === 'natureza' ? 'parque' : tipoExperiencia === 'noite' ? 'festa' : tipoExperiencia === 'museu' ? 'museu' : 'ponto');
  return `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">${SVG[chave]}</svg>`;
}
