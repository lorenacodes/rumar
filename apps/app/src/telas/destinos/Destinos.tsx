import { useEffect, useState } from 'react';
import { Check } from '../../ui/check';
import { useNavigate } from 'react-router-dom';

import DESTINOS from '../../dados/destinos.json';
import { NOME_PAIS, rotuloDestino } from '../../lib/lugares';
import { EscolherDestino } from '../../ui/escolherDestino';
import { favoritar, meusFavoritos, type Favorito } from '../../lib/social';
import { BotaoPrincipal, Rodape, Voltar } from '../../ui/pecas';
import { Rotulo } from '../viagens/comum';
import { DESTINOS_COM_FOTO, FotoDestino } from '../../ui/foto';

const chave = (nome: string, pais: string) => `${nome}|${pais}`;

/**
 * Destinos que despertam interesse (logo depois do cadastro e no perfil). Favoritar não é
 * marcar viagem: só ajuda o app a sugerir o que tem a ver com a pessoa.
 */
export function Destinos({ primeiraVez = false }: { primeiraVez?: boolean }) {
  const navegar = useNavigate();
  const [favs, setFavs] = useState<Favorito[]>([]);
  useEffect(() => {
    void meusFavoritos().then(setFavs);
  }, []);
  const tem = (k: string) => favs.some((f) => f.chave === k);
  const alternar = async (f: Favorito) => {
    const sim = !tem(f.chave);
    setFavs((x) => (sim ? [...x, f] : x.filter((y) => y.chave !== f.chave)));
    await favoritar(f, sim);
  };
  // 26/12: a fundadora pediu fotos, não uma lista de nomes. Só entram os destinos com foto boa.
  const populares = (DESTINOS as { destinos: { nome: string; pais: string; foto?: string | null }[] }).destinos
    .filter((d) => d.foto && DESTINOS_COM_FOTO.includes(d.foto));
  const daGrade = new Set(populares.map((d) => chave(d.nome, d.pais)));
  const deFora = favs.filter((f) => !daGrade.has(f.chave));

  return (
    <main className="tela" data-tela="destinos" data-real="destinos">
      <div style={{ padding: 'calc(20px + env(safe-area-inset-top)) 20px 0' }}>
        {!primeiraVez ? <Voltar /> : null}
        <div style={{ font: "600 15px 'Open Sans'", color: 'var(--azul)', marginTop: primeiraVez ? '8px' : 0 }}>Destinos dos sonhos</div>
        <h1 style={{ margin: '6px 0 0', font: "600 26px/31px 'Lexend Exa'", letterSpacing: '-0.02em' }}>Que lugares você quer conhecer?</h1>
        <p style={{ fontSize: '15px', lineHeight: '22px', color: 'var(--texto-sec)', margin: '6px 0 0' }}>Toque nos que você sonha. Usamos para sugerir viagens.</p>
        <div style={{ marginTop: '12px' }}>
          <EscolherDestino rotulo="Buscar cidade para favoritar" placeholder="Busque uma cidade" aoEscolher={(d) => {
            const f: Favorito = { chave: chave(d.nome, NOME_PAIS[d.pais] ?? d.pais), nome: d.nome, regiao: d.regiao, pais: NOME_PAIS[d.pais] ?? d.pais, destino_id: d.id };
            if (!tem(f.chave)) void alternar(f);
          }} />
        </div>
        {deFora.length ? (
          <>
            <Rotulo>Outros que você marcou</Rotulo>
            <div role="group" aria-label="Seus favoritos" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {deFora.map((f) => (
                <button key={f.chave} type="button" className="r-btn" aria-label={`Tirar ${f.nome} dos favoritos`} onClick={() => void alternar(f)} style={{ minHeight: '44px', padding: '0 12px', background: 'var(--fundo-escuro)', color: '#fff', font: "600 14px 'Open Sans'" }}>
                  {f.destino_id ? rotuloDestino({ nome: f.nome, regiao: f.regiao, pais: f.destino_id.slice(0, 2).toUpperCase() }) : f.nome} ×
                </button>
              ))}
            </div>
          </>
        ) : null}
        <Rotulo>Mais procurados</Rotulo>
        <div role="group" aria-label="Destinos populares" className="viagens-destinos" style={{ marginTop: '8px' }}>
          {populares.map((d) => {
            const f = { chave: chave(d.nome, d.pais), nome: d.nome, regiao: null, pais: d.pais };
            const sim = tem(f.chave);
            return (
              <button key={f.chave} type="button" role="checkbox" aria-checked={sim} aria-label={d.nome} className="r-btn" onClick={() => void alternar(f)}
                style={{ position: 'relative', width: '100%', aspectRatio: '4 / 5', overflow: 'hidden', borderRadius: '12px', background: 'var(--cartao-2)',
                  color: '#fff', isolation: 'isolate', outline: sim ? '3px solid var(--azul)' : 'none', outlineOffset: '-3px' }}>
                <FotoDestino nome={d.foto!} credito={false} />
                <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 2, padding: '36px 12px 12px', background: 'linear-gradient(180deg, rgba(0,0,0,0), rgba(0,0,0,.82))', color: '#fff', textAlign: 'left' }}>
                  <b style={{ display: 'block', font: "600 17px/21px 'Lexend Exa'", letterSpacing: '-0.02em' }}>{d.nome}</b>
                  <span style={{ display: 'block', fontSize: '13px', opacity: 0.92 }}>{d.pais}</span>
                </span>
                <span aria-hidden="true" style={{ position: 'absolute', top: '10px', right: '10px', zIndex: 3, width: '28px', height: '28px', borderRadius: '50%', display: 'grid', placeItems: 'center',
                  background: sim ? 'var(--azul)' : 'rgba(0,0,0,.35)', border: '2px solid #fff', color: '#fff' }}>{sim ? <Check /> : null}</span>
              </button>
            );
          })}
        </div>
        <div style={{ height: '16px' }} />
      </div>
      <Rodape>
        <BotaoPrincipal onClick={() => navegar(primeiraVez ? '/mapinha' : -1 as never)}>{primeiraVez ? (favs.length ? 'Continuar' : 'Pular por agora') : 'Pronto'}</BotaoPrincipal>
      </Rodape>
    </main>
  );
}
