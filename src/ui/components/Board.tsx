import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { Chess, type Color, type Move, type Square } from 'chess.js';
import { Piece } from '../pieces/Piece';
import { COLOR_NAME_PT, FILES, PIECE_NAME_PT } from '../../chess/core';
import type { PieceIdMap } from '../../chess/pieceIds';

/** Posição (em unidades de casa, 0–8) do canto superior esquerdo de uma casa. */
export function squarePos(sq: Square, orientation: Color): { x: number; y: number } {
  const f = sq.charCodeAt(0) - 97;
  const r = Number(sq[1]) - 1;
  return orientation === 'w' ? { x: f, y: 7 - r } : { x: 7 - f, y: r };
}

function posToSquare(x: number, y: number, orientation: Color): Square | null {
  if (x < 0 || x > 7 || y < 0 || y > 7) return null;
  const f = orientation === 'w' ? x : 7 - x;
  const r = orientation === 'w' ? 7 - y : y;
  return `${FILES[f]}${r + 1}` as Square;
}

export interface BoardProps {
  fen: string;
  ids?: PieceIdMap;
  orientation: Color;
  /** Quem pode mover pela interface agora (null = ninguém). */
  movable: Color | null;
  legalMoves: Move[];
  lastMove?: { from: Square; to: Square } | null;
  checkSquare?: Square | null;
  onMove(from: Square, to: Square): void;
  pieceSet: string;
  boardTheme: string;
  /** Efeito de movimento equipado (Salto e Teleporte mudam o deslocamento da peça). */
  moveStyle?: string;
  /** Classe extra no tabuleiro (ex.: tremor de um encerramento de mate). */
  boardClass?: string;
  showLegal: boolean;
  showCoords: boolean;
  /** Classes extras por casa (ex.: rei derrotado, peça que deu mate). */
  squareClass?: Partial<Record<Square, string>>;
  pieceClass?: Partial<Record<Square, string>>;
  overlay?: ReactNode;
  /** Selo de classificação na casa de destino do último lance. */
  badge?: { square: Square; glyph: string; color: string; label: string } | null;
  label?: string;
}

export function Board(props: BoardProps) {
  const { fen, orientation, movable, legalMoves, onMove, showLegal, showCoords } = props;
  const boardRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<Square | null>(null);
  const drag = useRef<{ from: Square; id: string; x0: number; y0: number; active: boolean; pointerId: number } | null>(null);
  const [dragging, setDragging] = useState<Square | null>(null);

  const pieces = useMemo(() => {
    const chess = new Chess(fen);
    return chess.board().flat().filter(Boolean) as { square: Square; type: Move['piece']; color: Color }[];
  }, [fen]);
  const pieceAt = useMemo(() => {
    const m = new Map<Square, (typeof pieces)[number]>();
    pieces.forEach((p) => m.set(p.square, p));
    return m;
  }, [pieces]);

  // Seleção é descartada quando a posição muda.
  const lastFen = useRef(fen);
  if (lastFen.current !== fen) {
    lastFen.current = fen;
    if (selected) setSelected(null);
  }

  const targets = useMemo(() => {
    if (!selected) return new Map<Square, Move>();
    const m = new Map<Square, Move>();
    legalMoves.filter((mv) => mv.from === selected).forEach((mv) => m.set(mv.to, mv));
    return m;
  }, [selected, legalMoves]);

  function canPick(sq: Square) {
    const p = pieceAt.get(sq);
    return !!p && movable !== null && p.color === movable && legalMoves.some((m) => m.from === sq);
  }

  function activate(sq: Square): 'moved' | 'picked' | 'none' {
    if (selected && targets.has(sq)) {
      onMove(selected, sq);
      setSelected(null);
      return 'moved';
    }
    if (canPick(sq)) {
      setSelected(sq === selected ? null : sq);
      return 'picked';
    }
    setSelected(null);
    return 'none';
  }

  function eventSquare(e: { clientX: number; clientY: number }): Square | null {
    const rect = boardRef.current!.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * 8);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * 8);
    return posToSquare(x, y, orientation);
  }

  function pieceEl(id: string) {
    return boardRef.current?.querySelector<HTMLElement>(`[data-piece-id="${CSS.escape(id)}"]`) ?? null;
  }

  function onPointerDown(e: PointerEvent) {
    if (e.button !== 0) return;
    const sq = eventSquare(e);
    if (!sq) return;
    const res = activate(sq);
    if (res === 'picked') {
      const id = props.ids?.[sq] ?? `${pieceAt.get(sq)!.color}${pieceAt.get(sq)!.type}-${sq}`;
      drag.current = { from: sq, id, x0: e.clientX, y0: e.clientY, active: false, pointerId: e.pointerId };
      boardRef.current?.setPointerCapture(e.pointerId);
    }
  }

  function onPointerMove(e: PointerEvent) {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    if (!d.active && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6) return;
    if (!d.active) {
      d.active = true;
      setDragging(d.from);
    }
    const el = pieceEl(d.id);
    const rect = boardRef.current!.getBoundingClientRect();
    if (el) {
      const size = rect.width / 8;
      el.style.transform = `translate(${e.clientX - rect.left - size / 2}px, ${e.clientY - rect.top - size / 2}px) scale(1.12)`;
    }
  }

  function endDrag(e: PointerEvent) {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    drag.current = null;
    boardRef.current?.releasePointerCapture?.(e.pointerId);
    const el = pieceEl(d.id);
    if (d.active) {
      setDragging(null);
      if (el) el.style.transform = '';
      const sq = eventSquare(e);
      const legal = sq && legalMoves.some((m) => m.from === d.from && m.to === sq);
      if (sq && legal) {
        onMove(d.from, sq);
        setSelected(null);
      } else {
        setSelected(d.from);
      }
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, sq: Square) {
    const { x, y } = squarePos(sq, orientation);
    const delta: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    if (delta[e.key]) {
      e.preventDefault();
      const next = posToSquare(x + delta[e.key][0], y + delta[e.key][1], orientation);
      if (next) boardRef.current?.querySelector<HTMLButtonElement>(`[data-square="${next}"]`)?.focus();
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      activate(sq);
    } else if (e.key === 'Escape') {
      setSelected(null);
    }
  }

  const squares: Square[] = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) squares.push(posToSquare(x, y, orientation)!);

  return (
    <div
      className={`board theme-${props.boardTheme.replace('board.', '')} ${props.moveStyle ? props.moveStyle.replace('move.', 'move-') : ''} ${props.boardClass ?? ''}`}
      ref={boardRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      role="grid"
      aria-label={props.label ?? 'Tabuleiro de xadrez'}
    >
      <div className="board-squares">
        {squares.map((sq, i) => {
          const x = i % 8;
          const y = Math.floor(i / 8);
          const dark = (sq.charCodeAt(0) - 97 + Number(sq[1])) % 2 === 1;
          const p = pieceAt.get(sq);
          const t = targets.get(sq);
          const cls = [
            'sq',
            dark ? 'dark' : 'light',
            props.lastMove && (props.lastMove.from === sq || props.lastMove.to === sq) ? 'last' : '',
            selected === sq ? 'sel' : '',
            props.checkSquare === sq ? 'check' : '',
            showLegal && t ? (t.captured ? 'target-capture' : 'target') : '',
            props.squareClass?.[sq] ?? '',
          ].join(' ');
          const label = `${sq}${p ? `, ${PIECE_NAME_PT[p.type]} ${p.color === 'w' ? 'branco' : 'preto'}` : ''}${
            t ? ', lance possível' : ''
          }${selected === sq ? ', selecionada' : ''}`;
          return (
            <button key={sq} type="button" className={cls} data-square={sq} aria-label={label} onKeyDown={(e) => onKeyDown(e, sq)} tabIndex={i === 0 ? 0 : -1}>
              {showCoords && x === 0 && <span className="coord rank">{sq[1]}</span>}
              {showCoords && y === 7 && <span className="coord file">{sq[0]}</span>}
            </button>
          );
        })}
      </div>
      <div className="board-pieces" aria-hidden="true">
        {pieces.map((p) => {
          const id = props.ids?.[p.square] ?? `${p.color}${p.type}-${p.square}`;
          const { x, y } = squarePos(p.square, orientation);
          return (
            <div
              key={id}
              data-piece-id={id}
              className={`piece ${id.includes('=') ? 'promoted' : ''} ${dragging === p.square ? 'dragging' : ''} ${props.lastMove?.to === p.square ? 'just-moved' : ''} ${props.pieceClass?.[p.square] ?? ''}`}
              style={{ '--x': x, '--y': y } as React.CSSProperties}
            >
              <Piece type={p.type} color={p.color} set={props.pieceSet} />
            </div>
          );
        })}
      </div>
      {props.badge && (
        <div
          key={`${props.badge.square}-${props.badge.glyph}`}
          className="square-badge"
          style={{ '--x': squarePos(props.badge.square, orientation).x, '--y': squarePos(props.badge.square, orientation).y, background: props.badge.color } as React.CSSProperties}
          title={props.badge.label}
          aria-label={props.badge.label}
        >
          {props.badge.glyph}
        </div>
      )}
      {props.overlay && <div className="board-overlay">{props.overlay}</div>}
      <span className="sr-only" aria-live="polite">
        {movable ? `Vez das ${COLOR_NAME_PT[movable]}` : ''}
      </span>
    </div>
  );
}
