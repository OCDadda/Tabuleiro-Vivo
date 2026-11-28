import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { classifyMove, isSacrifice, lineCp, winPct } from './classify';
import type { PositionAnalysis } from './engine';

const pa = (lines: [string, number | null, number | null][]): PositionAnalysis => ({
  fen: 'x',
  depth: 12,
  lines: lines.map(([move, cp, mate]) => ({ move, cp, mate })),
});

describe('chance de vitória', () => {
  it('é 50% no equilíbrio e cresce com a vantagem', () => {
    expect(winPct(0)).toBeCloseTo(50);
    expect(winPct(300)).toBeGreaterThan(70);
    expect(winPct(-300)).toBeLessThan(30);
  });
  it('mate vale mais que qualquer vantagem', () => {
    expect(lineCp({ move: 'a', cp: null, mate: 3 })).toBeGreaterThan(9000);
    expect(lineCp({ move: 'a', cp: null, mate: -2 })).toBeLessThan(-9000);
  });
});

describe('classificação', () => {
  it('lance igual ao do motor é "melhor lance"', () => {
    const r = classifyMove('e2e4', pa([['e2e4', 30, null], ['d2d4', 25, null]]), pa([['e7e5', -30, null]]), false);
    expect(r?.cls).toBe('best');
  });

  it('único lance bom vira "ótimo"', () => {
    const r = classifyMove('d1h5', pa([['d1h5', 400, null], ['a2a3', -50, null]]), pa([['g7g6', -400, null]]), false);
    expect(r?.cls).toBe('great');
  });

  it('sacrifício que mantém a posição boa vira "brilhante"', () => {
    const r = classifyMove('c4f7', pa([['c4f7', 250, null], ['e1g1', 60, null]]), pa([['e8f7', -250, null]]), true);
    expect(r?.cls).toBe('brilliant');
  });

  it('perdas crescentes: imprecisão, erro e capivarada', () => {
    const before = pa([['e2e4', 0, null]]);
    expect(classifyMove('a2a3', before, pa([['x', 100, null]]), false)?.cls).toBe('inaccuracy');
    expect(classifyMove('a2a3', before, pa([['x', 200, null]]), false)?.cls).toBe('mistake');
    expect(classifyMove('a2a3', before, pa([['x', 600, null]]), false)?.cls).toBe('blunder');
  });

  it('perder um mate forçado é capivarada e indica o melhor lance', () => {
    const r = classifyMove('h2h3', pa([['d1d8', null, 1]]), pa([['g8h8', 0, null]]), false);
    expect(r).toMatchObject({ cls: 'blunder', bestUci: 'd1d8' });
  });

  it('dar xeque-mate é melhor lance mesmo sem análise depois', () => {
    const r = classifyMove('d1d8', pa([['d1d8', null, 1]]), null, false, 'checkmate');
    expect(r?.cls).toBe('best');
  });
});

describe('detecção de sacrifício', () => {
  it('bispo em f7 defendido só pelo rei é sacrifício', () => {
    const c = new Chess('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4');
    const m = c.moves({ verbose: true }).find((x) => x.san === 'Bxf7+')!;
    expect(isSacrifice(c, m)).toBe(true);
  });
  it('troca simples não é sacrifício', () => {
    const c = new Chess('rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2');
    const m = c.moves({ verbose: true }).find((x) => x.san === 'exd5')!;
    expect(isSacrifice(c, m)).toBe(false);
  });
  it('desenvolver uma peça para casa segura não é sacrifício', () => {
    const c = new Chess();
    const m = c.moves({ verbose: true }).find((x) => x.san === 'Nf3')!;
    expect(isSacrifice(c, m)).toBe(false);
  });
});
