import { useState } from 'react';
import { useStore } from '../../state/store';
import { Amount, Badge } from '../components/common';
import { Board } from '../components/Board';
import { AI_LEVELS, type AiLevel } from '../../chess/ai';
import { botForLevel } from '../../shared/bots';
import { RobotAvatar } from '../components/RobotAvatar';
import { BUNDLES, getItem } from '../../shared/catalog';
import { Piece } from '../pieces/Piece';
import { navigate } from '../router';
import { economy, ECONOMY_DISABLED } from '../../services/economy';
import { PUZZLES } from '../../shared/puzzles';
import type { GameConfig } from '../../game/useChessGame';

/** Posição de abertura italiana, só para enfeitar o herói com as skins equipadas. */
const HERO_FEN = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R b KQkq - 0 5';

import { DailyCard } from './Daily';
import { InstallCard } from '../components/InstallCard';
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

  const { equipped } = store;
  const pieceName = getItem(equipped.pieces)?.name ?? 'Facetado';
  const boardName = getItem(equipped.board)?.name ?? 'Verde clássico';
  const newest = BUNDLES[BUNDLES.length - 1];
  const newestPieces = newest.items.find((id) => id.startsWith('pieces.'))!;
  const progress = PUZZLES.length ? solved / PUZZLES.length : 0;
  const quick = (aiLevel: AiLevel) => onQuickPlay({ mode: 'ai', aiLevel, playerColor: 'w', timeControlId: '5+0' });

  return (
    <div className="home">
      <section className="hm-hero" aria-labelledby="hm-title">
        <div className="hm-hero__text">
          <h1 id="hm-title">
            Xadrez que <em>reage</em> a cada lance
          </h1>
          <p className="hm-lead">Efeitos, sons e skins em cada captura, garfo e xeque-mate. Grátis, no navegador.</p>
          <div className="hm-actions">
            <button type="button" className="btn primary big" onClick={() => quick(2)}>
              Partida rápida
            </button>
            <button type="button" className="btn big hm-ghost" onClick={() => navigate('/jogar')}>
              Escolher modo
            </button>
          </div>
          <p className="hm-note">Você de brancas contra o {botForLevel(2).name} (nível 2), 5 minutos.</p>
        </div>
        <div className="hm-hero__art" aria-hidden="true">
          <div className="hm-board">
            <Board
              fen={HERO_FEN}
              orientation="w"
              movable={null}
              legalMoves={[]}
              onMove={() => {}}
              pieceSet={equipped.pieces}
              boardTheme={equipped.board}
              showLegal={false}
              showCoords={false}
              label="Tabuleiro decorativo"
            />
          </div>
        </div>
        <button type="button" className="hm-equipped" onClick={() => navigate('/loja')}>
          <span className="hm-equipped__piece" aria-hidden="true">
            <Piece type="k" color="w" set={equipped.pieces} />
          </span>
          <span>
            <span className="hm-equipped__label">No seu tabuleiro</span>
            <span className="hm-equipped__name">
              {pieceName} · {boardName}
            </span>
          </span>
          <span className="hm-equipped__go">Trocar</span>
        </button>
      </section>

      <section className="home-daily" aria-label="Desafio diário">
        <DailyCard />
        <InstallCard />
      </section>

      <section className="hm-trainers" aria-labelledby="hm-trainers-h">
        <div className="hm-head">
          <h2 id="hm-trainers-h">Escolha um adversário</h2>
          <button type="button" className="link" onClick={() => navigate('/jogar')}>
            Mais opções de partida
          </button>
        </div>
        <div className="hm-trainers__row">
          {AI_LEVELS.map((l) => {
            const t = botForLevel(l.level);
            return (
              <button key={l.level} type="button" className="hm-trainer" onClick={() => quick(l.level)} aria-label={`Jogar contra ${t.name}, nível ${l.level}`}>
                <RobotAvatar level={l.level} size={56} />
                <span className="hm-trainer__text">
                  <strong>{t.name}</strong>
                  <span>
                    Nível {l.level} · {l.name}
                  </span>
                </span>
                <span className="hm-trainer__play" aria-hidden="true">
                  <svg viewBox="0 0 18 18"><path d="M5 3.2v11.6c0 .7.8 1.1 1.4.7l9-5.8c.5-.3.5-1.1 0-1.4l-9-5.8C5.8 2.1 5 2.5 5 3.2Z" fill="currentColor" /></svg>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="hm-grid" aria-label="Modos">
        <button type="button" className="hm-card hm-card--shop" onClick={() => navigate('/loja')}>
          <span className="hm-card__title">
            Personalizar <Badge tone="demo">{newest.name.replace('Pacote ', '')}</Badge>
          </span>
          <span className="hm-card__text">
            {BUNDLES.length} pacotes de peças, tabuleiros e efeitos. O mais novo: {newest.name}.
          </span>
          <span className="hm-shelf" aria-hidden="true">
            {(['k', 'q', 'b', 'n', 'r', 'p'] as const).map((t, i) => (
              <Piece key={t} type={t} color={i % 2 ? 'b' : 'w'} set={newestPieces} />
            ))}
          </span>
        </button>

        <button type="button" className="hm-card hm-card--online" onClick={() => navigate('/online')}>
          <span className="hm-card__art hm-duel" aria-hidden="true">
            <Piece type="k" color="w" set="pieces.facetado" />
            <span className="hm-duel__vs">×</span>
            <Piece type="k" color="b" set="pieces.facetado" />
          </span>
          <span className="hm-card__title">
            Online <Badge tone="demo">Novo</Badge>
          </span>
          <span className="hm-card__text">Mande um link para um amigo ou entre na fila rápida. Cada um joga com as próprias skins.</span>
        </button>

        <button type="button" className="hm-card hm-card--train" onClick={() => navigate('/treino')}>
          <span className="hm-ring" style={{ '--p': progress } as React.CSSProperties} aria-hidden="true">
            <span>
              {solved}/{PUZZLES.length}
            </span>
          </span>
          <span className="hm-card__title">Treinar</span>
          <span className="hm-card__text">Problemas de mate, garfo e promoção, com dica e solução.</span>
        </button>

        <button type="button" className="hm-card hm-card--fx" onClick={() => navigate('/animacoes')}>
          <span className="hm-card__art hm-fx" aria-hidden="true">
            <Piece type="b" color="w" set="pieces.neon" />
          </span>
          <span className="hm-card__title">Animações e sons</span>
          <span className="hm-card__text">Veja cada efeito num tabuleiro de demonstração.</span>
        </button>

        <div className="hm-card hm-card--soon" aria-disabled="true">
          <span className="hm-card__art" aria-hidden="true">
            <Piece type="q" color="w" set="pieces.traco" />
          </span>
          <span className="hm-card__title">
            Torneios <Badge tone="soon">Em breve</Badge>
          </span>
          <span className="hm-card__text">Títulos, troféus e Louros de temporada, sem apostas.</span>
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
