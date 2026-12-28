import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import DESTINOS from '../../dados/destinos.json';
import { listarViagens } from '../../lib/viagens';
import { meusFavoritos } from '../../lib/social';
import { cancelarExclusao, estadoExclusao } from '../../lib/privacidade';
import { DESTINOS_COM_FOTO, FotoDestino } from '../../ui/foto';

const COM_FOTO = (DESTINOS as { destinos: { nome: string; pais: string; foto?: string | null }[] }).destinos
  .filter((d) => d.foto && DESTINOS_COM_FOTO.includes(d.foto));

/**
 * "Planejar nova viagem" (28/12): sugere um destino favorito que ainda não tem viagem (ou um destino com foto),
 * com o + e o atalho "Para onde dá?" logo abaixo. Usado no Início (perfil).
 */
export function PlanejarCartao() {
  const navegar = useNavigate();
  const [ideia, setIdeia] = useState<string | null>(null);
  useEffect(() => {
    void Promise.all([listarViagens(), meusFavoritos()]).then(([v, favs]) => {
      const tem = new Set(v.minhas.map((x) => x.destino));
      const comFoto = new Set(COM_FOTO.map((d) => d.nome));
      setIdeia(favs.map((f) => f.nome).find((n) => comFoto.has(n) && !tem.has(n)) ?? COM_FOTO.map((d) => d.nome).find((n) => !tem.has(n)) ?? null);
    });
  }, []);
  return (
    <div className="vg-planejar">
      <button type="button" className="r-btn vg-planejar-linha" onClick={() => navegar('/viagens/nova')}>
        <span className="vg-planejar-foto" aria-hidden="true">{ideia ? <FotoDestino nome={COM_FOTO.find((d) => d.nome === ideia)?.foto ?? ideia} credito={false} /> : null}</span>
        <span className="vg-planejar-t"><b>Planejar nova viagem</b>{ideia ? <small>Que tal <b>{ideia}</b>?</small> : <small>Escolha o destino</small>}</span>
        <span className="vg-mais" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg></span>
      </button>
      <button type="button" className="r-btn vg-planejar-linha vg-planejar-dinheiro" onClick={() => navegar('/para-onde-da')}>
        <span className="vg-planejar-t"><b>Para onde dá?</b><small>Veja passagens que cabem no bolso.</small></span>
        <span aria-hidden="true" className="vg-seta">›</span>
      </button>
    </div>
  );
}

/** Aviso de exclusão da conta (LGPD): fica na tela inicial enquanto o pedido estiver valendo. */
export function AvisoExclusao() {
  const [quando, setQuando] = useState<Date | null>(null);
  useEffect(() => { void estadoExclusao().then((e) => setQuando(e?.apagaEm ?? null)); }, []);
  if (!quando) return null;
  return (
    <div role="status" className="vg-exclusao">
      Sua conta será apagada em <b>{quando.toLocaleDateString('pt-BR')}</b>.{' '}
      <button type="button" className="r-btn" onClick={() => void cancelarExclusao().then(() => setQuando(null))}>Desistir da exclusão</button>
    </div>
  );
}
