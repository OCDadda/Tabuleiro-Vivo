/** Confere todos os problemas (feitos à mão e gerados pelo Stockfish). */
import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { PUZZLES, TRACKS, getPuzzle, nextPuzzle, puzzlesOf, trackOf } from '../shared/puzzles';
import { hasForcedMate, verifySolution } from './puzzle';
import { parseUci } from './core';

describe('banco de problemas', () => {
  it('ids únicos e todos encontráveis', () => {
    expect(new Set(PUZZLES.map((p) => p.id)).size).toBe(PUZZLES.length);
    for (const p of PUZZLES) expect(getPuzzle(p.id)).toBe(p);
  });

  it('cada problema tem textos e um tema com trilha', () => {
    const tracks = new Set(TRACKS.map((t) => t.id));
    for (const p of PUZZLES) {
      expect(p.title && p.goal && p.hint && p.explanation, p.id).toBeTruthy();
      expect(tracks.has(trackOf(p)), p.id).toBe(true);
      expect([1, 2, 3, 4]).toContain(p.difficulty);
    }
  });

  it('as soluções são legais e o verificador do servidor aceita', () => {
    for (const p of PUZZLES) {
      const c = new Chess(p.fen);
      for (const u of p.solution) expect(c.move(parseUci(u)), `${p.id} ${u}`).toBeTruthy();
      expect(verifySolution(p, p.solution), p.id).toBe(true);
      for (const alt of p.alternatives?.[0] ?? []) expect(new Chess(p.fen).move(parseUci(alt)), `${p.id} alt ${alt}`).toBeTruthy();
    }
  });

  it('os problemas de mate terminam em mate (e os de mate em 1 e 2 são forçados)', () => {
    for (const p of PUZZLES.filter((x) => x.theme === 'mate')) {
      const c = new Chess(p.fen);
      p.solution.forEach((u) => c.move(parseUci(u)));
      expect(c.isCheckmate(), p.id).toBe(true);
      if (p.mateIn) expect(hasForcedMate(new Chess(p.fen), p.mateIn), p.id).toBe(true);
    }
  });

  it('o próximo problema segue o tema e pula os resolvidos', () => {
    const list = puzzlesOf(TRACKS.find((t) => puzzlesOf(t.id).length >= 3)!.id);
    const next = nextPuzzle(list[0], new Set([list[1].id]));
    expect(next && trackOf(next)).toBe(trackOf(list[0]));
    expect(next?.id).not.toBe(list[1].id);
  });
});
