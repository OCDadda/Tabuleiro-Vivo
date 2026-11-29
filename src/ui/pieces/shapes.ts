/**
 * Silhuetas base das peças (viewBox 100×100), usadas pelos conjuntos clássicos
 * e pela Obsidiana. Fica num módulo próprio para evitar importação circular.
 */
import type { PieceSymbol } from 'chess.js';

export type Shape = { d?: string; circle?: [number, number, number]; detail?: boolean };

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
