/**
 * IA simples: busca negamax com poda alfa-beta, avaliação por material e
 * tabelas de posição. NÃO é um motor profissional — serve para partidas
 * casuais. Os lances são gerados e validados pela chess.js.
 */
import { Chess, type Move, type PieceSymbol } from 'chess.js';

export type AiLevel = 1 | 2 | 3 | 4;

export const AI_LEVELS: { level: AiLevel; name: string; description: string }[] = [
  { level: 1, name: 'Aprendiz', description: 'Comete erros com frequência. Ótimo para começar.' },
  { level: 2, name: 'Curioso', description: 'Enxerga capturas simples e ameaças diretas.' },
  { level: 3, name: 'Estrategista', description: 'Calcula alguns lances à frente.' },
  { level: 4, name: 'Desafiador', description: 'Calcula mais fundo e confere trocas.' },
];

const VAL: Record<PieceSymbol, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

// Tabelas de posição (visão das brancas, a8 primeiro). Valores pequenos e simples.
const PST: Record<PieceSymbol, number[]> = {
  p: [
    0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5,
    0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0,
  ],
  n: [
    -50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20,
    20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50,
    -40, -30, -30, -30, -30, -40, -50,
  ],
  b: [
    -20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10,
    5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10,
    -10, -10, -10, -10, -20,
  ],
  r: [
    0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0,
    0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0,
  ],
  q: [
    -20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5,
    0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20,
  ],
  k: [
    -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10,
    20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20,
  ],
};

const MATE = 1_000_000;

/** Avaliação estática do ponto de vista de quem joga. */
export function evaluate(chess: Chess): number {
  let score = 0;
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[r][f];
      if (!p) continue;
      const idx = p.color === 'w' ? r * 8 + f : (7 - r) * 8 + f;
      const v = VAL[p.type] + PST[p.type][idx];
      score += p.color === 'w' ? v : -v;
    }
  }
  return chess.turn() === 'w' ? score : -score;
}

function orderMoves(moves: Move[]): Move[] {
  const scoreOf = (m: Move) =>
    (m.captured ? 10 * VAL[m.captured] - VAL[m.piece] : 0) + (m.promotion ? VAL[m.promotion] : 0) + (m.san.includes('+') ? 50 : 0);
  return moves.sort((a, b) => scoreOf(b) - scoreOf(a));
}

interface SearchCtx {
  deadline: number;
  nodes: number;
  aborted: boolean;
}

function quiesce(chess: Chess, alpha: number, beta: number, ctx: SearchCtx, depth: number): number {
  ctx.nodes++;
  const stand = evaluate(chess);
  if (stand >= beta) return beta;
  if (alpha < stand) alpha = stand;
  if (depth <= 0) return alpha;
  const captures = orderMoves(chess.moves({ verbose: true }).filter((m) => m.captured));
  for (const m of captures) {
    chess.move(m);
    const score = -quiesce(chess, -beta, -alpha, ctx, depth - 1);
    chess.undo();
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }
  return alpha;
}

function negamax(chess: Chess, depth: number, alpha: number, beta: number, ply: number, ctx: SearchCtx, useQ: boolean): number {
  ctx.nodes++;
  if ((ctx.nodes & 255) === 0 && Date.now() > ctx.deadline) ctx.aborted = true;
  if (ctx.aborted) return 0;

  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return chess.inCheck() ? -MATE + ply : 0;
  if (chess.isInsufficientMaterial()) return 0;
  if (depth === 0) return useQ ? quiesce(chess, alpha, beta, ctx, 4) : evaluate(chess);

  let best = -Infinity;
  for (const m of orderMoves(moves)) {
    chess.move(m);
    const score = -negamax(chess, depth - 1, -beta, -alpha, ply + 1, ctx, useQ);
    chess.undo();
    if (score > best) best = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return best;
}

export interface AiChoice {
  uci: string;
  nodes: number;
}

/**
 * Escolhe um lance para a posição `fen`. `random` é uma função [0,1) — injetável nos testes.
 */
export function chooseMove(fen: string, level: AiLevel, random: () => number = Math.random, timeLimitMs = 2500): AiChoice | null {
  const chess = new Chess(fen);
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return null;

  const depth = { 1: 1, 2: 2, 3: 3, 4: 3 }[level];
  const useQ = level >= 4;
  const noise = { 1: 260, 2: 60, 3: 15, 4: 0 }[level];
  // Nível 1 às vezes faz um lance qualquer, de propósito.
  if (level === 1 && random() < 0.25) {
    const m = moves[Math.floor(random() * moves.length)];
    return { uci: `${m.from}${m.to}${m.promotion ?? ''}`, nodes: 1 };
  }

  const ctx: SearchCtx = { deadline: Date.now() + timeLimitMs, nodes: 0, aborted: false };
  // Aprofundamento iterativo: se o tempo acabar, usa a última profundidade concluída.
  let bestMove = moves[0];
  let ordered = orderMoves(moves);
  for (let d = 1; d <= depth; d++) {
    let iterBest = ordered[0];
    let iterScore = -Infinity;
    const scored: { m: Move; s: number }[] = [];
    for (const m of ordered) {
      chess.move(m);
      let score = -negamax(chess, d - 1, -Infinity, Infinity, 1, ctx, useQ && d === depth);
      chess.undo();
      if (ctx.aborted) break;
      scored.push({ m, s: score });
      if (Math.abs(score) < MATE / 2) score += (random() - 0.5) * 2 * noise;
      if (score > iterScore) {
        iterScore = score;
        iterBest = m;
      }
    }
    if (ctx.aborted) break;
    bestMove = iterBest;
    // Próxima iteração começa pelos melhores lances desta.
    ordered = scored.sort((a, b) => b.s - a.s).map((x) => x.m);
  }
  return { uci: `${bestMove.from}${bestMove.to}${bestMove.promotion ?? ''}`, nodes: ctx.nodes };
}
