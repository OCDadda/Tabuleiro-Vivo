import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { Chess, type Color, type Move, type Square } from 'chess.js';
import { Piece } from '../pieces/Piece';
import { COLOR_NAME_PT, FILES, PIECE_NAME_PT } from '../../chess/core';
import type { PieceIdMap } from '../../chess/pieceIds';
import { premoveDests } from '../../chess/premove';

import { t } from '../../i18n';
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

export interface Premove {
  from: Square;
  to: Square;
}

/** Cores das setas: verde (Shift vermelha, Alt azul, Ctrl amarela). */
const ARROW_COLORS = { green: '#3fbf7f', red: '#ef4f5f', blue: '#4f9cef', yellow: '#f2b23c' } as const;
type AnnColor = keyof typeof ARROW_COLORS;

interface Arrow {
  from: Square;
  to: Square;
  color: AnnColor;
}
interface Mark {
  sq: Square;
  color: AnnColor;
}

export type StuckReason = 'pinned' | 'check' | 'blocked';

/** Por que a peça da vez em `sq` não tem nenhum lance legal. */
export function stuckReason(fen: string, sq: Square): StuckReason {
  const c = new Chess(fen);
  if (c.inCheck()) return 'check';
  // Sem a peça, o rei ficaria em xeque? Então ela está cravada.
  c.remove(sq);
  return c.inCheck() ? 'pinned' : 'blocked';
}

export const STUCK_TEXT: Record<StuckReason, string> = {
  pinned: 'Peça cravada: se ela sair, seu rei fica em xeque.',
  check: 'Seu rei está em xeque: essa peça não consegue defender.',
  blocked: 'Essa peça não tem lances agora.',
};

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
  /** Cor que pode armar um pré-lance enquanto o adversário pensa. */
  premoveColor?: Color | null;
  premove?: Premove | null;
  onPremove?(pm: Premove | null): void;
  pieceSet: string;
  boardTheme: string;
  /** Conjunto de peças por cor (online: cada um com as suas skins). */
  pieceSets?: Partial<Record<Color, string>>;
  /** Tema de cada metade do tabuleiro: 'w' = fileiras 1–4, 'b' = 5–8. */
  boardHalves?: Record<Color, string>;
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
  /** Clicou numa peça sua que não tem lance agora (cravada, rei em xeque ou bloqueada). */
  onStuck?(sq: Square, reason: StuckReason): void;
  /** Selo de classificação na casa de destino do último lance. */
  badge?: { square: Square; glyph: string; color: string; label: string } | null;
  label?: string;
}

function colorFromEvent(e: { shiftKey: boolean; altKey: boolean; ctrlKey: boolean; metaKey: boolean }): AnnColor {
  if (e.shiftKey) return 'red';
  if (e.altKey) return 'blue';
  if (e.ctrlKey || e.metaKey) return 'yellow';
  return 'green';
}

/** Desenho de uma seta (reta, ou em "L" para saltos de cavalo). */
function ArrowShape({ a, o }: { a: Arrow; o: Color }) {
  const p1 = squarePos(a.from, o);
  const p2 = squarePos(a.to, o);
  const x1 = p1.x + 0.5;
  const y1 = p1.y + 0.5;
  const x2 = p2.x + 0.5;
  const y2 = p2.y + 0.5;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const knight = (Math.abs(dx) === 1 && Math.abs(dy) === 2) || (Math.abs(dx) === 2 && Math.abs(dy) === 1);
  // No "L", anda primeiro na direção maior.
  const corner = knight ? (Math.abs(dy) > Math.abs(dx) ? { x: x1, y: y2 } : { x: x2, y: y1 }) : null;
  const sx = corner ? corner.x : x1;
  const sy = corner ? corner.y : y1;
  const len = Math.hypot(x2 - sx, y2 - sy) || 1;
  const ux = (x2 - sx) / len;
  const uy = (y2 - sy) / len;
  const head = 0.42;
  const ex = x2 - ux * head;
  const ey = y2 - uy * head;
  const w = 0.26;
  const tip = `${x2 - ux * 0.08},${y2 - uy * 0.08}`;
  const left = `${ex - uy * w},${ey + ux * w}`;
  const right = `${ex + uy * w},${ey - ux * w}`;
  // A seta começa um pouco fora do centro da casa de origem, para não cobrir a peça.
  const startOff = 0.22;
  const d = corner
    ? `M${x1 + Math.sign(corner.x - x1) * startOff} ${y1 + Math.sign(corner.y - y1) * startOff} L${corner.x} ${corner.y} L${ex} ${ey}`
    : `M${x1 + ux * startOff} ${y1 + uy * startOff} L${ex} ${ey}`;
  const color = ARROW_COLORS[a.color];
  return (
    <g className="ann-arrow" opacity={0.82}>
      <path d={d} fill="none" stroke={color} strokeWidth="0.16" strokeLinecap="round" strokeLinejoin="round" />
      <polygon points={`${tip} ${left} ${right}`} fill={color} />
    </g>
  );
}

export function Board(props: BoardProps) {
  const { fen, orientation, movable, legalMoves, onMove, showLegal, showCoords } = props;
  const boardRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<Square | null>(null);
  const drag = useRef<{ from: Square; id: string; x0: number; y0: number; active: boolean; pointerId: number } | null>(null);
  const [dragging, setDragging] = useState<Square | null>(null);
  const [arrows, setArrows] = useState<Arrow[]>([]);
  const rightDrag = useRef<{ from: Square; color: AnnColor; pointerId: number } | null>(null);
  // Clique direito numa peça: ela fica vermelha; o segundo clique direito faz o lance (ou pré-lance).
  // Peça sem lances que acabou de ser clicada (treme rapidinho).
  const [stuck, setStuck] = useState<{ sq: Square; n: number } | null>(null);
  useEffect(() => {
    if (!stuck) return;
    const tt = setTimeout(() => setStuck(null), 450);
    return () => clearTimeout(tt);
  }, [stuck]);
  const [pending, setPendingState] = useState<Mark | null>(null);
  const pendingRef = useRef<Mark | null>(null);
  const setPending = (m: Mark | null) => {
    pendingRef.current = m;
    setPendingState(m);
  };

  const pieces = useMemo(() => {
    const chess = new Chess(fen);
    return chess.board().flat().filter(Boolean) as { square: Square; type: Move['piece']; color: Color }[];
  }, [fen]);
  const pieceAt = useMemo(() => {
    const m = new Map<Square, (typeof pieces)[number]>();
    pieces.forEach((p) => m.set(p.square, p));
    return m;
  }, [pieces]);

  // Modo pré-lance: não é a vez de ninguém pela interface, mas uma cor pode armar o próximo lance.
  const premoveMode = movable === null && !!props.premoveColor && !!props.onPremove;
  const preDests = useMemo(() => (premoveMode ? premoveDests(fen, props.premoveColor!) : new Map<Square, Square[]>()), [premoveMode, fen, props.premoveColor]);

  // Seleção é descartada quando a posição ou o modo mudam.
  const lastKey = useRef(`${fen}|${premoveMode}`);
  if (lastKey.current !== `${fen}|${premoveMode}`) {
    lastKey.current = `${fen}|${premoveMode}`;
    if (selected) setSelected(null);
  }

  /** Destinos da peça selecionada (lances legais ou, no modo pré-lance, destinos possíveis). */
  const targets = useMemo(() => {
    const m = new Map<Square, { capture: boolean }>();
    if (!selected) return m;
    if (premoveMode) {
      for (const to of preDests.get(selected) ?? []) m.set(to, { capture: !!pieceAt.get(to) });
    } else {
      legalMoves.filter((mv) => mv.from === selected).forEach((mv) => m.set(mv.to, { capture: !!mv.captured }));
    }
    return m;
  }, [selected, legalMoves, premoveMode, preDests, pieceAt]);

  function canPick(sq: Square) {
    const p = pieceAt.get(sq);
    if (!p) return false;
    if (premoveMode) return p.color === props.premoveColor && (preDests.get(sq)?.length ?? 0) > 0;
    return movable !== null && p.color === movable && legalMoves.some((m) => m.from === sq);
  }

  /**
   * Lance otimista: a peça começa a deslizar já no clique (a transição de
   * transform roda no compositor) e só depois, no quadro seguinte, o jogo
   * processa o lance e redesenha o resto da tela. Sem isso, o redesenho
   * (lista de lances, análise, relógios) atrasava o começo da animação e,
   * em aparelhos mais fracos, ela quase sumia.
   */
  const slide = useRef<{ el: HTMLElement; x: string; y: string; fen: string } | null>(null);
  useEffect(() => {
    if (slide.current && slide.current.fen !== fen) {
      slide.current.el.style.zIndex = '';
      slide.current = null;
    }
  }, [fen]);

  function startSlide(from: Square, to: Square, snap: boolean) {
    const id = props.ids?.[from];
    const el = id ? pieceEl(id) : null;
    // Sem id estável o elemento é recriado no destino; promoção pode ser cancelada.
    if (!el || props.moveStyle === 'move.teleporte' || legalMoves.some((m) => m.from === from && m.to === to && m.promotion)) return false;
    const { x, y } = squarePos(to, orientation);
    const prev = { el, x: el.style.getPropertyValue('--x'), y: el.style.getPropertyValue('--y'), fen };
    if (snap) el.style.transition = 'none';
    el.style.zIndex = '5';
    el.style.setProperty('--x', String(x));
    el.style.setProperty('--y', String(y));
    if (snap) {
      el.style.transform = '';
      void el.offsetWidth;
      el.style.transition = '';
    }
    slide.current = prev;
    return true;
  }

  function commit(from: Square, to: Square, snap = false) {
    if (premoveMode) {
      props.onPremove!({ from, to });
      return;
    }
    if (!startSlide(from, to, snap)) {
      onMove(from, to);
      return;
    }
    const s = slide.current;
    requestAnimationFrame(() =>
      setTimeout(() => {
        onMove(from, to);
        // Lance recusado (posição não mudou): a peça volta para a origem.
        setTimeout(() => {
          if (s && slide.current === s) {
            s.el.style.setProperty('--x', s.x);
            s.el.style.setProperty('--y', s.y);
            s.el.style.zIndex = '';
            slide.current = null;
          }
        }, 300);
      }, 0),
    );
  }

  function activate(sq: Square): 'moved' | 'picked' | 'none' {
    if (selected && targets.has(sq)) {
      commit(selected, sq);
      setSelected(null);
      return 'moved';
    }
    if (canPick(sq)) {
      setSelected(sq === selected ? null : sq);
      return 'picked';
    }
    setSelected(null);
    const own = pieceAt.get(sq);
    if (own && !premoveMode && movable !== null && own.color === movable) {
      setStuck({ sq, n: Date.now() });
      props.onStuck?.(sq, stuckReason(fen, sq));
    }
    // Clicar fora cancela um pré-lance armado.
    if (props.premove) props.onPremove?.(null);
    return 'none';
  }

  // Prender o ponteiro pode falhar (ex.: ponteiro que já sumiu); isso não deve impedir a jogada.
  function capture(id: number) {
    try {
      boardRef.current?.setPointerCapture(id);
    } catch {
      /* ignora */
    }
  }
  function release(id: number) {
    try {
      boardRef.current?.releasePointerCapture(id);
    } catch {
      /* ignora */
    }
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
    const sq = eventSquare(e);
    if (!sq) return;
    // Botão direito: segurar e arrastar = seta; clicar = lance/pré-lance (ver finishRight).
    if (e.button === 2) {
      e.preventDefault();
      setSelected(null);
      rightDrag.current = { from: sq, color: colorFromEvent(e), pointerId: e.pointerId };
      startRightTracking();
      return;
    }
    if (e.button !== 0) return;
    // Clique normal limpa as anotações.
    if (arrows.length || pendingRef.current) {
      setArrows([]);
      setPending(null);
    }
    const res = activate(sq);
    if (res === 'picked') {
      const id = props.ids?.[sq] ?? `${pieceAt.get(sq)!.color}${pieceAt.get(sq)!.type}-${sq}`;
      drag.current = { from: sq, id, x0: e.clientX, y0: e.clientY, active: false, pointerId: e.pointerId };
      capture(e.pointerId);
    }
  }

  function onPointerMove(e: PointerEvent) {
    if (rightDrag.current) return;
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

  /**
   * Acompanha o arraste com o botão direito pela janela inteira: a seta aparece
   * enquanto o botão está pressionado e é gravada ao soltar. Ouvir a janela (e
   * também o "mousemove") funciona mesmo quando o navegador não entrega os
   * eventos ao tabuleiro durante o clique direito.
   */
  const stopRight = useRef<(() => void) | null>(null);
  function startRightTracking() {
    stopRight.current?.();
    // Só o soltar importa: a seta aparece depois, nunca acompanha o mouse.
    const onUp = (ev: MouseEvent) => {
      if (ev.button !== 2) return;
      finishRight(ev);
    };
    window.addEventListener('pointerup', onUp);
    window.addEventListener('mouseup', onUp);
    stopRight.current = () => {
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('mouseup', onUp);
      stopRight.current = null;
    };
  }
  useEffect(() => () => stopRight.current?.(), []);

  function toggleArrow(from: Square, to: Square, color: AnnColor) {
    setArrows((as) => {
      const same = as.find((a) => a.from === from && a.to === to);
      if (same && same.color === color) return as.filter((a) => a !== same);
      return [...as.filter((a) => !(a.from === from && a.to === to)), { from, to, color }];
    });
  }

  /** O lance from→to é possível agora (vez do jogador) ou como pré-lance? */
  function rightMoveKind(from: Square, to: Square): 'move' | 'premove' | null {
    if (movable !== null && legalMoves.some((m) => m.from === from && m.to === to)) return 'move';
    if (premoveMode && (preDests.get(from) ?? []).includes(to)) return 'premove';
    return null;
  }

  /**
   * Botão direito:
   * - segurar e arrastar até outra casa: seta (aparece ao soltar; só para visualizar);
   * - clicar numa peça sua: ela fica vermelha;
   * - clicar no destino: faz o lance se for a sua vez, ou arma o pré-lance se for a do adversário;
   * - clicar de novo na peça selecionada: desmarca.
   */
  function finishRight(e: { clientX: number; clientY: number }) {
    const r = rightDrag.current;
    stopRight.current?.();
    if (!r) return;
    rightDrag.current = null;
    const sq = eventSquare(e);
    if (!sq) return;
    if (sq !== r.from) {
      toggleArrow(r.from, sq, r.color);
      return;
    }
    const sel = pendingRef.current?.sq ?? null;
    if (sel && sel === sq) {
      setPending(null);
      return;
    }
    if (sel) {
      const kind = rightMoveKind(sel, sq);
      if (kind === 'move') {
        setPending(null);
        onMove(sel, sq);
        return;
      }
      if (kind === 'premove') {
        setPending(null);
        props.onPremove!({ from: sel, to: sq });
        return;
      }
    }
    if (canPick(sq)) {
      setPending({ sq, color: 'red' });
      return;
    }
    // Clique direito fora de uma peça sua: desfaz a seleção e cancela o pré-lance armado.
    setPending(null);
    if (props.premove) props.onPremove?.(null);
  }

  function endDrag(e: PointerEvent) {
    if (rightDrag.current) return; // tratado pelos ouvintes da janela
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    drag.current = null;
    release(e.pointerId);
    const el = pieceEl(d.id);
    if (d.active) {
      setDragging(null);
      const sq = eventSquare(e);
      if (sq && targets.has(sq)) {
        // A peça já está sob o dedo: assenta no destino sem voltar para a origem.
        commit(d.from, sq, true);
        if (el) el.style.transform = '';
        setSelected(null);
      } else {
        if (el) el.style.transform = '';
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
      if (props.premove) props.onPremove?.(null);
    }
  }

  const squares: Square[] = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) squares.push(posToSquare(x, y, orientation)!);
  const pm = props.premove;

  const halves = props.boardHalves && props.boardHalves.w !== props.boardHalves.b ? props.boardHalves : null;
  const theme = halves ? 'split' : props.boardTheme.replace('board.', '');

  return (
    <div
      className={`board theme-${theme} ${props.moveStyle ? props.moveStyle.replace('move.', 'move-') : ''} ${props.boardClass ?? ''} ${premoveMode ? 'premove-mode' : ''}`}
      ref={boardRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onContextMenu={(e) => e.preventDefault()}
      role="grid"
      aria-label={props.label ?? t('Tabuleiro de xadrez')}
    >
      {halves && (
        <div className="board-halves" aria-hidden="true">
          {([0, 4] as const).map((y0) => {
            // Metade de cima ou de baixo; de quem é depende da orientação.
            const owner: Color = (y0 === 0) === (orientation === 'w') ? 'b' : 'w';
            return (
              <div key={y0} className={`board board-half theme-${halves[owner].replace('board.', '')} ${y0 === 0 ? 'half-top' : 'half-bottom'}`}>
                <div className="board-squares">
                  {squares.slice(y0 * 8, y0 * 8 + 32).map((sq) => (
                    <span key={sq} className={`sq ${(sq.charCodeAt(0) - 97 + Number(sq[1])) % 2 === 1 ? 'dark' : 'light'}`} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div className={`board-squares ${halves ? 'split' : ''}`}>
        {squares.map((sq, i) => {
          const x = i % 8;
          const y = Math.floor(i / 8);
          const dark = (sq.charCodeAt(0) - 97 + Number(sq[1])) % 2 === 1;
          const p = pieceAt.get(sq);
          const tt = targets.get(sq);
          const cls = [
            'sq',
            dark ? 'dark' : 'light',
            props.lastMove && (props.lastMove.from === sq || props.lastMove.to === sq) ? 'last' : '',
            selected === sq ? (premoveMode ? 'sel premove-sel' : 'sel') : '',
            pm && (pm.from === sq || pm.to === sq) ? 'premove' : '',
            props.checkSquare === sq ? 'check' : '',
            showLegal && tt ? `${tt.capture ? 'target-capture' : 'target'}${premoveMode ? ' premove-target' : ''}` : '',
            props.squareClass?.[sq] ?? '',
          ].join(' ');
          const label = `${sq}${p ? `, ${PIECE_NAME_PT[p.type]} ${p.color === 'w' ? 'branco' : 'preto'}` : ''}${
            tt ? (premoveMode ? t(', pré-lance possível') : t(', lance possível')) : ''
          }${selected === sq ? ', selecionada' : ''}${pm && pm.from === sq ? t(', origem do pré-lance') : ''}${pm && pm.to === sq ? t(', destino do pré-lance') : ''}`;
          return (
            <button key={sq} type="button" className={cls} data-square={sq} aria-label={label} onKeyDown={(e) => onKeyDown(e, sq)} tabIndex={i === 0 ? 0 : -1}>
              {showCoords && x === 0 && <span className="coord rank">{sq[1]}</span>}
              {showCoords && y === 7 && <span className="coord file">{sq[0]}</span>}
            </button>
          );
        })}
      </div>
      {pending && (
        <svg className="ann-layer ann-marks" viewBox="0 0 8 8" preserveAspectRatio="none" aria-hidden="true">
          {pending && (
            <rect
              className="ann-pending"
              x={squarePos(pending.sq, orientation).x + 0.03}
              y={squarePos(pending.sq, orientation).y + 0.03}
              width="0.94"
              height="0.94"
              rx="0.08"
              fill={ARROW_COLORS[pending.color]}
              opacity="0.55"
            />
          )}
        </svg>
      )}
      <div className="board-pieces" aria-hidden="true">
        {pieces.map((p) => {
          const id = props.ids?.[p.square] ?? `${p.color}${p.type}-${p.square}`;
          const { x, y } = squarePos(p.square, orientation);
          return (
            <div
              key={id}
              data-piece-id={id}
              className={`piece ${id.includes('=') ? 'promoted' : ''} ${dragging === p.square ? 'dragging' : ''} ${selected === p.square && dragging !== p.square ? 'lifted' : ''} ${props.lastMove?.to === p.square ? 'just-moved' : ''} ${stuck?.sq === p.square ? 'stuck' : ''} ${props.pieceClass?.[p.square] ?? ''}`}
              style={{ '--x': x, '--y': y } as React.CSSProperties}
            >
              <Piece type={p.type} color={p.color} set={props.pieceSets?.[p.color] ?? props.pieceSet} />
            </div>
          );
        })}
      </div>
      {arrows.length > 0 && (
        <svg className="ann-layer ann-arrows" viewBox="0 0 8 8" preserveAspectRatio="none" aria-hidden="true">
          {arrows.map((a) => (
            <ArrowShape key={`${a.from}${a.to}`} a={a} o={orientation} />
          ))}
        </svg>
      )}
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
        {movable ? t('Vez das {v}', { v: COLOR_NAME_PT[movable] }) : pm ? t('Pré-lance armado: {from} para {to}', { from: pm.from, to: pm.to }) : ''}
      </span>
    </div>
  );
}
