/**
 * Efeitos de captura "especiais" (cosméticos). Todos usam um fantasma da
 * própria peça capturada, desenhado na camada de efeitos (unidades = casas).
 *
 * Regra de ouro dos SVG animados aqui: a posição fica num grupo externo
 * (atributo transform) e a animação CSS num grupo interno — se ficassem no
 * mesmo elemento, o transform do CSS apagaria a posição.
 */
import type { Color, PieceSymbol, Square } from 'chess.js';
import type { CSSProperties, ReactNode } from 'react';
import { renderPieceBody } from '../pieces/Piece';
import { squarePos } from './Board';
import { Eruption, Trapdoor } from './PackFx';
import { Clam, Freeze } from './PackFx2';
import { Catapult, PaperCrane, Quicksand, Soul, Vines } from './PackFx3';

import { t } from '../../i18n';
export const SPECIAL_CAPTURES: Record<string, number> = {
  'capture.estilhacos': 950,
  'capture.nocaute': 1050,
  'capture.raio': 1050,
  'capture.portal': 1050,
  'capture.pixels': 1250,
  'capture.erupcao': 1250,
  'capture.alcapao': 1150,
  'capture.congelar': 1200,
  'capture.concha': 1400,
  'capture.vinhas': 1300,
  'capture.areia': 1300,
  'capture.grou': 1300,
  'capture.alma': 1300,
  'capture.catapulta': 1300,
};

export interface CaptureFxData {
  id: number;
  square: Square;
  variant: string;
  piece?: PieceSymbol;
  color?: Color;
  from?: Square;
  set?: string;
}

const v = (vars: Record<string, string | number>) => vars as CSSProperties;

/** Peça fantasma ocupando a casa (espaço 0–100 dentro do grupo escalado). */
function Ghost({ fx, o, children }: { fx: CaptureFxData; o: Color; children: (body: ReactNode) => ReactNode }) {
  if (!fx.piece || !fx.color) return null;
  const { x, y } = squarePos(fx.square, o);
  const body = renderPieceBody(fx.piece, fx.color, fx.set ?? 'pieces.facetado');
  return <g transform={`translate(${x} ${y}) scale(0.01)`}>{children(body)}</g>;
}

/* --------------------------------------------------------- Estilhaços --- */
const SHARDS = ['0,0 55,0 40,45 0,35', '55,0 100,0 100,40 40,45', '0,35 40,45 30,100 0,100', '40,45 100,40 100,100 65,100', '30,100 40,45 65,100'];

function centroid(pts: string) {
  const p = pts.split(' ').map((s) => s.split(',').map(Number));
  return { x: p.reduce((a, q) => a + q[0], 0) / p.length, y: p.reduce((a, q) => a + q[1], 0) / p.length };
}

function Shatter({ fx, o }: { fx: CaptureFxData; o: Color }) {
  return (
    <Ghost fx={fx} o={o}>
      {(body) => (
        <>
          <defs>
            {SHARDS.map((pts, i) => (
              <clipPath key={i} id={`shard-${fx.id}-${i}`}>
                <polygon points={pts} />
              </clipPath>
            ))}
          </defs>
          {SHARDS.map((pts, i) => {
            const c = centroid(pts);
            const dx = (c.x - 50) * 2.4;
            const dy = (c.y - 55) * 2.4 + 45;
            return (
              <g key={i} className="cap-shard" style={v({ '--dx': `${dx}px`, '--dy': `${dy}px`, '--rot': `${i % 2 ? 160 : -140}deg` })}>
                <g clipPath={`url(#shard-${fx.id}-${i})`}>{body}</g>
              </g>
            );
          })}
          <g className="cap-cracks" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinejoin="round">
            <polyline points="55,0 40,45 30,100" />
            <polyline points="0,35 40,45 100,40" />
            <polyline points="40,45 65,100" />
          </g>
        </>
      )}
    </Ghost>
  );
}

/* ----------------------------------------------------------- Nocaute ---- */
function Knockout({ fx, o }: { fx: CaptureFxData; o: Color }) {
  const to = squarePos(fx.square, o);
  const from = fx.from ? squarePos(fx.from, o) : { x: to.x - 1, y: to.y };
  let dx = to.x - from.x;
  let dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len;
  dy /= len;
  return (
    <>
      <Ghost fx={fx} o={o}>
        {(body) => (
          <g className="cap-ko" style={v({ '--kx': `${dx * 430}px`, '--ky': `${dy * 430}px` })}>
            {body}
          </g>
        )}
      </Ghost>
      <g transform={`translate(${to.x + 0.5} ${to.y + 0.5})`}>
        <g className="cap-pow">
          <path
            d="M0 -0.5 L0.14 -0.18 L0.48 -0.27 L0.25 -0.02 L0.5 0.2 L0.16 0.16 L0.07 0.48 L-0.09 0.18 L-0.41 0.34 L-0.23 0.04 L-0.5 -0.14 L-0.16 -0.16 Z"
            fill="#ffd36b"
            stroke="#2b1a05"
            strokeWidth="0.04"
            strokeLinejoin="round"
          />
          <text y="0.1" textAnchor="middle" fontSize="0.27" fontWeight="800" fill="#2b1a05" fontFamily="Outfit, system-ui, sans-serif">
            {t('POW!')}
          </text>
        </g>
      </g>
    </>
  );
}

/* --------------------------------------------------------------- Raio --- */
function Lightning({ fx, o }: { fx: CaptureFxData; o: Color }) {
  const { x, y } = squarePos(fx.square, o);
  const bolt = '0.35,-3.4 -0.12,-2.45 0.3,-1.7 -0.18,-0.95 0.14,-0.45 0,0.05';
  return (
    <>
      <g transform={`translate(${x + 0.5} ${y + 0.5})`}>
        <circle className="cap-flash" r="0.75" fill="url(#cap-flash-grad)" />
        <g className="cap-bolt" fill="none" strokeLinejoin="round" strokeLinecap="round">
          <polyline points={bolt} stroke="#8fd3ff" strokeWidth="0.2" opacity="0.6" />
          <polyline points={bolt} stroke="#ffffff" strokeWidth="0.07" />
        </g>
      </g>
      <Ghost fx={fx} o={o}>
        {(body) => <g className="cap-zap">{body}</g>}
      </Ghost>
      <g transform={`translate(${x + 0.5} ${y + 0.55})`}>
        {[-0.18, 0.05, 0.22].map((cx, i) => (
          <g key={i} transform={`translate(${cx} 0)`}>
            <circle className="cap-ash" r={0.14 + i * 0.03} fill="rgba(120,124,140,.75)" style={v({ animationDelay: `${0.3 + i * 0.06}s` })} />
          </g>
        ))}
      </g>
    </>
  );
}

/* ------------------------------------------------------------- Portal --- */
function Portal({ fx, o }: { fx: CaptureFxData; o: Color }) {
  const { x, y } = squarePos(fx.square, o);
  return (
    <>
      <g transform={`translate(${x + 0.5} ${y + 0.55})`}>
        <g className="cap-portal">
          <circle r="0.4" fill="rgba(36,10,64,.85)" />
          <circle r="0.43" fill="none" stroke="#b38cff" strokeWidth="0.06" strokeDasharray="0.22 0.12" />
          <circle r="0.29" fill="none" stroke="#6ff3ff" strokeWidth="0.05" strokeDasharray="0.12 0.09" />
          <circle r="0.15" fill="none" stroke="#ff6bd6" strokeWidth="0.04" strokeDasharray="0.07 0.06" />
        </g>
      </g>
      <Ghost fx={fx} o={o}>
        {(body) => <g className="cap-suck">{body}</g>}
      </Ghost>
    </>
  );
}

/* ------------------------------------------------------ Desintegração --- */
function Disintegrate({ fx, o }: { fx: CaptureFxData; o: Color }) {
  const N = 5;
  const cells = Array.from({ length: N * N }, (_, i) => ({ col: i % N, row: Math.floor(i / N), i }));
  // Pseudoaleatório determinístico, para cada célula ter seu próprio caminho.
  const rnd = (n: number) => ((Math.sin(n * 12.9898 + fx.id * 78.233) * 43758.5453) % 1 + 1) % 1;
  return (
    <Ghost fx={fx} o={o}>
      {(body) => (
        <>
          <defs>
            {cells.map((c) => (
              <clipPath key={c.i} id={`dust-${fx.id}-${c.i}`}>
                <rect x={c.col * 20} y={c.row * 20} width="20.5" height="20.5" />
              </clipPath>
            ))}
          </defs>
          {cells.map((c) => (
            <g
              key={c.i}
              className="cap-dust"
              style={v({
                '--dx': `${50 + rnd(c.i) * 90}px`,
                '--dy': `${-(25 + rnd(c.i + 99) * 70)}px`,
                animationDelay: `${(c.col * 0.07 + c.row * 0.025 + rnd(c.i + 7) * 0.08).toFixed(3)}s`,
              })}
            >
              <g clipPath={`url(#dust-${fx.id}-${c.i})`}>{body}</g>
            </g>
          ))}
        </>
      )}
    </Ghost>
  );
}

const RENDERERS: Record<string, (p: { fx: CaptureFxData; o: Color }) => ReactNode> = {
  'capture.estilhacos': Shatter,
  'capture.nocaute': Knockout,
  'capture.raio': Lightning,
  'capture.portal': Portal,
  'capture.pixels': Disintegrate,
  'capture.erupcao': Eruption,
  'capture.alcapao': Trapdoor,
  'capture.congelar': Freeze,
  'capture.concha': Clam,
  'capture.vinhas': Vines,
  'capture.areia': Quicksand,
  'capture.grou': PaperCrane,
  'capture.alma': Soul,
  'capture.catapulta': Catapult,
};

export function SpecialCapture({ fx, o }: { fx: CaptureFxData; o: Color }) {
  const R = RENDERERS[fx.variant];
  return R ? <R fx={fx} o={o} /> : null;
}

/** Gradientes usados pelos efeitos (uma vez por camada). */
export function CaptureDefs() {
  return (
    <defs>
      <radialGradient id="cap-flash-grad">
        <stop offset="0" stopColor="rgba(255,255,255,.95)" />
        <stop offset="0.5" stopColor="rgba(143,211,255,.55)" />
        <stop offset="1" stopColor="rgba(143,211,255,0)" />
      </radialGradient>
    </defs>
  );
}
