/**
 * Cartão do fim da partida: uma faixa na cor do resultado (vitória, derrota,
 * empate) com os dois jogadores e o placar, a fala do treinador, a recompensa
 * e as ações — revisar a partida (Stockfish), nova partida, revanche.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import type { Color } from 'chess.js';
import { Avatar } from './common';
import { RobotAvatar } from './RobotAvatar';
import { Piece } from '../pieces/Piece';
import { navigate } from '../router';

import { t } from '../../i18n';
interface Player {
  color: Color;
  name: string;
  avatar: { id: string; frame: string } | { robot: number } | null;
  winner: boolean;
}

interface Props {
  title: string;
  subtitle: string;
  tone: 'win' | 'loss' | 'draw';
  score: string[];
  players: Player[];
  children?: ReactNode;
  onClose(): void;
  onReview(): void;
  onNewGame(): void;
  onRematch?: () => void;
  rematchLabel?: string;
  /** Resumo da classificação dos seus lances, se a análise já terminou. */
  stats?: { brilliant: number; best: number; errors: number } | null;
}

function Seat({ p }: { p: Player }) {
  return (
    <div className={`rc-seat ${p.winner ? 'is-winner' : ''}`}>
      <span className="rc-seat__avatar">
        {p.avatar && 'robot' in p.avatar ? (
          <RobotAvatar level={p.avatar.robot} size={56} />
        ) : p.avatar ? (
          <Avatar avatarId={p.avatar.id} frameId={p.avatar.frame} size={56} />
        ) : (
          <Piece type="k" color={p.color} set="pieces.facetado" />
        )}
        {p.winner && (
          <span className="rc-crown" aria-hidden="true">
            <svg viewBox="0 0 24 16">
              <path d="M2 14 L4 4 L9 9 L12 2 L15 9 L20 4 L22 14 Z" />
            </svg>
          </span>
        )}
      </span>
      <span className="rc-seat__name">{p.name}</span>
      <span className="rc-seat__color">
        <span className={`color-dot ${p.color}`} aria-hidden="true" /> {p.color === 'w' ? t('Brancas') : t('Pretas')}
      </span>
    </div>
  );
}

export function ResultCard({ title, subtitle, tone, score, players, children, onClose, onReview, onNewGame, onRematch, rematchLabel, stats }: Props) {
  const primary = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    primary.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="modal-backdrop rc-backdrop" onClick={onClose}>
      <div className={`result-card tone-${tone}`} role="dialog" aria-modal="true" aria-labelledby="rc-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="rc-close" onClick={onClose} aria-label={t('Fechar e ver o tabuleiro')}>
          ×
        </button>
        <div className="rc-hero">
          <h2 id="rc-title">{title}</h2>
          <p className="rc-sub">{subtitle}</p>
          <div className="rc-versus">
            <Seat p={players[0]} />
            <div className="rc-score" aria-label={t('Placar {join}', { join: score.join(' a ') })}>
              <span>{score[0]}</span>
              <span className="rc-score__dash">–</span>
              <span>{score[1]}</span>
            </div>
            <Seat p={players[1]} />
          </div>
        </div>

        <div className="rc-body">
          {children}

          <button type="button" className="rc-review" onClick={onReview}>
            <span className="rc-review__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M4 19 V5 M4 19 H20" />
                <path d="M6 15 L10 10 L13 13 L19 6" />
              </svg>
            </span>
            <span className="rc-review__text">
              <strong>{t('Revisar partida')}</strong>
              {stats ? (
                <span className="rc-review__stats">
                  <span className="s-good">{stats.brilliant}{' '}{t('brilhantes ou ótimos')}</span>
                  <span>{stats.best}{' '}{t('melhores')}</span>
                  <span className="s-bad">{stats.errors}{' '}{t('erros')}</span>
                </span>
              ) : (
                <span className="muted small">{t('Veja cada lance com o Stockfish: brilhantes, erros e capivaradas.')}</span>
              )}
            </span>
            <span className="rc-review__go" aria-hidden="true">
              →
            </span>
          </button>

          <div className="rc-actions">
            <button ref={primary} type="button" className="btn primary big" onClick={onNewGame}>
              {t('Nova partida')}
            </button>
            {onRematch && (
              <button type="button" className="btn big" onClick={onRematch}>
                {rematchLabel}
              </button>
            )}
          </div>
          <div className="rc-links">
            <button type="button" className="link" onClick={onClose}>
              {t('Ver tabuleiro')}
            </button>
            <span aria-hidden="true">·</span>
            <button type="button" className="link" onClick={() => navigate('/perfil')}>
              {t('Histórico no perfil')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
