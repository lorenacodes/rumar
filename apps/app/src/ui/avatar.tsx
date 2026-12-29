import { useEffect, useState } from 'react';

import { EVENTO_FOTO_PERFIL, fotosDePerfil } from '../lib/amigos';

/** Foto de perfil de alguém (D-063); sem foto, a inicial do nome. */
export function Avatar({ userId, nome, tamanho = 40 }: { userId: string; nome: string; tamanho?: number }) {
  const [url, setUrl] = useState<string | null>(null);
  const [falhou, setFalhou] = useState(false);
  useEffect(() => {
    let vivo = true;
    const buscar = () => { setFalhou(false); void fotosDePerfil([userId]).then((m) => { if (vivo) setUrl(m.get(userId) ?? null); }); };
    buscar();
    const trocou = (e: Event) => { if ((e as CustomEvent<string>).detail === userId) buscar(); };
    window.addEventListener(EVENTO_FOTO_PERFIL, trocou);
    return () => { vivo = false; window.removeEventListener(EVENTO_FOTO_PERFIL, trocou); };
  }, [userId]);
  const caixa = { width: `${tamanho}px`, height: `${tamanho}px`, flex: 'none', borderRadius: '50%', overflow: 'hidden' } as const;
  if (url && !falhou) return <img src={url} alt="" onError={() => setFalhou(true)} style={{ ...caixa, objectFit: 'cover', display: 'block' }} />;
  return (
    <span aria-hidden="true" style={{ ...caixa, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'var(--fundo-escuro)', color: '#fff', font: `600 ${Math.round(tamanho * 0.42)}px 'Inter'` }}>
      {(nome.trim()[0] ?? '?').toUpperCase()}
    </span>
  );
}
