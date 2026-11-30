import { useState } from 'react';
import { useStore } from '../../state/store';
import { Amount, Badge } from '../components/common';
import { Piece } from '../pieces/Piece';
import { navigate } from '../router';
import { economy, ECONOMY_DISABLED } from '../../services/economy';
import { PUZZLES } from '../../shared/puzzles';
import type { GameConfig } from '../../game/useChessGame';

export function Home({ onQuickPlay }: { onQuickPlay(c: GameConfig): void }) {
  const store = useStore();
  const { wallet, walletStatus, profile } = store;
  const [claiming, setClaiming] = useState<string | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);

  async function claim(id: string) {
    setClaiming(id);
    setClaimError(null);
    try {
      const r = await economy.claimChallenge(id);
      store.setWallet(r.wallet);
    } catch (e) {
      setClaimError((e as Error).message);
    } finally {
      setClaiming(null);
    }
  }

  const solved = profile.puzzles.solved.length;

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-text">
          <p className="eyebrow">Xadrez com alma</p>
          <h1>
            Cada lance conta <em>uma história.</em>
          </h1>
          <p className="lead">Jogue uma partida rápida, afie sua tática e deixe o tabuleiro com a sua cara.</p>
          <div className="hero-actions">
            <button type="button" className="btn primary big" onClick={() => onQuickPlay({ mode: 'ai', aiLevel: 2, playerColor: 'w', timeControlId: '5+0' })}>
              Partida rápida
            </button>
            <button type="button" className="btn big" onClick={() => navigate('/jogar')}>
              Escolher modo
            </button>
          </div>
          <p className="muted small">Partida rápida: você de brancas contra a IA nível 2, 5 minutos.</p>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="hero-piece p1"><Piece type="q" color="w" set="pieces.facetado" /></div>
          <div className="hero-piece p2"><Piece type="n" color="b" set="pieces.facetado" /></div>
          <div className="hero-piece p3"><Piece type="k" color="b" set="pieces.facetado" /></div>
          <div className="hero-tiles" />
        </div>
      </section>

      <section className="tiles">
        <button type="button" className="tile tile-play" onClick={() => navigate('/jogar')}>
          <span className="tile-icon"><Piece type="k" color="w" set="pieces.facetado" /></span>
          <span className="tile-title">Jogar</span>
          <span className="tile-text">Contra a IA ou com alguém ao seu lado.</span>
        </button>
        <button type="button" className="tile tile-train" onClick={() => navigate('/treino')}>
          <span className="tile-icon"><Piece type="n" color="w" set="pieces.facetado" /></span>
          <span className="tile-title">Treinar</span>
          <span className="tile-text">
            {solved}/{PUZZLES.length} problemas resolvidos
          </span>
        </button>
        <button type="button" className="tile tile-custom" onClick={() => navigate('/loja')}>
          <span className="tile-icon"><Piece type="b" color="w" set="pieces.vitral" /></span>
          <span className="tile-title">Personalizar</span>
          <span className="tile-text">Peças, tabuleiros e efeitos.</span>
        </button>
        <button type="button" className="tile tile-fx" onClick={() => navigate('/animacoes')}>
          <span className="tile-icon"><Piece type="b" color="w" set="pieces.neon" /></span>
          <span className="tile-title">Animações</span>
          <span className="tile-text">Veja todos os efeitos e ouça os sons.</span>
        </button>
        <button type="button" className="tile tile-online" onClick={() => navigate('/online')}>
          <span className="tile-icon"><Piece type="r" color="w" set="pieces.facetado" /></span>
          <span className="tile-title">
            Online <Badge tone="demo">Novo</Badge>
          </span>
          <span className="tile-text">Jogue com um amigo por link ou entre na partida rápida.</span>
        </button>
        <a className="tile tile-site" href="/site/index.html">
          <span className="tile-icon"><Piece type="k" color="w" set="pieces.obsidiana" /></span>
          <span className="tile-title">
            Site do jogo <Badge tone="demo">Novo</Badge>
          </span>
          <span className="tile-text">A apresentação com o filme do jogo, os pacotes e os preços.</span>
        </a>
        <div className="tile tile-soon" aria-disabled="true">
          <span className="tile-icon"><Piece type="q" color="w" set="pieces.traco" /></span>
          <span className="tile-title">
            Torneios <Badge tone="soon">Em breve</Badge>
          </span>
          <span className="tile-text">Títulos, troféus e Louros de temporada — sem apostas.</span>
        </div>
      </section>

      <section className="panel-block">
        <div className="panel-head">
          <h2>Desafios de hoje</h2>
          {walletStatus === 'ready' && wallet && <Amount n={wallet.balance} />}
        </div>
        {walletStatus === 'ready' && wallet ? (
          <ul className="challenges">
            {wallet.challenges.map((c) => {
              const complete = c.progress >= c.goal;
              return (
                <li key={c.id} className={c.claimed ? 'claimed' : complete ? 'complete' : ''}>
                  <div>
                    <strong>{c.title}</strong>
                    <span className="muted small">{c.description}</span>
                    <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={c.goal} aria-valuenow={c.progress}>
                      <span style={{ width: `${(c.progress / c.goal) * 100}%` }} />
                    </div>
                  </div>
                  <div className="ch-side">
                    <Amount n={c.reward} />
                    {c.claimed ? (
                      <Badge tone="ok">Resgatado</Badge>
                    ) : (
                      <button type="button" className="btn small primary" disabled={!complete || claiming === c.id} onClick={() => claim(c.id)}>
                        {complete ? 'Resgatar' : `${c.progress}/${c.goal}`}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : walletStatus === 'loading' ? (
          <p className="muted">Carregando desafios…</p>
        ) : (
          <div className="notice warn">
            {ECONOMY_DISABLED ? (
              <span>Desafios diários e moedas ficam desativados nesta versão de demonstração. Partidas e treino funcionam normalmente.</span>
            ) : (
              <>
                <strong>Servidor da economia indisponível.</strong> Desafios e recompensas ficam pausados até a conexão voltar. Você continua podendo jogar e treinar normalmente.
                <button type="button" className="btn small" onClick={() => store.refreshWallet()}>
                  Tentar de novo
                </button>
              </>
            )}
          </div>
        )}
        {claimError && <p className="error-text">{claimError}</p>}
      </section>
    </div>
  );
}
