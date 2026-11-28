import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { SCENARIOS } from './scenarios';
import { detectEvents } from '../../chess/tactics';
import { parseUci } from '../../chess/core';

describe('roteiros da galeria', () => {
  it('ids únicos', () => {
    expect(new Set(SCENARIOS.map((s) => s.id)).size).toBe(SCENARIOS.length);
  });

  for (const s of SCENARIOS) {
    it(`${s.id}: lances legais e evento esperado`, () => {
      const chess = new Chess(s.fen);
      let events = [] as ReturnType<typeof detectEvents>;
      for (const u of s.moves) {
        const m = chess.move(parseUci(u));
        expect(m, u).toBeTruthy();
        events = detectEvents(chess, m);
      }
      if (!s.expect) return;
      const ev = events.find((e) => e.type === s.expect!.type);
      expect(ev, JSON.stringify(events)).toBeTruthy();
      if (s.expect.piece && ev?.type === 'check') expect(ev.checkers.map((c) => c.piece)).toContain(s.expect.piece);
      if (s.expect.piece && ev?.type === 'checkmate') expect(ev.matingPiece).toBe(s.expect.piece);
    });
  }
});
