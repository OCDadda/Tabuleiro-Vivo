/**
 * Servidor de partidas online (WebSocket). Liga conexões a salas
 * (OnlineRoom), agenda o relógio, cuida de reconexão e da fila de partida
 * rápida. Toda regra de jogo fica em OnlineRoom.
 *
 * Limitação conhecida: os jogadores ainda são visitantes identificados pelo
 * ID do navegador (sem login). O assento na sala é protegido por um token
 * secreto entregue só a quem sentou.
 */
import type { IncomingMessage, Server } from 'node:http';
import { randomInt } from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';
import type { Color } from 'chess.js';
import { OnlineRoom, type PlayerInfo } from './onlineRoom';
import { CODE_ALPHABET, ONLINE_PATH, cleanSkin, normalizeCode, type ClientMessage, type ServerMessage } from '../src/shared/online-protocol';
import { TIME_CONTROLS } from '../src/shared/timeControls';
import { getItem } from '../src/shared/catalog';

export interface OnlineIdentity {
  accountId: string;
  username: string;
  playerId: string;
}

export interface OnlineHooks {
  /**
   * Chamado uma vez por partida encerrada; pode preencher room.rewards e
   * room.ratingChanges. Se devolver uma promessa, o estado é enviado de novo
   * quando ela terminar (com as recompensas).
   */
  onGameOver(room: OnlineRoom): unknown;
  /** Conta logada a partir do pedido de conexão (cookie de sessão); null = visitante. */
  identify?(req: IncomingMessage): OnlineIdentity | null;
  /** Um ID de visitante que virou conta não pode jogar sem login. */
  isAccountPlayer?(playerId: string): boolean;
  /** O jogador tem este item (comprado ou gratuito)? Sem o gancho, só o tipo é conferido. */
  owns?(playerId: string, itemId: string): boolean | Promise<boolean>;
  /** Rating da conta na categoria do controle de tempo (null se não houver). */
  ratingFor?(accountId: string, timeControlId: string): number | null;
}

interface Conn {
  account: OnlineIdentity | null;
  player: PlayerInfo | null;
  roomCode: string | null;
  color: Color | null;
  queuedFor: string | null;
  msgTimes: number[];
  /** Mensagens da conexão são tratadas uma de cada vez, na ordem. */
  chain: Promise<void>;
}

export interface OnlineServer {
  rooms: Map<string, OnlineRoom>;
  close(): void;
}

export function attachOnline(server: Server, hooks: OnlineHooks, now: () => number = Date.now): OnlineServer {
  const wss = new WebSocketServer({ server, path: ONLINE_PATH, maxPayload: 4096 });
  const rooms = new Map<string, OnlineRoom>();
  const conns = new Map<WebSocket, Conn>();
  const queues = new Map<string, WebSocket[]>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const rewarded = new Set<string>();
  const lastActivity = new Map<string, number>();

  const send = (ws: WebSocket, msg: ServerMessage) => {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  };
  const fail = (ws: WebSocket, code: string, message: string) => send(ws, { t: 'error', code, message });

  function socketsIn(code: string) {
    return [...conns.entries()].filter(([, c]) => c.roomCode === code);
  }

  function broadcast(room: OnlineRoom) {
    const t = now();
    for (const [ws, c] of socketsIn(room.code)) send(ws, { t: 'room', room: room.snapshot(c.color, t) });
  }

  function schedule(room: OnlineRoom) {
    clearTimeout(timers.get(room.code));
    const d = room.nextDeadline(now());
    if (d === null) return;
    timers.set(
      room.code,
      setTimeout(() => {
        if (room.tick(now())) afterChange(room);
        else schedule(room);
      }, d + 5),
    );
  }

  function afterChange(room: OnlineRoom) {
    lastActivity.set(room.code, now());
    const key = `${room.code}#${room.gameNo}`;
    if (room.status === 'over' && !rewarded.has(key)) {
      rewarded.add(key);
      try {
        const done = hooks.onGameOver(room);
        if (done instanceof Promise) {
          done
            .catch((err) => console.error('[online] erro ao registrar recompensa', err))
            .finally(() => broadcast(room));
        }
      } catch (err) {
        console.error('[online] erro ao registrar recompensa', err);
      }
    }
    broadcast(room);
    schedule(room);
  }

  function newCode(): string {
    for (;;) {
      let c = '';
      for (let i = 0; i < 6; i++) c += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
      if (!rooms.has(c)) return c;
    }
  }

  function seatConn(ws: WebSocket, room: OnlineRoom, color: Color) {
    const c = conns.get(ws)!;
    c.roomCode = room.code;
    c.color = color;
    room.setConnected(color, true, now());
  }

  function detach(ws: WebSocket) {
    const c = conns.get(ws);
    if (!c?.roomCode) return;
    const room = rooms.get(c.roomCode);
    const { color } = c;
    c.roomCode = null;
    c.color = null;
    if (!room || !color) return;
    const stillHere = socketsIn(room.code).some(([, o]) => o.color === color);
    if (!stillHere) room.setConnected(color, false, now());
    afterChange(room);
  }

  function unqueue(ws: WebSocket) {
    const c = conns.get(ws);
    if (!c?.queuedFor) return;
    const list = queues.get(c.queuedFor) ?? [];
    queues.set(
      c.queuedFor,
      list.filter((w) => w !== ws),
    );
    c.queuedFor = null;
  }

  function withRating(p: PlayerInfo, timeControlId: string): PlayerInfo {
    return { ...p, rating: p.accountId ? hooks.ratingFor?.(p.accountId, timeControlId) ?? null : null };
  }

  function cleanPlayer(raw: Partial<Omit<PlayerInfo, 'skin'>> & { skin?: unknown }): PlayerInfo | null {
    const playerId = String(raw.playerId ?? '');
    if (!/^[a-zA-Z0-9-]{8,64}$/.test(playerId)) return null;
    const name = String(raw.name ?? '').trim().replace(/\s+/g, ' ').slice(0, 24) || 'Visitante';
    const avatar = getItem(String(raw.avatar ?? ''))?.kind === 'avatar' ? String(raw.avatar) : 'avatar.torre';
    const frame = getItem(String(raw.frame ?? ''))?.kind === 'frame' ? String(raw.frame) : 'frame.simples';
    return { playerId, name, avatar, frame, skin: cleanSkin(raw.skin) };
  }

  function seatOf(ws: WebSocket, code: string): { room: OnlineRoom; color: Color } | null {
    const c = conns.get(ws)!;
    const room = rooms.get(normalizeCode(code));
    if (!room || c.roomCode !== room.code || !c.color) {
      fail(ws, 'not_in_room', 'Você não está nesta sala.');
      return null;
    }
    return { room, color: c.color };
  }

  async function handle(ws: WebSocket, msg: ClientMessage) {
    const c = conns.get(ws)!;
    const t = now();
    if (msg.t === 'ping') return send(ws, { t: 'pong', ts: Number(msg.ts) || 0, serverNow: t });
    if (msg.t === 'hello') {
      const p = cleanPlayer(msg);
      if (!p) return fail(ws, 'bad_hello', 'Identificação inválida.');
      if (!c.account && hooks.isAccountPlayer?.(p.playerId)) return fail(ws, 'login_required', 'Esse perfil agora é uma conta. Entre para jogar online.');
      // Com conta logada, a identidade vem da sessão — o navegador não escolhe.
      c.player = c.account ? { ...p, playerId: c.account.playerId, name: c.account.username, accountId: c.account.accountId } : { ...p, accountId: null };
      // Só exibe skins que esse jogador tem de verdade.
      const pid = c.player.playerId;
      if (hooks.owns) {
        const ids = [...new Set([...Object.values(c.player.skin ?? {}), c.player.avatar, c.player.frame])];
        const answers = await Promise.all(ids.map((id) => hooks.owns!(pid, id)));
        const ok = new Set(ids.filter((_, i) => answers[i]));
        const owns = (id: string) => ok.has(id);
        c.player.skin = cleanSkin(c.player.skin, owns);
        if (!owns(c.player.avatar)) c.player.avatar = 'avatar.torre';
        if (!owns(c.player.frame)) c.player.frame = 'frame.simples';
      }
      return send(ws, { t: 'welcome', serverNow: t });
    }
    if (!c.player) return fail(ws, 'no_hello', 'Conexão ainda não identificada.');

    switch (msg.t) {
      case 'create': {
        unqueue(ws);
        detach(ws);
        const tcId = TIME_CONTROLS.some((x) => x.id === msg.timeControlId) ? msg.timeControlId : '5+0';
        const color = msg.color === 'w' || msg.color === 'b' ? msg.color : 'random';
        const room = new OnlineRoom(newCode(), tcId, 'friend', color);
        rooms.set(room.code, room);
        const res = room.addPlayer(withRating(c.player, tcId), t);
        if ('error' in res) return fail(ws, res.error, res.message);
        seatConn(ws, room, res.color);
        return afterChange(room);
      }
      case 'join': {
        const room = rooms.get(normalizeCode(String(msg.code ?? '')));
        if (!room) return fail(ws, 'not_found', 'Sala não encontrada. Confira o código.');
        unqueue(ws);
        if (c.roomCode && c.roomCode !== room.code) detach(ws);
        const res = room.addPlayer(withRating(c.player, room.timeControlId), t);
        if ('error' in res) return fail(ws, res.error, res.message);
        seatConn(ws, room, res.color);
        return afterChange(room);
      }
      case 'rejoin': {
        const room = rooms.get(normalizeCode(String(msg.code ?? '')));
        if (!room) return fail(ws, 'not_found', 'Essa sala não existe mais.');
        const color = room.colorByToken(String(msg.seatToken ?? ''));
        if (!color) return fail(ws, 'bad_token', 'Não foi possível voltar para essa sala.');
        if (c.roomCode && c.roomCode !== room.code) detach(ws);
        seatConn(ws, room, color);
        return afterChange(room);
      }
      case 'move':
      case 'resign':
      case 'draw':
      case 'rematch':
      case 'emote': {
        const s = seatOf(ws, msg.code);
        if (!s) return;
        const r =
          msg.t === 'move'
            ? s.room.move(s.color, String(msg.uci), Number(msg.ply), t)
            : msg.t === 'resign'
              ? s.room.resign(s.color)
              : msg.t === 'draw'
                ? s.room.draw(s.color, msg.action)
                : msg.t === 'rematch'
                  ? s.room.rematch(s.color, msg.action, t)
                  : s.room.sendEmote(s.color, String(msg.id), t);
        if (r !== true) {
          fail(ws, r.error, r.message);
          // Ressincroniza o cliente com o estado oficial.
          return send(ws, { t: 'room', room: s.room.snapshot(s.color, t) });
        }
        return afterChange(s.room);
      }
      case 'leave': {
        const room = rooms.get(normalizeCode(String(msg.code ?? '')));
        if (room && c.roomCode === room.code && c.color) {
          const color = c.color;
          if (room.status === 'playing') room.resign(color);
          // Sai de verdade: libera o assento se a partida não está em andamento.
          if (room.status !== 'playing') room.removeSeat(color);
          for (const [w, o] of socketsIn(room.code)) if (o.color === color) {
            o.roomCode = null;
            o.color = null;
            send(w, { t: 'left' });
          }
          if (!room.seats.w && !room.seats.b) {
            rooms.delete(room.code);
            clearTimeout(timers.get(room.code));
          } else afterChange(room);
        } else send(ws, { t: 'left' });
        return;
      }
      case 'queue': {
        const tcId = String(msg.timeControlId);
        if (!TIME_CONTROLS.some((x) => x.id === tcId && x.initialMs > 0)) return fail(ws, 'bad_tc', 'Escolha um controle de tempo com relógio.');
        unqueue(ws);
        detach(ws);
        const list = (queues.get(tcId) ?? []).filter((w) => w.readyState === WebSocket.OPEN);
        // Partida rápida: o adversário de rating mais próximo (visitantes contam como 1500).
        const myRating = withRating(c.player, tcId).rating ?? 1500;
        let idx = -1;
        let bestDiff = Infinity;
        list.forEach((w, i) => {
          const other = conns.get(w)?.player;
          if (!other || other.playerId === c.player!.playerId) return;
          const diff = Math.abs((withRating(other, tcId).rating ?? 1500) - myRating);
          if (diff < bestDiff) {
            bestDiff = diff;
            idx = i;
          }
        });
        if (idx >= 0) {
          const other = list.splice(idx, 1)[0];
          queues.set(tcId, list);
          const oc = conns.get(other)!;
          oc.queuedFor = null;
          const room = new OnlineRoom(newCode(), tcId, 'quick', 'random');
          rooms.set(room.code, room);
          const a = room.addPlayer(withRating(oc.player!, tcId), t);
          const b = room.addPlayer(withRating(c.player, tcId), t);
          if ('error' in a || 'error' in b) return fail(ws, 'match_failed', 'Não foi possível montar a partida.');
          seatConn(other, room, a.color);
          seatConn(ws, room, b.color);
          return afterChange(room);
        }
        list.push(ws);
        queues.set(tcId, list);
        c.queuedFor = tcId;
        return send(ws, { t: 'queued', timeControlId: tcId, waiting: list.length });
      }
      case 'unqueue':
        unqueue(ws);
        return send(ws, { t: 'unqueued' });
      default:
        return fail(ws, 'unknown', 'Mensagem desconhecida.');
    }
  }

  // Batimento: proxies de hospedagem derrubam conexões paradas; o ping mantém
  // a conexão viva e detecta clientes que sumiram sem avisar.
  const alive = new WeakMap<WebSocket, boolean>();
  const heartbeat = setInterval(() => {
    for (const ws of conns.keys()) {
      if (alive.get(ws) === false) {
        ws.terminate();
        continue;
      }
      alive.set(ws, false);
      try {
        ws.ping();
      } catch {
        /* conexão já fechando */
      }
    }
  }, 25_000);

  wss.on('connection', (ws, req) => {
    alive.set(ws, true);
    ws.on('pong', () => alive.set(ws, true));
    let account: OnlineIdentity | null = null;
    try {
      account = hooks.identify?.(req) ?? null;
    } catch {
      account = null;
    }
    conns.set(ws, { account, player: null, roomCode: null, color: null, queuedFor: null, msgTimes: [], chain: Promise.resolve() });
    ws.on('message', (data) => {
      const c = conns.get(ws);
      if (!c) return;
      // Limite simples contra abuso: até 20 mensagens por segundo.
      const t = Date.now();
      c.msgTimes = c.msgTimes.filter((x) => t - x < 1000);
      c.msgTimes.push(t);
      if (c.msgTimes.length > 40) return ws.close(1008, 'muitas mensagens');
      if (c.msgTimes.length > 20) return fail(ws, 'rate', 'Muitas mensagens. Espere um pouco.');
      let msg: ClientMessage;
      try {
        msg = JSON.parse(String(data));
      } catch {
        return fail(ws, 'bad_json', 'Mensagem inválida.');
      }
      if (!msg || typeof msg !== 'object' || typeof (msg as { t?: unknown }).t !== 'string') return fail(ws, 'bad_msg', 'Mensagem inválida.');
      c.chain = c.chain
        .then(() => handle(ws, msg))
        .then(
          () => undefined,
          (err) => {
            console.error('[online] erro', err);
            fail(ws, 'internal', 'Erro interno do servidor.');
          },
        );
    });
    ws.on('close', () => {
      unqueue(ws);
      detach(ws);
      conns.delete(ws);
    });
  });

  // Limpeza: salas sem ninguém conectado e sem partida em andamento.
  const sweeper = setInterval(() => {
    const t = now();
    for (const [code, room] of rooms) {
      const anyone = socketsIn(code).length > 0;
      if (!anyone && room.status !== 'playing' && t - (lastActivity.get(code) ?? 0) > 5 * 60_000) {
        rooms.delete(code);
        clearTimeout(timers.get(code));
        lastActivity.delete(code);
      }
    }
  }, 60_000);

  return {
    rooms,
    close() {
      clearInterval(sweeper);
      clearInterval(heartbeat);
      for (const t of timers.values()) clearTimeout(t);
      for (const ws of conns.keys()) ws.terminate();
      wss.close();
    },
  };
}
