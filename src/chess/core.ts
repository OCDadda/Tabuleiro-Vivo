/**
 * Núcleo de regras. Toda validação de lances é feita pela biblioteca chess.js;
 * este módulo só oferece utilitários em cima dela e não depende da interface.
 */
import { getLang } from '../i18n';
import { Chess, type Move, type Square, type Color, type PieceSymbol } from 'chess.js';

export { Chess };
export type { Move, Square, Color, PieceSymbol };

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const PIECE_VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

export const PIECE_NAME_PT: Record<PieceSymbol, string> = {
  p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei',
};

export const COLOR_NAME_PT: Record<Color, string> = { w: 'Brancas', b: 'Pretas' };

export function opposite(c: Color): Color {
  return c === 'w' ? 'b' : 'w';
}

export function squareToCoords(sq: Square): { file: number; rank: number } {
  return { file: sq.charCodeAt(0) - 97, rank: Number(sq[1]) - 1 };
}

export function coordsToSquare(file: number, rank: number): Square {
  return `${FILES[file]}${rank + 1}` as Square;
}

export function allSquares(): Square[] {
  const out: Square[] = [];
  for (let r = 7; r >= 0; r--) for (let f = 0; f < 8; f++) out.push(coordsToSquare(f, r));
  return out;
}

export function moveToUci(m: Pick<Move, 'from' | 'to' | 'promotion'>): string {
  return `${m.from}${m.to}${m.promotion ?? ''}`;
}

export function parseUci(uci: string): { from: Square; to: Square; promotion?: PieceSymbol } {
  return {
    from: uci.slice(0, 2) as Square,
    to: uci.slice(2, 4) as Square,
    promotion: (uci[4] as PieceSymbol) || undefined,
  };
}

/** Aplica um lance UCI e devolve o Move, ou null se for ilegal (nunca lança). */
export function tryMove(chess: Chess, uci: string): Move | null {
  try {
    return chess.move(parseUci(uci));
  } catch {
    return null;
  }
}

export function findKing(chess: Chess, color: Color): Square | null {
  const board = chess.board();
  for (const row of board) for (const p of row) if (p && p.type === 'k' && p.color === color) return p.square;
  return null;
}

export type EndReason =
  | 'checkmate'
  | 'stalemate'
  | 'threefold'
  | 'insufficient'
  | 'fifty'
  | 'timeout'
  | 'timeout-draw'
  | 'resign'
  | 'agreement';

export interface GameResult {
  result: '1-0' | '0-1' | '1/2-1/2';
  winner: Color | null;
  reason: EndReason;
}

export const END_REASON_PT: Record<EndReason, string> = {
  checkmate: 'Xeque-mate',
  stalemate: 'Afogamento',
  threefold: 'Repetição tripla',
  insufficient: 'Material insuficiente',
  fifty: 'Regra dos 50 lances',
  timeout: 'Tempo esgotado',
  'timeout-draw': 'Tempo esgotado sem material para mate',
  resign: 'Abandono',
  agreement: 'Acordo',
};

/** Resultado segundo as regras do tabuleiro (sem relógio). */
export function boardResult(chess: Chess): GameResult | null {
  if (chess.isCheckmate()) {
    const winner = opposite(chess.turn());
    return { result: winner === 'w' ? '1-0' : '0-1', winner, reason: 'checkmate' };
  }
  if (chess.isStalemate()) return { result: '1/2-1/2', winner: null, reason: 'stalemate' };
  if (chess.isInsufficientMaterial()) return { result: '1/2-1/2', winner: null, reason: 'insufficient' };
  if (chess.isThreefoldRepetition()) return { result: '1/2-1/2', winner: null, reason: 'threefold' };
  if (chess.isDrawByFiftyMoves()) return { result: '1/2-1/2', winner: null, reason: 'fifty' };
  return null;
}

/**
 * Quando o tempo de `flagged` acaba: perde, a menos que o adversário não tenha
 * material suficiente para dar mate (regra FIDE simplificada: só rei, ou rei + uma peça menor).
 */
export function timeoutResult(chess: Chess, flagged: Color): GameResult {
  const winner = opposite(flagged);
  const pieces = chess.board().flat().filter((p) => p && p.color === winner && p.type !== 'k');
  const cannotMate = pieces.length === 0 || (pieces.length === 1 && (pieces[0]!.type === 'n' || pieces[0]!.type === 'b'));
  if (cannotMate) return { result: '1/2-1/2', winner: null, reason: 'timeout-draw' };
  return { result: winner === 'w' ? '1-0' : '0-1', winner, reason: 'timeout' };
}

const PT_LETTERS: Record<string, string> = { K: 'R', Q: 'D', R: 'T', B: 'B', N: 'C' };

/** Converte SAN internacional (Nf3) para notação portuguesa (Cf3). */
export function sanToPortuguese(san: string): string {
  return san.replace(/[KQRBN]/g, (ch) => PT_LETTERS[ch] ?? ch);
}

const ES_LETTERS: Record<string, string> = { K: 'R', Q: 'D', R: 'T', B: 'A', N: 'C' };

/** 'pt' = notação do idioma (português: Cf3; espanhol: Cf3 com A de alfil; inglês: Nf3). */
export function formatSan(san: string, notation: 'pt' | 'intl'): string {
  if (notation !== 'pt') return san;
  const lang = getLang();
  if (lang === 'en') return san;
  if (lang === 'es') return san.replace(/[KQRBN]/g, (ch) => ES_LETTERS[ch] ?? ch);
  return sanToPortuguese(san);
}

/** Monta um Chess a partir de uma posição e lista de lances UCI. Retorna null se algum for ilegal. */
export function replay(uciMoves: string[], fen = START_FEN): Chess | null {
  let chess: Chess;
  try {
    chess = new Chess(fen);
  } catch {
    return null;
  }
  for (const u of uciMoves) if (!tryMove(chess, u)) return null;
  return chess;
}
