/**
 * Timbres de lance (o som da peça pousando). Todos são sintetizados na hora
 * com Web Audio — nenhum usa gravações de outros jogos.
 *
 * Cada timbre é uma função `knock(ctx, out, t, força, altura)`; captura e roque
 * tocam dois knocks (ver KNOCKS em sound.ts). Para criar um timbre novo, some
 * camadas de ruído filtrado (estalos e corpo) e de tons (ressonâncias).
 */

let noiseBuffer: AudioBuffer | null = null;
export function getNoise(ctx: BaseAudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const len = Math.floor(ctx.sampleRate * 0.25);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  noiseBuffer = buf;
  return buf;
}

export function env(ctx: BaseAudioContext, t: number, peak: number, attack: number, decay: number): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  return g;
}

/** Ruído filtrado em banda: estalos (agudo, curto) e corpo (grave, ressonante). */
export function noiseHit(ctx: BaseAudioContext, out: AudioNode, t: number, freq: number, q: number, peak: number, attack: number, decay: number) {
  const src = ctx.createBufferSource();
  src.buffer = getNoise(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq;
  bp.Q.value = q;
  src.connect(bp).connect(env(ctx, t, peak, attack, decay)).connect(out);
  src.start(t, Math.random() * 0.12);
  src.stop(t + attack + decay + 0.03);
}

/** Tom com queda opcional de altura (ressonâncias, "pop", bipes). */
export function tone(ctx: BaseAudioContext, out: AudioNode, t: number, f: number, peak: number, decay: number, drop = 1, type: OscillatorType = 'sine', attack = 0.001) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(f, t);
  if (drop !== 1) osc.frequency.exponentialRampToValueAtTime(f * drop, t + decay);
  osc.connect(env(ctx, t, peak, attack, decay)).connect(out);
  osc.start(t);
  osc.stop(t + attack + decay + 0.03);
}

export type Knock = (ctx: BaseAudioContext, out: AudioNode, t: number, s: number, p: number) => void;

export interface MoveSound {
  id: string;
  name: string;
  description: string;
  /** Ganho para igualar o volume percebido entre os timbres. */
  gain?: number;
  knock: Knock;
}

export const MOVE_SOUNDS: MoveSound[] = [
  {
    id: 'madeira',
    name: 'Madeira clássica',
    description: 'Estalo curto e "toc" grave de peça de madeira.',
    knock: (c, o, t, s, p) => {
      noiseHit(c, o, t, 2600 * p, 1.1, 0.55 * s, 0.0015, 0.022);
      noiseHit(c, o, t, 340 * p, 7, 1.6 * s, 0.002, 0.13);
      tone(c, o, t, 190 * p, 0.55 * s, 0.12, 0.94);
      tone(c, o, t, 540 * p, 0.22 * s, 0.06, 0.94);
      tone(c, o, t, 1270 * p, 0.1 * s, 0.035, 0.94);
    },
  },
  {
    id: 'madeira-seca',
    gain: 0.82,
    name: 'Madeira seca',
    description: 'Madeira dura, mais estalada e curta.',
    knock: (c, o, t, s, p) => {
      noiseHit(c, o, t, 3300 * p, 0.9, 0.8 * s, 0.001, 0.016);
      noiseHit(c, o, t, 470 * p, 5, 1.5 * s, 0.0015, 0.075);
      tone(c, o, t, 260 * p, 0.45 * s, 0.07, 0.94);
      tone(c, o, t, 780 * p, 0.26 * s, 0.04, 0.94);
      tone(c, o, t, 1650 * p, 0.12 * s, 0.025, 0.94);
    },
  },
  {
    id: 'madeira-pesada',
    name: 'Madeira pesada',
    description: 'Peça grande e pesada pousando: grave e cheio.',
    knock: (c, o, t, s, p) => {
      noiseHit(c, o, t, 1800 * p, 1, 0.35 * s, 0.002, 0.02);
      noiseHit(c, o, t, 210 * p, 6, 1.7 * s, 0.003, 0.15);
      tone(c, o, t, 120 * p, 0.55 * s, 0.15, 0.93);
      tone(c, o, t, 330 * p, 0.28 * s, 0.09, 0.93);
      tone(c, o, t, 760 * p, 0.1 * s, 0.05, 0.95);
    },
  },
  {
    id: 'feltro',
    gain: 2.2,
    name: 'Base de feltro',
    description: 'Peça com feltro embaixo: abafado e discreto.',
    knock: (c, o, t, s, p) => {
      noiseHit(c, o, t, 1200 * p, 0.7, 0.14 * s, 0.002, 0.015);
      noiseHit(c, o, t, 260 * p, 3, 1.3 * s, 0.004, 0.07);
      tone(c, o, t, 150 * p, 0.35 * s, 0.06, 0.95);
    },
  },
  {
    id: 'clique',
    gain: 2.3,
    name: 'Clique nítido',
    description: 'Peça pequena de madeira dura: um clique agudo e limpo.',
    knock: (c, o, t, s, p) => {
      noiseHit(c, o, t, 4200 * p, 1.2, 0.85 * s, 0.0008, 0.012);
      noiseHit(c, o, t, 1100 * p, 6, 0.9 * s, 0.001, 0.035);
      tone(c, o, t, 900 * p, 0.25 * s, 0.03, 0.97);
      tone(c, o, t, 2100 * p, 0.12 * s, 0.02, 0.98);
    },
  },
  {
    id: 'plastico',
    gain: 1.5,
    name: 'Plástico de clube',
    description: 'Peças de plástico em tabuleiro de vinil, como nos torneios.',
    knock: (c, o, t, s, p) => {
      noiseHit(c, o, t, 2800 * p, 1.5, 0.6 * s, 0.001, 0.015);
      noiseHit(c, o, t, 1700 * p, 8, 0.9 * s, 0.001, 0.05);
      tone(c, o, t, 1150 * p, 0.3 * s, 0.05, 0.98);
      tone(c, o, t, 2350 * p, 0.12 * s, 0.03, 0.99);
      tone(c, o, t, 400 * p, 0.15 * s, 0.03, 0.95);
    },
  },
  {
    id: 'pedra',
    gain: 1.15,
    name: 'Pedra e mármore',
    description: 'Peças de pedra: batida brilhante com um leve tilintar.',
    knock: (c, o, t, s, p) => {
      noiseHit(c, o, t, 5000 * p, 1, 0.7 * s, 0.0006, 0.01);
      noiseHit(c, o, t, 800 * p, 4, 0.5 * s, 0.001, 0.03);
      tone(c, o, t, 1900 * p, 0.3 * s, 0.09);
      tone(c, o, t, 3100 * p, 0.2 * s, 0.07);
      tone(c, o, t, 4700 * p, 0.1 * s, 0.05);
    },
  },
  {
    id: 'vidro',
    gain: 1.7,
    name: 'Vidro',
    description: 'Peças de vidro: um "tim" delicado que ecoa um pouco.',
    knock: (c, o, t, s, p) => {
      noiseHit(c, o, t, 6000 * p, 1, 0.35 * s, 0.0005, 0.006);
      tone(c, o, t, 2200 * p, 0.25 * s, 0.22);
      tone(c, o, t, 3350 * p, 0.14 * s, 0.18);
      tone(c, o, t, 5100 * p, 0.08 * s, 0.12);
    },
  },
  {
    id: 'digital',
    gain: 2.2,
    name: 'Digital suave',
    description: 'Um bipe macio, estilo interface de aplicativo. Padrão do jogo.',
    knock: (c, o, t, s, p) => {
      tone(c, o, t, 660 * p, 0.32 * s, 0.06, 1, 'triangle', 0.003);
      tone(c, o, t, 990 * p, 0.1 * s, 0.04, 1, 'sine', 0.003);
    },
  },
  {
    id: 'pop',
    gain: 1.35,
    name: 'Pop',
    description: 'Um "pop" redondo e divertido.',
    knock: (c, o, t, s, p) => {
      noiseHit(c, o, t, 3000 * p, 1, 0.2 * s, 0.0008, 0.005);
      tone(c, o, t, 900 * p, 0.6 * s, 0.07, 0.31);
    },
  },
];

export const DEFAULT_MOVE_SOUND = 'digital';

export function getMoveSound(id: string): MoveSound {
  return MOVE_SOUNDS.find((m) => m.id === id) ?? MOVE_SOUNDS[0];
}
