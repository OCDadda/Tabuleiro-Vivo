/**
 * Limite diário de problemas: sem assinatura, FREE_DAILY_PUZZLES problemas novos por dia
 * (abrir conta; reabrir o mesmo no dia, não). O servidor é quem decide; sem servidor
 * (versão de demonstração ou fora do ar), a conta é feita no navegador.
 */
import { useStore } from '../state/store';
import { economy } from '../services/economy';
import { load, save } from '../services/storage';
import { FREE_DAILY_PUZZLES } from '../shared/rewards';

const KEY = 'puzzleDay';

function brDate() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
}

function localDay(): { date: string; ids: string[] } {
  const d = load(KEY, { date: '', ids: [] as string[] });
  return d.date === brDate() ? d : { date: brDate(), ids: [] };
}

export interface PuzzleQuota {
  subscriber: boolean;
  used: number;
  /** null = sem limite (assinante). */
  limit: number | null;
  ids: string[];
  left: number;
}

export function usePuzzleQuota() {
  const store = useStore();
  const { wallet, walletStatus } = store;
  const online = walletStatus === 'ready' && !!wallet;
  const day = online ? wallet!.puzzlesToday : (() => {
    const l = localDay();
    return { used: l.ids.length, limit: FREE_DAILY_PUZZLES, ids: l.ids };
  })();
  const quota: PuzzleQuota = {
    subscriber: online && wallet!.subscriber,
    used: day.used,
    limit: day.limit,
    ids: day.ids,
    left: day.limit === null ? Infinity : Math.max(0, day.limit - day.used),
  };

  /** Pede para abrir um problema; responde se pode. */
  async function open(puzzleId: string): Promise<boolean> {
    if (online) {
      try {
        const r = await economy.openPuzzle(puzzleId);
        store.setWallet(r.wallet);
        return r.allowed;
      } catch {
        /* servidor caiu no meio: segue a conta local */
      }
    }
    const l = localDay();
    if (l.ids.includes(puzzleId)) return true;
    if (l.ids.length >= FREE_DAILY_PUZZLES) return false;
    save(KEY, { date: l.date, ids: [...l.ids, puzzleId] });
    return true;
  }

  return { quota, open, canOpen: (id: string) => quota.limit === null || quota.ids.includes(id) || quota.left > 0 };
}

/** Tempo até a meia-noite de Brasília, para "Volta em 6 h". */
export function untilMidnightBR(): string {
  const now = new Date();
  const br = new Date(now.toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
  const mins = 24 * 60 - (br.getHours() * 60 + br.getMinutes());
  const h = Math.floor(mins / 60);
  return h >= 1 ? `${h} h` : `${mins} min`;
}
