/**
 * Peças originais desenhadas para este projeto (viewBox 100×100).
 * Cada conjunto reaproveita as silhuetas com um estilo de renderização
 * diferente. Para adicionar um conjunto: crie uma entrada em PIECE_STYLES
 * e um item 'pieces.*' no catálogo.
 */
import type { Color, PieceSymbol } from 'chess.js';
import { memo, type ReactNode } from 'react';
import { CUSTOM_SETS } from './extraSets';
import { SHAPES } from './shapes';
import { ObsidianDefs } from './packSets';

export { SHAPES };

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
        <ObsidianDefs />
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
