import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { useSessao } from '../conta/servico';

/**
 * Convite para ter o voalar na tela inicial (28/12, fundadora).
 * Android (Chrome): botão que instala na hora, pelo pedido do próprio navegador.
 * iPhone (Safari): o iOS não deixa o site instalar sozinho; mostramos o caminho em 2 toques.
 * Não aparece no app instalado, no computador nem para quem fechou (volta depois de 14 dias).
 */
type PedidoInstalar = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const CHAVE = 'voalar.instalar.fechado';
const QUINZE = 14 * 24 * 3600 * 1000;
// Telas de entrada (porta, idade, conta): o convite cobriria o botão principal.
// 31/12: também nas subtelas (/conta/criar, /conta/codigo) e no começo da conta (/bem-vindo/...): o aviso cobria o "Continuar".
const ENTRADA = /^\/(idade|menor-de-18|entrar|conta|convite|site|bem-vindo|perfil-viajante)(\/|$)/;
// Na porta (primeira tela) o convite fica no alto, sobre a foto, para não cobrir o Começar.
const PORTA = /^\/(comecar)?$/;

function deveMostrar(): boolean {
  if (Capacitor.isNativePlatform()) return false;
  if (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone) return false;
  if (document.documentElement.classList.contains('modo-design')) return false;
  const fechado = Number(localStorage.getItem(CHAVE) ?? 0);
  return !(fechado && Date.now() - fechado < QUINZE);
}

const ehIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function InstalarApp() {
  const [modo, setModo] = useState<'android' | 'iphone' | null>(null);
  const [pedido, setPedido] = useState<PedidoInstalar | null>(null);
  const { pathname } = useLocation();
  const sessao = useSessao();

  useEffect(() => {
    if (!deveMostrar()) return;
    const aoPedir = (e: Event) => { e.preventDefault(); setPedido(e as PedidoInstalar); setModo('android'); };
    window.addEventListener('beforeinstallprompt', aoPedir);
    const t = ehIphone() ? setTimeout(() => setModo('iphone'), 4000) : undefined;
    const instalado = () => setModo(null);
    window.addEventListener('appinstalled', instalado);
    return () => { window.removeEventListener('beforeinstallprompt', aoPedir); window.removeEventListener('appinstalled', instalado); clearTimeout(t); };
  }, []);

  if (!modo || ENTRADA.test(pathname)) return null;
  // 31/12: sem conta, só na porta (no alto). No Início ele cobria o "Criar conta" no iPhone e o testador não conseguiu entrar.
  if (!sessao && !PORTA.test(pathname)) return null;
  const fechar = () => { localStorage.setItem(CHAVE, String(Date.now())); setModo(null); };
  const instalar = async () => {
    if (!pedido) return;
    await pedido.prompt();
    const { outcome } = await pedido.userChoice;
    if (outcome === 'accepted') setModo(null); else fechar();
  };

  return (
    <aside className={PORTA.test(pathname) ? 'instalar instalar--alto' : 'instalar'} role="dialog" aria-label="Ter o voalar na tela inicial">
      <img src={`${import.meta.env.BASE_URL}icone-192.png`} alt="" width={44} height={44} className="instalar-icone" />
      <div className="instalar-texto">
        <strong>Tenha o voalar na tela inicial.</strong>
        {modo === 'iphone' ? (
          <span>Toque em <svg aria-label="Compartilhar" role="img" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: '-2px' }}><path d="M12 3v12M8 7l4-4 4 4" /><path d="M6 11H5v10h14V11h-1" /></svg> ou <svg aria-label="Menu" role="img" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" style={{ verticalAlign: '-2px' }}><path d="M5 7h14M5 12h14M5 17h14" /></svg>, depois em "Adicionar à Tela de Início".</span>
        ) : <span>Abre como app, sem ocupar espaço.</span>}
      </div>
      {modo === 'android' ? <button type="button" className="r-btn instalar-botao" onClick={() => void instalar()}>Instalar</button> : null}
      <button type="button" className="r-btn instalar-fechar" aria-label="Fechar" onClick={fechar}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </aside>
  );
}
