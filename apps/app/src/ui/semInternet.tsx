import { useEffect, useState } from 'react';

import { useDemo } from '../dev/demo';
import { estadoServidor, ouvirServidor } from '../lib/conexao';
import { enviarPendentes, EVENTO_PENDENTES, lerPendentes } from '../lib/pendentes';
import { supabase } from '../lib/supabase';

/**
 * Aviso quando o celular perde a internet (seção 9 da especificação): diz o que continua e o
 * que não funciona, em vez de telas que falham sem explicação. Some sozinho quando volta.
 */
export function SemInternet() {
  const demo = useDemo();
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const [voltou, setVoltou] = useState(false);
  const [esperando, setEsperando] = useState(() => lerPendentes().length);
  const [enviadas, setEnviadas] = useState(0);
  useEffect(() => {
    const ligar = () => { setOnline(true); setVoltou(true); setTimeout(() => setVoltou(false), 3500); void enviarPendentes().then((n) => setEnviadas(n)); };
    const contar = () => setEsperando(lerPendentes().length);
    window.addEventListener(EVENTO_PENDENTES, contar);
    // Abriu o app com algo guardado e já com internet: envia logo.
    if (navigator.onLine && lerPendentes().length) void enviarPendentes();
    const desligar = () => { setOnline(false); setVoltou(false); };
    window.addEventListener('online', ligar);
    window.addEventListener('offline', desligar);
    return () => { window.removeEventListener('online', ligar); window.removeEventListener('offline', desligar); };
  }, []);
  // Servidor fora com a internet ligada (31/12: projeto pausado). Testa de novo a cada 15 s; quando volta, as telas
  // podem estar com vazio falso, então oferece atualizar.
  const [servidor, setServidor] = useState(estadoServidor);
  const [servidorVoltou, setServidorVoltou] = useState(false);
  useEffect(() => ouvirServidor((e) => { setServidor(e); if (e === 'ok') { setServidorVoltou(true); void enviarPendentes().then((n) => setEnviadas(n)); } }), []);
  // 01/01/2027: "Conexão de volta" some sozinha depois de 10 s (como "Internet de volta"); antes ficava até tocar em Atualizar.
  useEffect(() => {
    if (!servidorVoltou || servidor !== 'ok') return;
    const t = window.setTimeout(() => setServidorVoltou(false), 10000);
    return () => window.clearTimeout(t);
  }, [servidorVoltou, servidor]);
  const testar = () => void supabase.from('destinos').select('id').limit(1).then(() => {}, () => {});
  useEffect(() => {
    if (servidor !== 'fora' || !online) return;
    const t = window.setInterval(testar, 15000);
    return () => window.clearInterval(t);
  }, [servidor, online]);
  // A faixa fica por cima do topo da tela: enquanto aparece, a tela desce (não cobre o título).
  const comFaixa = !demo && (online ? servidor === 'fora' || servidorVoltou || voltou : true);
  useEffect(() => {
    document.documentElement.classList.toggle('com-faixa', comFaixa);
    return () => document.documentElement.classList.remove('com-faixa');
  }, [comFaixa]);
  if (!demo && online && (servidor === 'fora' || servidorVoltou)) {
    const fora = servidor === 'fora';
    return (
      <div role="status" aria-live="polite" className="aviso-servidor" style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100, padding: 'calc(6px + env(safe-area-inset-top)) 8px 6px 16px', background: fora ? 'var(--fundo-escuro)' : 'var(--verde)', color: '#fff', font: "600 14px/19px 'Inter'", display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span style={{ flex: 1 }}>{fora ? 'Sem conexão agora.' : enviadas ? `Conexão de volta. ${enviadas === 1 ? '1 mudança salva' : `${enviadas} mudanças salvas`}.` : 'Conexão de volta.'}</span>
        <button type="button" className="r-btn" onClick={() => (fora ? testar() : location.reload())} style={{ minHeight: '40px', padding: '0 14px', borderRadius: '20px', background: 'rgba(255,255,255,.16)', color: '#fff', font: "600 14px 'Inter'" }}>{fora ? 'Tentar de novo' : 'Atualizar'}</button>
      </div>
    );
  }
  if (demo || (online && !voltou)) return null;
  return (
    <div role="status" aria-live="polite" style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100, padding: 'calc(8px + env(safe-area-inset-top)) 16px 8px', background: online ? 'var(--verde)' : 'var(--fundo-escuro)', color: '#fff', font: "600 14px/19px 'Inter'", textAlign: 'center' }}>
      {online ? (enviadas ? `Internet de volta. ${enviadas === 1 ? '1 mudança salva' : `${enviadas} mudanças salvas`}.` : 'Internet de volta.')
        : esperando ? `Sem internet. ${esperando === 1 ? '1 mudança guardada' : `${esperando} mudanças guardadas`}; salvamos quando voltar.` : 'Sem internet. Gastos e paradas feitas ficam guardados e salvam quando voltar.'}
    </div>
  );
}
