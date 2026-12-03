import { useEffect, useRef, type ReactNode } from 'react';
import type { Color, Move, PieceSymbol } from 'chess.js';
import { formatSan } from '../../chess/core';
import { Piece } from '../pieces/Piece';
import { CURRENCY } from '../../shared/currency';
import { useStore } from '../../state/store';
import { navigate } from '../router';
import { Portrait, PORTRAITS } from '../portraits/Portrait';
import { RobotFace } from './RobotAvatar';
import type { Trainer } from '../../shared/trainers';

import { t } from '../../i18n';
/** Fala de um treinador, com o retrato dele. */
export function CoachBubble({ trainer, text, children, tone = 'info' }: { trainer: Trainer; text: string; children?: ReactNode; tone?: 'info' | 'good' | 'bad' }) {
  return (
    <div className={`coach-bubble tone-${tone}`}>
      <Avatar avatarId={trainer.avatarItemId} frameId="frame.simples" size={44} />
      <div className="coach-text">
        <span className="coach-name">
          {trainer.name} <span className="muted small">· {trainer.title}</span>
        </span>
        <p>{text}</p>
        {children}
      </div>
    </div>
  );
}

export function Modal({
  title,
  children,
  onClose,
  actions,
  labelledBy,
  wide,
}: {
  title: string;
  children: ReactNode;
  onClose?: () => void;
  actions?: ReactNode;
  labelledBy?: string;
  /** Janela larga (ex.: prévia de pacote). */
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('button, [href], input')?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [onClose]);
  const id = labelledBy ?? 'modal-title';
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={id} ref={ref} onClick={(e) => e.stopPropagation()}>
        <h2 id={id}>{title}</h2>
        <div className="modal-body">{children}</div>
        {actions && <div className="modal-actions">{actions}</div>}
      </div>
    </div>
  );
}

export function formatClock(ms: number): string {
  const total = Math.max(0, ms);
  if (total < 10_000) return (total / 1000).toFixed(1).replace('.', ',');
  const s = Math.ceil(total / 1000);
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

export function ClockFace({ ms, active, low }: { ms: number; active: boolean; low: boolean }) {
  return (
    <div className={`clock ${active ? 'active' : ''} ${low ? 'low' : ''}`} role="timer" aria-label={t('Tempo restante {formatClock}', { formatClock: formatClock(ms) })}>
      {formatClock(ms)}
    </div>
  );
}

/** Selo pequeno de classificação no histórico (opcional, por índice do lance). */
export interface MoveMark {
  glyph: string;
  color: string;
  name: string;
}

export function MoveList({ moves, notation, marks }: { moves: Move[]; notation: 'pt' | 'intl'; marks?: (MoveMark | null)[] }) {
  const endRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = endRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [moves.length]);
  if (moves.length === 0) return <p className="muted small empty-moves">{t('Os lances aparecerão aqui.')}</p>;
  const rows: [Move, Move | undefined][] = [];
  for (let i = 0; i < moves.length; i += 2) rows.push([moves[i], moves[i + 1]]);
  return (
    <ol className="move-list" ref={endRef} aria-label={t('Histórico de lances')}>
      {rows.map(([w, b], i) => (
        <li key={i}>
          <span className="num">{i + 1}.</span>
          <span className={`san ${!b && i === rows.length - 1 ? 'latest' : ''}`}>
            {formatSan(w.san, notation)}
            <Mark m={marks?.[i * 2]} />
          </span>
          <span className={`san ${b && i === rows.length - 1 ? 'latest' : ''}`}>
            {b ? formatSan(b.san, notation) : ''}
            {b && <Mark m={marks?.[i * 2 + 1]} />}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Mark({ m }: { m?: MoveMark | null }) {
  if (!m) return null;
  return (
    <span className="san-mark" style={{ color: m.color }} title={m.name} aria-label={m.name}>
      {m.glyph}
    </span>
  );
}

const PROMO_LABEL: Record<string, string> = { q: 'Dama', r: 'Torre', b: 'Bispo', n: 'Cavalo' };

export function PromotionDialog({ color, pieceSet, onPick, onCancel }: { color: Color; pieceSet: string; onPick(p: PieceSymbol): void; onCancel(): void }) {
  return (
    <Modal title={t('Promover peão para…')} onClose={onCancel}>
      <div className="promo-grid">
        {(['q', 'r', 'b', 'n'] as PieceSymbol[]).map((p) => (
          <button key={p} type="button" className="promo-btn" onClick={() => onPick(p)} aria-label={t(PROMO_LABEL[p])}>
            <Piece type={p} color={color} set={pieceSet} />
            <span>{t(PROMO_LABEL[p])}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}

const AVATARS: Record<string, { piece: PieceSymbol; bg: string; color: Color; set?: string }> = {
  'avatar.torre': { piece: 'r', bg: '#4b4fa8', color: 'w' },
  'avatar.cavalo': { piece: 'n', bg: '#d98a2b', color: 'w' },
  'avatar.dama': { piece: 'q', bg: '#e0685a', color: 'w' },
  'avatar.bispo': { piece: 'b', bg: '#3c9c7e', color: 'w' },
  'avatar.vulcao': { piece: 'k', bg: 'radial-gradient(circle at 50% 85%, #ffd36b, #ff5a14 35%, #5a1a0c 75%)', color: 'b', set: 'pieces.obsidiana' },
  'avatar.rei': { piece: 'k', bg: 'radial-gradient(circle at 50% 30%, #c2313b, #6e1620 80%)', color: 'w', set: 'pieces.corte' },
  'avatar.gelo': { piece: 'k', bg: 'radial-gradient(circle at 50% 25%, #dff3ff, #5d8fbf 55%, #16304f 90%)', color: 'w', set: 'pieces.gelo' },
  'avatar.polvo': { piece: 'k', bg: 'radial-gradient(circle at 50% 20%, #7fd6f0, #2f86ad 50%, #12395a 90%)', color: 'w', set: 'pieces.mar' },
  'avatar.floresta': { piece: 'k', bg: 'radial-gradient(circle at 50% 20%, #d9f2a0, #5f9e3a 50%, #1f3a1c 90%)', color: 'w', set: 'pieces.musgo' },
  'avatar.farao': { piece: 'k', bg: 'radial-gradient(circle at 50% 85%, #ffe9a8, #e3b85f 40%, #1f3a8f 90%)', color: 'w', set: 'pieces.farao' },
  'avatar.sakura': { piece: 'q', bg: 'radial-gradient(circle at 50% 30%, #fff4e8, #f7b8c8 50%, #8a3a52 95%)', color: 'b', set: 'pieces.porcelana' },
  'avatar.cavaleiro': { piece: 'k', bg: 'conic-gradient(#b8322e 0 25%, #e9c46a 0 50%, #b8322e 0 75%, #e9c46a 0)', color: 'b', set: 'pieces.armadura' },
  'avatar.vampiro': { piece: 'k', bg: 'radial-gradient(circle at 70% 25%, #f3f0d8 8%, #4b3b63 30%, #140c1f 90%)', color: 'b', set: 'pieces.assombrado' },
};

export function Avatar({ avatarId, frameId, size = 48, pieceSet = 'pieces.facetado' }: { avatarId: string; frameId: string; size?: number; pieceSet?: string }) {
  if (avatarId.startsWith('avatar.bot-')) {
    return (
      <span className={`avatar robot-avatar frame-${frameId.replace('frame.', '')}`} style={{ width: size, height: size }} aria-hidden="true">
        <RobotFace level={Number(avatarId.slice('avatar.bot-'.length))} />
      </span>
    );
  }
  if (PORTRAITS[avatarId]) {
    return (
      <span className={`avatar portrait frame-${frameId.replace('frame.', '')}`} style={{ width: size, height: size }} aria-hidden="true">
        <Portrait id={avatarId} />
      </span>
    );
  }
  const a = AVATARS[avatarId] ?? AVATARS['avatar.torre'];
  return (
    <span className={`avatar frame-${frameId.replace('frame.', '')}`} style={{ width: size, height: size, background: a.bg }} aria-hidden="true">
      <Piece type={a.piece} color={a.color} set={a.set ?? pieceSet} />
    </span>
  );
}

export function QuartzoIcon() {
  return (
    <svg viewBox="0 0 20 20" className="qz-icon" aria-hidden="true">
      <path d="M10 1.5 L17 7 L10 18.5 L3 7 Z" fill="#8fd3ff" stroke="#2e6c94" strokeWidth="1.2" />
      <path d="M3 7 H17 M10 1.5 L7.2 7 L10 18.5 L12.8 7 Z" fill="none" stroke="#2e6c94" strokeWidth="0.9" />
    </svg>
  );
}

export function Amount({ n, signed }: { n: number; signed?: boolean }) {
  return (
    <span className="amount">
      <QuartzoIcon />
      {signed && n > 0 ? '+' : ''}
      {n.toLocaleString('pt-BR')}
      <span className="sr-only"> {CURRENCY.plural}</span>
    </span>
  );
}

export function WalletChip() {
  const { wallet, walletStatus } = useStore();
  return (
    <button type="button" className={`wallet-chip status-${walletStatus}`} onClick={() => navigate('/loja')} title={t('Seu saldo de Quartzo (registrado no servidor)')}>
      {walletStatus === 'ready' && wallet ? (
        <Amount n={wallet.balance} />
      ) : walletStatus === 'loading' ? (
        <span className="muted">…</span>
      ) : (
        <span className="muted small">{t('Saldo indisponível')}</span>
      )}
    </button>
  );
}

export function Toggle({ label, checked, onChange, hint, disabled }: { label: string; checked: boolean; onChange(v: boolean): void; hint?: string; disabled?: boolean }) {
  return (
    <label className={`toggle ${disabled ? 'disabled' : ''}`}>
      <span className="toggle-text">
        <span>{label}</span>
        {hint && <small className="muted">{hint}</small>}
      </span>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-ui" aria-hidden="true" />
    </label>
  );
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'soon' | 'demo' | 'ok' | 'warn' }) {
  return <span className={`badge tone-${tone}`}>{children}</span>;
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-art" aria-hidden="true">
        <Piece type="n" color="w" set="pieces.traco" />
      </div>
      <h3>{title}</h3>
      {children && <p className="muted">{children}</p>}
      {action}
    </div>
  );
}

export function Spinner({ label = t('Carregando…') }: { label?: string }) {
  return (
    <div className="spinner-wrap" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
