/**
 * Localização da pessoa, só quando ela deixa (LGPD: pedido no momento do uso, sem guardar no servidor).
 * Guarda só na memória desta sessão; some ao fechar o app.
 */
let ultima: { lat: number; lon: number; em: number } | null = null;

export function ondeEstou(): Promise<{ lat: number; lon: number } | null> {
  if (ultima && Date.now() - ultima.em < 5 * 60_000) return Promise.resolve(ultima);
  if (typeof navigator === 'undefined' || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolver) => {
    navigator.geolocation.getCurrentPosition(
      (p) => { ultima = { lat: p.coords.latitude, lon: p.coords.longitude, em: Date.now() }; resolver(ultima); },
      () => resolver(null),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 5 * 60_000 },
    );
  });
}
