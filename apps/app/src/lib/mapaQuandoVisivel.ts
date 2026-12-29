/**
 * Baixa a biblioteca do mapa (maplibre, ~290 KB comprimidos) só quando o espaço do mapa chega perto da tela.
 * 29/12 (desempenho): antes o Descobrir, o perfil e a viagem baixavam o mapa ao abrir, mesmo com ele lá embaixo,
 * disputando a rede com o que a pessoa está vendo. Sem IntersectionObserver (navegador antigo), baixa na hora.
 */
export function quandoVisivel(el: Element | null, margem = '300px'): Promise<void> {
  if (!el || typeof IntersectionObserver === 'undefined') return Promise.resolve();
  return new Promise((ok) => {
    const o = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { o.disconnect(); ok(); } }, { rootMargin: margem });
    o.observe(el);
  });
}

export const mapaQuandoVisivel = (el: Element | null) => quandoVisivel(el).then(() => import('maplibre-gl'));
