import { t } from '../i18n';
/**
 * Torneios e eventos — ESTRUTURA FUTURA, ainda não implementada.
 *
 * Regras de design já decididas:
 * - Sem taxa de inscrição em dinheiro, sem apostas, sem prêmios em dinheiro.
 * - Recompensas são virtuais e não conversíveis: títulos, troféus, itens
 *   cosméticos e Louros (pontos de temporada).
 * - Louros ficam num saldo SEPARADO do Quartzo e não podem ser sacados,
 *   transferidos, vendidos nem trocados por Quartzo.
 * - Resultados precisam vir de partidas validadas pelo servidor online.
 */
export type TournamentFormat = 'arena' | 'swiss' | 'knockout';

export type TournamentReward =
  | { kind: 'title'; titleId: string; label: string }
  | { kind: 'trophy'; trophyId: string; label: string }
  | { kind: 'cosmetic'; itemId: string }
  | { kind: 'seasonPoints'; amount: number };

export interface Tournament {
  id: string;
  name: string;
  format: TournamentFormat;
  startsAt: string;
  timeControl: { initialMs: number; incrementMs: number };
  rewardsByPlacement: { fromPlace: number; toPlace: number; rewards: TournamentReward[] }[];
}

export interface TournamentService {
  readonly available: boolean;
  list(): Promise<Tournament[]>;
  join(id: string): Promise<void>;
}

export const tournamentService: TournamentService = {
  available: false,
  list: () => Promise.resolve([]),
  join: () => Promise.reject(new Error(t('Torneios ainda não estão disponíveis.'))),
};
