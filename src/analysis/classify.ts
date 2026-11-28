/**
 * Classificação de lances a partir da análise do motor. Usa a perda de
 * "chance de vitória" (fórmula logística sobre os centipeões, a mesma ideia
 * usada por vários sites de análise) e os símbolos tradicionais do xadrez.
 * Lógica pura — testada em classify.test.ts.
 */
import { Chess, type Move } from 'chess.js';
import { PIECE_VALUE, opposite } from '../chess/core';
import type { EngineLine, PositionAnalysis } from './engine';

export type MoveClass = 'brilliant' | 'great' | 'best' | 'excellent' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';

export const MOVE_CLASS_INFO: Record<MoveClass, { name: string; glyph: string; color: string; text: string }> = {
  brilliant: { name: 'Brilhante', glyph: '!!', color: '#1fc7b6', text: 'Um sacrifício que funciona!' },
  great: { name: 'Ótimo', glyph: '!', color: '#5b9bff', text: 'O único lance bom da posição.' },
  best: { name: 'Melhor lance', glyph: '★', color: '#5ccfa8', text: 'Exatamente o lance do motor.' },
  excellent: { name: 'Excelente', glyph: '✓', color: '#7fd18f', text: 'Quase tão bom quanto o melhor.' },
  good: { name: 'Bom', glyph: '✓', color: '#a9c98a', text: 'Um lance razoável.' },
  inaccuracy: { name: 'Imprecisão', glyph: '?!', color: '#f2c35c', text: 'Havia algo melhor.' },
  mistake: { name: 'Erro', glyph: '?', color: '#f28c3d', text: 'Esse lance piora bastante a posição.' },
  blunder: { name: 'Capivarada', glyph: '??', color: '#ef4f5f', text: 'Um erro grave.' },
};

/** Avaliação em centipeões (mate vira um número grande). */
export function lineCp(l: EngineLine): number {
  if (l.mate !== null) return l.mate > 0 ? 10_000 - l.mate * 10 : -10_000 - l.mate * 10;
  return l.cp ?? 0;
}

/** Chance de vitória (0–100) para uma avaliação em centipeões. */
export function winPct(cp: number): number {
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

/**
 * Sacrifício: a peça movida (cavalo ou maior) fica onde o adversário pode
 * capturá-la com lucro — sem defesa, ou atacada por uma peça mais barata —
 * e o lance não foi uma captura de valor parecido.
 */
export function isSacrifice(before: Chess, move: Move): boolean {
  if (move.promotion || move.piece === 'k' || move.piece === 'p') return false;
  const value = PIECE_VALUE[move.piece];
  if (value < 3) return false;
  if (move.captured && PIECE_VALUE[move.captured] >= value - 1) return false;
  const after = new Chess(before.fen());
  after.move(move);
  const them = opposite(move.color);
  const attackers = after.attackers(move.to, them);
  if (attackers.length === 0) return false;
  const defenders = after.attackers(move.to, move.color);
  const cheapest = Math.min(...attackers.map((sq) => PIECE_VALUE[after.get(sq)!.type]));
  return defenders.length === 0 || cheapest < value;
}

export interface Classification {
  cls: MoveClass;
  /** Perda de chance de vitória (pontos percentuais). */
  loss: number;
  /** Melhor lance segundo o motor (UCI), quando diferente do jogado. */
  bestUci: string | null;
}

/**
 * @param before análise da posição ANTES do lance (ponto de vista de quem moveu)
 * @param after análise da posição DEPOIS do lance (ponto de vista do adversário)
 * @param afterState resultado imediato do lance (mate/empate encerram a partida)
 */
export function classifyMove(
  played: string,
  before: PositionAnalysis,
  after: PositionAnalysis | null,
  sacrifice: boolean,
  afterState: 'checkmate' | 'draw' | null = null,
): Classification | null {
  const best = before.lines[0];
  if (!best) return null;
  const bestWin = winPct(lineCp(best));
  let playedWin: number;
  if (afterState === 'checkmate') playedWin = 100;
  else if (afterState === 'draw') playedWin = 50;
  else if (after?.lines[0]) playedWin = 100 - winPct(lineCp(after.lines[0]));
  else return null;

  const isBest = played === best.move;
  const loss = Math.max(0, bestWin - playedWin);
  const second = before.lines[1];
  const secondGap = second ? bestWin - winPct(lineCp(second)) : 0;
  const bestUci = isBest ? null : best.move;

  let cls: MoveClass;
  if (isBest || loss <= 1) {
    if (sacrifice && playedWin >= 50 && bestWin < 97) cls = 'brilliant';
    else if (isBest && secondGap >= 15 && playedWin >= 45) cls = 'great';
    else cls = isBest ? 'best' : 'excellent';
  } else if (loss <= 3) cls = 'excellent';
  else if (loss <= 7) cls = 'good';
  else if (loss <= 12) cls = 'inaccuracy';
  else if (loss <= 22) cls = 'mistake';
  else cls = 'blunder';
  return { cls, loss, bestUci };
}
