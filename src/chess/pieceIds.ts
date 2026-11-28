/**
 * Identidade estável das peças entre lances, para que a interface consiga
 * animar a peça certa deslizando de uma casa para outra.
 */
import { Chess, type Move, type Square } from 'chess.js';

export type PieceIdMap = Partial<Record<Square, string>>;

export function initialIds(chess: Chess): PieceIdMap {
  const ids: PieceIdMap = {};
  for (const row of chess.board()) for (const p of row) if (p) ids[p.square] = `${p.color}${p.type}-${p.square}`;
  return ids;
}

export function applyMoveToIds(ids: PieceIdMap, m: Move): PieceIdMap {
  const next = { ...ids };
  const id = next[m.from] ?? `${m.color}${m.piece}-${m.from}`;
  delete next[m.from];
  if (m.flags.includes('e')) {
    const capSq = `${m.to[0]}${m.from[1]}` as Square;
    delete next[capSq];
  }
  // Promoção ganha um novo id para a nova peça "nascer" na casa.
  next[m.to] = m.promotion ? `${id}=${m.promotion}` : id;
  if (m.flags.includes('k') || m.flags.includes('q')) {
    const rank = m.from[1];
    const rf = (m.flags.includes('k') ? `h${rank}` : `a${rank}`) as Square;
    const rt = (m.flags.includes('k') ? `f${rank}` : `d${rank}`) as Square;
    const rid = next[rf];
    delete next[rf];
    if (rid) next[rt] = rid;
  }
  return next;
}

export function idsForHistory(startFen: string, moves: Move[]): PieceIdMap {
  let ids = initialIds(new Chess(startFen));
  for (const m of moves) ids = applyMoveToIds(ids, m);
  return ids;
}
