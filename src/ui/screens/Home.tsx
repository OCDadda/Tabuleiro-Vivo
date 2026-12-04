import { useState } from 'react';
import { useStore } from '../../state/store';
import { Amount, Badge } from '../components/common';
import { AI_LEVELS, type AiLevel } from '../../chess/ai';
import { botForLevel } from '../../shared/bots';
import { RobotAvatar } from '../components/RobotAvatar';
import { BUNDLES, getItem } from '../../shared/catalog';
import { Piece } from '../pieces/Piece';
import { navigate } from '../router';
import { economy, ECONOMY_DISABLED } from '../../services/economy';
import { PUZZLES } from '../../shared/puzzles';
import type { GameConfig } from '../../game/useChessGame';

import { t, tServer } from '../../i18n';

import { DailyCard } from './Daily';
import { HeroArt, HeroTitle } from './HeroArt';
import { Landing, SplitTitle } from '../../landing/Landing';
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
      setClaimError(tServer((e as Error).message));
    } finally {
      setClaiming(null);
    }
  }

  const solved = profile.puzzles.solved.length;

  const { equipped } = store;
  const pieceName = getItem(equipped.pieces)?.name ?? t('Facetado');
  const boardName = getItem(equipped.board)?.name ?? t('Verde clássico');
  const newest = BUNDLES[BUNDLES.length - 1];
  const newestPieces = newest.items.find((id) => id.startsWith('pieces.'))!;
  const progress = PUZZLES.length ? solved / PUZZLES.length : 0;
  const quick = (aiLevel: AiLevel) => onQuickPlay({ mode: 'ai', aiLevel, playerColor: 'w', timeControlId: '5+0' });

  const legacyHero = (
    <section className="hm-hero" aria-labelledby="hm-title">
      <div className="hm-hero__text">
        <HeroTitle />
        <p className="hm-lead">{t('Efeitos, sons e skins em cada captura, garfo e xeque-mate. Grátis, no navegador.')}</p>
        <div className="hm-actions">
          <button type="button" className="btn primary big" onClick={() => quick(2)}>
            {t('Partida rápida')}
          </button>
          <button type="button" className="btn big hm-ghost" onClick={() => navigate('/jogar')}>
            {t('Escolher modo')}
          </button>
        </div>
        <p className="hm-note">{t('Você de brancas contra o {name} (nível 2), 5 minutos.', { name: botForLevel(2).name })}</p>
      </div>
      <HeroArt pieceSet={equipped.pieces} boardTheme={equipped.board} reduced={store.reducedMotion} />
      <button type="button" className="hm-equipped" onClick={() => navigate('/loja')}>
        <span className="hm-equipped__piece" aria-hidden="true">
          <Piece type="k" color="w" set={equipped.pieces} />
        </span>
        <span>
          <span className="hm-equipped__label">{t('No seu tabuleiro')}</span>
          <span className="hm-equipped__name">
            {pieceName} · {boardName}
          </span>
        </span>
        <span className="hm-equipped__go">{t('Trocar')}</span>
      </button>
    </section>
  );

  return (
    <div className="home">
      <Landing fallback={legacyHero}>
        <p className="lx-kicker lx-mono">
          <b>[01]</b> Tabuleiro Vivo / {t('xadrez no navegador')}
        </p>
        <SplitTitle
          id="lx-title"
          parts={[
            [t('Xadrez que'), false],
            [t('reage'), true],
            [t('a cada lance'), false],
          ]}
        />
        <p className="lx-lead">{t('Efeitos, sons e skins em cada captura, garfo e xeque-mate. Grátis, no navegador.')}</p>
        <div className="lx-actions">
          <button type="button" className="lx-btn lx-btn--primary" onClick={() => quick(2)}>
            {t('Jogar agora')} <span className="lx-btn__arrow" aria-hidden="true">-&gt;</span>
          </button>
          <button type="button" className="lx-btn" onClick={() => navigate('/jogar')}>
            {t('Escolher modo')}
          </button>
        </div>
        <p className="lx-note lx-mono">{t('Você de brancas contra o {name} (nível 2), 5 minutos.', { name: botForLevel(2).name })}</p>
      </Landing>

      <section className="home-daily" aria-label={t('Desafio diário')}>
        <DailyCard />
        <InstallCard />
      </section>

      <section className="hm-trainers" aria-labelledby="hm-trainers-h">
        <div className="hm-head">
          <h2 id="hm-trainers-h">{t('Escolha um adversário')}</h2>
          <button type="button" className="link" onClick={() => navigate('/jogar')}>
            {t('Mais opções de partida')}
          </button>
        </div>
        <div className="hm-trainers__row">
          {AI_LEVELS.map((l) => {
            const tt = botForLevel(l.level);
            return (
              <button key={l.level} type="button" className="hm-trainer" onClick={() => quick(l.level)} aria-label={t('Jogar contra {name}, nível {level}', { name: tt.name, level: l.level })}>
                <RobotAvatar level={l.level} size={56} />
                <span className="hm-trainer__text">
                  <strong>{tt.name}</strong>
                  <span>
                    {t('Nível {level} · {name}', { level: l.level, name: l.name })}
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

      <section className="hm-grid" aria-label={t('Modos')}>
        <button type="button" className="hm-card hm-card--shop" onClick={() => navigate('/loja')}>
          <span className="hm-card__title">
            {t('Personalizar')}{' '}<Badge tone="demo">{newest.name.replace('Pacote ', '')}</Badge>
          </span>
          <span className="hm-card__text">
            {t('{length} pacotes de peças, tabuleiros e efeitos. O mais novo: {name}.', { length: BUNDLES.length, name: newest.name })}
          </span>
          <span className="hm-shelf" aria-hidden="true">
            {(['k', 'q', 'b', 'n', 'r', 'p'] as const).map((tt, i) => (
              <Piece key={tt} type={tt} color={i % 2 ? 'b' : 'w'} set={newestPieces} />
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
            {t('Online')}{' '}<Badge tone="demo">{t('Novo')}</Badge>
          </span>
          <span className="hm-card__text">{t('Mande um link para um amigo ou entre na fila rápida. Cada um joga com as próprias skins.')}</span>
        </button>

        <button type="button" className="hm-card hm-card--train" onClick={() => navigate('/treino')}>
          <span className="hm-ring" style={{ '--p': progress } as React.CSSProperties} aria-hidden="true">
            <span>
              {solved}/{PUZZLES.length}
            </span>
          </span>
          <span className="hm-card__title">{t('Treinar')}</span>
          <span className="hm-card__text">{t('Problemas de mate, garfo e promoção, com dica e solução.')}</span>
        </button>

        <button type="button" className="hm-card hm-card--fx" onClick={() => navigate('/animacoes')}>
          <span className="hm-card__art hm-fx" aria-hidden="true">
            <Piece type="b" color="w" set="pieces.neon" />
          </span>
          <span className="hm-card__title">{t('Animações e sons')}</span>
          <span className="hm-card__text">{t('Veja cada efeito num tabuleiro de demonstração.')}</span>
        </button>

        <div className="hm-card hm-card--soon" aria-disabled="true">
          <span className="hm-card__art" aria-hidden="true">
            <Piece type="q" color="w" set="pieces.traco" />
          </span>
          <span className="hm-card__title">
            {t('Torneios')}{' '}<Badge tone="soon">{t('Em breve')}</Badge>
          </span>
          <span className="hm-card__text">{t('Títulos, troféus e Louros de temporada, sem apostas.')}</span>
        </div>
      </section>


      <section className="panel-block">
        <div className="panel-head">
          <h2>{t('Desafios de hoje')}</h2>
          {walletStatus === 'ready' && wallet && <Amount n={wallet.balance} />}
        </div>
        {walletStatus === 'ready' && wallet ? (
          <ul className="challenges">
            {wallet.challenges.map((c) => {
              const complete = c.progress >= c.goal;
              return (
                <li key={c.id} className={c.claimed ? 'claimed' : complete ? 'complete' : ''}>
                  <div>
                    <strong>{t(c.title)}</strong>
                    <span className="muted small">{t(c.description)}</span>
                    <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={c.goal} aria-valuenow={c.progress}>
                      <span style={{ width: `${(c.progress / c.goal) * 100}%` }} />
                    </div>
                  </div>
                  <div className="ch-side">
                    <Amount n={c.reward} />
                    {c.claimed ? (
                      <Badge tone="ok">{t('Resgatado')}</Badge>
                    ) : (
                      <button type="button" className="btn small primary" disabled={!complete || claiming === c.id} onClick={() => claim(c.id)}>
                        {complete ? t('Resgatar') : `${c.progress}/${c.goal}`}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : walletStatus === 'loading' ? (
          <p className="muted">{t('Carregando desafios…')}</p>
        ) : (
          <div className="notice warn">
            {ECONOMY_DISABLED ? (
              <span>{t('Desafios diários e moedas ficam desativados nesta versão de demonstração. Partidas e treino funcionam normalmente.')}</span>
            ) : (
              <>
                <strong>{t('Servidor da economia indisponível.')}</strong>{' '}{t('Desafios e recompensas ficam pausados até a conexão voltar. Você continua podendo jogar e treinar normalmente.')}
                <button type="button" className="btn small" onClick={() => store.refreshWallet()}>
                  {t('Tentar de novo')}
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
