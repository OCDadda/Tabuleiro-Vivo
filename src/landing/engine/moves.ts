/**
 * Casas que uma peça alcança, para desenhar o "rastro" ao passar o mouse.
 * `reach`: lances possíveis (pseudo-legais: casa vazia ou captura).
 * `ray`: o resto do padrão de movimento da peça, bloqueado por outras peças —
 * aparece bem fraco, para mostrar como a peça anda mesmo quando está presa.
 */
import type { PieceKind } from './pieces';

export interface Occupant {
  kind: PieceKind;
  color: 'w' | 'b';
}

const idx = (f: number, r: number) => r * 8 + f;
const inside = (f: number, r: number) => f >= 0 && f < 8 && r >= 0 && r < 8;

const ROOK = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const BISHOP = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const KING = [...ROOK, ...BISHOP];

export function pieceReach(board: (Occupant | null)[], file: number, rank: number): { reach: number[]; ray: number[] } {
  const me = board[idx(file, rank)];
  const reach: number[] = [];
  const ray: number[] = [];
  if (!me) return { reach, ray };
  const enemy = (o: Occupant | null) => !!o && o.color !== me.color;

  const slide = (dirs: number[][]) => {
    for (const [df, dr] of dirs) {
      let blocked = false;
      for (let f = file + df, r = rank + dr; inside(f, r); f += df, r += dr) {
        const o = board[idx(f, r)];
        if (blocked) ray.push(idx(f, r));
        else if (!o) reach.push(idx(f, r));
        else {
          if (enemy(o)) reach.push(idx(f, r));
          else ray.push(idx(f, r));
          blocked = true;
        }
      }
    }
  };
  const step = (dirs: number[][]) => {
    for (const [df, dr] of dirs) {
      const f = file + df;
      const r = rank + dr;
      if (!inside(f, r)) continue;
      const o = board[idx(f, r)];
      (!o || enemy(o) ? reach : ray).push(idx(f, r));
    }
  };

  switch (me.kind) {
    case 'r':
      slide(ROOK);
      break;
    case 'b':
      slide(BISHOP);
      break;
    case 'q':
      slide(KING);
      break;
    case 'n':
      step(KNIGHT);
      break;
    case 'k':
      step(KING);
      break;
    case 'p': {
      const dir = me.color === 'w' ? 1 : -1;
      const start = me.color === 'w' ? 1 : 6;
      const one = rank + dir;
      if (inside(file, one)) {
        if (!board[idx(file, one)]) {
          reach.push(idx(file, one));
          const two = rank + dir * 2;
          if (rank === start && inside(file, two)) (board[idx(file, two)] ? ray : reach).push(idx(file, two));
        } else ray.push(idx(file, one));
        for (const df of [-1, 1]) {
          if (!inside(file + df, one)) continue;
          (enemy(board[idx(file + df, one)]) ? reach : ray).push(idx(file + df, one));
        }
      }
      break;
    }
  }
  return { reach, ray };
}
