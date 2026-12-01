/**
 * Revisão da partida: junta as análises do Stockfish de cada posição numa
 * visão da partida inteira — avaliação (do ponto de vista das brancas) depois
 * de cada lance, a classificação de cada lance e a precisão de cada lado.
 * Lógica pura, testada em review.test.ts; o motor fica em useGameReview.ts.
 */
import { Chess, type Color, type Move } from 'chess.js';
import { classifyMove, isSacrifice, lineCp, winPct, type MoveClass } from './classify';
import type { PositionAnalysis } from './engine';
import { parseUci } from '../chess/core';

export interface ReviewedMove {
  ply: number;
  move: Move;
  color: Color;
  cls: MoveClass;
  /** Perda de chance de vitória do lado que jogou (pontos percentuais). */
  loss: number;
  /** Precisão do lance (0–100). */
  accuracy: number;
  bestUci: string | null;
  bestSan: string | null;
}

export interface GameReviewData {
  /** Avaliação em centipeões, do ponto de vista das brancas, na posição inicial e depois de cada lance. */
  evals: number[];
  moves: (ReviewedMove | null)[];
  accuracy: Record<Color, number | null>;
  counts: Record<Color, Record<MoveClass, number>>;
}

export const CLASS_ORDER: MoveClass[] = ['brilliant', 'great', 'best', 'excellent', 'good', 'inaccuracy', 'mistake', 'blunder'];

/** Precisão de um lance a partir da perda de chance de vitória (mesma ideia dos sites de análise). */
export function moveAccuracy(loss: number): number {
  return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
}

function emptyCounts(): Record<MoveClass, number> {
  return Object.fromEntries(CLASS_ORDER.map((c) => [c, 0])) as Record<MoveClass, number>;
}

/**
 * @param analyses análise de cada posição, na ordem: a inicial e depois de cada lance
 *                 (null onde ainda não há, ou numa posição de fim de jogo).
 */
export function buildReview(startFen: string, moves: Move[], analyses: (PositionAnalysis | null)[]): GameReviewData {
  const c = new Chess(startFen);
  const evals: number[] = [];
  const reviewed: (ReviewedMove | null)[] = [];
  const counts = { w: emptyCounts(), b: emptyCounts() };
  const accSum = { w: 0, b: 0 };
  const accN = { w: 0, b: 0 };

  // Avaliação de cada posição (brancas). Fim de jogo: mate é ±10000, empate 0.
  const fens = [c.fen()];
  const states: ('checkmate' | 'draw' | null)[] = [null];
  for (const m of moves) {
    c.move(m);
    fens.push(c.fen());
    states.push(c.isCheckmate() ? 'checkmate' : c.isDraw() || c.isStalemate() ? 'draw' : null);
  }
  for (let i = 0; i < fens.length; i++) {
    const turn = fens[i].split(' ')[1] as Color;
    if (states[i] === 'checkmate') evals.push(turn === 'w' ? -10_000 : 10_000);
    else if (states[i] === 'draw') evals.push(0);
    else {
      const a = analyses[i];
      if (a?.lines[0]) {
        const cp = lineCp(a.lines[0]);
        evals.push(turn === 'w' ? cp : -cp);
      } else evals.push(i > 0 ? evals[i - 1] : 0);
    }
  }

  for (let i = 0; i < moves.length; i++) {
    const before = analyses[i];
    const after = analyses[i + 1];
    const m = moves[i];
    if (!before || (!after && !states[i + 1])) {
      reviewed.push(null);
      continue;
    }
    const chessBefore = new Chess(fens[i]);
    const cls = classifyMove(m.lan, before, after, isSacrifice(chessBefore, m), states[i + 1]);
    if (!cls) {
      reviewed.push(null);
      continue;
    }
    let bestSan: string | null = null;
    if (cls.bestUci) {
      try {
        bestSan = chessBefore.move(parseUci(cls.bestUci)).san;
      } catch {
        bestSan = null;
      }
    }
    const acc = moveAccuracy(cls.loss);
    counts[m.color][cls.cls]++;
    accSum[m.color] += acc;
    accN[m.color]++;
    reviewed.push({ ply: i + 1, move: m, color: m.color, cls: cls.cls, loss: cls.loss, accuracy: acc, bestUci: cls.bestUci, bestSan });
  }

  return {
    evals,
    moves: reviewed,
    accuracy: { w: accN.w ? accSum.w / accN.w : null, b: accN.b ? accSum.b / accN.b : null },
    counts,
  };
}

/** Chance de vitória das brancas (0–100) para uma avaliação das brancas. */
export function whiteWin(cpWhite: number): number {
  return winPct(cpWhite);
}

/** Texto curto da avaliação: "+1,4", "−0,3", "M3". */
export function evalLabel(cpWhite: number): string {
  if (Math.abs(cpWhite) >= 9000) {
    const n = Math.max(1, Math.round((10_000 - Math.abs(cpWhite)) / 10));
    return `${cpWhite > 0 ? '' : '−'}M${n}`;
  }
  const v = (cpWhite / 100).toFixed(1).replace('.', ',').replace('-', '−');
  return cpWhite > 0 ? `+${v}` : v;
}
