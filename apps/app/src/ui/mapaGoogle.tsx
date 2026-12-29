import { useEffect, useState, type ReactNode } from 'react';

/**
 * Mapa do Google dentro do app (27/12, pedido da fundadora), pelo endereço de incorporação sem chave.
 * Não é o caminho oficial (que pede chave e conta de cobrança): se o Google desligar ou demorar, mostra `reserva`
 * (o nosso mapa). A navegação com voz só existe no app do Google Maps: use o botão "Ir" junto.
 */
type Ponto = { lat: number; lon: number };

export function enderecoMapaGoogle(p: { ponto?: Ponto; rota?: Ponto[]; busca?: string; plano?: boolean }): string | null {
  const t = p.plano ? 'm' : 'h';
  const c = (x: Ponto) => `${x.lat.toFixed(6)},${x.lon.toFixed(6)}`;
  if (p.rota && p.rota.length >= 2) {
    const [a, ...resto] = p.rota;
    return `https://maps.google.com/maps?saddr=${c(a!)}&daddr=${resto.map(c).join('+to:')}&dirflg=w&t=h&hl=pt-BR&output=embed`;
  }
  // Lugar com ponto aproximado (D-153): o Google acha pelo nome e endereço; o alfinete fica no lugar certo.
  if (p.busca) return `https://maps.google.com/maps?q=${encodeURIComponent(p.busca)}&z=17&t=${t}&hl=pt-BR&output=embed`;
  const um = p.ponto ?? p.rota?.[0];
  return um ? `https://maps.google.com/maps?q=${c(um)}&z=17&t=${t}&hl=pt-BR&output=embed` : null;
}

export function MapaGoogle({ ponto, rota, busca, titulo, altura = '260px', reserva, plano = false }: { ponto?: Ponto; rota?: Ponto[]; busca?: string; titulo: string; altura?: string; reserva?: ReactNode; plano?: boolean }) {
  const src = enderecoMapaGoogle({ ponto, rota, busca, plano });
  const [estado, setEstado] = useState<'carregando' | 'ok' | 'falhou'>('carregando');
  useEffect(() => {
    setEstado('carregando');
    const t = setTimeout(() => setEstado((e) => (e === 'carregando' ? 'falhou' : e)), 10_000);
    return () => clearTimeout(t);
  }, [src]);
  if (!src || estado === 'falhou' || (typeof navigator !== 'undefined' && navigator.onLine === false)) return <>{reserva ?? null}</>;
  return (
    <div className="mapa-google" style={{ height: altura }}>
      <iframe title={titulo} src={src} loading="lazy" referrerPolicy="no-referrer-when-downgrade" onLoad={() => setEstado('ok')} allowFullScreen />
    </div>
  );
}
