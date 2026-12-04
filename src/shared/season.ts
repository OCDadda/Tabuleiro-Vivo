/**
 * Temporada atual. O passe de cada temporada é um produto à parte; ao trocar
 * de temporada, crie a próxima aqui (novo id, datas e moldura exclusiva).
 */
export interface Season {
  id: string;
  name: string;
  /** Início e fim (inclusive o dia de início, exclusive o de fim), em UTC. */
  startsAt: number;
  endsAt: number;
  /** "28 de fevereiro" — usado nos textos. */
  endsLabel: string;
  /** Item cosmético exclusivo de quem tem o passe. */
  frameId: string;
}

export const CURRENT_SEASON: Season = {
  id: 't1',
  name: 'Temporada 1',
  startsAt: Date.UTC(2026, 11, 1),
  endsAt: Date.UTC(2027, 2, 1),
  endsLabel: '28 de fevereiro de 2027',
  frameId: 'frame.temporada-1',
};

export function seasonActive(s: Season, now = Date.now()): boolean {
  return now >= s.startsAt && now < s.endsAt;
}
