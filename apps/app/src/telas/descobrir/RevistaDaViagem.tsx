import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { CATEGORIAS_LUGAR, lugaresPorIds } from '../../lib/lugares';
import { carregarViagem } from '../../lib/viagens';
import { lugaresPerto, naoPodePerder, premiadosParaComer, textoDistancia, type LugarPerto } from '../../lib/perto';
import { nomeLugar } from '../../lib/nomeLugar';
import { hojeLocal } from '../../lib/datas';
import { FotoMini } from '../../ui/fotoMini';

/**
 * Revista de quem está viajando (27/12, fundadora: "abrir o app como uma revista", "só o melhor", "não perder nada").
 * Na cidade da viagem em andamento, seções com foto do que ainda não está no roteiro:
 * o que não pode perder, onde comer perto do hotel, esta noite e o que é de graça por perto.
 */
type Cartao = Omit<LugarPerto, 'km' | 'foto'> & { km?: number | null; foto: string | null; selo?: string };
type Secao = { titulo: string; sub: string; itens: Cartao[] };

const COMER = ['restaurantes', 'cafes', 'mercados'] as const;
const NOITE = ['bares', 'vida-noturna'] as const;

function preco(c: Cartao): string | null {
  if (c.precoMin == null) return null;
  if (c.precoMin === 0) return 'Grátis';
  if (c.moeda && c.moeda !== 'BRL') return null;
  return `A partir de R$ ${Math.round(c.precoMin / 100)}`;
}

export function RevistaDaViagem({ tripId, destinoId }: { tripId: string; destinoId: string }) {
  const navegar = useNavigate();
  const [secoes, setSecoes] = useState<Secao[] | null>(null);
  useEffect(() => {
    let vivo = true;
    void (async () => {
      const v = await carregarViagem(tripId);
      if (!v || !vivo) return;
      const tirar = v.itens.map((i) => i.place_id);
      const dia = Math.round((Date.parse(`${hojeLocal()}T12:00:00Z`) - Date.parse(`${v.viagem.data_ida}T12:00:00Z`)) / 864e5) + 1;
      const doDia = v.itens.filter((i) => i.dia === dia).sort((a, b) => a.ordem - b.ordem);
      const prox = doDia.find((i) => !i.feito) ?? doDia[0];
      const hotel = v.hospedagem?.lat != null && v.hospedagem.lon != null ? { lat: v.hospedagem.lat, lon: v.hospedagem.lon } : null;
      const parada = !hotel && prox ? (await lugaresPorIds([prox.place_id]))[0] : undefined;
      const centro = hotel ?? (parada ? { lat: parada.lat, lon: parada.lon } : null);
      const onde = hotel ? 'do hotel' : 'da próxima parada';
      const [top, premiados, comer, noite, gratis] = await Promise.all([
        naoPodePerder(destinoId, tirar, 10),
        premiadosParaComer(destinoId, centro, tirar, 10),
        centro ? lugaresPerto(destinoId, centro, tirar, 10, { categorias: [...COMER], raioKm: 1.5, porTipo: 6 }) : Promise.resolve([]),
        centro ? lugaresPerto(destinoId, centro, tirar, 10, { categorias: [...NOITE], raioKm: 4, porTipo: 6 }) : Promise.resolve([]),
        centro ? lugaresPerto(destinoId, centro, tirar, 10, { gratis: true, raioKm: 4, porTipo: 3 }) : Promise.resolve([]),
      ]);
      if (!vivo) return;
      setSecoes([
        { titulo: 'Não pode perder', sub: 'Os mais famosos que ainda não estão no seu roteiro.', itens: top },
        { titulo: premiados.every((p) => p.premiado) ? 'Premiados para comer e beber' : 'Os melhores para comer e beber', sub: centro ? `Do mais perto ${onde} ao mais longe.` : 'Prêmios, notas de quem foi e clássicos.', itens: premiados },
        { titulo: `Para comer perto ${onde}`, sub: 'Dá para ir a pé.', itens: comer },
        { titulo: 'Esta noite', sub: 'Bares, shows e baladas por perto.', itens: noite },
        { titulo: 'Grátis por perto', sub: 'Não custa nada para entrar.', itens: gratis },
      ].filter((s) => s.itens.length >= 3));
    })();
    return () => { vivo = false; };
  }, [tripId, destinoId]);

  if (!secoes?.length) return null;
  return (
    <div className="revista">
      {secoes.map((s) => (
        <section key={s.titulo} aria-label={s.titulo} style={{ marginTop: '26px' }}>
          <h2 style={{ margin: 0 }}>{s.titulo}</h2>
          <p style={{ margin: '2px 0 0', fontSize: '14px', color: 'var(--texto-sec)' }}>{s.sub}</p>
          <div role="list" className="fileira perto-fileira">
            {s.itens.map((l) => {
              const linha = [l.km != null ? textoDistancia(l.km) : null, preco(l)].filter(Boolean).join(' · ');
              return (
                <button key={l.id} role="listitem" type="button" className="r-btn perto-cartao" onClick={() => navegar(`/lugar/${l.id}?viagem=${tripId}`)} aria-label={[nomeLugar(l.nome), l.selo, linha].filter(Boolean).join(', ')}>
                  {l.foto ? <FotoMini url={l.foto} className="perto-foto" /> : <span className="perto-foto selo-cartao" aria-hidden="true">{l.selo}</span>}
                  <b>{nomeLugar(l.nome)}</b>
                  {l.foto && l.selo ? <small className="selo-linha">{l.selo}</small> : null}
                  {linha ? <small>{linha}</small> : null}
                  <small>{CATEGORIAS_LUGAR[l.categoria].nome}</small>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
