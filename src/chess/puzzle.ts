/**
 * Avaliação de tentativas em problemas táticos. Puro (sem UI) — também é
 * usado pelo servidor para conferir soluções antes de conceder recompensas.
 */
import { Chess, type Move } from 'chess.js';
import type { Puzzle } from '../shared/puzzles';
import { PIECE_NAME_PT, moveToUci, opposite, tryMove } from './core';

import { t } from '../i18n';
/** O lado a jogar consegue forçar mate em até `n` lances? */
export function hasForcedMate(chess: Chess, n: number): boolean {
  if (n <= 0) return false;
  for (const m of chess.moves({ verbose: true })) {
    chess.move(m);
    const ok = chess.isCheckmate() || (n > 1 && defenderLosesIn(chess, n - 1));
    chess.undo();
    if (ok) return true;
  }
  return false;
}

/** Com o defensor a jogar: toda resposta permite mate em até `n`? */
function defenderLosesIn(chess: Chess, n: number): boolean {
  const replies = chess.moves({ verbose: true });
  if (replies.length === 0) return false; // afogamento não é mate
  for (const r of replies) {
    chess.move(r);
    const ok = hasForcedMate(chess, n);
    chess.undo();
    if (!ok) return false;
  }
  return true;
}

/** Menor número de lances para o atacante dar mate (até `max`), ou Infinity. */
function mateDistance(chess: Chess, max: number): number {
  for (let n = 1; n <= max; n++) if (hasForcedMate(chess, n)) return n;
  return Infinity;
}

/** Lances em SAN dentro dos textos vêm entre «» para a interface aplicar a notação escolhida. */
export interface AttemptResult {
  correct: boolean;
  /** Resposta do adversário (UCI), quando o problema continua. */
  reply?: string;
  done: boolean;
  feedback: string;
  /** Explicações geradas automaticamente a partir da posição (não é análise de motor). */
  autoNotes: string[];
}

function playerMovesMade(line: string[]) {
  return Math.ceil(line.length / 2);
}

/** Notas simples e verificáveis sobre um lance errado. */
function autoNotesFor(before: Chess, move: Move): string[] {
  const notes: string[] = [];
  const after = new Chess(before.fen());
  after.move(move);
  const us = move.color;
  const them = opposite(us);
  const moved = after.get(move.to);
  if (moved && moved.type !== 'k') {
    const attackers = after.attackers(move.to, them);
    const defenders = after.attackers(move.to, us);
    if (attackers.length > 0 && defenders.length === 0) {
      notes.push(t('Depois desse lance, seu {v} em {to} fica sem defesa e pode ser capturado.', { v: PIECE_NAME_PT[moved.type], to: move.to }));
    }
  }
  for (const r of after.moves({ verbose: true })) {
    after.move(r);
    const mate = after.isCheckmate();
    after.undo();
    if (mate) {
      notes.push(t('Cuidado: esse lance permite xeque-mate imediato com «{san}».', { san: r.san }));
      break;
    }
  }
  if (after.isStalemate()) notes.push(t('Esse lance afoga o rei adversário — seria empate, não vitória.'));
  return notes;
}

/**
 * Avalia o lance `candidate` dado que `line` (UCI) já foi jogado na posição do problema.
 */
export function evaluateAttempt(puzzle: Puzzle, line: string[], candidate: string): AttemptResult {
  const chess = new Chess(puzzle.fen);
  for (const u of line) tryMove(chess, u);
  const before = new Chess(chess.fen());
  const move = tryMove(chess, candidate);
  if (!move) return { correct: false, done: false, feedback: t('Lance ilegal.'), autoNotes: [] };

  const idx = line.length;
  const onScript = line.every((u, i) => u === puzzle.solution[i]);

  if (puzzle.mateIn) {
    const remaining = puzzle.mateIn - playerMovesMade(line);
    const isMate = chess.isCheckmate();
    const forces = isMate || (remaining > 1 && defenderLosesIn(chess, remaining - 1));
    if (!forces) {
      return {
        correct: false,
        done: false,
        feedback: t('«{san}» é legal, mas não força o xeque-mate {v}.', { san: move.san, v: remaining === 1 ? t('neste lance') : t('em {n} lances', { n: remaining }) }),
        autoNotes: autoNotesFor(before, move),
      };
    }
    if (isMate) return { correct: true, done: true, feedback: t('Xeque-mate!'), autoNotes: [] };
    // Escolhe a resposta: a do roteiro, se ainda for legal; senão a defesa mais resistente.
    const scripted = onScript && moveToUci(move) === puzzle.solution[idx] ? puzzle.solution[idx + 1] : undefined;
    const legalReplies = chess.moves({ verbose: true });
    let reply = scripted && legalReplies.some((r) => moveToUci(r) === scripted) ? scripted : undefined;
    if (!reply) {
      let worst = -1;
      for (const r of legalReplies) {
        chess.move(r);
        const d = mateDistance(chess, remaining - 1);
        chess.undo();
        if (d > worst) {
          worst = d;
          reply = moveToUci(r);
        }
      }
    }
    return { correct: true, done: false, reply, feedback: t('Boa! Continue.'), autoNotes: [] };
  }

  const expected = [puzzle.solution[idx], ...(puzzle.alternatives?.[idx] ?? [])];
  if (!onScript || !expected.includes(moveToUci(move))) {
    return {
      correct: false,
      done: false,
      feedback: t('«{san}» é legal, mas não é a melhor continuação. Objetivo: {goal}', { san: move.san, goal: puzzle.goal }),
      autoNotes: autoNotesFor(before, move),
    };
  }
  const reply = puzzle.solution[idx + 1];
  const done = idx + 1 >= puzzle.solution.length;
  return { correct: true, done, reply: done ? undefined : reply, feedback: done ? t('Resolvido!') : t('Isso! Continue.'), autoNotes: [] };
}

/**
 * Confere uma linha completa (lances do jogador + respostas). Usado pelo servidor.
 * As respostas precisam ser exatamente as que o próprio verificador escolheria.
 */
export function verifySolution(puzzle: Puzzle, moves: string[]): boolean {
  const line: string[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    const res = evaluateAttempt(puzzle, line, moves[i]);
    if (!res.correct) return false;
    line.push(moves[i]);
    if (res.done) return line.length === moves.length;
    if (!res.reply || moves[i + 1] !== res.reply) return false;
    line.push(res.reply);
  }
  return false;
}
