/**
 * Conjuntos de peças com silhuetas próprias (não reaproveitam SHAPES).
 * Arte original deste projeto.
 */
import type { Color, PieceSymbol } from 'chess.js';
import type { ReactNode } from 'react';
import { PACK_SETS } from './packSets';

/* ---------------------------------------------------------------- Pixel ---
 * Mapas 12×14: '#' corpo, 'x' detalhe (olho, fenda). A metade direita recebe
 * um tom mais escuro para dar volume. */
export const PIXEL_MAPS: Record<PieceSymbol, string[]> = {
  p: [
    '............',
    '............',
    '....####....',
    '...######...',
    '...######...',
    '....####....',
    '.....##.....',
    '....####....',
    '....####....',
    '...######...',
    '...######...',
    '..########..',
    '.##########.',
    '.##########.',
  ],
  r: [
    '............',
    '..##.##.##..',
    '..########..',
    '..########..',
    '...######...',
    '...######...',
    '...##xx##...',
    '...######...',
    '...######...',
    '...######...',
    '..########..',
    '..########..',
    '.##########.',
    '.##########.',
  ],
  n: [
    '............',
    '.....#.#....',
    '....######..',
    '...##x####..',
    '..#########.',
    '.####..####.',
    '.##...#####.',
    '......####..',
    '.....#####..',
    '....######..',
    '...#######..',
    '..########..',
    '.##########.',
    '.##########.',
  ],
  b: [
    '.....##.....',
    '....####....',
    '....##x#....',
    '...##x###...',
    '...#x####...',
    '...######...',
    '....####....',
    '.....##.....',
    '....####....',
    '...######...',
    '...######...',
    '..########..',
    '.##########.',
    '.##########.',
  ],
  q: [
    '#...#..#...#',
    '##..#..#..##',
    '##.##..##.##',
    '############',
    '.####xx####.',
    '..########..',
    '...######...',
    '....####....',
    '...######...',
    '...######...',
    '..########..',
    '..########..',
    '.##########.',
    '.##########.',
  ],
  k: [
    '.....##.....',
    '....####....',
    '.....##.....',
    '..##.##.##..',
    '.##########.',
    '.####xx####.',
    '..########..',
    '...######...',
    '....####....',
    '...######...',
    '...######...',
    '..########..',
    '.##########.',
    '.##########.',
  ],
};

const PIXEL_COLORS: Record<Color, { main: string; shade: string; detail: string; edge: string }> = {
  w: { main: '#fff4dc', shade: '#e2cfa8', detail: '#3b2f4a', edge: '#241d2e' },
  b: { main: '#4a3f6b', shade: '#33294f', detail: '#ffd36b', edge: '#100c1c' },
};

function Pixel({ type, color }: { type: PieceSymbol; color: Color }) {
  const map = PIXEL_MAPS[type];
  const c = PIXEL_COLORS[color];
  const px = 6;
  const ox = 14;
  const oy = 92 - map.length * px;
  const rects: ReactNode[] = [];
  map.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === '.') return;
      const fill = ch === 'x' ? c.detail : x >= 6 ? c.shade : c.main;
      rects.push(<rect key={`${x}-${y}`} x={ox + x * px} y={oy + y * px} width={px + 0.3} height={px + 0.3} fill={fill} />);
    }),
  );
  // Contorno: quatro sombras de 1 px dão a borda típica de pixel art.
  const e = c.edge;
  return (
    <g shapeRendering="crispEdges" style={{ filter: `drop-shadow(1.5px 0 0 ${e}) drop-shadow(-1.5px 0 0 ${e}) drop-shadow(0 1.5px 0 ${e}) drop-shadow(0 -1.5px 0 ${e})` }}>
      {rects}
    </g>
  );
}

/* -------------------------------------------------------------- Origami ---
 * Cada peça é papel dobrado: facetas 'a' (luz) e 'b' (sombra). */
type Facet = { pts: string; tone: 'a' | 'b' | 'd' };

const ORIGAMI_BASE: Facet[] = [
  { pts: '28,80 50,80 50,90 22,90', tone: 'a' },
  { pts: '50,80 72,80 78,90 50,90', tone: 'b' },
];

export const ORIGAMI: Record<PieceSymbol, Facet[]> = {
  p: [
    { pts: '50,18 50,44 37,31', tone: 'a' },
    { pts: '50,18 63,31 50,44', tone: 'b' },
    { pts: '50,46 50,80 35,80', tone: 'a' },
    { pts: '50,46 65,80 50,80', tone: 'b' },
    ...ORIGAMI_BASE,
  ],
  r: [
    { pts: '29,20 39,20 39,28 50,28 50,42 29,42', tone: 'a' },
    { pts: '50,28 61,28 61,20 71,20 71,42 50,42', tone: 'b' },
    { pts: '34,42 50,42 50,80 31,80', tone: 'a' },
    { pts: '50,42 66,42 69,80 50,80', tone: 'b' },
    ...ORIGAMI_BASE,
  ],
  n: [
    { pts: '30,80 36,57 25,49 39,27 45,12 52,23 50,80', tone: 'a' },
    { pts: '52,23 65,30 73,50 67,80 50,80', tone: 'b' },
    { pts: '43,31 49,29 47,35', tone: 'd' },
    ...ORIGAMI_BASE,
  ],
  b: [
    { pts: '50,10 50,56 42,56 35,38', tone: 'a' },
    { pts: '50,10 65,38 58,56 50,56', tone: 'b' },
    { pts: '53,22 57,26 46,40 43,37', tone: 'd' },
    { pts: '41,58 50,58 50,80 35,80', tone: 'a' },
    { pts: '50,58 59,58 65,80 50,80', tone: 'b' },
    ...ORIGAMI_BASE,
  ],
  q: [
    { pts: '26,26 38,43 44,20 50,39 50,58 31,58', tone: 'a' },
    { pts: '50,39 56,20 62,43 74,26 69,58 50,58', tone: 'b' },
    { pts: '38,58 50,58 50,80 33,80', tone: 'a' },
    { pts: '50,58 62,58 67,80 50,80', tone: 'b' },
    ...ORIGAMI_BASE,
  ],
  k: [
    { pts: '46,6 50,6 50,34 46,34 46,21 39,21 39,14 46,14', tone: 'a' },
    { pts: '50,6 54,6 54,14 61,14 61,21 54,21 54,34 50,34', tone: 'b' },
    { pts: '27,32 50,40 50,58 31,58', tone: 'a' },
    { pts: '50,40 73,32 69,58 50,58', tone: 'b' },
    { pts: '38,58 50,58 50,80 33,80', tone: 'a' },
    { pts: '50,58 62,58 67,80 50,80', tone: 'b' },
    ...ORIGAMI_BASE,
  ],
};

const ORIGAMI_COLORS: Record<Color, Record<Facet['tone'], string> & { edge: string }> = {
  w: { a: '#fffaf1', b: '#dccdb2', d: '#3a3346', edge: '#2a2433' },
  b: { a: '#55537a', b: '#2d2b47', d: '#f2b45c', edge: '#0f0e1a' },
};

function Origami({ type, color }: { type: PieceSymbol; color: Color }) {
  const c = ORIGAMI_COLORS[color];
  return (
    <g strokeLinejoin="round" style={{ filter: 'drop-shadow(0 2px 1.5px rgba(0,0,0,.3))' }}>
      {ORIGAMI[type].map((f, i) => (
        <polygon key={i} points={f.pts} fill={c[f.tone]} stroke={c.edge} strokeWidth={f.tone === 'd' ? 0 : 1.6} />
      ))}
    </g>
  );
}

/** Renderizadores de conjuntos com silhueta própria, por id do catálogo. */
export const CUSTOM_SETS: Record<string, (p: { type: PieceSymbol; color: Color }) => ReactNode> = {
  'pieces.pixel': Pixel,
  'pieces.origami': Origami,
  ...PACK_SETS,
};
