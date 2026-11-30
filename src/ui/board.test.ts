import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { stuckReason } from './components/Board';

describe('peça sem lances', () => {
  // Posição de uma partida real: o bispo em c5 crava o peão f2 contra o rei em g1.
  const FEN = 'r1bq2k1/ppppnr1p/4p1p1/1Nb1n3/4P3/3P2P1/PPP2P1P/R2Q1RK1 w - - 0 15';

  it('o peão cravado não tem lances e o motivo é a cravada', () => {
    const c = new Chess(FEN);
    expect(c.get('f2')).toMatchObject({ type: 'p', color: 'w' });
    expect(c.moves({ square: 'f2' })).toHaveLength(0);
    expect(stuckReason(FEN, 'f2')).toBe('pinned');
  });

  it('peça bloqueada e rei em xeque têm outros motivos', () => {
    expect(stuckReason('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'a1')).toBe('blocked');
    expect(stuckReason('4k3/8/8/8/8/8/3P4/r3K3 w - - 0 1', 'd2')).toBe('check');
  });
});
