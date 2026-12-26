/**
 * Tema escuro (D-117, telas 31.2 a 31.4): segue o aparelho por padrão; a pessoa pode fixar claro ou escuro no Perfil.
 * Fica só neste aparelho. O cartão de embarque continua sempre claro (data-tema="claro" nele).
 */
export type EscolhaTema = 'auto' | 'claro' | 'escuro';
const CHAVE = 'bovair.tema';

export function escolhaTema(): EscolhaTema {
  try { const v = localStorage.getItem(CHAVE); return v === 'claro' || v === 'escuro' ? v : 'auto'; } catch { return 'auto'; }
}

const escuroNoAparelho = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;

export function temaAtual(e: EscolhaTema = escolhaTema()): 'claro' | 'escuro' {
  return e === 'auto' ? (escuroNoAparelho() ? 'escuro' : 'claro') : e;
}

export function aplicarTema(): void {
  const t = temaAtual();
  document.documentElement.dataset.tema = t;
  document.documentElement.style.colorScheme = t === 'escuro' ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'escuro' ? '#0a1633' : '#ffffff');
}

export function escolherTema(e: EscolhaTema): void {
  try { if (e === 'auto') localStorage.removeItem(CHAVE); else localStorage.setItem(CHAVE, e); } catch { /* sem espaço */ }
  aplicarTema();
}

/** Liga o tema e acompanha a troca no aparelho (quando está em automático). */
export function iniciarTema(): void {
  aplicarTema();
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => { if (escolhaTema() === 'auto') aplicarTema(); });
}
