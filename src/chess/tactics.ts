/**
 * Detecção de eventos de um lance real, usada pelas animações contextuais.
 * Tudo é calculado a partir da posição verdadeira após o lance — nada é
 * exibido "por sorteio".
 */
import { Chess, type Move, type Square, type Color, type PieceSymbol } from 'chess.js';
import { PIECE_VALUE, findKing, opposite, boardResult, type EndReason } from './core';

export type TacticalEvent =
  | { type: 'capture'; square: Square; captured: PieceSymbol; enPassant: boolean }
  | { type: 'castle'; side: 'k' | 'q'; color: Color; kingFrom: Square; kingTo: Square; rookFrom: Square; rookTo: Square }
  | { type: 'promotion'; square: Square; piece: PieceSymbol; color: Color }
  | { type: 'check'; kingSquare: Square; attackers: Square[]; checkers: { square: Square; piece: PieceSymbol }[] }
  | { type: 'fork'; attacker: Square; piece: PieceSymbol; targets: Square[] }
  | { type: 'checkmate'; kingSquare: Square; matingSquare: Square; matingPiece: PieceSymbol; winner: Color }
  | { type: 'draw'; reason: EndReason };

function pieceAt(chess: Chess, sq: Square) {
  return chess.get(sq) || null;
}

/**
 * Um garfo real: a peça que acabou de se mover ataca, ao mesmo tempo, duas ou
 * mais peças importantes (cavalo ou maior, incluindo o rei) e cada ameaça é
 * concreta — o alvo é o rei, vale mais que o atacante, ou está desprotegido.
 * Também exige que a peça atacante não possa simplesmente ser capturada de graça.
 */
export function detectFork(after: Chess, move: Move): { attacker: Square; piece: PieceSymbol; targets: Square[] } | null {
  const us = move.color;
  const them = opposite(us);
  const attackerSq = move.to;
  const attacker = pieceAt(after, attackerSq);
  if (!attacker || attacker.color !== us) return null;
  const attackerValue = PIECE_VALUE[attacker.type];

  // A peça do garfo pode ser capturada sem custo?
  const defenders = after.attackers(attackerSq, us);
  const enemyAttackers = after.attackers(attackerSq, them);
  const capturers = enemyAttackers.filter((sq) => {
    const p = pieceAt(after, sq)!;
    // O rei não pode capturar uma peça defendida.
    return !(p.type === 'k' && defenders.length > 0);
  });
  if (capturers.length > 0) {
    if (defenders.length === 0) return null;
    const cheapest = Math.min(...capturers.map((sq) => PIECE_VALUE[pieceAt(after, sq)!.type]));
    if (cheapest < attackerValue) return null;
  }

  const targets: Square[] = [];
  for (const row of after.board()) {
    for (const p of row) {
      if (!p || p.color !== them) continue;
      if (PIECE_VALUE[p.type] < 3) continue; // peões não contam como alvo importante
      const attackersOfTarget = after.attackers(p.square, us);
      if (!attackersOfTarget.includes(attackerSq)) continue;
      const isKing = p.type === 'k';
      const undefended = after.attackers(p.square, them).length === 0;
      const worthMore = PIECE_VALUE[p.type] > attackerValue;
      if (isKing || undefended || worthMore) targets.push(p.square);
    }
  }
  if (targets.length < 2) return null;
  return { attacker: attackerSq, piece: attacker.type, targets };
}

/** Lista os eventos relevantes do lance `move`, dada a posição `after` (já com o lance aplicado). */
export function detectEvents(after: Chess, move: Move): TacticalEvent[] {
  const events: TacticalEvent[] = [];

  if (move.captured) {
    events.push({ type: 'capture', square: move.to, captured: move.captured, enPassant: move.flags.includes('e') });
  }

  if (move.flags.includes('k') || move.flags.includes('q')) {
    const side = move.flags.includes('k') ? 'k' : 'q';
    const rank = move.color === 'w' ? '1' : '8';
    events.push({
      type: 'castle',
      side,
      color: move.color,
      kingFrom: move.from,
      kingTo: move.to,
      rookFrom: `${side === 'k' ? 'h' : 'a'}${rank}` as Square,
      rookTo: `${side === 'k' ? 'f' : 'd'}${rank}` as Square,
    });
  }

  if (move.promotion) {
    events.push({ type: 'promotion', square: move.to, piece: move.promotion, color: move.color });
  }

  const them = opposite(move.color);
  if (after.isCheckmate()) {
    const kingSquare = findKing(after, them)!;
    // Em xeque descoberto, quem dá o mate não é a peça que se moveu.
    const checkers = after.attackers(kingSquare, move.color);
    const matingSquare = checkers.includes(move.to) ? move.to : checkers[0] ?? move.to;
    events.push({
      type: 'checkmate',
      kingSquare,
      matingSquare,
      matingPiece: pieceAt(after, matingSquare)?.type ?? move.piece,
      winner: move.color,
    });
    return events;
  }

  if (after.inCheck()) {
    const kingSquare = findKing(after, them)!;
    const attackers = after.attackers(kingSquare, move.color);
    events.push({
      type: 'check',
      kingSquare,
      attackers,
      checkers: attackers.map((sq) => ({ square: sq, piece: pieceAt(after, sq)!.type })),
    });
  }

  const fork = detectFork(after, move);
  if (fork) events.push({ type: 'fork', ...fork });

  const res = boardResult(after);
  if (res && res.winner === null) events.push({ type: 'draw', reason: res.reason });

  return events;
}

/**
 * Mate "da dama": a peça que deu o xeque-mate é uma dama (incluindo uma
 * recém-promovida). Usado para a cena especial opcional.
 */
export function isQueenMate(events: TacticalEvent[]): boolean {
  return events.some((e) => e.type === 'checkmate' && e.matingPiece === 'q');
}
