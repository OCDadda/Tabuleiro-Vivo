/**
 * Cliente da economia. O saldo, os itens obtidos e as recompensas vêm SEMPRE
 * do servidor (server/index.ts). Se ele estiver fora do ar, a loja fica
 * indisponível — o navegador nunca inventa saldo nem confirma compras.
 */
import type { CatalogItem } from '../shared/catalog';
import type { BillingState, StoreCatalog } from '../shared/api-types';
import type { GameRewardRequest, PuzzleOpenResult, PuzzleRewardRequest, RewardResult, WalletState } from '../shared/api-types';
import { authProvider } from './auth';

import { t } from '../i18n';
export class EconomyError extends Error {
  constructor(message: string, public code: string, public offline = false) {
    super(message);
  }
}

const BASE = (import.meta.env.VITE_ECONOMY_URL as string | undefined) ?? '/api';

/** Build de demonstração sem servidor (ex.: página compartilhada): loja e moedas desligadas. */
export const ECONOMY_DISABLED = import.meta.env.VITE_ECONOMY_MODE === 'disabled';
export const ECONOMY_DISABLED_MESSAGE = 'Nesta versão de demonstração compartilhada, a loja e as moedas estão desativadas.';

async function call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  if (ECONOMY_DISABLED) throw new EconomyError(t(ECONOMY_DISABLED_MESSAGE), 'disabled', true);
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...authProvider.authHeaders() },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new EconomyError(t('Não foi possível falar com o servidor da economia.'), 'offline', true);
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* corpo vazio ou proxy sem servidor */
  }
  if (!res.ok) {
    const err = data as { error?: string; code?: string } | null;
    // O proxy do Vite responde 500/502/504 quando o servidor não está rodando.
    const offline = !err?.code && res.status >= 500;
    throw new EconomyError(
      offline ? t('O servidor da economia não está respondendo.') : err?.error ?? t('Erro {status}', { status: res.status }),
      err?.code ?? (offline ? 'offline' : 'http'),
      offline,
    );
  }
  return data as T;
}

export const economy = {
  wallet: () => call<WalletState>('GET', '/wallet'),
  catalog: () => call<CatalogItem[]>('GET', '/catalog'),
  purchase: (itemId: string) => call<{ wallet: WalletState; item: CatalogItem }>('POST', '/purchase', { itemId }),
  purchaseBundle: (bundleId: string) => call<{ wallet: WalletState; items: CatalogItem[] }>('POST', '/purchase-bundle', { bundleId }),
  rewardPuzzle: (req: PuzzleRewardRequest) => call<RewardResult>('POST', '/rewards/puzzle', req),
  openPuzzle: (puzzleId: string) => call<PuzzleOpenResult>('POST', '/puzzles/open', { puzzleId }),
  rewardGame: (req: GameRewardRequest) => call<RewardResult>('POST', '/rewards/game', req),
  claimChallenge: (challengeId: string) => call<RewardResult>('POST', '/challenges/claim', { challengeId }),
};

/** Loja com dinheiro real (Stripe). O preço e a entrega são sempre do servidor. */
export const premium = {
  catalog: (currency: string) => call<StoreCatalog>('GET', `/store/products?currency=${encodeURIComponent(currency)}`),
  checkout: (productId: string, currency: string) => call<{ url: string }>('POST', '/checkout', { productId, currency }),
  portal: () => call<{ url: string }>('POST', '/billing/portal'),
  billing: () => call<BillingState>('GET', '/billing'),
};
