import { useEffect, useState } from 'react';

import { supabase } from '../lib/supabase';
import { DESTINOS_COM_FOTO, FotoDestino } from './foto';
import { nomeLugar } from '../lib/nomeLugar';
import { fotoNaMedida } from '../lib/fotoCommons';

/** Fotos de lugares do destino passando no cartão da próxima viagem (sem movimento se a pessoa pediu menos animação). */
export function FotosQuePassam({ destinoId, nome, lugares }: { destinoId: string | null; nome: string; lugares?: string[] }) {
  const [fotos, setFotos] = useState<{ foto: string; nome: string }[]>([]);
  const [i, setI] = useState(0);
  // Só baixa a foto da vez e a próxima (as outras ficam empilhadas invisíveis); a que já passou continua no lugar.
  const [ate, setAte] = useState(0);
  useEffect(() => setAte((a) => Math.max(a, i)), [i]);
  // Foto que não abre sai da roda (nada de ícone de imagem quebrada).
  const tirar = (foto: string) => { setFotos((fs) => fs.filter((f) => f.foto !== foto)); setI(0); };
  const chaveLugares = (lugares ?? []).join(',');
  useEffect(() => {
    // D-121: na viagem, as fotos são dos lugares do roteiro, na ordem dos dias; sem roteiro, as da cidade.
    if (lugares?.length) {
      const ids = [...new Set(lugares)].filter((x) => !x.startsWith('livre-')).slice(0, 40);
      void supabase.from('lugares').select('id, foto, nome').in('id', ids).not('foto', 'is', null).then(({ data }) => {
        const porId = new Map(((data ?? []) as { id: string; foto: string; nome: string }[]).map((l) => [l.id, l]));
        const doRoteiro = ids.map((x) => porId.get(x)).filter((l): l is { id: string; foto: string; nome: string } => Boolean(l)).slice(0, 8);
        if (doRoteiro.length >= 2) setFotos(doRoteiro.map((l) => ({ foto: l.foto, nome: l.nome })));
      });
    }
    if (!destinoId) return;
    // Fotos que dão vontade de ir primeiro (praia, parque, atração); histórico e museu completam.
    const ordem = ['praias', 'parques', 'atracoes', 'mercados', 'cultura', 'historico', 'museus'];
    void supabase.from('lugares').select('foto, nome, categoria').eq('destino_id', destinoId).eq('ativo', true).not('foto', 'is', null)
      .in('categoria', ordem).order('fama', { ascending: false, nullsFirst: false }).limit(18)
      .then(({ data }) => setFotos((atual) => (lugares?.length && atual.length >= 2 ? atual : ((data ?? []) as { foto: string; nome: string; categoria: string }[])
        .map((f, i) => ({ f, i })).sort((a, b) => ordem.indexOf(a.f.categoria) - ordem.indexOf(b.f.categoria) || a.i - b.i)
        .slice(0, 6).map(({ f }) => ({ foto: f.foto, nome: nomeLugar(f.nome) })))));
  }, [destinoId, chaveLugares]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (fotos.length < 2 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setI((x) => (x + 1) % fotos.length), 4000);
    return () => clearInterval(t);
  }, [fotos.length]);
  if (!fotos.length) return DESTINOS_COM_FOTO.includes(nome) ? <FotoDestino nome={nome} credito={false} /> : null;
  return (
    <>
      {fotos.length > 1 ? <button type="button" aria-label="Próxima foto" onClick={() => setI((x) => (x + 1) % fotos.length)} style={{ position: 'absolute', inset: 0, zIndex: 1, background: 'transparent', border: 0, padding: 0, cursor: 'pointer' }} /> : null}
      {fotos.map((f, k) => (
        k > ate + 1 ? null : <img key={f.foto} {...fotoNaMedida(f.foto, '100vw')} alt="" loading={k ? 'lazy' : 'eager'} fetchPriority={k ? 'low' : 'high'} onError={() => tirar(f.foto)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: k === i ? 1 : 0, transform: k === i ? 'scale(1.08)' : 'scale(1)', transition: k === i ? 'opacity 900ms ease, transform 6s ease-out' : 'opacity 900ms ease, transform 0s 900ms' }} />
      ))}
      <span style={{ position: 'absolute', right: 14, top: 12, zIndex: 2, display: 'flex', alignItems: 'center', gap: '6px', color: '#fff', fontSize: '12px' }}>
        <span style={{ maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{fotos[i]?.nome}</span>
        {fotos.length > 1 ? <span aria-hidden="true" style={{ display: 'flex', gap: '4px' }}>{fotos.map((f, k) => <span key={f.foto} style={{ width: '6px', height: '6px', borderRadius: '50%', background: k === i ? '#fff' : 'rgba(255,255,255,.45)' }} />)}</span> : null}
      </span>
    </>
  );
}

