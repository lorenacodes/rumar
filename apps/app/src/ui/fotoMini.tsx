import { useEffect, useRef, useState } from 'react';

import { quandoVisivel } from '../lib/mapaQuandoVisivel';
import { enderecosDaFoto } from '../lib/storyViagem';

/**
 * Miniatura leve (500 px do Wikimedia); se um endereço falhar, tenta o próximo; sem nenhum, fica o fundo cinza.
 * 29/12 (desempenho): nas fileiras que rolam de lado, o navegador baixava todas as fotos de uma vez (o "lazy" dele
 * olha ~1.250 px em volta, inclusive para o lado) e elas disputavam a rede com a foto principal. Agora a foto só é
 * pedida quando o cartão aparece na fileira; depois de 3 s as demais vêm também, para o arrastar continuar liso.
 */
export function FotoMini({ url, propria = null, className, aoFalhar }: { url: string | null; propria?: string | null; className?: string; aoFalhar?: () => void }) {
  const lista = [...(propria ? [propria] : []), ...(url ? [...enderecosDaFoto(url).filter((u) => /\/500px-/.test(u)), url] : [])];
  const [i, setI] = useState(0);
  const [pode, setPode] = useState(false);
  const lugar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (pode) return;
    let vivo = true;
    const t = window.setTimeout(() => setPode(true), 3000);
    void quandoVisivel(lugar.current, '200px').then(() => { if (vivo) setPode(true); });
    return () => { vivo = false; window.clearTimeout(t); };
  }, [pode]);
  const atual = lista[i];
  if (!atual) return <span className={`${className ?? ''} roteiro-publico-semfoto`} aria-hidden="true" />;
  return pode
    ? <img className={className} src={atual} alt="" loading="lazy" onError={() => { if (i + 1 >= lista.length) aoFalhar?.(); setI((n) => n + 1); }} />
    : <span ref={lugar} className={className} aria-hidden="true" />;
}
