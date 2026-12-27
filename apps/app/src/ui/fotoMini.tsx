import { useState } from 'react';

import { enderecosDaFoto } from '../lib/storyViagem';

/** Miniatura leve (500 px do Wikimedia); se um endereço falhar, tenta o próximo; sem nenhum, fica o fundo cinza. */
export function FotoMini({ url, propria = null, className }: { url: string | null; propria?: string | null; className?: string }) {
  const lista = [...(propria ? [propria] : []), ...(url ? [...enderecosDaFoto(url).filter((u) => /\/500px-/.test(u)), url] : [])];
  const [i, setI] = useState(0);
  const atual = lista[i];
  return atual
    ? <img className={className} src={atual} alt="" loading="lazy" onError={() => setI((n) => n + 1)} />
    : <span className={`${className ?? ''} roteiro-publico-semfoto`} aria-hidden="true" />;
}
