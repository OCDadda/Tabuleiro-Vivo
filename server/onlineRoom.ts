/**
 * Uma sala de partida online. Lógica pura (sem rede): o servidor de
 * WebSocket chama estes métodos e transmite `snapshot()` aos jogadores.
 *
 * O servidor é o juiz: todo lance é validado pela chess.js, o relógio é o
 * do servidor e o resultado é decidido aqui.
 */
import { randomBytes } from 'node:crypto';
import { Chess, type Color } from 'chess.js';
import { boardResult, timeoutResult, tryMove } from '../src/chess/core';
import { getTimeControl } from '../src/shared/timeControls';
import { categoryOf } from '../src/shared/rating';
import {
  EMOTES,
  FIRST_MOVE_TIMEOUT_MS,
  RECONNECT_GRACE_MS,
  DEFAULT_SKIN,
  type OnlineResult,
  type OnlineSkin,
  type RoomSnapshot,
} from '../src/shared/online-protocol';

export interface PlayerInfo {
  playerId: string;
  name: string;
  avatar: string;
  frame: string;
  /** Skins exibidas na partida (já validadas pelo servidor). */
  skin?: OnlineSkin;
  /** Conta do jogador (null = visitante). */
  accountId?: string | null;
  /** Rating na categoria da sala, se tiver conta. */
  rating?: number | null;
}

export interface Seat extends PlayerInfo {
  token: string;
  connected: boolean;
  disconnectedAt: number | null;
}

export type RoomError = { error: string; message: string };

const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');

export class OnlineRoom {
  readonly code: string;
  readonly kind: 'friend' | 'quick';
  readonly timeControlId: string;
  status: 'waiting' | 'playing' | 'over' = 'waiting';
  seats: Partial<Record<Color, Seat>> = {};
  chess = new Chess();
  moves: string[] = [];
  clock = { w: 0, b: 0 };
  /** Quando o lado da vez começou a pensar; null antes do primeiro lance das brancas. */
  turnStartedAt: number | null = null;
  startedAt: number | null = null;
  result: OnlineResult | null = null;
  drawOffer: Color | null = null;
  rematchOffer: Color | null = null;
  emote: { from: Color; id: string; seq: number } | null = null;
  lastEmoteAt: Partial<Record<Color, number>> = {};
  gameNo = 1;
  rewards: Partial<Record<Color, { granted: number; reason: string }>> = {};
  ratingChanges: Partial<Record<Color, { before: number; after: number }>> = {};
  private emoteSeq = 0;
  private creatorColor: Color | 'random';

  constructor(code: string, timeControlId: string, kind: 'friend' | 'quick', creatorColor: Color | 'random' = 'random') {
    this.code = code;
    this.timeControlId = getTimeControl(timeControlId).id;
    this.kind = kind;
    this.creatorColor = creatorColor;
    this.resetClock();
  }

  /** Vale rating: duas contas diferentes e controle de tempo com categoria. */
  get rated(): boolean {
    const w = this.seats.w?.accountId;
    const b = this.seats.b?.accountId;
    return !!w && !!b && w !== b && categoryOf(this.timeControlId) !== null;
  }

  get hasClock() {
    return getTimeControl(this.timeControlId).initialMs > 0;
  }

  private resetClock() {
    const tc = getTimeControl(this.timeControlId);
    this.clock = { w: tc.initialMs, b: tc.initialMs };
    this.turnStartedAt = null;
  }

  colorOf(playerId: string): Color | null {
    if (this.seats.w?.playerId === playerId) return 'w';
    if (this.seats.b?.playerId === playerId) return 'b';
    return null;
  }

  colorByToken(token: string): Color | null {
    if (this.seats.w?.token === token) return 'w';
    if (this.seats.b?.token === token) return 'b';
    return null;
  }

  /** Senta um jogador. Quem cria escolhe a cor; o segundo fica com a outra. */
  addPlayer(info: PlayerInfo, now: number, rand = Math.random): { color: Color; token: string } | RoomError {
    const existing = this.colorOf(info.playerId);
    if (existing) return { color: existing, token: this.seats[existing]!.token };
    const free: Color[] = (['w', 'b'] as Color[]).filter((c) => !this.seats[c]);
    if (free.length === 0) return { error: 'full', message: 'Esta sala já tem dois jogadores.' };
    let color: Color;
    if (free.length === 2) color = this.creatorColor === 'random' ? (rand() < 0.5 ? 'w' : 'b') : this.creatorColor;
    else color = free[0];
    const token = randomBytes(18).toString('base64url');
    this.seats[color] = { ...info, token, connected: true, disconnectedAt: null };
    if (this.seats.w && this.seats.b) this.start(now);
    return { color, token };
  }

  private start(now: number) {
    this.status = 'playing';
    this.chess = new Chess();
    this.moves = [];
    this.result = null;
    this.drawOffer = null;
    this.rematchOffer = null;
    this.rewards = {};
    this.ratingChanges = {};
    this.startedAt = now;
    this.resetClock();
  }

  remaining(color: Color, now: number): number {
    if (!this.hasClock) return 0;
    const base = this.clock[color];
    if (this.status === 'playing' && this.turnStartedAt !== null && this.chess.turn() === color) return Math.max(0, base - (now - this.turnStartedAt));
    return base;
  }

  /** Verifica queda de bandeira e cancelamento por falta do primeiro lance. */
  tick(now: number): boolean {
    if (this.status !== 'playing') return false;
    if (this.moves.length < 2 && this.startedAt !== null) {
      const since = this.moves.length === 0 ? this.startedAt : this.turnStartedAt ?? this.startedAt;
      if (now - since >= FIRST_MOVE_TIMEOUT_MS) {
        this.finish({ result: null, winner: null, reason: 'aborted' });
        return true;
      }
    }
    if (this.hasClock && this.turnStartedAt !== null) {
      const c = this.chess.turn();
      if (this.remaining(c, now) <= 0) {
        this.clock[c] = 0;
        this.finish(timeoutResult(this.chess, c));
        return true;
      }
    }
    for (const c of ['w', 'b'] as Color[]) {
      const s = this.seats[c];
      if (s && !s.connected && s.disconnectedAt !== null && now - s.disconnectedAt >= RECONNECT_GRACE_MS) {
        this.finish(this.moves.length < 2 ? { result: null, winner: null, reason: 'aborted' } : { result: c === 'w' ? '0-1' : '1-0', winner: other(c), reason: 'abandon' });
        return true;
      }
    }
    return false;
  }

  /** Milissegundos até o próximo evento de tempo (para agendar o `tick`). */
  nextDeadline(now: number): number | null {
    if (this.status !== 'playing') return null;
    const candidates: number[] = [];
    if (this.moves.length < 2 && this.startedAt !== null) {
      const since = this.moves.length === 0 ? this.startedAt : this.turnStartedAt ?? this.startedAt;
      candidates.push(FIRST_MOVE_TIMEOUT_MS - (now - since));
    }
    if (this.hasClock && this.turnStartedAt !== null) candidates.push(this.remaining(this.chess.turn(), now));
    for (const c of ['w', 'b'] as Color[]) {
      const s = this.seats[c];
      if (s && !s.connected && s.disconnectedAt !== null) candidates.push(RECONNECT_GRACE_MS - (now - s.disconnectedAt));
    }
    return candidates.length ? Math.max(0, Math.min(...candidates)) : null;
  }

  move(color: Color, uci: string, ply: number, now: number): true | RoomError {
    if (this.status !== 'playing') return { error: 'not_playing', message: 'A partida não está em andamento.' };
    if (this.tick(now)) return { error: 'game_over', message: 'A partida terminou.' };
    if (ply !== this.moves.length) return { error: 'stale', message: 'Lance fora de sincronia.' };
    if (this.chess.turn() !== color) return { error: 'not_your_turn', message: 'Não é a sua vez.' };
    if (typeof uci !== 'string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return { error: 'illegal', message: 'Lance inválido.' };
    const m = tryMove(this.chess, uci);
    if (!m) return { error: 'illegal', message: 'Lance ilegal.' };
    this.moves.push(uci);
    const tc = getTimeControl(this.timeControlId);
    if (this.hasClock && this.turnStartedAt !== null) {
      this.clock[color] = Math.max(0, this.clock[color] - (now - this.turnStartedAt)) + tc.incrementMs;
    }
    // O relógio começa a correr depois do primeiro lance das brancas.
    this.turnStartedAt = now;
    this.drawOffer = null;
    const res = boardResult(this.chess);
    if (res) this.finish(res);
    return true;
  }

  resign(color: Color): true | RoomError {
    if (this.status !== 'playing') return { error: 'not_playing', message: 'A partida não está em andamento.' };
    if (this.moves.length < 2) this.finish({ result: null, winner: null, reason: 'aborted' });
    else this.finish({ result: color === 'w' ? '0-1' : '1-0', winner: other(color), reason: 'resign' });
    return true;
  }

  draw(color: Color, action: 'offer' | 'accept' | 'decline'): true | RoomError {
    if (this.status !== 'playing') return { error: 'not_playing', message: 'A partida não está em andamento.' };
    if (action === 'offer' || action === 'accept') {
      if (this.drawOffer === other(color)) {
        this.finish({ result: '1/2-1/2', winner: null, reason: 'agreement' });
      } else if (action === 'offer') {
        this.drawOffer = color;
      }
    } else if (this.drawOffer === other(color)) {
      this.drawOffer = null;
    }
    return true;
  }

  rematch(color: Color, action: 'offer' | 'accept' | 'decline', now: number): true | RoomError {
    if (this.status !== 'over') return { error: 'not_over', message: 'A revanche só vale depois da partida.' };
    if (!this.seats.w || !this.seats.b) return { error: 'alone', message: 'O adversário saiu da sala.' };
    if (action === 'decline') {
      if (this.rematchOffer === other(color)) this.rematchOffer = null;
      return true;
    }
    if (this.rematchOffer === other(color)) {
      // Revanche aceita: trocam de cor.
      const w = this.seats.w;
      this.seats.w = this.seats.b;
      this.seats.b = w;
      this.gameNo++;
      this.start(now);
    } else {
      this.rematchOffer = color;
    }
    return true;
  }

  sendEmote(color: Color, id: string, now: number): true | RoomError {
    if (!EMOTES.some((e) => e.id === id)) return { error: 'bad_emote', message: 'Emote desconhecido.' };
    if (now - (this.lastEmoteAt[color] ?? 0) < 1500) return { error: 'slow_down', message: 'Calma! Espere um pouco para mandar outro emote.' };
    this.lastEmoteAt[color] = now;
    this.emote = { from: color, id, seq: ++this.emoteSeq };
    return true;
  }

  setConnected(color: Color, connected: boolean, now: number) {
    const s = this.seats[color];
    if (!s) return;
    s.connected = connected;
    s.disconnectedAt = connected ? null : now;
  }

  /** Remove um jogador que sai da sala (só antes de começar ou depois do fim). */
  removeSeat(color: Color) {
    delete this.seats[color];
    this.rematchOffer = null;
    if (this.status === 'waiting') return;
  }

  finish(result: OnlineResult) {
    if (this.status === 'over') return;
    this.status = 'over';
    this.result = result;
    this.drawOffer = null;
    this.rematchOffer = null;
  }

  snapshot(forColor: Color | null, now: number): RoomSnapshot {
    const pub = (c: Color) => {
      const s = this.seats[c];
      if (!s) return undefined;
      return {
        name: s.name,
        avatar: s.avatar,
        frame: s.frame,
        skin: s.skin ?? DEFAULT_SKIN,
        connected: s.connected,
        account: !!s.accountId,
        rating: s.accountId ? s.rating ?? null : null,
        graceMs: !s.connected && s.disconnectedAt !== null && this.status === 'playing' ? Math.max(0, RECONNECT_GRACE_MS - (now - s.disconnectedAt)) : null,
      };
    };
    let abortInMs: number | null = null;
    if (this.status === 'playing' && this.moves.length < 2 && this.startedAt !== null) {
      const since = this.moves.length === 0 ? this.startedAt : this.turnStartedAt ?? this.startedAt;
      abortInMs = Math.max(0, FIRST_MOVE_TIMEOUT_MS - (now - since));
    }
    return {
      code: this.code,
      status: this.status,
      kind: this.kind,
      timeControlId: this.timeControlId,
      you: forColor,
      seatToken: forColor ? this.seats[forColor]?.token : undefined,
      players: { w: pub('w'), b: pub('b') },
      moves: [...this.moves],
      clock: this.hasClock
        ? {
            w: this.remaining('w', now),
            b: this.remaining('b', now),
            running: this.status === 'playing' && this.turnStartedAt !== null ? this.chess.turn() : null,
          }
        : null,
      serverNow: now,
      abortInMs,
      result: this.result,
      drawOffer: this.drawOffer,
      rematchOffer: this.rematchOffer,
      emote: this.emote,
      gameNo: this.gameNo,
      yourReward: forColor ? this.rewards[forColor] ?? null : null,
      rated: this.rated,
      yourRatingChange: forColor ? this.ratingChanges[forColor] ?? null : null,
    };
  }
}
