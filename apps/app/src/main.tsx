import './lib/compat';
import './fonts';
import './styles/tokens.css';
import './styles/base.css';
import './styles/tela.css';
import './styles/visual.css';
import './styles/app.css';
import './styles/marca.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './App';
import { ligarResgateDeFotos } from './lib/fotoCommons';
ligarResgateDeFotos();
import { capturarErros } from './lib/erros';
import { iniciarMovimento } from './lib/movimento';
import { vigiarVersaoWeb } from './lib/versaoWeb';
import { iniciarTema } from './lib/tema';

capturarErros();
iniciarTema();
iniciarMovimento();
vigiarVersaoWeb();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
