import { useState } from 'react';
import { useInstall } from '../../pwa';
import { load, save } from '../../services/storage';

const KEY = 'installHidden';

/** Convite para instalar o app na tela inicial (some depois de fechado ou instalado). */
export function InstallCard() {
  const { mode, install } = useInstall();
  const [hidden, setHidden] = useState(() => load(KEY, { v: false }).v);
  const [iosHelp, setIosHelp] = useState(false);
  if (!mode || hidden) return null;
  const close = () => {
    save(KEY, { v: true });
    setHidden(true);
  };
  return (
    <div className="install-card" role="region" aria-label="Instalar o app">
      <img className="install-card__icon" src="/icons/icon-192.png" alt="" />
      <span className="install-card__text">
        <strong>Tenha o Tabuleiro Vivo na tela inicial</strong>
        <span className="muted">
          {iosHelp ? 'No Safari, toque em Compartilhar (□↑) e depois em “Adicionar à Tela de Início”.' : 'Abre em tela cheia, como um app, e o desafio diário fica a um toque.'}
        </span>
      </span>
      {mode === 'prompt' ? (
        <button type="button" className="btn primary" onClick={install}>
          Instalar
        </button>
      ) : (
        !iosHelp && (
          <button type="button" className="btn primary" onClick={() => setIosHelp(true)}>
            Como instalar
          </button>
        )
      )}
      <button type="button" className="x" onClick={close} aria-label="Fechar">
        ×
      </button>
    </div>
  );
}
