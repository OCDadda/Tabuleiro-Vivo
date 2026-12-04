import { describe, expect, it } from 'vitest';
import { pieceReach, type Occupant } from './moves';

function start(): (Occupant | null)[] {
  const b: (Occupant | null)[] = Array(64).fill(null);
  const back = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'] as const;
  for (let f = 0; f < 8; f++) {
    b[f] = { kind: back[f], color: 'w' };
    b[8 + f] = { kind: 'p', color: 'w' };
    b[48 + f] = { kind: 'p', color: 'b' };
    b[56 + f] = { kind: back[f], color: 'b' };
  }
  return b;
}

describe('pieceReach', () => {
  it('posição inicial: peão anda 1 ou 2, cavalo tem 2 lances, torre está presa', () => {
    const b = start();
    expect(pieceReach(b, 4, 1).reach.sort()).toEqual([20, 28]);
    expect(pieceReach(b, 1, 0).reach.sort((a, c) => a - c)).toEqual([16, 18]);
    const rook = pieceReach(b, 0, 0);
    expect(rook.reach).toEqual([]);
    expect(rook.ray.length).toBeGreaterThan(0);
  });
  it('captura a peça inimiga e para ali', () => {
    const b: (Occupant | null)[] = Array(64).fill(null);
    b[0] = { kind: 'r', color: 'w' };
    b[24] = { kind: 'p', color: 'b' };
    const r = pieceReach(b, 0, 0);
    expect(r.reach).toContain(24);
    expect(r.reach).not.toContain(32);
    expect(r.ray).toContain(32);
  });
});
