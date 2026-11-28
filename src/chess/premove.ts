/**
 * Pré-lances: o jogador escolhe o próximo lance enquanto o adversário pensa.
 * Como a posição ainda vai mudar, os destinos são calculados "como se fosse a
 * vez dele", mais as capturas diagonais de peão (que dependem do lance do
 * adversário). Na hora de executar, o lance é conferido de novo com as
 * regras de verdade — se não for legal, o pré-lance é cancelado.
 */
import { Chess, type Color, type Square } from 'chess.js';
import { FILES } from './core';

export function premoveDests(fen: string, color: Color): Map<Square, Square[]> {
  const out = new Map<Square, Set<Square>>();
  const add = (from: Square, to: Square) => {
    if (!out.has(from)) out.set(from, new Set());
    out.get(from)!.add(to);
  };
  const parts = fen.split(' ');
  parts[1] = color;
  parts[3] = '-';
  let chess: Chess | null = null;
  try {
    chess = new Chess(parts.join(' '));
  } catch {
    chess = null;
  }
  if (chess) for (const m of chess.moves({ verbose: true })) add(m.from, m.to);

  // Capturas de peão em diagonal: podem ficar possíveis depois do lance do adversário.
  const board = (chess ?? new Chess(fen)).board();
  for (const row of board) {
    for (const p of row) {
      if (!p || p.color !== color || p.type !== 'p') continue;
      const f = p.square.charCodeAt(0) - 97;
      const r = Number(p.square[1]);
      const nr = color === 'w' ? r + 1 : r - 1;
      if (nr < 1 || nr > 8) continue;
      for (const df of [-1, 1]) {
        const nf = f + df;
        if (nf < 0 || nf > 7) continue;
        const target = `${FILES[nf]}${nr}` as Square;
        const occupant = (chess ?? new Chess(fen)).get(target);
        if (!occupant || occupant.color !== color) add(p.square, target);
      }
    }
  }
  return new Map([...out].map(([k, v]) => [k, [...v]]));
}
