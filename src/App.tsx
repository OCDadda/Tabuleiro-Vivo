import { Component, useState, type ReactNode } from 'react';
import { StoreProvider, useStore } from './state/store';
import { PieceDefs, Piece } from './ui/pieces/Piece';
import { hrefFor, navigate, useRoute } from './ui/router';
import { Home } from './ui/screens/Home';
import { PlaySetup } from './ui/screens/PlaySetup';
import { Game } from './ui/screens/Game';
import { Training } from './ui/screens/Training';
import { PuzzleView } from './ui/screens/PuzzleView';
import { Shop } from './ui/screens/Shop';
import { Profile } from './ui/screens/Profile';
import { Settings } from './ui/screens/Settings';
import { Showcase } from './ui/screens/Showcase';
import { SoundLab } from './ui/screens/SoundLab';
import { OnlineLobby } from './ui/screens/OnlineLobby';
import { OnlineGame } from './ui/screens/OnlineGame';
import { Account } from './ui/screens/Account';
import { Ranking } from './ui/screens/Ranking';
import { ACCOUNTS_AVAILABLE } from './services/account';
import { normalizeCode } from './shared/online-protocol';
import { useOnlineState } from './services/online';
import { Avatar, EmptyState, WalletChip } from './ui/components/common';
import type { GameConfig } from './game/useChessGame';
import { ECONOMY_DISABLED } from './services/economy';

const NAV = [
  { path: '', label: 'Início', icon: 'k' },
  { path: 'jogar', label: 'Jogar', icon: 'q' },
  { path: 'treino', label: 'Treino', icon: 'n' },
  { path: 'loja', label: 'Personalizar', icon: 'b' },
  { path: 'perfil', label: 'Perfil', icon: 'r' },
  { path: 'ajustes', label: 'Ajustes', icon: 'p' },
] as const;

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="fatal">
          <h1>Algo deu errado</h1>
          <p className="muted">Um erro inesperado interrompeu a tela. Seu progresso salvo continua no navegador.</p>
          <pre className="small">{this.state.error.message}</pre>
          <button className="btn primary" onClick={() => (location.hash = '', location.reload())}>
            Voltar ao início
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function Shell() {
  const route = useRoute();
  const { equipped, identity, walletStatus, account, accountStatus } = useStore();
  const onlineState = useOnlineState();
  const [game, setGame] = useState<{ config: GameConfig; key: number } | null>(null);

  function startGame(config: GameConfig) {
    setGame({ config, key: Date.now() });
    navigate('/partida');
  }

  const section = route[0] ?? '';
  let screen: ReactNode;
  switch (section) {
    case '':
      screen = <Home onQuickPlay={startGame} />;
      break;
    case 'jogar':
      screen = <PlaySetup onStart={startGame} />;
      break;
    case 'partida':
      screen = game ? (
        <Game key={game.key} config={game.config} onRestart={startGame} />
      ) : (
        <EmptyState title="Nenhuma partida em andamento" action={<button className="btn primary" onClick={() => navigate('/jogar')}>Começar uma partida</button>}>
          Escolha um modo e um controle de tempo para jogar.
        </EmptyState>
      );
      break;
    case 'treino':
      screen = route[1] ? <PuzzleView id={route[1]} /> : <Training />;
      break;
    case 'loja':
      screen = <Shop />;
      break;
    case 'perfil':
      screen = <Profile />;
      break;
    case 'ajustes':
      screen = <Settings />;
      break;
    case 'conta':
      screen = <Account />;
      break;
    case 'ranking':
      screen = <Ranking />;
      break;
    case 'online':
      screen = route[1] ? <OnlineGame code={normalizeCode(route[1])} /> : <OnlineLobby />;
      break;
    case 'animacoes':
      screen = route[1] === 'sons' ? <SoundLab /> : <Showcase />;
      break;
    default:
      screen = (
        <EmptyState title="Página não encontrada" action={<button className="btn" onClick={() => navigate('/')}>Ir para o início</button>}>
          O endereço não corresponde a nenhuma tela.
        </EmptyState>
      );
  }

  const activeNav = section === 'partida' || section === 'online' ? 'jogar' : section === 'conta' || section === 'ranking' ? 'perfil' : section;

  return (
    <div className="app">
      <a href="#main" className="skip-link">
        Pular para o conteúdo
      </a>
      <header className="topbar">
        <button type="button" className="brand" onClick={() => navigate('/')} aria-label="Tabuleiro Vivo — início">
          <span className="brand-mark" aria-hidden="true">
            <Piece type="q" color="w" set="pieces.facetado" />
          </span>
          <span className="brand-name">
            Tabuleiro <em>Vivo</em>
          </span>
        </button>
        <nav className="topnav" aria-label="Principal">
          {NAV.map((n) => (
            <a key={n.path} href={hrefFor(`/${n.path}`)} className={activeNav === n.path ? 'on' : ''} aria-current={activeNav === n.path ? 'page' : undefined}>
              {n.label}
            </a>
          ))}
        </nav>
        <div className="topbar-right">
          {onlineState.room?.status === 'playing' && !(section === 'online' && route[1]) && (
            <button type="button" className="btn small primary" onClick={() => navigate(`/online/${onlineState.room!.code}`)}>
              Voltar à partida online
            </button>
          )}
          {game && section !== 'partida' && (
            <button type="button" className="btn small" onClick={() => navigate('/partida')}>
              Voltar à partida
            </button>
          )}
          <WalletChip />
          {ACCOUNTS_AVAILABLE && accountStatus === 'ready' && !account && section !== 'conta' && (
            <button type="button" className="btn small" onClick={() => navigate('/conta')}>
              Entrar
            </button>
          )}
          <button type="button" className="avatar-btn" onClick={() => navigate('/perfil')} aria-label={`Perfil de ${identity.displayName}`}>
            <Avatar avatarId={equipped.avatar} frameId={equipped.frame} size={34} />
          </button>
        </div>
      </header>
      {walletStatus === 'offline' && (
        <div className="offline-strip" role="status">
          {ECONOMY_DISABLED
            ? 'Versão de demonstração: partidas, IA, treino e animações funcionam. Loja e moedas estão desativadas.'
            : 'Servidor da economia offline — partidas e treino funcionam, mas recompensas e loja ficam pausadas.'}
        </div>
      )}
      <main id="main" className={`main section-${section || 'home'}${route[1] ? '-detalhe' : ''}`}>{screen}</main>
      <nav className="bottomnav" aria-label="Principal (celular)">
        {NAV.filter((n) => n.path !== 'ajustes').map((n) => (
          <a key={n.path} href={hrefFor(`/${n.path}`)} className={activeNav === n.path ? 'on' : ''} aria-current={activeNav === n.path ? 'page' : undefined}>
            <span className="bn-icon" aria-hidden="true">
              <Piece type={n.icon} color="w" set="pieces.traco" />
            </span>
            <span>{n.label === 'Personalizar' ? 'Estilo' : n.label}</span>
          </a>
        ))}
        <a href={hrefFor('/ajustes')} className={activeNav === 'ajustes' ? 'on' : ''}>
          <span className="bn-icon" aria-hidden="true">⚙</span>
          <span>Ajustes</span>
        </a>
      </nav>
      <PieceDefs />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <Shell />
      </StoreProvider>
    </ErrorBoundary>
  );
}
