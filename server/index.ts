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
 * - Persistência em arquivo JSON local (server/data/db.json).
 *
 * Não há compra de moeda com dinheiro, saque, transferência ou apostas.
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { randomUUID } from 'node:crypto';
import { CATALOG, FREE_ITEM_IDS, getItem, isFreeItem, trainerAvatarForLevel } from '../src/shared/catalog';
import { getPuzzle } from '../src/shared/puzzles';
import {
  DAILY_CHALLENGES,
  DAILY_GAME_REWARD_CAP,
  MIN_PLIES_FOR_GAME_REWARD,
  STARTER_GRANT,
  gameReward,
  puzzleReward,
  type ChallengeCounter,
} from '../src/shared/rewards';
import type { GameRewardRequest, PuzzleRewardRequest, WalletState } from '../src/shared/api-types';
import { verifySolution } from '../src/chess/puzzle';
import { boardResult, replay } from '../src/chess/core';
import { loadDb, saveDb, type PlayerRecord } from './db';
import { attachOnline } from './online';
import { serveStatic, SITE_AVAILABLE } from './static';
import { MIN_PLIES_FOR_ONLINE_REWARD } from '../src/shared/online-protocol';

// Em produção (ex.: Render) a porta vem de PORT; no desenvolvimento usamos ECONOMY_PORT
// para não colidir com o PORT de outras ferramentas.
const PROD = process.env.NODE_ENV === 'production' || process.argv.includes('--prod');
const PORT = Number(process.env.ECONOMY_PORT ?? (PROD ? process.env.PORT : undefined) ?? 8787);
const db = loadDb();

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function getPlayer(id: string): PlayerRecord {
  let p = db.players[id];
  if (!p) {
    p = {
      id,
      balance: 0,
      seasonPoints: 0,
      owned: [],
      ledger: [],
      solvedPuzzles: [],
      daily: {},
      createdAt: Date.now(),
    };
    db.players[id] = p;
    credit(p, STARTER_GRANT, 'Bônus de boas-vindas (demonstração)', 'starter');
    saveDb(db);
  }
  return p;
}

function credit(p: PlayerRecord, amount: number, reason: string, ref?: string) {
  p.balance += amount;
  p.ledger.unshift({ id: randomUUID(), ts: Date.now(), amount, reason, ref });
  p.ledger = p.ledger.slice(0, 200);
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

function playerIdFrom(req: IncomingMessage): string {
  const id = String(req.headers['x-player-id'] ?? '');
  if (!/^[a-zA-Z0-9-]{8,64}$/.test(id)) throw new HttpError(401, 'no_player', 'Identificação do jogador ausente.');
  return id;
}

type Handler = (req: IncomingMessage, p: PlayerRecord) => Promise<unknown>;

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
    saveDb(db);
    return { wallet: view(p), item };
  },

  'POST /api/rewards/puzzle': async (req, p) => {
    const body = await readJson<PuzzleRewardRequest>(req);
    const puzzle = body.puzzleId ? getPuzzle(body.puzzleId) : undefined;
    if (!puzzle) throw new HttpError(404, 'unknown_puzzle', 'Problema não encontrado.');
    if (!Array.isArray(body.moves) || body.moves.length > 20 || !verifySolution(puzzle, body.moves.map(String))) {
      throw new HttpError(422, 'invalid_solution', 'A solução enviada não confere.');
    }
    let granted = 0;
    let reason = 'Problema já resolvido antes — sem nova recompensa.';
    if (!p.solvedPuzzles.includes(puzzle.id)) {
      p.solvedPuzzles.push(puzzle.id);
      granted = puzzleReward(puzzle.difficulty);
      reason = `Problema resolvido: ${puzzle.title}`;
      credit(p, granted, reason, puzzle.id);
    }
    bump(p, 'puzzles');
    saveDb(db);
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
      granted = gameReward(mode, outcome, level);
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
    saveDb(db);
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
    saveDb(db);
    return { granted: def.reward, reason: `Desafio diário: ${def.title}`, wallet: view(p) };
  },
};

const server = createServer(async (req, res) => {
  const path = (req.url ?? '').split('?')[0];
  const key = `${req.method} ${path}`;
  try {
    if (key === 'GET /api/health') return send(res, 200, { ok: true, mode: PROD ? 'production' : 'dev' });
    if (!path.startsWith('/api/') && serveStatic(req, res)) return;
    const handler = routes[key];
    if (!handler) throw new HttpError(404, 'not_found', 'Rota não encontrada.');
    const player = getPlayer(playerIdFrom(req));
    send(res, 200, await handler(req, player));
  } catch (err) {
    if (err instanceof HttpError) return send(res, err.status, { error: err.message, code: err.code });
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
  onGameOver(room) {
    const r = room.result;
    const w = room.seats.w;
    const b = room.seats.b;
    if (!r || !r.result || !w || !b || w.playerId === b.playerId) return;
    if (room.moves.length < MIN_PLIES_FOR_ONLINE_REWARD) {
      for (const c of ['w', 'b'] as const) room.rewards[c] = { granted: 0, reason: 'Partida curta demais para recompensa.' };
      return;
    }
    for (const c of ['w', 'b'] as const) {
      const seat = room.seats[c]!;
      const p = getPlayer(seat.playerId);
      const d = dailyOf(p);
      bump(p, 'finished');
      const outcome = r.winner === null ? 'draw' : r.winner === c ? 'win' : 'loss';
      if ((d.onlineRewards ?? 0) >= ONLINE_DAILY_CAP) {
        room.rewards[c] = { granted: 0, reason: 'Limite diário de recompensas online atingido.' };
        continue;
      }
      d.onlineRewards = (d.onlineRewards ?? 0) + 1;
      const granted = outcome === 'win' ? 20 : outcome === 'draw' ? 8 : 3;
      const reason = outcome === 'win' ? 'Vitória online' : outcome === 'draw' ? 'Empate online' : 'Partida online concluída';
      credit(p, granted, reason, `online:${room.code}`);
      room.rewards[c] = { granted, reason };
    }
    saveDb(db);
  },
});

server.listen(PORT, () => {
  console.log(`[servidor] http://localhost:${PORT} — API, online${SITE_AVAILABLE ? ' e site (dist/)' : ' (site: rode npm run build para servir também o site)'}`);
});
