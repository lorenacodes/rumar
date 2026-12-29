/**
 * Site sempre na versão nova (29/12, fundadora viu a versão velha no iPhone).
 * O Safari e o app da tela inicial guardam o site por um tempo. Ao abrir e ao voltar para o app,
 * buscamos o index.html sem cache e comparamos o arquivo principal; se mudou, recarregamos.
 * Só na web (no APK quem atualiza é o AvisoAtualizar). Uma recarga por versão, para nunca entrar em laço.
 */
const CHAVE = 'voalar.versao.recarregada';

function scriptAtual(): string | null {
  const s = document.querySelector<HTMLScriptElement>('script[type="module"][src*="assets/index-"]');
  return s ? new URL(s.src).pathname.split('/').pop() ?? null : null;
}

export async function conferirVersaoWeb(): Promise<void> {
  const atual = scriptAtual();
  if (!atual) return; // modo de desenvolvimento
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}index.html?v=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return;
    const nova = (await r.text()).match(/assets\/(index-[^"']+\.js)/)?.[1];
    if (!nova || nova === atual || sessionStorage.getItem(CHAVE) === nova) return;
    sessionStorage.setItem(CHAVE, nova);
    location.reload();
  } catch { /* sem internet: confere na próxima vez */ }
}

export function vigiarVersaoWeb(): void {
  const w = window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } };
  if (w.Capacitor?.isNativePlatform?.()) return;
  void conferirVersaoWeb();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void conferirVersaoWeb(); });
}
