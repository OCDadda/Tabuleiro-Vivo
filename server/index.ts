/**
 * Servidor da economia (demonstração).
 *
 * É a fonte da verdade para saldo, itens obtidos e recompensas. O navegador
 * só exibe o que este servidor responde. Preços vêm do catálogo do servidor,
 * soluções de problemas são conferidas aqui, e partidas são re-jogadas com
 * a chess.js antes de qualquer recompensa.
 *
 * LIMITAÇÕES CONHECIDAS (precisam de backend real antes de produção):
 * - Não há autenticação: o jogador é identificado por um ID gerado no
 *   navegador (cabeçalho X-Player-Id). Ver src/services/auth.ts.
 * - Partidas contra a IA rodam no navegador, então uma vitória não pode ser
 *   provada; por isso as recompensas de partida têm limite diário.
 * - Persistência: Postgres em produção (DATABASE_URL), arquivo JSON local no
 *   desenvolvimento. Ver server/db.ts.
 *
 * Não há compra de moeda com dinheiro, saque, transferência ou apostas.
 */
import './env';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { randomUUID } from 'node:crypto';
import { BUNDLES, CATALOG, FREE_ITEM_IDS, bundleQuote, getBundle, getItem, isFreeItem, trainerAvatarForLevel } from '../src/shared/catalog';
import { getPuzzle } from '../src/shared/puzzles';
import {
  DAILY_CHALLENGES,
  DAILY_GAME_REWARD_CAP,
  FREE_DAILY_PUZZLES,
  MIN_PLIES_FOR_GAME_REWARD,
  STARTER_GRANT,
  gameReward,
  puzzleReward,
  type ChallengeCounter,
} from '../src/shared/rewards';
import type { GameRewardRequest, PuzzleRewardRequest, WalletState } from '../src/shared/api-types';
import { verifySolution } from '../src/chess/puzzle';
import { boardResult, replay } from '../src/chess/core';
import { openStore, type Account, type PlayerRecord } from './db';
import {
  AuthError,
  RateLimiter,
  SESSION_COOKIE,
  accountFromToken,
  applyRatedGame,
  clearSessionCookie,
  createAccount,
  createSession,
  deleteSession,
  findAccountByName,
  findAccountBySupabaseId,
  hashPassword,
  parseCookies,
  publicRatings,
  ratingOf,
  sessionCookie,
  validatePassword,
  validateUsername,
  verifyPassword,
} from './accounts';
import { RATING_CATEGORIES, categoryOf, type RatingCategory } from '../src/shared/rating';
import { attachOnline } from './online';
import { SUPABASE_ENABLED, publicSupabaseConfig, verifySupabaseToken } from './supabase';
import { serveStatic, SITE_AVAILABLE } from './static';
import { MIN_PLIES_FOR_ONLINE_REWARD } from '../src/shared/online-protocol';
import { PaymentError, createPayments, hasActivePass, isSubscriber, stripeFromEnv } from './payments';
import { CURRENCIES, SEASON_PASS_BONUS, type Currency } from '../src/shared/products';

// Em produção (ex.: Render) a porta vem de PORT; no desenvolvimento usamos ECONOMY_PORT
// para não colidir com o PORT de outras ferramentas.
const PROD = process.env.NODE_ENV === 'production' || process.argv.includes('--prod');
const PORT = Number(process.env.ECONOMY_PORT ?? (PROD ? process.env.PORT : undefined) ?? 8787);
const store = await openStore();
const STORAGE_KIND = store.kind;
console.log(`[dados] armazenamento: ${STORAGE_KIND}`);

/** O dia no horário de Brasília (os limites diários viram à meia-noite daqui, não às 21h). */
function today(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
}

/**
 * Jogador do pedido. Um visitante novo começa com o bônus de boas-vindas, mas
 * só é gravado no banco quando algo muda para ele (touchPlayer).
 */
function getPlayer(id: string): Promise<PlayerRecord> {
  return store.ensurePlayer(id, () => {
    const p: PlayerRecord = {
      id,
      balance: 0,
      seasonPoints: 0,
      owned: [],
      ledger: [],
      solvedPuzzles: [],
      daily: {},
      createdAt: Date.now(),
    };
    credit(p, STARTER_GRANT, 'Bônus de boas-vindas (demonstração)', 'starter');
    return p;
  });
}

/** O registro do jogador guarda só os últimos lançamentos; o histórico completo fica na tabela ledger. */
const LEDGER_KEEP = 50;

function credit(p: PlayerRecord, amount: number, reason: string, ref?: string) {
  p.balance += amount;
  const entry = { id: randomUUID(), ts: Date.now(), amount, reason, ref };
  p.ledger.unshift(entry);
  p.ledger = p.ledger.slice(0, LEDGER_KEEP);
  store.addLedger(p.id, entry);
}

/** Passe da temporada: recompensas de partida e problema rendem mais. */
function withPass(p: PlayerRecord, amount: number): number {
  return hasActivePass(p) ? Math.round(amount * (1 + SEASON_PASS_BONUS)) : amount;
}

function dailyOf(p: PlayerRecord) {
  const d = today();
  if (!p.daily[d]) p.daily = { [d]: { puzzles: 0, aiWinsL2: 0, finished: 0, gameRewards: 0, claimed: [] } };
  return p.daily[d];
}

function bump(p: PlayerRecord, counter: ChallengeCounter) {
  dailyOf(p)[counter] += 1;
}

function view(p: PlayerRecord): WalletState {
  const d = dailyOf(p);
  return {
    playerId: p.id,
    balance: p.balance,
    seasonPoints: p.seasonPoints,
    owned: [...new Set([...FREE_ITEM_IDS, ...p.owned])],
    ledger: p.ledger.slice(0, 30),
    solvedPuzzles: p.solvedPuzzles,
    gameRewardsToday: d.gameRewards,
    gameRewardCap: DAILY_GAME_REWARD_CAP,
    subscriber: isSubscriber(p),
    seasonPass: hasActivePass(p),
    puzzlesToday: { used: (d.puzzleIds ?? []).length, limit: isSubscriber(p) ? null : FREE_DAILY_PUZZLES, ids: d.puzzleIds ?? [] },
    challenges: DAILY_CHALLENGES.map((c) => ({
      id: c.id,
      title: c.title,
      description: c.description,
      goal: c.goal,
      reward: c.reward,
      progress: Math.min(c.goal, d[c.counter]),
      claimed: d.claimed.includes(c.id),
    })),
  };
}

class HttpError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

async function readJson<T>(req: IncomingMessage): Promise<T> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > 64 * 1024) throw new HttpError(413, 'too_large', 'Requisição grande demais.');
    chunks.push(c as Buffer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') as T;
  } catch {
    throw new HttpError(400, 'bad_json', 'JSON inválido.');
  }
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function sessionAccount(req: IncomingMessage): Account | null {
  return accountFromToken(store, parseCookies(req.headers.cookie)[SESSION_COOKIE]);
}

/** Um ID de visitante que virou conta não dá mais acesso sem login. */
function isAccountPlayer(playerId: string): boolean {
  return !!store.accountByPlayer(playerId);
}

/** Quem está fazendo o pedido: a conta logada (cookie) ou o visitante (cabeçalho). */
function identify(req: IncomingMessage): { playerId: string; account: Account | null } {
  const account = sessionAccount(req);
  if (account) return { playerId: account.playerId, account };
  const id = String(req.headers['x-player-id'] ?? '');
  if (!/^[a-zA-Z0-9-]{8,64}$/.test(id)) throw new HttpError(401, 'no_player', 'Identificação do jogador ausente.');
  if (isAccountPlayer(id)) throw new HttpError(401, 'login_required', 'Esse perfil agora é uma conta. Entre para continuar.');
  return { playerId: id, account: null };
}

type Handler = (req: IncomingMessage, p: PlayerRecord, account: Account | null) => Promise<unknown>;

const routes: Record<string, Handler> = {
  'GET /api/wallet': async (_req, p) => view(p),

  'GET /api/catalog': async () => CATALOG,

  'POST /api/purchase': async (req, p) => {
    const { itemId } = await readJson<{ itemId?: string }>(req);
    const item = itemId ? getItem(itemId) : undefined;
    if (!item) throw new HttpError(404, 'unknown_item', 'Item não encontrado.');
    if (item.unlock) throw new HttpError(409, 'not_for_sale', `Este item não está à venda: ${item.unlock.hint}.`);
    if (isFreeItem(item) || p.owned.includes(item.id)) throw new HttpError(409, 'already_owned', 'Você já tem este item.');
    if (p.balance < item.price) throw new HttpError(402, 'insufficient', 'Saldo insuficiente.');
    p.owned.push(item.id);
    credit(p, -item.price, `Compra: ${item.name}`, item.id);
    store.touchPlayer(p);
    return { wallet: view(p), item };
  },

  'POST /api/purchase-bundle': async (req, p) => {
    const { bundleId } = await readJson<{ bundleId?: string }>(req);
    const bundle = bundleId ? getBundle(bundleId) : undefined;
    if (!bundle) throw new HttpError(404, 'unknown_bundle', 'Pacote não encontrado.');
    // Preço calculado aqui, só sobre os itens que faltam; o navegador não manda preço.
    const quote = bundleQuote(bundle, p.owned);
    if (quote.missing.length === 0) throw new HttpError(409, 'already_owned', 'Você já tem todos os itens deste pacote.');
    if (p.balance < quote.price) throw new HttpError(402, 'insufficient', 'Saldo insuficiente.');
    p.owned.push(...quote.missing.map((i) => i.id));
    credit(p, -quote.price, `Compra: ${bundle.name} (${quote.missing.length} itens)`, bundle.id);
    store.touchPlayer(p);
    return { wallet: view(p), items: quote.missing };
  },

  'GET /api/bundles': async () => BUNDLES,

  // Abrir um problema conta no limite do dia (sem assinatura). Reabrir o mesmo no dia não conta.
  'POST /api/puzzles/open': async (req, p) => {
    const body = await readJson<{ puzzleId?: string }>(req);
    const puzzle = body.puzzleId ? getPuzzle(body.puzzleId) : undefined;
    if (!puzzle) throw new HttpError(404, 'unknown_puzzle', 'Problema não encontrado.');
    const d = dailyOf(p);
    const ids = (d.puzzleIds ??= []);
    if (!ids.includes(puzzle.id)) {
      if (!isSubscriber(p) && ids.length >= FREE_DAILY_PUZZLES) return { allowed: false, wallet: view(p) };
      ids.push(puzzle.id);
      store.touchPlayer(p);
    }
    return { allowed: true, wallet: view(p) };
  },

  'POST /api/rewards/puzzle': async (req, p) => {
    const body = await readJson<PuzzleRewardRequest>(req);
    const puzzle = body.puzzleId ? getPuzzle(body.puzzleId) : undefined;
    if (!puzzle) throw new HttpError(404, 'unknown_puzzle', 'Problema não encontrado.');
    if (!Array.isArray(body.moves) || body.moves.length > 20 || !verifySolution(puzzle, body.moves.map(String))) {
      throw new HttpError(422, 'invalid_solution', 'A solução enviada não confere.');
    }
    // Sem assinatura, só vale problema aberto hoje (o limite diário não pode ser pulado).
    if (!isSubscriber(p) && !(dailyOf(p).puzzleIds ?? []).includes(puzzle.id) && !p.solvedPuzzles.includes(puzzle.id)) {
      throw new HttpError(403, 'daily_limit', 'Abra o problema pelo treino antes de enviar a solução.');
    }
    let granted = 0;
    let reason = 'Problema já resolvido antes — sem nova recompensa.';
    if (!p.solvedPuzzles.includes(puzzle.id)) {
      p.solvedPuzzles.push(puzzle.id);
      granted = withPass(p, puzzleReward(puzzle.difficulty));
      reason = `Problema resolvido: ${puzzle.title}`;
      credit(p, granted, reason, puzzle.id);
    }
    bump(p, 'puzzles');
    store.touchPlayer(p);
    return { granted, reason, wallet: view(p) };
  },

  'POST /api/rewards/game': async (req, p) => {
    const body = await readJson<GameRewardRequest>(req);
    if (!Array.isArray(body.moves) || body.moves.length > 600) throw new HttpError(400, 'bad_moves', 'Lista de lances inválida.');
    const chess = replay(body.moves.map(String));
    if (!chess) throw new HttpError(422, 'illegal_game', 'A partida contém lances ilegais.');
    const result = boardResult(chess);
    // Só recompensamos finais verificáveis pelo tabuleiro (mate ou empate pelas regras).
    if (!result) throw new HttpError(422, 'not_finished', 'A partida não terminou por xeque-mate ou empate.');
    if (body.moves.length < MIN_PLIES_FOR_GAME_REWARD) throw new HttpError(422, 'too_short', 'Partida curta demais para recompensa.');

    const mode = body.mode === 'ai' ? 'ai' : 'local';
    const level = Math.max(1, Math.min(4, Number(body.aiLevel) || 1));
    const color = body.playerColor === 'b' ? 'b' : 'w';
    const outcome = result.winner === null ? 'draw' : result.winner === color ? 'win' : 'loss';
    const d = dailyOf(p);
    bump(p, 'finished');
    if (mode === 'ai' && outcome === 'win' && level >= 2) bump(p, 'aiWinsL2');

    let granted = 0;
    let reason = 'Limite diário de recompensas de partida atingido.';
    if (d.gameRewards < DAILY_GAME_REWARD_CAP) {
      d.gameRewards += 1;
      granted = withPass(p, gameReward(mode, outcome, level));
      reason =
        mode === 'local'
          ? 'Partida local concluída'
          : outcome === 'win'
            ? `Vitória contra a IA (nível ${level})`
            : outcome === 'draw'
              ? 'Empate contra a IA'
              : 'Partida contra a IA concluída';
      credit(p, granted, reason, 'game');
    }
    // Vencer o treinador do nível desbloqueia o avatar dele (não depende do limite diário).
    const unlocked: string[] = [];
    if (mode === 'ai' && outcome === 'win') {
      const trophy = trainerAvatarForLevel(level);
      if (trophy && !p.owned.includes(trophy.id)) {
        p.owned.push(trophy.id);
        credit(p, 0, `Desbloqueado: avatar ${trophy.name}`, trophy.id);
        unlocked.push(trophy.id);
      }
    }
    store.touchPlayer(p);
    return { granted, reason, wallet: view(p), unlocked };
  },

  'POST /api/challenges/claim': async (req, p) => {
    const { challengeId } = await readJson<{ challengeId?: string }>(req);
    const def = DAILY_CHALLENGES.find((c) => c.id === challengeId);
    if (!def) throw new HttpError(404, 'unknown_challenge', 'Desafio não encontrado.');
    const d = dailyOf(p);
    if (d.claimed.includes(def.id)) throw new HttpError(409, 'already_claimed', 'Recompensa já resgatada hoje.');
    if (d[def.counter] < def.goal) throw new HttpError(422, 'not_complete', 'Desafio ainda não concluído.');
    d.claimed.push(def.id);
    credit(p, def.reward, `Desafio diário: ${def.title}`, def.id);
    store.touchPlayer(p);
    return { granted: def.reward, reason: `Desafio diário: ${def.title}`, wallet: view(p) };
  },
};

const payments = createPayments({
  store,
  getPlayer,
  credit,
  stripe: stripeFromEnv(),
  webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
  siteUrl: process.env.SITE_URL,
});
console.log(`[pagamentos] ${payments.enabled ? 'Stripe ligado' : 'desligados (sem STRIPE_SECRET_KEY/STRIPE_WEBHOOK_SECRET)'}`);

/** Corpo cru (o webhook do Stripe confere a assinatura sobre os bytes exatos). */
async function readRaw(req: IncomingMessage, limit = 1024 * 1024): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > limit) throw new HttpError(413, 'too_large', 'Requisição grande demais.');
    chunks.push(c as Buffer);
  }
  return Buffer.concat(chunks);
}

function currencyOf(raw: unknown): Currency {
  return CURRENCIES.includes(raw as Currency) ? (raw as Currency) : 'brl';
}

const loginLimiter = new RateLimiter(10, 15 * 60_000);
const signupLimiter = new RateLimiter(10, 60 * 60_000);

function clientIp(req: IncomingMessage): string {
  const fwd = PROD ? String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim() : '';
  return fwd || req.socket.remoteAddress || '?';
}

function me(account: Account | null, playerId: string | null) {
  return {
    account: account
      ? {
          username: account.username,
          public: account.public,
          createdAt: account.createdAt,
          ratings: publicRatings(account),
          /** Formas de entrar: e-mail (Supabase) e/ou senha antiga. */
          methods: { email: !!account.supabaseId, password: !!account.passHash },
        }
      : null,
    playerId,
    storage: STORAGE_KIND,
    /** Em produção sem banco de dados, contas podem sumir a cada deploy. */
    persistent: STORAGE_KIND === 'postgres' || !PROD,
  };
}

function setCookie(res: ServerResponse, cookie: string) {
  res.setHeader('Set-Cookie', cookie);
}

/** Rotas /api/auth/*: cadastro, login, saída e "quem sou eu". */
async function handleAuth(req: IncomingMessage, res: ServerResponse, key: string): Promise<boolean> {
  if (key === 'GET /api/auth/me') {
    const account = sessionAccount(req);
    send(res, 200, me(account, account?.playerId ?? null));
    return true;
  }
  if (key === 'POST /api/auth/signup') {
    const body = await readJson<{ username?: string; password?: string; public?: boolean }>(req);
    const username = validateUsername(body.username);
    const password = validatePassword(body.password);
    if (findAccountByName(store, username)) throw new HttpError(409, 'taken', 'Esse nome de usuário já está em uso.');
    // Conta só cadastros válidos (erros de digitação não gastam o limite).
    if (!signupLimiter.allow(clientIp(req))) throw new HttpError(429, 'rate', 'Muitas contas criadas daqui. Tente mais tarde.');
    const guestId = String(req.headers['x-player-id'] ?? '');
    const playerId = /^[a-zA-Z0-9-]{8,64}$/.test(guestId) ? guestId : `conta-${randomUUID()}`;
    const account = await createAccount(store, username, password, playerId, body.public === true);
    store.touchPlayer(await getPlayer(account.playerId));
    const token = createSession(store, account.id);
    setCookie(res, sessionCookie(token, PROD));
    send(res, 200, me(account, account.playerId));
    return true;
  }
  if (key === 'POST /api/auth/login') {
    const body = await readJson<{ username?: string; password?: string }>(req);
    const username = String(body.username ?? '').trim();
    if (!loginLimiter.allow(clientIp(req)) || !loginLimiter.allow(`u:${username.toLowerCase()}`)) {
      throw new HttpError(429, 'rate', 'Muitas tentativas. Espere alguns minutos e tente de novo.');
    }
    const account = findAccountByName(store, username);
    // Mesma mensagem para usuário inexistente e senha errada.
    const ok = account ? await verifyPassword(String(body.password ?? ''), account.salt, account.passHash) : false;
    if (!account || !ok) throw new HttpError(401, 'bad_login', 'Usuário ou senha incorretos.');
    const token = createSession(store, account.id);
    setCookie(res, sessionCookie(token, PROD));
    send(res, 200, me(account, account.playerId));
    return true;
  }
  if (key === 'POST /api/auth/supabase') {
    // Troca um token do Supabase (e-mail confirmado ou Google) pela nossa sessão.
    if (!SUPABASE_ENABLED) throw new HttpError(404, 'not_configured', 'Login por e-mail não está configurado neste servidor.');
    if (!loginLimiter.allow(clientIp(req))) throw new HttpError(429, 'rate', 'Muitas tentativas. Espere alguns minutos e tente de novo.');
    const body = await readJson<{ accessToken?: string; username?: string; public?: boolean }>(req);
    let user;
    try {
      user = await verifySupabaseToken(String(body.accessToken ?? ''));
    } catch {
      throw new HttpError(503, 'supabase_offline', 'O serviço de login está fora do ar. Tente de novo em instantes.');
    }
    if (!user) throw new HttpError(401, 'bad_token', 'Sessão de login inválida ou expirada. Entre de novo.');
    if (!user.confirmed) throw new HttpError(403, 'email_unconfirmed', 'Confirme o e-mail pelo link que enviamos antes de entrar.');

    let account = findAccountBySupabaseId(store, user.id) ?? null;
    if (!account) {
      const current = sessionAccount(req);
      if (current) {
        // Conta antiga (usuário + senha) ligando um e-mail.
        if (current.supabaseId && current.supabaseId !== user.id) throw new HttpError(409, 'already_linked', 'Esta conta já tem outro e-mail ligado.');
        current.supabaseId = user.id;
        store.saveAccount(current);
        account = current;
      } else {
        if (!body.username) {
          send(res, 200, { ...me(null, null), needsUsername: true });
          return true;
        }
        const username = validateUsername(body.username);
        if (findAccountByName(store, username)) throw new HttpError(409, 'taken', 'Esse nome de usuário já está em uso.');
        if (!signupLimiter.allow(clientIp(req))) throw new HttpError(429, 'rate', 'Muitas contas criadas daqui. Tente mais tarde.');
        const guestId = String(req.headers['x-player-id'] ?? '');
        const playerId = /^[a-zA-Z0-9-]{8,64}$/.test(guestId) ? guestId : `conta-${randomUUID()}`;
        account = await createAccount(store, username, null, playerId, body.public === true);
        account.supabaseId = user.id;
        store.saveAccount(account);
        store.touchPlayer(await getPlayer(account.playerId));
      }
    }
    const token = createSession(store, account.id);
    setCookie(res, sessionCookie(token, PROD));
    send(res, 200, me(account, account.playerId));
    return true;
  }
  if (key === 'POST /api/auth/logout') {
    const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
    if (token) deleteSession(store, token);
    setCookie(res, clearSessionCookie(PROD));
    send(res, 200, me(null, null));
    return true;
  }
  return false;
}

/** Rotas que exigem conta logada. */
const accountRoutes: Record<string, (req: IncomingMessage, account: Account) => Promise<unknown>> = {
  'POST /api/account/settings': async (req, account) => {
    const body = await readJson<{ public?: boolean }>(req);
    if (typeof body.public === 'boolean') account.public = body.public;
    store.saveAccount(account);
    return me(account, account.playerId);
  },
  'POST /api/account/password': async (req, account) => {
    const body = await readJson<{ current?: string; next?: string }>(req);
    if (!account.passHash) throw new HttpError(400, 'no_password', 'Esta conta entra por e-mail: troque a senha pelo login por e-mail.');
    if (!(await verifyPassword(String(body.current ?? ''), account.salt, account.passHash))) throw new HttpError(401, 'bad_password', 'A senha atual não confere.');
    const { salt, hash } = await hashPassword(validatePassword(body.next));
    account.salt = salt;
    account.passHash = hash;
    store.saveAccount(account);
    // Troca de senha encerra as outras sessões.
    store.deleteSessionsOf(account.id);
    return { ok: true };
  },
  'POST /api/checkout': async (req, account) => {
    const body = await readJson<{ productId?: string; currency?: string }>(req);
    return payments.checkout(account, String(body.productId ?? ''), currencyOf(body.currency), req.headers.host);
  },
  'POST /api/billing/portal': async (req, account) => payments.portal(account, req.headers.host),
  'GET /api/billing': async (_req, account) => payments.billing(account),
  'GET /api/account/games': async (_req, account) => {
    return (await store.accountGames(account.id, 30)).map((g) => {
        const color = g.white.accountId === account.id ? 'w' : 'b';
        const mine = color === 'w' ? g.white : g.black;
        const opp = color === 'w' ? g.black : g.white;
        return {
          id: g.id,
          at: g.at,
          color,
          opponent: opp.name,
          opponentIsAccount: !!opp.accountId,
          result: g.result,
          reason: g.reason,
          rated: g.rated,
          category: g.category,
          ratingBefore: mine.ratingBefore ?? null,
          ratingAfter: mine.ratingAfter ?? null,
          timeControlId: g.timeControlId,
          moves: g.moves,
        };
      });
  },
};

function leaderboard(cat: RatingCategory) {
  return [...store.allAccounts()]
    .filter((a) => a.public && a.ratings[cat] && a.ratings[cat]!.games > 0)
    .map((a) => ({ username: a.username, ...publicRatings(a)[cat]! }))
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 50);
}

/** Pedidos que mudam algo precisam vir do próprio site (proteção contra CSRF). */
function sameOrigin(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

const server = createServer(async (req, res) => {
  const path = (req.url ?? '').split('?')[0];
  const key = `${req.method} ${path}`;
  try {
    if (key === 'GET /api/config') return send(res, 200, { supabase: publicSupabaseConfig() });
    if (key === 'GET /api/health') return send(res, 200, { ok: true, mode: PROD ? 'production' : 'dev', storage: STORAGE_KIND, ...store.stats() });
    if (!path.startsWith('/api/') && serveStatic(req, res)) return;
    if (key === 'POST /api/stripe/webhook') {
      const raw = await readRaw(req);
      return send(res, 200, await payments.webhook(raw, req.headers['stripe-signature'] as string | undefined));
    }
    if (key === 'GET /api/store/products') {
      const cur = currencyOf(new URL(req.url ?? '', 'http://x').searchParams.get('currency'));
      let player: PlayerRecord | null = null;
      try {
        player = await getPlayer(identify(req).playerId);
      } catch {
        player = null;
      }
      return send(res, 200, payments.catalog(cur, player));
    }
    if (req.method === 'POST' && !sameOrigin(req)) throw new HttpError(403, 'bad_origin', 'Origem não permitida.');
    if (path.startsWith('/api/auth/') && (await handleAuth(req, res, key))) return;
    if (key === 'GET /api/leaderboard') {
      const cat = new URL(req.url ?? '', 'http://x').searchParams.get('cat') as RatingCategory;
      if (!RATING_CATEGORIES.includes(cat)) throw new HttpError(400, 'bad_category', 'Categoria inválida.');
      return send(res, 200, leaderboard(cat));
    }
    const accountHandler = accountRoutes[key];
    if (accountHandler) {
      const account = sessionAccount(req);
      if (!account) throw new HttpError(401, 'login_required', 'Entre na sua conta para continuar.');
      return send(res, 200, await accountHandler(req, account));
    }
    const handler = routes[key];
    if (!handler) throw new HttpError(404, 'not_found', 'Rota não encontrada.');
    const who = identify(req);
    const player = await getPlayer(who.playerId);
    send(res, 200, await handler(req, player, who.account));
  } catch (err) {
    if (err instanceof HttpError) return send(res, err.status, { error: err.message, code: err.code });
    if (err instanceof AuthError) return send(res, err.status, { error: err.message, code: err.code });
    if (err instanceof PaymentError) return send(res, err.status, { error: err.message, code: err.code });
    if (err && typeof err === 'object' && 'type' in err && String((err as { type: unknown }).type).startsWith('Stripe')) {
      console.error('[pagamentos] erro do Stripe', err);
      return send(res, 502, { error: 'O serviço de pagamento não respondeu. Tente de novo em instantes.', code: 'stripe_error' });
    }
    console.error(err);
    send(res, 500, { error: 'Erro interno do servidor.', code: 'internal' });
  }
});

/**
 * Recompensas de partidas online. Aqui o servidor acompanhou a partida
 * inteira, então sabe quem venceu de verdade. Ainda há limite diário porque
 * os jogadores são visitantes (alguém poderia jogar contra si mesmo em duas abas).
 */
const ONLINE_DAILY_CAP = 15;
attachOnline(server, {
  identify(req) {
    const a = sessionAccount(req);
    return a ? { accountId: a.id, username: a.username, playerId: a.playerId } : null;
  },
  isAccountPlayer,
  async owns(playerId, itemId) {
    const item = getItem(itemId);
    if (!item) return false;
    if (isFreeItem(item)) return true;
    return !!(await store.player(playerId))?.owned.includes(itemId);
  },
  ratingFor(accountId, timeControlId) {
    const cat = categoryOf(timeControlId);
    const a = store.account(accountId);
    return cat && a ? Math.round(ratingOf(a, cat).r) : null;
  },
  async onGameOver(room) {
    const r = room.result;
    const w = room.seats.w;
    const b = room.seats.b;
    if (!r || !r.result || !w || !b || w.playerId === b.playerId) return;

    // Rating (duas contas diferentes, controle de tempo com categoria).
    const cat = categoryOf(room.timeControlId);
    const aw = w.accountId ? store.account(w.accountId) : undefined;
    const ab = b.accountId ? store.account(b.accountId) : undefined;
    let changes: ReturnType<typeof applyRatedGame> | null = null;
    if (room.rated && cat && aw && ab) {
      const scoreWhite = r.winner === 'w' ? 1 : r.winner === 'b' ? 0 : 0.5;
      changes = applyRatedGame(aw, ab, cat, scoreWhite);
      room.ratingChanges = { w: changes.w, b: changes.b };
      w.rating = changes.w.after;
      b.rating = changes.b.after;
      store.saveAccount(aw);
      store.saveAccount(ab);
    }
    // Histórico no servidor (para quem tem conta).
    if (aw || ab) {
      const id = randomUUID();
      store.addGame({
        id,
        at: Date.now(),
        timeControlId: room.timeControlId,
        category: cat,
        rated: !!changes,
        white: { accountId: aw?.id ?? null, name: w.name, ratingBefore: changes?.w.before, ratingAfter: changes?.w.after },
        black: { accountId: ab?.id ?? null, name: b.name, ratingBefore: changes?.b.before, ratingAfter: changes?.b.after },
        result: r.result,
        reason: r.reason,
        moves: [...room.moves],
      });
    }

    if (room.moves.length < MIN_PLIES_FOR_ONLINE_REWARD) {
      for (const c of ['w', 'b'] as const) room.rewards[c] = { granted: 0, reason: 'Partida curta demais para recompensa.' };
      return;
    }
    for (const c of ['w', 'b'] as const) {
      const seat = room.seats[c]!;
      const p = await getPlayer(seat.playerId);
      const d = dailyOf(p);
      bump(p, 'finished');
      const outcome = r.winner === null ? 'draw' : r.winner === c ? 'win' : 'loss';
      if ((d.onlineRewards ?? 0) >= ONLINE_DAILY_CAP) {
        store.touchPlayer(p);
        room.rewards[c] = { granted: 0, reason: 'Limite diário de recompensas online atingido.' };
        continue;
      }
      d.onlineRewards = (d.onlineRewards ?? 0) + 1;
      const granted = outcome === 'win' ? 20 : outcome === 'draw' ? 8 : 3;
      const reason = outcome === 'win' ? 'Vitória online' : outcome === 'draw' ? 'Empate online' : 'Partida online concluída';
      credit(p, granted, reason, `online:${room.code}`);
      store.touchPlayer(p);
      room.rewards[c] = { granted, reason };
    }
  },
});

// Manutenção: sessões vencidas a cada hora; visitantes abandonados uma vez por dia.
setInterval(() => store.purgeExpiredSessions(), 60 * 60_000).unref();
const purge = () =>
  store
    .purgeGuests(90)
    .then((n) => n && console.log(`[dados] ${n} visitantes sem conta parados há 90 dias apagados`))
    .catch((err) => console.error('[dados] erro ao apagar visitantes antigos', err));
setInterval(purge, 24 * 60 * 60_000).unref();
setTimeout(purge, 60_000).unref();

// Grava os dados pendentes ao desligar (deploy/reinício).
for (const sig of ['SIGTERM', 'SIGINT'] as const) {
  process.once(sig, () => {
    store
      .close()
      .catch((err) => console.error('[dados] erro ao salvar na saída', err))
      .finally(() => process.exit(0));
  });
}

server.listen(PORT, () => {
  console.log(`[servidor] http://localhost:${PORT} — API, online${SITE_AVAILABLE ? ' e site (dist/)' : ' (site: rode npm run build para servir também o site)'}`);
});
