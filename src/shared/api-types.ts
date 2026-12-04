export interface LedgerEntry {
  id: string;
  ts: number;
  /** positivo = recompensa, negativo = gasto */
  amount: number;
  reason: string;
  ref?: string;
}

export interface ChallengeState {
  id: string;
  title: string;
  description: string;
  progress: number;
  goal: number;
  reward: number;
  claimed: boolean;
}

export interface WalletState {
  playerId: string;
  balance: number;
  /** Louros: saldo separado, não conversível. */
  seasonPoints: number;
  owned: string[];
  ledger: LedgerEntry[];
  solvedPuzzles: string[];
  challenges: ChallengeState[];
  gameRewardsToday: number;
  gameRewardCap: number;
  /** Assinante: problemas sem limite diário. */
  subscriber: boolean;
  /** Tem o passe da temporada atual (recompensas rendem mais). */
  seasonPass?: boolean;
  /** Problemas abertos hoje (horário de Brasília) e o limite do dia (null = sem limite). */
  puzzlesToday: { used: number; limit: number | null; ids: string[] };
}

export interface PuzzleOpenResult {
  allowed: boolean;
  wallet: WalletState;
}

export interface GameRewardRequest {
  mode: 'ai' | 'local';
  aiLevel?: number;
  playerColor?: 'w' | 'b';
  /** Lances em UCI desde a posição inicial. O servidor re-joga tudo. */
  moves: string[];
}

export interface PuzzleRewardRequest {
  puzzleId: string;
  /** Lances do jogador e respostas, em UCI. O servidor confere. */
  moves: string[];
}

export interface RewardResult {
  granted: number;
  reason: string;
  wallet: WalletState;
  /** Itens desbloqueados por conquista nesta recompensa (ex.: avatar de treinador). */
  unlocked?: string[];
}

export type PremiumKind = 'subscription' | 'seasonPass' | 'bundle' | 'quartzo';

export interface StoreProduct {
  id: string;
  kind: PremiumKind;
  name: string;
  description: string;
  /** Centavos na moeda da vitrine. */
  amount: number;
  interval: 'month' | 'year' | null;
  quartzo: number | null;
  bundleId: string | null;
  seasonId: string | null;
  badge: string | null;
  /** O jogador já tem tudo deste produto (pacote completo ou passe). */
  owned: boolean;
}

export interface StoreCatalog {
  /** false = pagamentos ainda desligados no servidor ("em breve"). */
  enabled: boolean;
  currency: 'brl' | 'usd';
  currencies: ('brl' | 'usd')[];
  season: { id: string; name: string; endsAt: number; frameId: string };
  products: StoreProduct[];
}

export interface BillingState {
  enabled: boolean;
  subscriber: boolean;
  subscriberUntil: number | null;
  subscription: { productId: string; status: string; currentPeriodEnd: number; cancelAtPeriodEnd: boolean } | null;
  passes: string[];
  purchases: { id: string; productId: string; name: string; amount: number; currency: string; status: 'paid' | 'refunded'; createdAt: number }[];
  canManage: boolean;
}
