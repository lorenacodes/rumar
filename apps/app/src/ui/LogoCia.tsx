import { useState } from 'react';

/**
 * Companhia aérea com logo (pedido da fundadora, 26/12/2026). Imagem da Travelpayouts (pics.avs.io), a mesma fonte
 * dos preços. Sem código ou se a imagem não abrir, fica o nome escrito. "resto" vem depois (ex.: "direto").
 */
export function LogoCia({ cia, nome, resto }: { cia?: string | null; nome?: string | null; resto?: string }) {
  const [falhou, setFalhou] = useState(false);
  const temLogo = Boolean(cia && /^[A-Z0-9]{2}$/.test(cia) && !falhou);
  const texto = [temLogo ? '' : nome ?? '', resto ?? ''].filter(Boolean).join(' · ');
  return (
    <>
      {temLogo ? (
        <span className="logo-cia">
          <img src={`https://pics.avs.io/120/40/${cia}.png`} alt={nome ?? cia ?? ''} width={60} height={20} loading="lazy" onError={() => setFalhou(true)} />
        </span>
      ) : null}
      {texto ? <span>{texto}</span> : null}
    </>
  );
}
