import { useState } from 'react';

import { CampoDinheiro, centavosDoTexto } from '../../ui/CampoDinheiro';
import { Info } from '../../ui/info';
import { LINK_MAPA, localizarEndereco, nomeDoLink, pontoDoLink } from '../../lib/endereco';
import { procurarHospedagem, type HospedagemInformada } from '../../lib/viagens';

const TIPOS: { v: NonNullable<HospedagemInformada['tipo']>; t: string }[] = [
  { v: 'hotel', t: 'Hotel' }, { v: 'pousada', t: 'Pousada' }, { v: 'airbnb', t: 'Airbnb' }, { v: 'outro', t: 'Outro' },
];

/**
 * 28/12 (fundadora): onde a pessoa vai ficar. Tipo, link do Google Maps, nome ou endereço e quanto paga por noite.
 * O ponto vem do link (quando traz coordenadas), da nossa base ou do endereço no OpenStreetMap.
 * Serve ao roteiro (cada dia começa perto) e vira recomendação para quem for à mesma cidade, sem dizer quem foi.
 */
export function OndeVouFicar({ destino, aoSalvar, titulo = 'Já tem onde ficar?' }: {
  destino: { id: string; lat: number; lon: number }; aoSalvar: (h: HospedagemInformada) => Promise<void> | void; titulo?: string;
}) {
  const [tipo, setTipo] = useState<HospedagemInformada['tipo']>(null);
  const [link, setLink] = useState('');
  const [texto, setTexto] = useState('');
  const [diaria, setDiaria] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const linkOk = !link.trim() || LINK_MAPA.test(link.trim());

  const salvar = async () => {
    const l = link.trim();
    if (l && !LINK_MAPA.test(l)) return setErro('Cole o link do Google Maps.');
    if (!l && texto.trim().length < 3) return setErro('Cole o link ou escreva o nome ou endereço.');
    setSalvando(true); setErro(null);
    const doLink = l ? pontoDoLink(l) : null;
    const nome = texto.trim() || (l ? nomeDoLink(l) : null);
    const [base] = !doLink && nome && nome.length >= 3 ? await procurarHospedagem(destino.id, nome) : [];
    const geo = !doLink && !base && texto.trim().length >= 5 ? await localizarEndereco(texto, destino) : null;
    const ponto = doLink ?? (base ? { lat: base.lat, lon: base.lon } : geo);
    if (!ponto) { setSalvando(false); return setErro(l ? 'Não deu para ler o local do link. Escreva o endereço.' : 'Não achamos. Ponha rua e número.'); }
    await aoSalvar({
      nome: base?.nome ?? nome ?? geo?.endereco.split(',')[0] ?? 'Minha hospedagem',
      endereco: base?.endereco ?? geo?.endereco ?? (texto.trim() || null),
      lat: ponto.lat, lon: ponto.lon, tipo, link: l || null, diaria: centavosDoTexto(diaria) || null,
    });
    setSalvando(false);
  };

  return (
    <div className="ovf">
      <b className="ovf-t">{titulo}</b>
      <div className="ovf-tipos" role="radiogroup" aria-label="Tipo de hospedagem">
        {TIPOS.map((x) => (
          <button key={x.v} type="button" role="radio" aria-checked={tipo === x.v} className={`r-btn ovf-tipo${tipo === x.v ? ' ativo' : ''}`} onClick={() => setTipo(tipo === x.v ? null : x.v)}>{x.t}</button>
        ))}
      </div>
      <label className="ovf-campo">Link do Google Maps
        <input className="r-input" inputMode="url" placeholder="Cole o link aqui" value={link} onChange={(e) => setLink(e.target.value)} aria-invalid={!linkOk} />
      </label>
      <label className="ovf-campo">Nome ou endereço
        <input className="r-input" placeholder="Ex.: Av. Santos Dumont, 1000" value={texto} onChange={(e) => setTexto(e.target.value)} />
      </label>
      <label className="ovf-campo">Quanto paga por noite
        <CampoDinheiro valor={diaria} aoMudar={setDiaria} />
      </label>
      {erro ? <p className="ovf-erro" role="alert">{erro}</p> : null}
      <button type="button" className="r-btn ovf-ok" disabled={salvando} onClick={() => void salvar()}>{salvando ? 'Salvando…' : 'Salvar hospedagem'}</button>
      <p className="ovf-ajuda">O roteiro começa perto daqui e ajuda outros viajantes.</p>
      <Info rotulo="O que mostramos a outros">Só o nome, o tipo, o link e o preço do meio, sem dizer quem ficou nem quando. Preço só aparece quando 2 pessoas ou mais informam.</Info>
    </div>
  );
}
