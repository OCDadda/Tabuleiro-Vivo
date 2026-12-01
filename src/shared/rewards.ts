/** Regras de recompensa. Aplicadas e conferidas pelo servidor. */
export const STARTER_GRANT = 150;
/** Problemas novos por dia sem assinatura (abrir um problema conta; reabrir o mesmo no dia, não). */
export const FREE_DAILY_PUZZLES = 5;
export const DAILY_GAME_REWARD_CAP = 8;
export const MIN_PLIES_FOR_GAME_REWARD = 10;

export function puzzleReward(difficulty: number): number {
  return [0, 5, 8, 12, 15][Math.max(1, Math.min(4, Math.round(difficulty)))];
}

export type GameOutcomeForPlayer = 'win' | 'draw' | 'loss';

export function gameReward(mode: 'ai' | 'local', outcome: GameOutcomeForPlayer, aiLevel = 1): number {
  // Partidas locais não provam quem venceu: recompensa só de participação.
  if (mode === 'local') return 2;
  if (outcome === 'win') return 5 + aiLevel * 5;
  if (outcome === 'draw') return 4;
  return 1;
}

export type ChallengeCounter = 'puzzles' | 'aiWinsL2' | 'finished';

export interface DailyChallengeDef {
  id: string;
  title: string;
  description: string;
  goal: number;
  reward: number;
  counter: ChallengeCounter;
}

export const DAILY_CHALLENGES: DailyChallengeDef[] = [
  { id: 'daily.puzzles3', title: 'Mente afiada', description: 'Resolva 3 problemas táticos hoje.', goal: 3, reward: 20, counter: 'puzzles' },
  { id: 'daily.aiwin', title: 'Desafie a máquina', description: 'Vença a IA no nível 2 ou superior.', goal: 1, reward: 25, counter: 'aiWinsL2' },
  { id: 'daily.finish2', title: 'Até o fim', description: 'Termine 2 partidas por xeque-mate ou empate.', goal: 2, reward: 10, counter: 'finished' },
];
