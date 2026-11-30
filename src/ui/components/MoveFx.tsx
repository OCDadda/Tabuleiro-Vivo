/**
 * Efeitos de movimento cosméticos, desenhados na camada de efeitos
 * (unidades = casas). "Salto" e "Teleporte" também mudam o jeito como a
 * própria peça se move (ver classes move-* em Board e styles.css).
 *
 * Posição sempre no grupo externo; animação CSS no grupo interno.
 */
import type { Color, PieceSymbol, Square } from 'chess.js';
import type { CSSProperties } from 'react';
import { renderPieceBody } from '../pieces/Piece';
import { squarePos } from './Board';
import { Carpet, LavaTrail } from './PackFx';
import { BubbleTrail, SkateTrail } from './PackFx2';
import { BatTrail, InkStroke, LeafTrail, SandTrail, SprinkleTrail } from './PackFx3';

export const MOVE_FX_MS: Record<string, number> = {
  'move.cometa': 650,
  'move.eco': 650,
  'move.salto': 550,
  'move.fogo': 950,
  'move.ondas': 950,
  'move.teleporte': 750,
  'move.lava': 1150,
  'move.tapete': 1100,
  'move.patins': 1000,
  'move.bolhas': 1200,
  'move.folhas': 1100,
  'move.areia': 1000,
  'move.pincel': 1000,
  'move.granulado': 1000,
  'move.morcegos': 1100,
};

/** Efeitos que mudam o deslocamento da peça no tabuleiro. */
export const PIECE_MOTION_STYLES = new Set(['move.salto', 'move.teleporte']);

export interface MoveFxData {
  id: number;
  variant: string;
  from: Square;
  to: Square;
  piece?: PieceSymbol;
  color?: Color;
  set?: string;
}

const v = (vars: Record<string, string | number>) => vars as CSSProperties;

function centers(fx: MoveFxData, o: Color) {
  const a = squarePos(fx.from, o);
  const b = squarePos(fx.to, o);
  const ax = a.x + 0.5;
  const ay = a.y + 0.5;
  const bx = b.x + 0.5;
  const by = b.y + 0.5;
  return { ax, ay, bx, by, dx: bx - ax, dy: by - ay, len: Math.hypot(bx - ax, by - ay) };
}

const STAR = 'M0 -0.12 L0.03 -0.03 L0.12 0 L0.03 0.03 L0 0.12 L-0.03 0.03 L-0.12 0 L-0.03 -0.03 Z';

function Comet({ fx, o }: { fx: MoveFxData; o: Color }) {
  const c = centers(fx, o);
  return (
    <g>
      <defs>
        <linearGradient id={`comet-${fx.id}`} gradientUnits="userSpaceOnUse" x1={c.ax} y1={c.ay} x2={c.bx} y2={c.by}>
          <stop offset="0" stopColor="rgba(143,211,255,0)" />
          <stop offset="1" stopColor="rgba(255,236,170,.95)" />
        </linearGradient>
      </defs>
      <line
        className="mv-comet-tail"
        x1={c.ax}
        y1={c.ay}
        x2={c.bx}
        y2={c.by}
        stroke="rgba(242,140,50,.55)"
        strokeWidth="0.32"
        strokeLinecap="round"
        style={v({ '--len': c.len, strokeDasharray: c.len, strokeDashoffset: c.len })}
      />
      <line
        className="mv-comet-tail"
        x1={c.ax}
        y1={c.ay}
        x2={c.bx}
        y2={c.by}
        stroke={`url(#comet-${fx.id})`}
        strokeWidth="0.2"
        strokeLinecap="round"
        style={v({ '--len': c.len, strokeDasharray: c.len, strokeDashoffset: c.len })}
      />
      <g transform={`translate(${c.ax} ${c.ay})`}>
        <g className="mv-comet-head" style={v({ '--dx': `${c.dx}px`, '--dy': `${c.dy}px` })}>
          <circle r="0.22" fill="rgba(242,140,50,.4)" />
          <circle r="0.11" fill="#fff6dd" stroke="#f28c32" strokeWidth="0.03" />
        </g>
      </g>
      {[0.3, 0.55, 0.8].map((f, i) => (
        <g key={i} transform={`translate(${c.ax + c.dx * f + (i % 2 ? 0.14 : -0.14)} ${c.ay + c.dy * f + (i % 2 ? -0.1 : 0.12)})`}>
          <path className="mv-spark" d={STAR} fill="#ffe59a" style={v({ animationDelay: `${0.08 + f * 0.25}s` })} />
        </g>
      ))}
    </g>
  );
}

function Echo({ fx, o }: { fx: MoveFxData; o: Color }) {
  if (!fx.piece || !fx.color) return null;
  const a = squarePos(fx.from, o);
  const b = squarePos(fx.to, o);
  const body = renderPieceBody(fx.piece, fx.color, fx.set ?? 'pieces.facetado');
  return (
    <g>
      {[0, 0.33, 0.66].map((f, i) => (
        <g key={i} transform={`translate(${a.x + (b.x - a.x) * f} ${a.y + (b.y - a.y) * f}) scale(0.01)`}>
          <g className="mv-echo" style={v({ animationDelay: `${f * 0.14}s`, '--peak': 0.5 - i * 0.1 })}>
            {body}
          </g>
        </g>
      ))}
    </g>
  );
}

function Fire({ fx, o }: { fx: MoveFxData; o: Color }) {
  const c = centers(fx, o);
  const n = Math.max(4, Math.round(c.len * 4));
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const f = i / (n - 1);
        const jitter = ((i * 37) % 7) / 7 - 0.5;
        return (
          <g key={i} transform={`translate(${c.ax + c.dx * f + jitter * 0.12} ${c.ay + c.dy * f + 0.25})`}>
            <g className="mv-flame" style={v({ animationDelay: `${f * 0.16}s` })}>
              <path d="M0 -0.26 C0.1 -0.12 0.14 -0.02 0.1 0.06 C0.07 0.12 -0.07 0.12 -0.1 0.06 C-0.14 -0.02 -0.08 -0.1 0 -0.26 Z" fill="#ff8a3d" />
              <path d="M0 -0.13 C0.05 -0.06 0.07 0 0.05 0.04 C0.03 0.07 -0.03 0.07 -0.05 0.04 C-0.07 0 -0.04 -0.05 0 -0.13 Z" fill="#ffd36b" />
            </g>
          </g>
        );
      })}
    </g>
  );
}

function Ripples({ fx, o }: { fx: MoveFxData; o: Color }) {
  const c = centers(fx, o);
  return (
    <g fill="none" strokeWidth="0.045">
      <g transform={`translate(${c.ax} ${c.ay + 0.25})`}>
        <ellipse className="mv-ripple" rx="0.35" ry="0.14" stroke="rgba(60,150,220,.85)" />
      </g>
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${c.bx} ${c.by + 0.25})`}>
          <ellipse className="mv-ripple" rx="0.4" ry="0.16" stroke="rgba(70,165,235,.9)" style={v({ animationDelay: `${0.12 + i * 0.13}s` })} />
        </g>
      ))}
    </g>
  );
}

function Teleport({ fx, o }: { fx: MoveFxData; o: Color }) {
  const c = centers(fx, o);
  const ring = (x: number, y: number, cls: string) => (
    <g transform={`translate(${x} ${y})`}>
      <g className={cls}>
        <ellipse rx="0.42" ry="0.42" fill="rgba(179,140,255,.18)" stroke="#b38cff" strokeWidth="0.05" strokeDasharray="0.14 0.08" />
        <ellipse rx="0.27" ry="0.27" fill="none" stroke="#6ff3ff" strokeWidth="0.04" />
      </g>
    </g>
  );
  return (
    <g>
      {ring(c.ax, c.ay, 'mv-tp-out')}
      {ring(c.bx, c.by, 'mv-tp-in')}
      {[
        [-0.3, -0.25],
        [0.28, -0.3],
        [0.33, 0.2],
        [-0.25, 0.3],
      ].map(([x, y], i) => (
        <g key={i} transform={`translate(${c.bx + x} ${c.by + y})`}>
          <path className="mv-spark" d={STAR} fill="#d9c7ff" style={v({ animationDelay: `${0.15 + i * 0.05}s` })} />
        </g>
      ))}
    </g>
  );
}

function HopDust({ fx, o }: { fx: MoveFxData; o: Color }) {
  const c = centers(fx, o);
  return (
    <g transform={`translate(${c.bx} ${c.by + 0.38})`}>
      {[-1, 1].map((s) => (
        <g key={s} transform={`translate(${s * 0.22} 0)`}>
          <circle className="mv-dust" r="0.09" fill="rgba(230,220,200,.75)" style={v({ '--dx': `${s * 0.18}px` })} />
        </g>
      ))}
    </g>
  );
}

const RENDERERS: Record<string, (p: { fx: MoveFxData; o: Color }) => JSX.Element | null> = {
  'move.cometa': Comet,
  'move.eco': Echo,
  'move.fogo': Fire,
  'move.ondas': Ripples,
  'move.teleporte': Teleport,
  'move.salto': HopDust,
  'move.lava': LavaTrail,
  'move.tapete': Carpet,
  'move.patins': SkateTrail,
  'move.bolhas': BubbleTrail,
  'move.folhas': LeafTrail,
  'move.areia': SandTrail,
  'move.pincel': InkStroke,
  'move.granulado': SprinkleTrail,
  'move.morcegos': BatTrail,
};

export function MoveEffect({ fx, o }: { fx: MoveFxData; o: Color }) {
  const R = RENDERERS[fx.variant];
  return R ? <R fx={fx} o={o} /> : null;
}
