import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { lerData, maiorDe18, mascararData, paraIso } from '../../lib/idade';
import { usePlano } from '../../state/plano';

/** 1.1 Antes de começar — conferência de idade e resumo de privacidade. */
export function Tela1_1() {
  const navegar = useNavigate();
  const [data, setData] = useState('');
  const [erro, setErro] = useState(false);
  const atualizar = usePlano((p) => p.atualizar);

  const continuar = () => {
    const nascimento = lerData(data);
    if (!nascimento) {
      setErro(true);
      return;
    }
    // 31/12 (D-184): a data segue para o perfil quando a pessoa criar a conta.
    const maior = maiorDe18(nascimento, new Date());
    atualizar({ maior18: maior, nascimento: paraIso(nascimento) });
    // Depois da idade, direto para o Início com os destinos (D-028): o resto se pergunta quando precisar.
    navegar(maior ? '/inicio' : '/menor-de-18', { replace: true });
  };

  return (
    <main className="tela" data-tela="1.1">
      <div className="tela-conteudo">
        <div className="marca tem-marca">voalar</div>
        <h1 className="titulo-tela" style={{ marginTop: 40 }}>
          Antes de começar.
        </h1>
        <p className="texto-apoio" style={{ marginTop: 10 }}>
          O Voalar é para maiores de 18 anos. Qual é a sua data de nascimento?
        </p>
        <div style={{ marginTop: 18 }}>
          <label className="campo-rotulo" htmlFor="nascimento">
            Data de nascimento
          </label>
          <input
            id="nascimento"
            className="campo"
            inputMode="numeric"
            autoComplete="bday"
            placeholder="dd / mm / aaaa"
            value={data}
            aria-invalid={erro}
            aria-describedby="nascimento-nota"
            onChange={(e) => {
              setErro(false);
              setData(mascararData(e.target.value));
            }}
          />
        </div>
        <div id="nascimento-nota" className="nota" style={{ marginTop: 12 }}>
          Usamos a data para conferir a idade e adaptar o app a você. Só você vê.
        </div>
        <div className="cartao-apoio" style={{ marginTop: 12 }}>
          <div className="cartao-apoio-titulo">Como usamos seus dados</div>
          <div className="cartao-apoio-texto">
            Seu plano e seus valores ficam na sua conta, só para o app funcionar.
            <br />
            Não vendemos seus dados.
            <br />
            Você vê, corrige, baixa e apaga quando quiser.
          </div>
          <button type="button" className="link-acao" style={{ marginTop: 6 }} onClick={() => navegar('/privacidade')}>
            Ler o aviso completo ›
          </button>
        </div>
      </div>
      <div className="rodape">
        <button type="button" className="botao-principal" onClick={continuar}>
          Continuar
        </button>
      </div>
    </main>
  );
}
