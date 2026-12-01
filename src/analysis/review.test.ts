import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { buildReview, evalLabel, moveAccuracy } from './review';
import type { PositionAnalysis } from './engine';
import { START_FEN } from '../chess/core';

const pa = (lines: [string, number | null, number | null][]): PositionAnalysis => ({ fen: 'x', depth: 12, lines: lines.map(([move, cp, mate]) => ({ move, cp, mate })) });

describe('revisão da partida', () => {
  // Mate do louco: 1. f3 e5 2. g4?? Dh4#
  const c = new Chess();
  const moves = ['f3', 'e5', 'g4', 'Qh4#'].map((s) => c.move(s));
  // Análises do ponto de vista de quem joga em cada posição (a última é mate: sem análise).
  const analyses = [
    pa([['e2e4', 30, null], ['d2d4', 25, null]]), // brancas, inicial
    pa([['e7e5', 60, null], ['d7d5', 55, null]]), // pretas, depois de f3
    pa([['e1f2', -40, null], ['b1c3', -60, null]]), // brancas, depois de e5
    pa([['d8h4', null, 1], ['d7d5', 300, null]]), // pretas, depois de g4: mate em 1
    null, // mate
  ];
  const r = buildReview(START_FEN, moves, analyses);

  it('avaliação das brancas em cada posição, com o mate no fim', () => {
    expect(r.evals).toHaveLength(5);
    expect(r.evals[0]).toBe(30);
    expect(r.evals[1]).toBe(-60);
    expect(r.evals[4]).toBe(-10_000);
  });

  it('g4 é capivarada e o mate é o melhor lance', () => {
    expect(r.moves[2]?.cls).toBe('blunder');
    expect(r.moves[2]?.bestSan).toBe('Kf2');
    expect(r.moves[3]?.cls).toMatch(/best|great/);
    expect(r.counts.w.blunder).toBe(1);
  });

  it('precisão: as pretas jogaram melhor', () => {
    expect(r.accuracy.b!).toBeGreaterThan(r.accuracy.w!);
    expect(moveAccuracy(0)).toBeCloseTo(100, 0);
    expect(moveAccuracy(50)).toBeLessThan(15);
  });

  it('rótulos da avaliação', () => {
    expect(evalLabel(140)).toBe('+1,4');
    expect(evalLabel(-30)).toBe('−0,3');
    expect(evalLabel(9970)).toBe('M3');
    expect(evalLabel(-9990)).toBe('−M1');
  });
});
