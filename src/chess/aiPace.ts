/**
 * Quanto tempo a IA "pensa" antes de jogar, para parecer um adversário de
 * verdade (e dar tempo de armar pré-lances). Não muda a força da IA — só o
 * ritmo. Abertura e lances forçados são mais rápidos; com relógio, nunca
 * gasta mais que 1/25 do tempo restante.
 */
export type AiSpeed = 'rapida' | 'natural' | 'pensativa';

export const AI_SPEED_LABEL: Record<AiSpeed, string> = {
  rapida: 'Rápida',
  natural: 'Natural',
  pensativa: 'Pensativa',
};

const RANGE: Record<AiSpeed, [number, number]> = {
  rapida: [250, 350],
  natural: [800, 1600],
  pensativa: [1600, 2600],
};

export function aiThinkMs(speed: AiSpeed, plies: number, legalMoves: number, remainingMs: number | null, rand = Math.random): number {
  const [base, spread] = RANGE[speed] ?? RANGE.natural;
  let ms = base + rand() * spread;
  if (plies < 6) ms *= 0.55; // lances de abertura saem mais rápido
  if (legalMoves <= 2) ms *= 0.4; // lance praticamente forçado
  if (remainingMs !== null && remainingMs > 0) ms = Math.min(ms, remainingMs / 25);
  return Math.round(ms);
}
