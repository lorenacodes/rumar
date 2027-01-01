/**
 * Compatibilidade com WebView antiga do Android (31/12). O app aceita Android 7+, e aparelho sem atualização da
 * WebView pode ter um Chrome anterior ao 92. Só preenche o que falta; em WebView nova nada muda.
 */
if (!Array.prototype.at) {
  Object.defineProperty(Array.prototype, 'at', {
    configurable: true, writable: true,
    value: function at<T>(this: T[], i: number): T | undefined { const n = Math.trunc(i) || 0; return this[n < 0 ? this.length + n : n]; },
  });
}
if (!String.prototype.at) {
  Object.defineProperty(String.prototype, 'at', {
    configurable: true, writable: true,
    value: function at(this: string, i: number): string | undefined { const n = Math.trunc(i) || 0; return this[n < 0 ? this.length + n : n]; },
  });
}
if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function' && !('randomUUID' in crypto)) {
  Object.defineProperty(crypto, 'randomUUID', {
    configurable: true, writable: true,
    value: () => {
      const b = crypto.getRandomValues(new Uint8Array(16));
      b[6] = (b[6]! & 0x0f) | 0x40; b[8] = (b[8]! & 0x3f) | 0x80;
      const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
      return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
    },
  });
}
export {};
