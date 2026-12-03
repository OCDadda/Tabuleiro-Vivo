/**
 * Protocolo das partidas online (WebSocket, mensagens JSON).
 * O servidor é a autoridade: valida lances com chess.js, controla o relógio
 * e decide o resultado. O cliente só envia intenções e exibe o estado.
 */
import type { Color } from 'chess.js';
import { DEFAULT_EQUIPPED, getItem, type ItemKind } from './catalog';

export const ONLINE_PATH = '/ws';
export const RECONNECT_GRACE_MS = 60_000;
export const FIRST_MOVE_TIMEOUT_MS = 45_000;
export const MIN_PLIES_FOR_ONLINE_REWARD = 10;

export const EMOTES: { id: string; text: string }[] = [
  { id: 'oi', text: 'Olá! 👋' },
  { id: 'sorte', text: 'Boa sorte! 🍀' },
  { id: 'boa', text: 'Boa partida!' },
  { id: 'bem', text: 'Bem jogado!' },
  { id: 'uau', text: 'Que lance! 😮' },
  { id: 'bonito', text: 'Lance bonito! 👏' },
  { id: 'ops', text: 'Ops!' },
  { id: 'hmm', text: 'Hmm… 🤔' },
  { id: 'pensa', text: 'Deixa eu pensar…' },
  { id: 'rapido', text: 'Jogo rápido! ⚡' },
  { id: 'calma', text: 'Sem pressa 😌' },
  { id: 'sufoco', text: 'Que sufoco! 😅' },
  { id: 'quase', text: 'Quase! 😬' },
  { id: 'gg', text: 'GG! 🤝' },
  { id: 'revanche', text: 'Revanche? 🔁' },
  { id: 'obg', text: 'Obrigado!' },
  { id: 'tchau', text: 'Até a próxima! 👋' },
];

export type OnlineEndReason =
  | 'checkmate'
  | 'stalemate'
  | 'threefold'
  | 'insufficient'
  | 'fifty'
  | 'timeout'
  | 'timeout-draw'
  | 'resign'
  | 'agreement'
  | 'abandon'
  | 'aborted';

export interface OnlineResult {
  result: '1-0' | '0-1' | '1/2-1/2' | null;
  winner: Color | null;
  reason: OnlineEndReason;
}

/**
 * Skins que cada jogador mostra no online: as peças dele, a metade dele do
 * tabuleiro e os efeitos dos lances que ele faz. O servidor só aceita itens
 * que o jogador tem de verdade.
 */
export type SkinKind = 'pieces' | 'board' | 'moveFx' | 'captureFx' | 'forkFx' | 'mateFx';
export type OnlineSkin = Record<SkinKind, string>;
export const SKIN_KINDS: SkinKind[] = ['pieces', 'board', 'moveFx', 'captureFx', 'forkFx', 'mateFx'];

export const DEFAULT_SKIN: OnlineSkin = Object.fromEntries(SKIN_KINDS.map((k) => [k, DEFAULT_EQUIPPED[k as ItemKind]])) as OnlineSkin;

/** Mantém só itens do tipo certo (e, se `owns` vier, que o jogador tenha); o resto volta ao padrão. */
export function cleanSkin(raw: unknown, owns?: (itemId: string) => boolean): OnlineSkin {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out = { ...DEFAULT_SKIN };
  for (const k of SKIN_KINDS) {
    const id = String(src[k] ?? '');
    if (getItem(id)?.kind === k && (!owns || owns(id))) out[k] = id;
  }
  return out;
}

export interface PublicPlayer {
  name: string;
  avatar: string;
  frame: string;
  skin: OnlineSkin;
  connected: boolean;
  /** Tempo restante (ms) para reconectar antes do W.O., se desconectado. */
  graceMs: number | null;
  /** Jogador com conta (visitantes não têm rating). */
  account: boolean;
  /** Rating na categoria desta partida (só contas). */
  rating: number | null;
}

export interface RoomSnapshot {
  code: string;
  status: 'waiting' | 'playing' | 'over';
  kind: 'friend' | 'quick';
  timeControlId: string;
  you: Color | null;
  /** Token secreto do seu assento (só enviado a você) — usado para reconectar. */
  seatToken?: string;
  players: Partial<Record<Color, PublicPlayer>>;
  moves: string[];
  /** Tempo restante em ms no instante `serverNow`. */
  clock: { w: number; b: number; running: Color | null } | null;
  serverNow: number;
  /** Tempo até a partida ser cancelada por falta do primeiro lance. */
  abortInMs: number | null;
  result: OnlineResult | null;
  drawOffer: Color | null;
  rematchOffer: Color | null;
  emote: { from: Color; id: string; seq: number } | null;
  gameNo: number;
  /** Recompensa registrada pelo servidor para você nesta partida. */
  yourReward?: { granted: number; reason: string } | null;
  /** A partida vale rating (duas contas e controle de tempo com relógio). */
  rated: boolean;
  /** Mudança no seu rating, depois do fim. */
  yourRatingChange?: { before: number; after: number } | null;
}

export interface Hello {
  t: 'hello';
  playerId: string;
  name: string;
  avatar: string;
  frame: string;
  skin?: Partial<OnlineSkin>;
}

export type ClientMessage =
  | Hello
  | { t: 'create'; timeControlId: string; color: Color | 'random' }
  | { t: 'join'; code: string }
  | { t: 'rejoin'; code: string; seatToken: string }
  | { t: 'move'; code: string; uci: string; ply: number }
  | { t: 'resign'; code: string }
  | { t: 'draw'; code: string; action: 'offer' | 'accept' | 'decline' }
  | { t: 'rematch'; code: string; action: 'offer' | 'accept' | 'decline' }
  | { t: 'emote'; code: string; id: string }
  | { t: 'leave'; code: string }
  | { t: 'queue'; timeControlId: string }
  | { t: 'unqueue' }
  | { t: 'ping'; ts: number };

export type ServerMessage =
  | { t: 'welcome'; serverNow: number }
  | { t: 'room'; room: RoomSnapshot }
  | { t: 'queued'; timeControlId: string; waiting: number }
  | { t: 'unqueued' }
  | { t: 'left' }
  | { t: 'error'; code: string; message: string }
  | { t: 'pong'; ts: number; serverNow: number };

/** Códigos de sala: 6 letras/números sem caracteres ambíguos (0/O, 1/I). */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}
