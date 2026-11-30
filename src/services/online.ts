/**
 * Cliente das partidas online (WebSocket). Mantém a conexão, reconecta
 * sozinho e guarda o "assento" (token secreto) para voltar à partida após
 * recarregar a página ou cair a internet.
 *
 * O servidor é quem manda: este cliente só envia intenções e repassa o
 * estado oficial (RoomSnapshot) para a interface.
 *
 * Endereço: VITE_ONLINE_URL (ex.: wss://meu-servidor.com/ws) ou, por padrão,
 * /ws no mesmo endereço do site (o Vite repassa para o servidor local).
 */
import { useEffect, useSyncExternalStore } from 'react';
import type { Color } from 'chess.js';
import { ONLINE_PATH, type ClientMessage, type OnlineSkin, type RoomSnapshot, type ServerMessage } from '../shared/online-protocol';
import { ECONOMY_DISABLED } from './economy';
import { load, save } from './storage';

export type OnlineStatus = 'idle' | 'connecting' | 'open' | 'closed' | 'unavailable';

export interface OnlineState {
  status: OnlineStatus;
  room: RoomSnapshot | null;
  /** Momento local em que o último estado da sala chegou (para o relógio). */
  roomReceivedAt: number;
  queued: string | null;
  error: { code: string; message: string; at: number } | null;
}

export interface OnlineProfile {
  playerId: string;
  name: string;
  avatar: string;
  frame: string;
  skin: OnlineSkin;
}

const CONFIGURED_URL = import.meta.env.VITE_ONLINE_URL as string | undefined;

/** Na versão de demonstração sem servidor, o online fica indisponível (sem fingir). */
export const ONLINE_AVAILABLE = !!CONFIGURED_URL || !ECONOMY_DISABLED;
export const ONLINE_UNAVAILABLE_MESSAGE = 'O modo online precisa do servidor do jogo, que não está disponível nesta versão de demonstração.';

const SEAT_KEY = 'onlineSeat';

class OnlineClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<() => void>();
  private refs = 0;
  private retry = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private outbox: ClientMessage[] = [];
  private profile: OnlineProfile | null = null;
  state: OnlineState = { status: ONLINE_AVAILABLE ? 'idle' : 'unavailable', room: null, roomReceivedAt: 0, queued: null, error: null };

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getState = () => this.state;

  private set(patch: Partial<OnlineState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  setProfile(p: OnlineProfile) {
    const changed = JSON.stringify(p) !== JSON.stringify(this.profile);
    this.profile = p;
    if (changed && this.ws?.readyState === WebSocket.OPEN) this.raw({ t: 'hello', ...p });
  }

  retain() {
    this.refs++;
    this.connect();
  }

  release() {
    this.refs = Math.max(0, this.refs - 1);
    // Mantém a conexão durante uma partida em andamento ou enquanto procura adversário.
    if (this.refs === 0 && this.state.room?.status !== 'playing' && !this.state.queued) this.disconnect();
  }

  private url() {
    if (CONFIGURED_URL) return CONFIGURED_URL;
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${location.host}${ONLINE_PATH}`;
  }

  connect() {
    if (!ONLINE_AVAILABLE) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.set({ status: 'connecting' });
    let ws: WebSocket;
    try {
      ws = new WebSocket(this.url());
    } catch {
      this.set({ status: 'closed' });
      return this.scheduleReconnect();
    }
    this.ws = ws;
    ws.onopen = () => {
      this.retry = 0;
      this.set({ status: 'open' });
      if (this.profile) this.raw({ t: 'hello', ...this.profile });
      // Volta para a partida em que estava sentado, se houver.
      const seat = load<{ code?: string; token?: string }>(SEAT_KEY, {});
      if (seat.code && seat.token && !this.outbox.some((m) => m.t === 'join' || m.t === 'create')) this.raw({ t: 'rejoin', code: seat.code, seatToken: seat.token });
      const pending = this.outbox;
      this.outbox = [];
      pending.forEach((m) => this.raw(m));
    };
    ws.onmessage = (ev) => {
      let msg: ServerMessage;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      this.receive(msg);
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.set({ status: 'closed', queued: null });
      this.scheduleReconnect();
    };
  }

  private scheduleReconnect() {
    const wanted = this.refs > 0 || this.state.room?.status === 'playing';
    if (!wanted) return this.set({ status: 'idle' });
    const delay = Math.min(8000, 800 * 2 ** this.retry++);
    this.retryTimer = setTimeout(() => this.connect(), delay);
  }

  /** Depois de entrar/sair da conta: o cookie de sessão só é lido ao abrir a conexão. */
  resetConnection() {
    const wanted = this.refs > 0;
    this.disconnect();
    if (wanted) this.connect();
  }

  disconnect() {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    const ws = this.ws;
    this.ws = null;
    ws?.close();
    this.set({ status: 'idle', queued: null });
  }

  private receive(msg: ServerMessage) {
    switch (msg.t) {
      case 'room': {
        if (msg.room.seatToken) save(SEAT_KEY, { code: msg.room.code, token: msg.room.seatToken });
        this.set({ room: msg.room, roomReceivedAt: Date.now(), queued: null });
        break;
      }
      case 'queued':
        this.set({ queued: msg.timeControlId });
        break;
      case 'unqueued':
        this.set({ queued: null });
        break;
      case 'left':
        save(SEAT_KEY, {});
        this.set({ room: null });
        break;
      case 'error':
        // Assento antigo que não existe mais: esquece sem incomodar o jogador.
        if (msg.code === 'bad_token' || (msg.code === 'not_found' && !this.state.room)) save(SEAT_KEY, {});
        this.set({ error: { code: msg.code, message: msg.message, at: Date.now() } });
        break;
    }
  }

  private raw(m: ClientMessage) {
    this.ws?.send(JSON.stringify(m));
  }

  private send(m: ClientMessage) {
    if (this.ws?.readyState === WebSocket.OPEN) this.raw(m);
    else {
      this.outbox.push(m);
      this.connect();
    }
  }

  clearError() {
    this.set({ error: null });
  }

  /** Entra numa sala pelo código; volta ao próprio assento se já estava nela. */
  enter(code: string) {
    const seat = load<{ code?: string; token?: string }>(SEAT_KEY, {});
    if (seat.code === code && seat.token) this.send({ t: 'rejoin', code, seatToken: seat.token });
    else this.send({ t: 'join', code });
  }

  create(timeControlId: string, color: Color | 'random') {
    this.set({ room: null });
    this.send({ t: 'create', timeControlId, color });
  }
  move(code: string, uci: string, ply: number) {
    this.send({ t: 'move', code, uci, ply });
  }
  resign(code: string) {
    this.send({ t: 'resign', code });
  }
  draw(code: string, action: 'offer' | 'accept' | 'decline') {
    this.send({ t: 'draw', code, action });
  }
  rematch(code: string, action: 'offer' | 'accept' | 'decline') {
    this.send({ t: 'rematch', code, action });
  }
  emote(code: string, id: string) {
    this.send({ t: 'emote', code, id });
  }
  leave(code: string) {
    this.send({ t: 'leave', code });
    save(SEAT_KEY, {});
    this.set({ room: null });
  }
  queue(timeControlId: string) {
    this.set({ room: null });
    this.send({ t: 'queue', timeControlId });
  }
  unqueue() {
    this.send({ t: 'unqueue' });
    this.set({ queued: null });
  }
}

export const online = new OnlineClient();

/** Usa o online e mantém a conexão aberta enquanto o componente existir. */
export function useOnline() {
  const state = useSyncExternalStore(online.subscribe, online.getState);
  useEffect(() => {
    online.retain();
    return () => online.release();
  }, []);
  return state;
}

/** Só observa o estado (não abre conexão). */
export function useOnlineState() {
  return useSyncExternalStore(online.subscribe, online.getState);
}
