import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { PUZZLES } from '../shared/puzzles';
import { evaluateAttempt, hasForcedMate, verifySolution } from './puzzle';
import { detectEvents, detectFork, isQueenMate } from './tactics';
import { chooseMove } from './ai';
import { parseUci, replay, sanToPortuguese, timeoutResult } from './core';

describe('problemas táticos', () => {
  for (const p of PUZZLES) {
    it(`${p.id}: a solução é legal e verificável`, () => {
      const chess = new Chess(p.fen);
      for (const u of p.solution) expect(chess.move(parseUci(u)), `${p.id} ${u}`).toBeTruthy();
      if (p.mateIn) {
        expect(chess.isCheckmate()).toBe(true);
        expect(hasForcedMate(new Chess(p.fen), p.mateIn)).toBe(true);
      }
      expect(verifySolution(p, p.solution)).toBe(true);
    });
  }

  it('aceita mate alternativo em problema de mate em 1', () => {
    const p = PUZZLES.find((x) => x.id === 'p02-dama-canto')!;
    expect(evaluateAttempt(p, [], 'h1b7').correct).toBe(true);
    expect(evaluateAttempt(p, [], 'h1a1').correct).toBe(false);
  });

  it('rejeita lance errado com explicação', () => {
    const p = PUZZLES.find((x) => x.id === 'p06-garfo-cavalo')!;
    const r = evaluateAttempt(p, [], 'b5a7');
    expect(r.correct).toBe(false);
    expect(r.feedback).toContain('legal');
  });

  it('servidor recusa linha falsa', () => {
    const p = PUZZLES.find((x) => x.id === 'p06-garfo-cavalo')!;
    expect(verifySolution(p, ['b5c7'])).toBe(false);
    expect(verifySolution(p, ['b5a7', 'e8d7', 'c7a8'])).toBe(false);
  });
});

describe('detecção de eventos', () => {
  it('detecta garfo real de cavalo (rei + torre)', () => {
    const chess = new Chess('r3k3/pp3ppp/8/1N6/8/8/PPP2PPP/4K3 w - - 0 1');
    const m = chess.move('Nc7+');
    const fork = detectFork(chess, m);
    expect(fork?.targets.sort()).toEqual(['a8', 'e8']);
  });

  it('detecta garfo de peão', () => {
    const chess = new Chess('6k1/5ppp/2n1b3/8/3PP3/8/5PPP/6K1 w - - 0 1');
    const m = chess.move('d5');
    expect(detectFork(chess, m)?.targets.sort()).toEqual(['c6', 'e6']);
  });

  it('não chama de garfo quando a peça atacante pode ser capturada de graça', () => {
    // Cavalo em c7 ataca rei e torre, mas a dama em d8 o captura sem custo.
    const chess = new Chess('r2qk3/pp3ppp/8/1N6/8/8/PPP2PPP/4K3 w - - 0 1');
    const m = chess.move('Nc7+');
    expect(detectFork(chess, m)).toBeNull();
  });

  it('não chama de garfo um ataque a uma única peça', () => {
    const chess = new Chess('4k3/8/8/8/8/8/3N4/4K3 w - - 0 1');
    const m = chess.move('Nf3');
    expect(detectFork(chess, m)).toBeNull();
  });

  it('detecta xeque, mate da dama e roque', () => {
    const c1 = new Chess('6k1/5p1p/5QpP/8/8/8/5PP1/6K1 w - - 0 1');
    const ev = detectEvents(c1, c1.move('Qg7#'));
    expect(ev.some((e) => e.type === 'checkmate')).toBe(true);
    expect(isQueenMate(ev)).toBe(true);

    const c2 = new Chess('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1');
    const ev2 = detectEvents(c2, c2.move('O-O'));
    expect(ev2.find((e) => e.type === 'castle')).toMatchObject({ rookFrom: 'h1', rookTo: 'f1' });

    const c3 = new Chess('4k3/8/8/8/8/8/8/4K2R w - - 0 1');
    const ev3 = detectEvents(c3, c3.move('Rh8+'));
    expect(ev3.find((e) => e.type === 'check')).toMatchObject({ kingSquare: 'e8' });
  });

  it('mate por torre não é mate da dama', () => {
    const c = new Chess('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1');
    expect(isQueenMate(detectEvents(c, c.move('Rd8#')))).toBe(false);
  });

  it('detecta promoção e afogamento', () => {
    const c = new Chess('k7/2P5/1K6/8/8/8/8/8 w - - 0 1');
    const ev = detectEvents(c, c.move('c8=Q'));
    expect(ev.find((e) => e.type === 'promotion')).toBeTruthy();
    const s = new Chess('k7/8/1K6/8/8/8/8/2Q5 w - - 0 1');
    const ev2 = detectEvents(s, s.move('Qc7'));
    expect(ev2.find((e) => e.type === 'draw')).toMatchObject({ reason: 'stalemate' });
  });
});

describe('utilitários', () => {
  it('notação portuguesa', () => {
    expect(sanToPortuguese('Nxf7+')).toBe('Cxf7+');
    expect(sanToPortuguese('Qh5')).toBe('Dh5');
    expect(sanToPortuguese('e8=Q#')).toBe('e8=D#');
    expect(sanToPortuguese('O-O')).toBe('O-O');
  });

  it('replay recusa lance ilegal', () => {
    expect(replay(['e2e4', 'e7e5'])).not.toBeNull();
    expect(replay(['e2e5'])).toBeNull();
  });

  it('tempo esgotado contra rei sozinho é empate', () => {
    const c = new Chess('4k3/8/8/8/8/8/8/4K2Q w - - 0 1');
    expect(timeoutResult(c, 'w').winner).toBe('b' === 'b' ? null : null);
    expect(timeoutResult(c, 'b').winner).toBe('w');
  });
});

describe('IA', () => {
  it('sempre devolve um lance legal', () => {
    for (const level of [1, 2, 3, 4] as const) {
      const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
      const choice = chooseMove(fen, level, () => 0.5);
      const c = new Chess(fen);
      expect(c.move(parseUci(choice!.uci))).toBeTruthy();
    }
  });

  it('nível 3 encontra mate em 1', () => {
    const choice = chooseMove('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 3, () => 0.5);
    expect(choice?.uci).toBe('d1d8');
  });
});
