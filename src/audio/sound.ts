/**
 * Efeitos sonoros sintetizados em tempo real com Web Audio — nenhum arquivo
 * de áudio externo é usado.
 *
 * Lances usam um "toc" de madeira: um estalo curto (contato da peça com o
 * tabuleiro) somado a ressonâncias graves e inarmônicas do corpo de madeira.
 * Som original, sintetizado — não usa gravações de outros jogos.
 * Cada lance varia levemente de altura e força para não soar repetitivo.
 * Xeque, promoção e mate somam um sinal musical breve ao toc.
 */
import { DEFAULT_MOVE_SOUND, env, getMoveSound } from './moveSounds';
import { renderPackSound, type PackEvent } from './packSounds';

export type SoundName = 'move' | 'capture' | 'check' | 'castle' | 'promote' | 'mate' | 'draw' | 'correct' | 'wrong' | 'coin' | 'tap' | 'fork' | 'start';

type Note = { f: number; t: number; d: number; type?: OscillatorType; g?: number };

/** Sinais musicais (tocados depois do toc de madeira, quando houver). */
const CUES: Partial<Record<SoundName, Note[]>> = {
  check: [
    { f: 660, t: 0.05, d: 0.09, type: 'square', g: 0.14 },
    { f: 880, t: 0.15, d: 0.12, type: 'square', g: 0.14 },
  ],
  promote: [
    { f: 523, t: 0.06, d: 0.1, type: 'sine' },
    { f: 659, t: 0.14, d: 0.1, type: 'sine' },
    { f: 784, t: 0.22, d: 0.18, type: 'sine' },
  ],
  mate: [
    { f: 392, t: 0.08, d: 0.35, type: 'sine', g: 0.5 },
    { f: 494, t: 0.13, d: 0.35, type: 'sine', g: 0.4 },
    { f: 587, t: 0.18, d: 0.45, type: 'sine', g: 0.4 },
    { f: 784, t: 0.3, d: 0.5, type: 'triangle', g: 0.3 },
  ],
  draw: [
    { f: 440, t: 0.06, d: 0.2, type: 'sine', g: 0.4 },
    { f: 440, t: 0.28, d: 0.25, type: 'sine', g: 0.3 },
  ],
  correct: [
    { f: 660, t: 0, d: 0.08, type: 'sine' },
    { f: 990, t: 0.08, d: 0.14, type: 'sine' },
  ],
  wrong: [{ f: 200, t: 0, d: 0.18, type: 'sawtooth', g: 0.12 }],
  coin: [
    { f: 1046, t: 0, d: 0.07, type: 'triangle', g: 0.4 },
    { f: 1568, t: 0.06, d: 0.16, type: 'triangle', g: 0.35 },
  ],
  tap: [{ f: 600, t: 0, d: 0.03, type: 'sine', g: 0.25 }],
  // Garfo: duas notas rápidas e brilhantes, como um "olha só".
  fork: [
    { f: 784, t: 0.06, d: 0.07, type: 'triangle', g: 0.4 },
    { f: 1175, t: 0.13, d: 0.16, type: 'triangle', g: 0.4 },
  ],
  // Início de partida: arpejo curto subindo.
  start: [
    { f: 392, t: 0, d: 0.12, type: 'triangle', g: 0.4 },
    { f: 523, t: 0.09, d: 0.12, type: 'triangle', g: 0.4 },
    { f: 659, t: 0.18, d: 0.12, type: 'triangle', g: 0.4 },
    { f: 784, t: 0.27, d: 0.3, type: 'sine', g: 0.45 },
  ],
};

/** Tocs de madeira por som: [atraso em s, força 0–1.2, altura relativa]. */
const KNOCKS: Partial<Record<SoundName, [number, number, number][]>> = {
  move: [[0, 1, 1]],
  check: [[0, 1, 1]],
  promote: [[0, 1, 1.05]],
  mate: [[0, 1.15, 0.95]],
  draw: [[0, 0.9, 1]],
  // Captura: a peça capturada sai (toc leve) e a outra pousa com mais peso.
  capture: [
    [0, 0.55, 1.12],
    [0.07, 1.2, 0.9],
  ],
  // Roque: rei e torre pousam um depois do outro.
  castle: [
    [0, 1, 1],
    [0.14, 0.85, 1.08],
  ],
};

/**
 * Um toc no timbre escolhido. Exportado para testes de renderização.
 */
export function woodKnock(ctx: BaseAudioContext, out: AudioNode, t: number, strength = 1, pitch = 1, style = DEFAULT_MOVE_SOUND) {
  const m = getMoveSound(style);
  m.knock(ctx, out, t, strength * (m.gain ?? 1), pitch);
}

function playNotes(ctx: BaseAudioContext, out: AudioNode, now: number, notes: Note[]) {
  for (const n of notes) {
    const osc = ctx.createOscillator();
    osc.type = n.type ?? 'sine';
    osc.frequency.value = n.f;
    const g = env(ctx, now + n.t, 0.25 * (n.g ?? 0.6), 0.01, n.d);
    osc.connect(g).connect(out);
    osc.start(now + n.t);
    osc.stop(now + n.t + n.d + 0.03);
  }
}

/** Monta um som completo num contexto qualquer (também usado em testes). */
export function renderSound(
  ctx: BaseAudioContext,
  out: AudioNode,
  name: SoundName,
  now: number,
  rand: () => number = Math.random,
  style = DEFAULT_MOVE_SOUND,
) {
  for (const [delay, strength, pitch] of KNOCKS[name] ?? []) {
    const p = pitch * (0.95 + rand() * 0.1);
    const s = strength * (0.88 + rand() * 0.24);
    woodKnock(ctx, out, now + delay, s, p, style);
  }
  const cue = CUES[name];
  if (cue) playNotes(ctx, out, now, cue);
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private enabled = true;
  private volume = 0.6;
  private style = DEFAULT_MOVE_SOUND;

  configure(enabled: boolean, volume: number, style = DEFAULT_MOVE_SOUND) {
    this.enabled = enabled;
    this.style = style;
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.master) this.master.gain.value = this.volume;
  }

  private packs = true;

  configurePacks(enabled: boolean) {
    this.packs = enabled;
  }

  private context(): { ctx: AudioContext; out: AudioNode } | null {
    if (!this.enabled || this.volume === 0) return null;
    if (!this.ctx) {
      this.ctx = new AudioContext();
      // Corta o excesso de agudos e evita estouros quando sons se sobrepõem.
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 6500;
      const comp = this.ctx.createDynamicsCompressor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(lp).connect(comp).connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return { ctx: this.ctx, out: this.master! };
  }

  /** Toca um som; `style` permite ouvir outro timbre sem trocar o ajuste. */
  play(name: SoundName, style?: string) {
    try {
      const c = this.context();
      if (c) renderSound(c.ctx, c.out, name, c.ctx.currentTime + 0.005, Math.random, style ?? this.style);
    } catch {
      /* áudio indisponível — silencioso */
    }
  }

  /** Som temático de um pacote, por cima do som do lance. `force` toca mesmo com os sons de pacote desligados (galeria). */
  playPack(bundle: string, event: PackEvent, delay = 0.04, force = false) {
    if (!this.packs && !force) return;
    try {
      const c = this.context();
      if (c) renderPackSound(c.ctx, c.out, bundle, event, c.ctx.currentTime + delay);
    } catch {
      /* áudio indisponível — silencioso */
    }
  }
}

export const sound = new SoundEngine();

export const SOUND_LABELS: Record<SoundName, string> = {
  move: 'Lance',
  capture: 'Captura',
  castle: 'Roque',
  check: 'Xeque',
  promote: 'Promoção',
  mate: 'Xeque-mate',
  draw: 'Empate',
  correct: 'Acerto no treino',
  wrong: 'Erro no treino',
  coin: 'Quartzo recebido',
  tap: 'Toque',
  fork: 'Garfo',
  start: 'Início de partida',
};
