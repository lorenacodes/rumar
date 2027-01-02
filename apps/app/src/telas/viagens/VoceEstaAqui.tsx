import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { ondeEstou } from '../../lib/localizacao';
import { distanciaKm, type Lugar } from '../../lib/planejador';
import { marcarFeito, type Item } from '../../lib/viagens';
import { nomeLugar } from '../../lib/nomeLugar';
import { Check } from '../../ui/check';
import { FotoLugar } from '../../ui/foto';

/**
 * "Você está aqui?" (02/01/2027, fundadora, D-200): durante a viagem, com o app aberto, se a pessoa está a
 * menos de 250 m de uma parada do roteiro ainda não feita, um toque marca como feita.
 * Sem rastrear em segundo plano: a localização é pedida só com o app aberto (ondeEstou, fica só na memória),
 * e só depois que a pessoa liga o aviso uma vez. "Agora não" some para aquela parada neste aparelho.
 */
const RAIO_KM = 0.25;
const LIGADO = 'bovair.aqui.ligado';
const RECUSADAS = 'bovair.aqui.recusadas';

type Estado = { tipo: 'nada' } | { tipo: 'convite' } | { tipo: 'pergunta'; it: Item; l: Lugar } | { tipo: 'feito'; l: Lugar };

function recusadas(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(RECUSADAS) ?? '[]') as string[]); } catch { return new Set(); }
}

async function permissao(): Promise<'granted' | 'denied' | 'prompt' | 'desconhecida'> {
  try {
    const r = await navigator.permissions?.query({ name: 'geolocation' as PermissionName });
    return r ? (r.state as 'granted' | 'denied' | 'prompt') : 'desconhecida';
  } catch { return 'desconhecida'; }
}

export function VoceEstaAqui({ tripId, diaDeHoje, itens, recarregar }: { tripId: string; diaDeHoje: number; itens: { it: Item; l: Lugar }[]; recarregar: () => void }) {
  const navegar = useNavigate();
  const [estado, setEstado] = useState<Estado>({ tipo: 'nada' });
  const [salvando, setSalvando] = useState(false);
  // Paradas de hoje primeiro; depois as de outros dias (a pessoa pode ter mudado a ordem na rua).
  const candidatas = itens.filter(({ it, l }) => !it.feito && typeof l.lat === 'number' && typeof l.lon === 'number');
  const chave = candidatas.map(({ it }) => it.id).join(',');

  const procurar = useCallback(async () => {
    if (!candidatas.length || typeof navigator === 'undefined' || !navigator.geolocation) return;
    const p = await permissao();
    if (p === 'denied') { setEstado({ tipo: 'nada' }); return; }
    const escolha = localStorage.getItem(LIGADO);
    if (p !== 'granted' && escolha !== '1') { setEstado((e) => (e.tipo === 'feito' ? e : escolha === '0' ? { tipo: 'nada' } : { tipo: 'convite' })); return; }
    const eu = await ondeEstou();
    if (!eu) { setEstado((e) => (e.tipo === 'feito' ? e : { tipo: 'nada' })); return; }
    const fora = recusadas();
    const perto = candidatas
      .filter(({ it }) => !fora.has(it.id))
      .map((x) => ({ ...x, km: distanciaKm(eu, x.l as { lat: number; lon: number }) }))
      .filter((x) => x.km <= RAIO_KM)
      .sort((a, b) => Number(b.it.dia === diaDeHoje) - Number(a.it.dia === diaDeHoje) || a.km - b.km)[0];
    setEstado((e) => (e.tipo === 'feito' ? e : perto ? { tipo: 'pergunta', it: perto.it, l: perto.l } : { tipo: 'nada' }));
  }, [chave, diaDeHoje]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void procurar();
    // Ao voltar para o app (a pessoa andou até a próxima parada), olha de novo.
    const aoVoltar = () => { if (document.visibilityState === 'visible') void procurar(); };
    document.addEventListener('visibilitychange', aoVoltar);
    return () => document.removeEventListener('visibilitychange', aoVoltar);
  }, [procurar]);

  if (estado.tipo === 'nada') return null;

  if (estado.tipo === 'convite') {
    return (
      <section aria-label="Avisar quando chegar" className="aqui-cartao aqui-convite">
        <span className="aqui-texto">
          <b>Chegou numa parada?</b>
          <span>O app marca para você, só com ele aberto.</span>
        </span>
        <button type="button" className="r-btn aqui-sim" onClick={() => { localStorage.setItem(LIGADO, '1'); void procurar(); }}>Ligar</button>
        <button type="button" className="r-btn aqui-fechar" aria-label="Agora não" onClick={() => { localStorage.setItem(LIGADO, '0'); setEstado({ tipo: 'nada' }); }}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        </button>
      </section>
    );
  }

  if (estado.tipo === 'feito') {
    return (
      <section aria-label="Parada marcada" className="aqui-cartao">
        <span className="aqui-foto"><FotoLugar id={estado.l.id} proporcao="1 / 1" credito={false} compacto /></span>
        <span className="aqui-texto">
          <b className="aqui-ok"><Check />Marcado</b>
          <span>{nomeLugar(estado.l.nome)}. Conte como foi.</span>
        </span>
        <button type="button" className="r-btn aqui-sim" onClick={() => navegar(`/lugar/${estado.l.id}?viagem=${tripId}#avaliar=1`)}>Avaliar</button>
        <button type="button" className="r-btn aqui-fechar" aria-label="Fechar" onClick={() => setEstado({ tipo: 'nada' })}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        </button>
      </section>
    );
  }

  const { it, l } = estado;
  const sim = async () => {
    setSalvando(true);
    const ok = await marcarFeito(it, true).then(() => true, () => false);
    setSalvando(false);
    if (ok) { setEstado({ tipo: 'feito', l }); recarregar(); }
  };
  const nao = () => {
    const fora = recusadas(); fora.add(it.id);
    localStorage.setItem(RECUSADAS, JSON.stringify([...fora].slice(-200)));
    setEstado({ tipo: 'nada' });
  };
  return (
    <section aria-label="Você está aqui?" className="aqui-cartao">
      <span className="aqui-foto"><FotoLugar id={l.id} proporcao="1 / 1" credito={false} compacto /></span>
      <span className="aqui-texto">
        <b>Você está aqui?</b>
        <span>{nomeLugar(l.nome)}</span>
      </span>
      <button type="button" className="r-btn aqui-sim" disabled={salvando} onClick={() => void sim()}>{salvando ? 'Marcando…' : 'Sim'}</button>
      <button type="button" className="r-btn aqui-nao" onClick={nao}>Não</button>
    </section>
  );
}
