/**
 * Movimento discreto (D-118): cartões e fotos entram suavemente quando aparecem na tela, um depois do outro.
 * Só fora do modo-design e só para quem não pediu menos movimento no aparelho. Nada começa escondido sem
 * observador: se algo falhar, o conteúdo aparece normal.
 */
const ALVOS = [
  '.tela article', '.pod-cartao', '.viagem-cartao', '.viagem-destaque', '.cartao-foto-grande', '.postal',
  '.quem-foi', '.clima-data', '.quando-ir', 'section.voos', '.nv-resumo', '.perto-foto', '.oquefaz-limpo-foto',
  '.tela ul > li:has(img)', '.atalho-para-onde', '.pod-outra',
].join(',');

export function iniciarMovimento(): void {
  if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const html = document.documentElement;
  let fila = 0;
  let zerar: number | undefined;
  const io = new IntersectionObserver((itens) => {
    for (const it of itens) {
      if (!it.isIntersecting) continue;
      const el = it.target as HTMLElement;
      io.unobserve(el);
      // Os que aparecem juntos entram em sequência curta (até ~0,3 s), não todos de uma vez.
      el.style.animationDelay = `${Math.min(fila, 6) * 50}ms`;
      fila += 1;
      el.classList.remove('mov-espera');
      el.classList.add('mov-entra');
      el.addEventListener('animationend', () => { el.classList.remove('mov-entra'); el.style.animationDelay = ''; }, { once: true });
    }
    clearTimeout(zerar);
    zerar = window.setTimeout(() => { fila = 0; }, 120);
  }, { rootMargin: '0px 0px -24px 0px' });

  const vistos = new WeakSet<Element>();
  const procurar = () => {
    if (html.classList.contains('modo-design')) return;
    for (const el of document.querySelectorAll(ALVOS)) {
      if (vistos.has(el)) continue;
      vistos.add(el);
      el.classList.add('mov-espera');
      io.observe(el);
    }
  };
  let agendado = false;
  new MutationObserver(() => {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(() => { agendado = false; procurar(); });
  }).observe(document.body, { childList: true, subtree: true });
  procurar();
}
