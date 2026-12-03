import type { ItemKind } from '../shared/catalog';
import type { EndReason } from '../chess/core';

export interface Settings {
  animations: boolean;
  tacticalFx: boolean;
  /** Classificar lances (brilhante, capivarada…) com o Stockfish nas partidas solo. */
  moveAnalysis: boolean;
  /** Permite armar o próximo lance enquanto o adversário pensa. */
  premoves: boolean;
  /** Ritmo da IA: quanto tempo ela "pensa" antes de jogar. */
  aiSpeed: 'rapida' | 'natural' | 'pensativa';
  threatFx: boolean;
  specialScenes: boolean;
  sound: boolean;
  volume: number;
  /** Timbre do lance (ver src/audio/moveSounds.ts). */
  moveSound: string;
  /** Sons temáticos dos efeitos de pacote (ver src/audio/packSounds.ts). */
  packSounds: boolean;
  /** No online, cada jogador aparece com as próprias skins (metade do tabuleiro, peças e efeitos). */
  onlineSkins: boolean;
  reducedMotion: 'system' | 'always' | 'never';
  animSpeed: 'normal' | 'fast';
  showLegalMoves: boolean;
  showCoordinates: boolean;
  notation: 'pt' | 'intl';
  autoQueen: boolean;
  uiTheme: 'dark' | 'light' | 'system';
  /** Idioma da interface. */
  lang: 'pt' | 'en' | 'es';
  publicProfile: boolean;
  shareStats: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  animations: true,
  tacticalFx: true,
  moveAnalysis: true,
  premoves: true,
  aiSpeed: 'natural',
  threatFx: true,
  specialScenes: true,
  sound: true,
  volume: 0.6,
  moveSound: 'digital',
  packSounds: true,
  onlineSkins: true,
  reducedMotion: 'system',
  animSpeed: 'normal',
  showLegalMoves: true,
  showCoordinates: true,
  notation: 'pt',
  autoQueen: false,
  uiTheme: 'dark',
  lang: 'pt',
  publicProfile: false,
  shareStats: false,
};

export interface RecentGame {
  id: string;
  date: number;
  mode: 'local' | 'ai' | 'online';
  /** Nome do adversário (partidas online). */
  opponent?: string;
  aiLevel?: number;
  playerColor: 'w' | 'b';
  result: '1-0' | '0-1' | '1/2-1/2';
  reason: EndReason | 'abandon' | 'aborted';
  moves: string[];
  pgn: string;
  timeControl: string;
}

export interface PuzzleAttempt {
  puzzleId: string;
  date: number;
  solved: boolean;
  firstTry: boolean;
  usedHint: boolean;
  viewedSolution: boolean;
}

export interface PuzzleProgress {
  history: PuzzleAttempt[];
  solved: string[];
  streak: number;
  bestStreak: number;
}

export interface LocalProfile {
  equipped: Record<ItemKind, string>;
  recentGames: RecentGame[];
  puzzles: PuzzleProgress;
  /** Versão do tabuleiro padrão já aplicada (2 = verde clássico). */
  boardDefault?: number;
}
