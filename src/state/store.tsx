import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DEFAULT_EQUIPPED, getItem, isFreeItem, type ItemKind } from '../shared/catalog';
import type { WalletState } from '../shared/api-types';
import { authProvider, type PlayerIdentity } from '../services/auth';
import { economy, EconomyError } from '../services/economy';
import { clearAll, load, save } from '../services/storage';
import { detectLang, setLang } from '../i18n';
import { localizeData } from '../i18n/data';
import { DEFAULT_SETTINGS, type LocalProfile, type PuzzleAttempt, type RecentGame, type Settings } from './types';
import { sound } from '../audio/sound';
import { effectiveMoveSound } from '../audio/packUnlock';
import { accountApi, ACCOUNTS_AVAILABLE, type MeResponse } from '../services/account';
import { online } from '../services/online';
import { supaAuth } from '../services/supabaseAuth';

export type WalletStatus = 'loading' | 'ready' | 'offline' | 'error';
export type AccountStatus = 'loading' | 'ready' | 'offline' | 'disabled';
export type AccountInfo = NonNullable<MeResponse['account']>;

interface Store {
  settings: Settings;
  updateSettings(patch: Partial<Settings>): void;
  identity: PlayerIdentity;
  rename(name: string): void;
  account: AccountInfo | null;
  accountStatus: AccountStatus;
  /** false quando o servidor guarda dados num arquivo que some a cada deploy. */
  accountPersistent: boolean;
  /** Aplica a resposta de /auth/* (entrar, criar conta, ajustes). */
  applyMe(me: MeResponse): void;
  refreshAccount(): Promise<void>;
  logout(): Promise<void>;
  profile: LocalProfile;
  /** Itens equipados efetivos: um item não obtido volta ao padrão gratuito. */
  equipped: Record<ItemKind, string>;
  equip(itemId: string): void;
  addRecentGame(g: RecentGame): void;
  recordPuzzleAttempt(a: PuzzleAttempt): void;
  wallet: WalletState | null;
  walletStatus: WalletStatus;
  walletError: string | null;
  refreshWallet(): Promise<void>;
  setWallet(w: WalletState): void;
  resetLocalData(): void;
  reducedMotion: boolean;
}

const Ctx = createContext<Store | null>(null);

const DEFAULT_PROFILE: LocalProfile = {
  equipped: DEFAULT_EQUIPPED,
  recentGames: [],
  puzzles: { history: [], solved: [], streak: 0, bestStreak: 0 },
};

function useSystemReducedMotion(): boolean {
  const [v, setV] = useState(() => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (typeof matchMedia === 'undefined') return;
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setV(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return v;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(() => load('settings', { ...DEFAULT_SETTINGS, lang: detectLang() }));
  setLang(settings.lang);
  localizeData();
  const [identity, setIdentity] = useState<PlayerIdentity>(() => authProvider.current());
  const [profile, setProfile] = useState<LocalProfile>(() => {
    const p = load('profile', DEFAULT_PROFILE);
    const equipped = { ...DEFAULT_EQUIPPED, ...p.equipped };
    // O padrão antigo era o Pergaminho: quem nunca trocou passa para o verde clássico (uma vez só).
    if ((p.boardDefault ?? 1) < 2 && equipped.board === 'board.pergaminho') equipped.board = DEFAULT_EQUIPPED.board;
    return { ...p, boardDefault: 2, equipped, puzzles: { ...DEFAULT_PROFILE.puzzles, ...p.puzzles } };
  });
  const [wallet, setWallet] = useState<WalletState | null>(null);
  const [walletStatus, setWalletStatus] = useState<WalletStatus>('loading');
  const [walletError, setWalletError] = useState<string | null>(null);
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [accountStatus, setAccountStatus] = useState<AccountStatus>(ACCOUNTS_AVAILABLE ? 'loading' : 'disabled');
  const [accountPersistent, setAccountPersistent] = useState(true);
  const systemReduced = useSystemReducedMotion();

  useEffect(() => save('settings', settings), [settings]);
  useEffect(() => save('profile', profile), [profile]);
  const activeMoveSound = effectiveMoveSound(settings.moveSound, wallet?.owned ?? []);
  useEffect(() => sound.configure(settings.sound, settings.volume, activeMoveSound), [settings.sound, settings.volume, activeMoveSound]);
  useEffect(() => sound.configurePacks(settings.packSounds ?? true), [settings.packSounds]);

  useEffect(() => {
    const root = document.documentElement;
    const theme =
      settings.uiTheme === 'system' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : settings.uiTheme;
    root.dataset.theme = theme;
  }, [settings.uiTheme]);
  useEffect(() => {
    document.documentElement.lang = settings.lang === 'pt' ? 'pt-BR' : settings.lang;
  }, [settings.lang]);

  const reducedMotion =
    settings.reducedMotion === 'always' || (settings.reducedMotion === 'system' && systemReduced) || !settings.animations;

  useEffect(() => {
    document.documentElement.dataset.motion = reducedMotion ? 'reduced' : 'full';
    document.documentElement.dataset.speed = settings.animSpeed;
  }, [reducedMotion, settings.animSpeed]);

  const refreshWallet = useCallback(async () => {
    try {
      const w = await economy.wallet();
      setWallet(w);
      setWalletStatus('ready');
      setWalletError(null);
    } catch (e) {
      const err = e as EconomyError;
      if (err.code === 'login_required') {
        // Este ID de visitante virou conta e a sessão expirou: segue como visitante novo.
        setIdentity(authProvider.newGuest());
        try {
          setWallet(await economy.wallet());
          setWalletStatus('ready');
          setWalletError(null);
          return;
        } catch {
          /* cai no erro abaixo */
        }
      }
      setWalletStatus(err.offline ? 'offline' : 'error');
      setWalletError(err.message);
    }
  }, []);

  const refreshAccount = useCallback(async () => {
    if (!ACCOUNTS_AVAILABLE) return;
    try {
      const me = await accountApi.me();
      setAccount(me.account);
      setAccountPersistent(me.persistent);
      setAccountStatus('ready');
    } catch {
      setAccountStatus('offline');
    }
  }, []);

  useEffect(() => {
    refreshWallet();
    refreshAccount();
  }, [refreshWallet, refreshAccount]);

  const applyMe = useCallback(
    (me: MeResponse) => {
      const wasLogged = !!account;
      setAccount(me.account);
      setAccountPersistent(me.persistent);
      setAccountStatus('ready');
      if (wasLogged !== !!me.account) online.resetConnection();
      refreshWallet();
    },
    [account, refreshWallet],
  );

  const logout = useCallback(async () => {
    await supaAuth.signOut();
    try {
      await accountApi.logout();
    } catch {
      /* mesmo offline, esquece a conta neste navegador */
    }
    // O ID de visitante antigo agora pertence à conta: começa um visitante novo.
    setIdentity(authProvider.newGuest());
    setAccount(null);
    online.resetConnection();
    refreshWallet();
  }, [refreshWallet]);

  // O login do Supabase chama applyMe; refs evitam reiniciar o cliente a cada render.
  const applyMeRef = useRef(applyMe);
  applyMeRef.current = applyMe;
  const accountRef = useRef(account);
  accountRef.current = account;
  useEffect(() => {
    if (accountStatus === 'loading') return;
    supaAuth.init(
      (me) => applyMeRef.current(me),
      () => !!accountRef.current,
    );
  }, [accountStatus]);

  // Nome mostrado: o da conta, quando houver.
  const effectiveIdentity = useMemo<PlayerIdentity>(
    () => (account ? { ...identity, displayName: account.username, isLocalDemo: false } : identity),
    [account, identity],
  );

  const equipped = useMemo(() => {
    const owned = new Set(wallet?.owned ?? []);
    const out = { ...DEFAULT_EQUIPPED };
    for (const kind of Object.keys(out) as ItemKind[]) {
      const id = profile.equipped[kind];
      const item = id ? getItem(id) : undefined;
      if (item && (isFreeItem(item) || owned.has(id))) out[kind] = id;
    }
    return out;
  }, [profile.equipped, wallet]);

  const store: Store = {
    settings,
    updateSettings: (patch) => setSettings((s) => ({ ...s, ...patch })),
    identity: effectiveIdentity,
    account,
    accountStatus,
    accountPersistent,
    applyMe,
    refreshAccount,
    logout,
    rename: (name) => setIdentity(authProvider.rename(name)),
    profile,
    equipped,
    equip: (itemId) => {
      const item = getItem(itemId);
      if (!item) return;
      setProfile((p) => ({ ...p, equipped: { ...p.equipped, [item.kind]: itemId } }));
    },
    addRecentGame: (g) => setProfile((p) => (p.recentGames.some((x) => x.id === g.id) ? p : { ...p, recentGames: [g, ...p.recentGames].slice(0, 30) })),
    recordPuzzleAttempt: (a) =>
      setProfile((p) => {
        const clean = a.solved && a.firstTry && !a.viewedSolution;
        const streak = clean ? p.puzzles.streak + 1 : 0;
        return {
          ...p,
          puzzles: {
            history: [a, ...p.puzzles.history].slice(0, 100),
            solved: a.solved && !p.puzzles.solved.includes(a.puzzleId) ? [...p.puzzles.solved, a.puzzleId] : p.puzzles.solved,
            streak,
            bestStreak: Math.max(p.puzzles.bestStreak, streak),
          },
        };
      }),
    wallet,
    walletStatus,
    walletError,
    refreshWallet,
    setWallet: (w) => {
      setWallet(w);
      setWalletStatus('ready');
    },
    resetLocalData: () => {
      clearAll();
      location.hash = '';
      location.reload();
    },
    reducedMotion,
  };

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore fora do StoreProvider');
  return s;
}
