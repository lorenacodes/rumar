/**
 * Nomes da base (OpenStreetMap) às vezes vêm com cada palavra maiúscula: "Praia Da Pajuçara".
 * Em português, preposições e artigos no meio do nome ficam minúsculos: "Praia da Pajuçara".
 */
const MINUSCULAS = new Set(['da', 'de', 'do', 'das', 'dos', 'e', 'em', 'na', 'no', 'nas', 'nos', 'à', 'ao', 'aos', 'del', 'la', 'los', 'las', 'y', 'des', 'du', 'le', 'les']);
export function nomeLugar(nome: string): string {
  return nome.split(' ').map((p, i) => (i > 0 && MINUSCULAS.has(p.toLowerCase()) && /^[A-ZÀ-Ý][a-zà-ÿ]*$/.test(p) ? p.toLowerCase() : p)).join(' ');
}
