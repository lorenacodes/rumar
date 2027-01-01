/**
 * Respostas que mudam pouco (cidades em destaque, globo, curiosidades do dia) ficam guardadas no aparelho.
 * 31/12 (usuária nova: "demorou muito pra carregar"): essas consultas levam 0,4 a 0,6 s no banco. Com a cópia,
 * a tela abre na hora; quando a cópia venceu, mostra a antiga e busca a nova por trás.
 * Lista vazia não é guardada (pode ser falha de rede).
 */
type Caixa<T> = { em: number; valor: T };
const PREFIXO = 'voalar.guardado.';
const buscando = new Map<string, Promise<unknown>>();

function ler<T>(chave: string): Caixa<T> | null {
  try { const t = localStorage.getItem(PREFIXO + chave); return t ? (JSON.parse(t) as Caixa<T>) : null; } catch { return null; }
}
function gravar<T>(chave: string, valor: T) {
  try { localStorage.setItem(PREFIXO + chave, JSON.stringify({ em: Date.now(), valor })); } catch { /* sem espaço: segue sem cópia */ }
}
const vazio = (v: unknown) => v == null || (Array.isArray(v) && v.length === 0);

/** `validadeMs` pode depender do valor (ex.: "sem foto" confirmado vale menos tempo que uma foto). */
export async function guardado<T>(chave: string, validadeMs: number | ((v: T) => number), buscar: () => Promise<T>): Promise<T> {
  const atualizar = () => {
    let p = buscando.get(chave) as Promise<T> | undefined;
    if (!p) {
      p = buscar().then((v) => { if (!vazio(v)) gravar(chave, v); return v; }).finally(() => buscando.delete(chave));
      buscando.set(chave, p);
    }
    return p;
  };
  const c = ler<T>(chave);
  if (c && !vazio(c.valor)) {
    if (Date.now() - c.em > (typeof validadeMs === 'function' ? validadeMs(c.valor) : validadeMs)) void atualizar().catch(() => undefined);
    return c.valor;
  }
  return atualizar();
}
