import { base, compartilharNativo } from './convite';

/** Link público do meu perfil (pelo @, ou pelo id se ainda não tem @). Quem abre sem conta entra e volta para ele. */
export const linkDoPerfil = (usuario: string | null, id: string) => `${base()}#/pessoa/${usuario ? '@' + encodeURIComponent(usuario) : id}`;

/** Abre o compartilhar do celular; no computador, copia o link. */
export async function compartilharPerfil(nome: string, link: string): Promise<'ok' | 'copiado' | 'falhou'> {
  try {
    if (await compartilharNativo({ title: `${nome} no voalar`, text: 'Veja minhas viagens no voalar:', url: link })) return 'ok';
    if (navigator.share) { await navigator.share({ title: `${nome} no voalar`, text: `Veja minhas viagens no voalar:`, url: link }); return 'ok'; }
    await navigator.clipboard.writeText(link); return 'copiado';
  } catch (e) { return (e as Error)?.name === 'AbortError' ? 'ok' : 'falhou'; }
}
