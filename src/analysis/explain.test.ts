import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { explainMove, forkTargets, describeGain } from './explain';
import type { PositionAnalysis } from './engine';

const pa = (lines: [string[], number | null, number | null][]): PositionAnalysis => ({
  fen: 'x',
  depth: 12,
  lines: lines.map(([pv, cp, mate]) => ({ move: pv[0], cp, mate, pv })),
});

function setup(fen: string, san: string) {
  const c = new Chess(fen);
  const fenBefore = c.fen();
  const move = c.move(san);
  return { fenBefore, move };
}

describe('explicação dos lances', () => {
  it('peça pendurada: 1.e4 d5 2.Bc4??', () => {
    const c = new Chess();
    c.move('e4');
    c.move('d5');
    const { fenBefore, move } = setup(c.fen(), 'Bc4');
    const e = explainMove({
      fenBefore,
      move,
      cls: 'blunder',
      before: pa([[['e4d5', 'd8d5'], 20, null]]),
      after: pa([[['d5c4'], 300, null]]),
      afterState: null,
      evalBefore: 20,
      evalAfter: -300,
    });
    expect(e.headline).toBe('Bispo pendurado');
    expect(e.text).toContain('dxc4');
    expect(e.text).toContain('uma peça');
    expect(e.text).toContain('exd5');
    expect(e.tone).toBe('bad');
  });

  it('deixa mate: mate do louco', () => {
    const c = new Chess();
    c.move('f3');
    c.move('e5');
    const { fenBefore, move } = setup(c.fen(), 'g4');
    const e = explainMove({
      fenBefore,
      move,
      cls: 'blunder',
      before: pa([[['e1f2'], -40, null]]),
      after: pa([[['d8h4'], null, 1]]),
      afterState: null,
      evalBefore: -40,
      evalAfter: -10000,
    });
    expect(e.headline).toBe('Deixou um mate');
    expect(e.text).toContain('mate em 1');
    expect(e.text).toContain('Qh4#');
    expect(e.replyLine).toEqual(['d8h4']);
  });

  it('ataque duplo: 4.Cxe5? Dg5!', () => {
    const c = new Chess();
    ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nd4'].forEach((x) => c.move(x));
    const { fenBefore, move } = setup(c.fen(), 'Nxe5');
    const e = explainMove({
      fenBefore,
      move,
      cls: 'mistake',
      before: pa([[['f3d4', 'e5d4', 'e1g1'], 40, null]]),
      after: pa([[['d8g5', 'c4f7', 'e8d8'], 150, null]]),
      afterState: null,
      evalBefore: 40,
      evalAfter: -150,
    });
    expect(e.headline).toBe('Permite um ataque duplo');
    expect(e.text).toMatch(/Qg5: a dama ataca o cavalo em e5 e o peão em g2/);
    expect(e.text).toContain('Melhor era Nxd4, seguido de exd4 O-O.');
  });

  it('garfo perdido', () => {
    const { fenBefore, move } = setup('r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'Ke2');
    const e = explainMove({
      fenBefore,
      move,
      cls: 'mistake',
      before: pa([[['b5c7', 'e8d7', 'c7a8'], 600, null]]),
      after: pa([[['a8a2'], 100, null]]),
      afterState: null,
      evalBefore: 600,
      evalAfter: -100,
    });
    expect(e.headline).toBe('Perdeu um garfo');
    expect(e.text).toContain('Nc7+');
    expect(e.text).toMatch(/rei em e8 e a torre em a8/);
  });

  it('xeque-mate', () => {
    const c = new Chess();
    ['f3', 'e5', 'g4'].forEach((s) => c.move(s));
    const { fenBefore, move } = setup(c.fen(), 'Qh4#');
    const e = explainMove({ fenBefore, move, cls: 'best', before: pa([[['d8h4'], null, 1]]), after: null, afterState: 'checkmate', evalBefore: -9990, evalAfter: -10000 });
    expect(e.headline).toBe('Xeque-mate!');
    expect(e.text).toContain('Pretas');
  });

  it('auxiliares', () => {
    expect(forkTargets(new Chess('r3k3/2N5/8/8/8/8/8/4K3 b - - 0 1'), 'c7').sort()).toEqual(['a8', 'e8']);
    expect(describeGain(['r'], ['n'], 2)).toBe('a qualidade');
    expect(describeGain(['q'], [], 9)).toBe('a dama');
  });
});
