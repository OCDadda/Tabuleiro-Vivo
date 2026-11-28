/**
 * Peças originais desenhadas para este projeto (viewBox 100×100).
 * Cada conjunto reaproveita as silhuetas com um estilo de renderização
 * diferente. Para adicionar um conjunto: crie uma entrada em PIECE_STYLES
 * e um item 'pieces.*' no catálogo.
 */
import type { Color, PieceSymbol } from 'chess.js';
import { memo, type ReactNode } from 'react';
import { CUSTOM_SETS } from './extraSets';

type Shape = { d?: string; circle?: [number, number, number]; detail?: boolean };

const BASE: Shape = { d: 'M24 80 H76 Q80 80 80 84 V90 H20 V84 Q20 80 24 80 Z' };

export const SHAPES: Record<PieceSymbol, Shape[]> = {
  p: [
    { d: 'M38 80 L42 56 H58 L62 80 Z' },
    { d: 'M35 56 H65 Q65 48 58 48 H42 Q35 48 35 56 Z' },
    { circle: [50, 34, 13] },
    BASE,
  ],
  r: [
    { d: 'M34 80 L37 46 H63 L66 80 Z' },
    { d: 'M29 46 V22 H38 V30 H45.5 V22 H54.5 V30 H62 V22 H71 V46 Z' },
    { d: 'M38 58 H62', detail: true },
    BASE,
  ],
  n: [
    { d: 'M30 80 C30 66 37 58 47 52 C40 53 31 55 26 50 C23 44 32 31 42 25 L44 14 L52 21 C66 21 74 35 74 52 C74 63 70 72 68 80 Z' },
    { circle: [47, 33, 2.6], detail: true },
    { d: 'M58 26 C64 33 66 42 65 52', detail: true },
    BASE,
  ],
  b: [
    { d: 'M38 80 L43 60 H57 L62 80 Z' },
    { d: 'M36 60 H64 V53 H36 Z' },
    { d: 'M50 16 C63 26 65 40 58 53 H42 C35 40 37 26 50 16 Z' },
    { circle: [50, 13, 4.5] },
    { d: 'M54 28 L46 40', detail: true },
    BASE,
  ],
  q: [
    { d: 'M34 80 L40 56 H60 L66 80 Z' },
    { d: 'M30 56 L25 28 L38 41 L44 21 L50 38 L56 21 L62 41 L75 28 L70 56 Z' },
    { circle: [25, 25, 4] },
    { circle: [44, 18, 4] },
    { circle: [56, 18, 4] },
    { circle: [75, 25, 4] },
    { d: 'M34 50 H66', detail: true },
    BASE,
  ],
  k: [
    { d: 'M34 80 L40 56 H60 L66 80 Z' },
    { d: 'M29 56 L27 33 Q40 40 50 31 Q60 40 73 33 L71 56 Z' },
    { d: 'M46 8 H54 V15 H61 V23 H54 V31 H46 V23 H39 V15 H46 Z' },
    { d: 'M33 49 H67', detail: true },
    BASE,
  ],
};

interface Style {
  fill: (c: Color) => string;
  stroke: (c: Color) => string;
  detail: (c: Color) => string;
  width: number;
  /** Filtro CSS extra (ex.: brilho do neon). */
  filter?: (c: Color) => string;
}

export const PIECE_STYLES: Record<string, Style> = {
  'pieces.facetado': {
    fill: (c) => `url(#tv-facet-${c})`,
    stroke: (c) => (c === 'w' ? '#2a2433' : '#0c0b14'),
    detail: (c) => (c === 'w' ? '#2a2433' : '#c9c3e6'),
    width: 3,
  },
  'pieces.seixo': {
    fill: (c) => `url(#tv-pebble-${c})`,
    stroke: (c) => (c === 'w' ? '#5b4d3d' : '#0d0f14'),
    detail: (c) => (c === 'w' ? '#5b4d3d' : '#9fb3c8'),
    width: 4.5,
  },
  'pieces.traco': {
    fill: (c) => (c === 'w' ? 'rgba(255,253,246,0.92)' : '#1c1b22'),
    stroke: (c) => (c === 'w' ? '#1c1b22' : '#1c1b22'),
    detail: (c) => (c === 'w' ? '#1c1b22' : '#f4efe4'),
    width: 2.4,
  },
  'pieces.vitral': {
    fill: (c) => (c === 'w' ? 'rgba(255,200,120,0.92)' : 'rgba(76,62,170,0.94)'),
    stroke: () => '#16131d',
    detail: (c) => (c === 'w' ? '#7a3f12' : '#c8bdff'),
    width: 3.6,
  },
  'pieces.madeira': {
    fill: (c) => `url(#tv-wood-${c})`,
    stroke: (c) => (c === 'w' ? '#6b4a26' : '#1f120a'),
    detail: (c) => (c === 'w' ? '#6b4a26' : '#d9a86a'),
    width: 2.8,
  },
  'pieces.marmore': {
    fill: (c) => `url(#tv-marble-${c})`,
    stroke: (c) => (c === 'w' ? '#7d7f8c' : '#04110c'),
    detail: (c) => (c === 'w' ? '#7d7f8c' : '#9fd8c0'),
    width: 2.6,
  },
  'pieces.neon': {
    fill: (c) => (c === 'w' ? 'rgba(12,40,56,0.9)' : 'rgba(52,10,48,0.9)'),
    stroke: (c) => (c === 'w' ? '#6ff3ff' : '#ff6bd6'),
    detail: (c) => (c === 'w' ? '#6ff3ff' : '#ff6bd6'),
    width: 3.2,
    filter: (c) => `drop-shadow(0 0 2.5px ${c === 'w' ? '#6ff3ff' : '#ff6bd6'}) drop-shadow(0 0 1px ${c === 'w' ? '#6ff3ff' : '#ff6bd6'})`,
  },
};

/** Desenha o corpo da peça (sem o <svg>), para reaproveitar em cenas e prévias. */
export function renderPieceBody(type: PieceSymbol, color: Color, set: string): ReactNode {
  const Custom = CUSTOM_SETS[set];
  if (Custom) return <Custom type={type} color={color} />;
  const style = PIECE_STYLES[set] ?? PIECE_STYLES['pieces.facetado'];
  const rounded = set === 'pieces.seixo';
  return (
    <g
      strokeLinejoin={rounded ? 'round' : 'miter'}
      strokeLinecap="round"
      style={{ filter: style.filter?.(color) ?? 'drop-shadow(0 2px 1.5px rgba(0,0,0,.28))' }}
    >
      {SHAPES[type].map((s, i) => {
        const common = s.detail
          ? { fill: s.circle ? style.detail(color) : 'none', stroke: style.detail(color), strokeWidth: style.width * 0.75 }
          : { fill: style.fill(color), stroke: style.stroke(color), strokeWidth: style.width };
        return s.circle ? <circle key={i} cx={s.circle[0]} cy={s.circle[1]} r={s.circle[2]} {...common} /> : <path key={i} d={s.d} {...common} />;
      })}
    </g>
  );
}

export const PIECE_SET_IDS = [...Object.keys(PIECE_STYLES), ...Object.keys(CUSTOM_SETS)];

/** Gradientes compartilhados; renderizado uma vez na raiz da aplicação. */
export function PieceDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="tv-facet-w" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="0.52" stopColor="#f3e9d7" />
          <stop offset="0.52" stopColor="#ddcfb7" />
          <stop offset="1" stopColor="#cdbd9f" />
        </linearGradient>
        <linearGradient id="tv-facet-b" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#4a4660" />
          <stop offset="0.52" stopColor="#34314a" />
          <stop offset="0.52" stopColor="#25233a" />
          <stop offset="1" stopColor="#1a1829" />
        </linearGradient>
        <radialGradient id="tv-pebble-w" cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d9c9ae" />
        </radialGradient>
        <radialGradient id="tv-pebble-b" cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#5c6f86" />
          <stop offset="1" stopColor="#1b2230" />
        </radialGradient>
        {/* Madeira: veios em faixas suaves */}
        <linearGradient id="tv-wood-w" x1="0" x2="1" y1="0" y2="0.25">
          <stop offset="0" stopColor="#f6dcae" />
          <stop offset="0.18" stopColor="#e9c58c" />
          <stop offset="0.3" stopColor="#f3d6a2" />
          <stop offset="0.55" stopColor="#ddb47a" />
          <stop offset="0.7" stopColor="#efcf98" />
          <stop offset="1" stopColor="#cfa46a" />
        </linearGradient>
        <linearGradient id="tv-wood-b" x1="0" x2="1" y1="0" y2="0.25">
          <stop offset="0" stopColor="#6e4222" />
          <stop offset="0.2" stopColor="#4f2e17" />
          <stop offset="0.35" stopColor="#653b1e" />
          <stop offset="0.6" stopColor="#432612" />
          <stop offset="0.75" stopColor="#5c3519" />
          <stop offset="1" stopColor="#38200f" />
        </linearGradient>
        {/* Mármore: tons frios com veios */}
        <linearGradient id="tv-marble-w" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.32" stopColor="#eef0f4" />
          <stop offset="0.36" stopColor="#c7cad4" />
          <stop offset="0.4" stopColor="#f4f5f8" />
          <stop offset="0.7" stopColor="#e3e6ec" />
          <stop offset="0.73" stopColor="#bcc0cb" />
          <stop offset="0.77" stopColor="#eceef2" />
          <stop offset="1" stopColor="#d9dce4" />
        </linearGradient>
        <linearGradient id="tv-marble-b" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#24443a" />
          <stop offset="0.3" stopColor="#13271f" />
          <stop offset="0.34" stopColor="#5f9c86" />
          <stop offset="0.38" stopColor="#173029" />
          <stop offset="0.68" stopColor="#0d1d17" />
          <stop offset="0.71" stopColor="#4c8a74" />
          <stop offset="0.75" stopColor="#11241d" />
          <stop offset="1" stopColor="#0a1612" />
        </linearGradient>
      </defs>
    </svg>
  );
}

interface PieceProps {
  type: PieceSymbol;
  color: Color;
  set: string;
  className?: string;
}

export const Piece = memo(function Piece({ type, color, set, className }: PieceProps) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" focusable="false">
      {renderPieceBody(type, color, set)}
    </svg>
  );
});
