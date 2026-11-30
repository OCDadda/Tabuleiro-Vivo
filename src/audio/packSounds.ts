/**
 * Sons temáticos dos pacotes. Tocam por cima do som normal do lance quando o
 * efeito equipado (movimento, captura, garfo ou xeque-mate) é de um pacote.
 * Tudo sintetizado na hora com Web Audio, como o resto dos sons do jogo.
 *
 * Os sons de movimento são discretos (tocam a cada lance); captura, garfo e
 * mate podem ser mais marcantes.
 */
import { env, getNoise, noiseHit, tone } from './moveSounds';

export type PackEvent = 'move' | 'capture' | 'fork' | 'mate';

type Voice = (ctx: BaseAudioContext, out: AudioNode, t: number) => void;

/** Ruído longo (em loop) com filtro que pode varrer de uma frequência a outra. */
function sweep(ctx: BaseAudioContext, out: AudioNode, t: number, f0: number, f1: number, q: number, peak: number, attack: number, decay: number, type: BiquadFilterType = 'bandpass') {
  const src = ctx.createBufferSource();
  src.buffer = getNoise(ctx);
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + attack + decay);
  src.connect(f).connect(env(ctx, t, peak, attack, decay)).connect(out);
  src.start(t, Math.random() * 0.1);
  src.stop(t + attack + decay + 0.05);
}

/** Nota com vibrato (fantasma, trompa). */
function vibrato(ctx: BaseAudioContext, out: AudioNode, t: number, f: number, peak: number, attack: number, decay: number, opts: { rate?: number; depth?: number; glide?: number; type?: OscillatorType } = {}) {
  const osc = ctx.createOscillator();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(f, t);
  if (opts.glide) osc.frequency.exponentialRampToValueAtTime(f * opts.glide, t + attack + decay);
  const lfo = ctx.createOscillator();
  lfo.frequency.value = opts.rate ?? 5.5;
  const depth = ctx.createGain();
  depth.gain.value = f * (opts.depth ?? 0.02);
  lfo.connect(depth).connect(osc.frequency);
  osc.connect(env(ctx, t, peak, attack, decay)).connect(out);
  osc.start(t);
  lfo.start(t);
  osc.stop(t + attack + decay + 0.05);
  lfo.stop(t + attack + decay + 0.05);
}

/** Corda dedilhada (harpa, koto): tom com ataque rápido e queda suave. */
function pluck(ctx: BaseAudioContext, out: AudioNode, t: number, f: number, peak = 0.35, decay = 0.5) {
  tone(ctx, out, t, f, peak, decay, 0.998, 'triangle', 0.002);
  tone(ctx, out, t, f * 2, peak * 0.3, decay * 0.5, 1, 'sine', 0.002);
}

/** Metal batendo: parciais inarmônicas (espada, sino, gongo). */
function metal(ctx: BaseAudioContext, out: AudioNode, t: number, f: number, peak: number, decay: number) {
  [1, 1.52, 2.21, 2.93, 4.07].forEach((r, i) => tone(ctx, out, t, f * r, peak / (1 + i * 0.8), decay / (1 + i * 0.35), 0.999));
}

/** Bolha: tom curto que sobe. */
function bubble(ctx: BaseAudioContext, out: AudioNode, t: number, f: number, peak = 0.3) {
  tone(ctx, out, t, f, peak, 0.07, 2.2, 'sine', 0.004);
}

/** Pio de passarinho: dois tons rápidos que descem. */
function chirp(ctx: BaseAudioContext, out: AudioNode, t: number, f: number, peak = 0.12) {
  tone(ctx, out, t, f, peak, 0.06, 1.35, 'sine', 0.004);
  tone(ctx, out, t + 0.08, f * 1.1, peak, 0.07, 0.75, 'sine', 0.004);
}

const r = Math.random;

export const PACK_SOUNDS: Record<string, { name: string } & Record<PackEvent, Voice>> = {
  'bundle.vulcao': {
    name: 'Vulcão',
    move: (c, o, t) => sweep(c, o, t, 5000, 2500, 0.8, 0.12, 0.02, 0.2),
    capture: (c, o, t) => {
      sweep(c, o, t, 180, 60, 1.2, 1.1, 0.02, 0.6, 'lowpass');
      sweep(c, o, t + 0.05, 6000, 3000, 0.7, 0.25, 0.05, 0.45);
    },
    fork: (c, o, t) => {
      for (let i = 0; i < 7; i++) noiseHit(c, o, t + i * 0.06 + r() * 0.03, 1800 + r() * 2500, 2, 0.35, 0.001, 0.02);
      sweep(c, o, t, 140, 80, 1, 0.6, 0.05, 0.5, 'lowpass');
    },
    mate: (c, o, t) => {
      tone(c, o, t, 70, 0.7, 1.4, 0.6);
      sweep(c, o, t, 220, 50, 1, 1.4, 0.05, 1.5, 'lowpass');
      sweep(c, o, t + 0.5, 300, 120, 1, 1.2, 0.02, 0.9, 'lowpass');
      sweep(c, o, t + 0.55, 6000, 2500, 0.6, 0.3, 0.1, 1);
    },
  },
  'bundle.corte': {
    name: 'Corte Real',
    move: (c, o, t) => noiseHit(c, o, t, 160, 3, 0.4, 0.002, 0.08),
    capture: (c, o, t) => {
      vibrato(c, o, t, 392, 0.2, 0.02, 0.15, { type: 'sawtooth', depth: 0.006 });
      vibrato(c, o, t + 0.16, 523, 0.2, 0.02, 0.3, { type: 'sawtooth', depth: 0.006 });
    },
    fork: (c, o, t) =>
      [523, 659, 784].forEach((f, i) => vibrato(c, o, t + i * 0.11, f, 0.18, 0.015, i === 2 ? 0.35 : 0.09, { type: 'sawtooth', depth: 0.006 })),
    mate: (c, o, t) => {
      const fan: [number, number, number][] = [[523, 0, 0.1], [523, 0.13, 0.1], [523, 0.26, 0.1], [659, 0.4, 0.25], [784, 0.7, 0.6]];
      fan.forEach(([f, d, len]) => vibrato(c, o, t + d, f, 0.2, 0.015, len, { type: 'sawtooth', depth: 0.008 }));
      [0, 0.13, 0.26, 0.7].forEach((d) => noiseHit(c, o, t + d, 120, 3, 0.7, 0.002, 0.1));
    },
  },
  'bundle.inverno': {
    name: 'Inverno',
    move: (c, o, t) => tone(c, o, t, 3136 + r() * 400, 0.05, 0.25),
    capture: (c, o, t) => {
      noiseHit(c, o, t, 3200, 2, 0.6, 0.001, 0.05);
      noiseHit(c, o, t + 0.04, 5200, 1.5, 0.35, 0.001, 0.04);
      [2093, 2637, 3136].forEach((f, i) => tone(c, o, t + 0.05 + i * 0.05, f, 0.12, 0.6));
    },
    fork: (c, o, t) => {
      sweep(c, o, t, 600, 2400, 1.5, 0.35, 0.15, 0.6);
      [2637, 3136, 3951].forEach((f, i) => tone(c, o, t + 0.2 + i * 0.09, f, 0.08, 0.5));
    },
    mate: (c, o, t) => {
      sweep(c, o, t, 400, 1800, 1.2, 0.5, 0.4, 1.6);
      [1568, 2093, 2637, 3136, 4186].forEach((f, i) => tone(c, o, t + 0.3 + i * 0.12, f, 0.1, 1.1));
      noiseHit(c, o, t + 1, 2800, 2, 0.5, 0.001, 0.06);
    },
  },
  'bundle.mar': {
    name: 'Fundo do Mar',
    move: (c, o, t) => [0, 0.07, 0.15].forEach((d) => bubble(c, o, t + d, 380 + r() * 300, 0.12)),
    capture: (c, o, t) => {
      noiseHit(c, o, t, 700, 3, 0.8, 0.002, 0.1);
      for (let i = 0; i < 5; i++) bubble(c, o, t + 0.12 + i * 0.07 + r() * 0.03, 300 + r() * 500, 0.22);
    },
    fork: (c, o, t) => {
      sweep(c, o, t, 300, 900, 2, 0.4, 0.05, 0.4, 'lowpass');
      for (let i = 0; i < 4; i++) bubble(c, o, t + 0.1 + i * 0.09, 250 + r() * 350, 0.22);
    },
    mate: (c, o, t) => {
      sweep(c, o, t, 200, 1200, 0.8, 0.9, 0.3, 1, 'lowpass');
      for (let i = 0; i < 12; i++) bubble(c, o, t + 0.4 + i * 0.09 + r() * 0.05, 200 + r() * 600, 0.22);
    },
  },
  'bundle.floresta': {
    name: 'Floresta',
    move: (c, o, t) => sweep(c, o, t, 6500, 4000, 0.6, 0.1, 0.03, 0.18),
    capture: (c, o, t) => {
      sweep(c, o, t, 5500, 3000, 0.6, 0.3, 0.05, 0.35);
      noiseHit(c, o, t + 0.25, 180, 4, 0.9, 0.003, 0.12);
    },
    fork: (c, o, t) => {
      chirp(c, o, t, 2600);
      chirp(c, o, t + 0.22, 3000);
      noiseHit(c, o, t, 220, 3, 0.5, 0.004, 0.15);
    },
    mate: (c, o, t) => {
      sweep(c, o, t, 6000, 3000, 0.5, 0.35, 0.3, 1.2);
      [0.3, 0.55, 0.9, 1.3].forEach((d, i) => chirp(c, o, t + d, 2400 + i * 300));
      [0, 0.4].forEach((d) => noiseHit(c, o, t + d, 150, 4, 0.8, 0.004, 0.2));
    },
  },
  'bundle.farao': {
    name: 'Faraó',
    move: (c, o, t) => sweep(c, o, t, 2500, 1200, 0.9, 0.12, 0.05, 0.2),
    capture: (c, o, t) => {
      sweep(c, o, t, 3000, 600, 0.8, 0.4, 0.05, 0.6);
      [659, 622, 523, 494].forEach((f, i) => pluck(c, o, t + 0.1 + i * 0.09, f, 0.22, 0.4));
    },
    fork: (c, o, t) => {
      for (let i = 0; i < 10; i++) noiseHit(c, o, t + i * 0.045, 4200 + r() * 1500, 4, 0.22, 0.001, 0.012);
      pluck(c, o, t + 0.4, 330, 0.3, 0.6);
    },
    mate: (c, o, t) => {
      sweep(c, o, t, 1500, 400, 0.7, 0.7, 0.3, 1.3);
      [330, 349, 415, 440, 494, 523, 659].forEach((f, i) => pluck(c, o, t + 0.25 + i * 0.1, f, 0.22, 0.6));
      metal(c, o, t + 1.05, 110, 0.35, 1.6);
    },
  },
  'bundle.sakura': {
    name: 'Sakura',
    move: (c, o, t) => pluck(c, o, t, [587, 659, 784, 880, 988][Math.floor(r() * 5)], 0.12, 0.4),
    capture: (c, o, t) => {
      for (let i = 0; i < 4; i++) noiseHit(c, o, t + i * 0.05, 3500, 1.2, 0.18, 0.002, 0.02);
      pluck(c, o, t + 0.2, 880, 0.25, 0.6);
      pluck(c, o, t + 0.32, 1175, 0.2, 0.7);
    },
    fork: (c, o, t) => [587, 784, 988].forEach((f, i) => pluck(c, o, t + i * 0.12, f, 0.22, 0.6)),
    mate: (c, o, t) => {
      metal(c, o, t + 0.8, 98, 0.32, 2.2);
      [1175, 988, 880, 784, 659, 587].forEach((f, i) => pluck(c, o, t + i * 0.11, f, 0.18, 0.7));
    },
  },
  'bundle.assombrado': {
    name: 'Mansão Assombrada',
    move: (c, o, t) => [0, 0.05, 0.1].forEach((d) => noiseHit(c, o, t + d, 1400, 2, 0.12, 0.002, 0.025)),
    capture: (c, o, t) => vibrato(c, o, t, 330, 0.2, 0.25, 0.8, { glide: 1.8, rate: 6, depth: 0.035 }),
    fork: (c, o, t) => {
      vibrato(c, o, t, 70, 0.25, 0.05, 0.5, { type: 'sawtooth', glide: 0.7, rate: 9, depth: 0.08 });
      [0, 0.18].forEach((d) => tone(c, o, t + 0.3 + d, 1800, 0.06, 0.12, 0.7));
    },
    mate: (c, o, t) => {
      [147, 175, 220].forEach((f) => vibrato(c, o, t, f, 0.09, 0.3, 1.8, { type: 'sawtooth', rate: 4, depth: 0.004 }));
      metal(c, o, t + 0.2, 196, 0.35, 1.5);
      vibrato(c, o, t + 0.9, 440, 0.15, 0.3, 1, { glide: 0.6, rate: 6, depth: 0.04 });
    },
  },
  'bundle.medieval': {
    name: 'Medieval',
    move: (c, o, t) => {
      noiseHit(c, o, t, 900, 3, 0.35, 0.001, 0.04);
      noiseHit(c, o, t + 0.11, 1000, 3, 0.3, 0.001, 0.04);
    },
    capture: (c, o, t) => {
      sweep(c, o, t, 300, 1200, 1.5, 0.3, 0.2, 0.15);
      noiseHit(c, o, t + 0.35, 140, 2, 2.2, 0.002, 0.2);
      for (let i = 0; i < 5; i++) noiseHit(c, o, t + 0.4 + i * 0.04 + r() * 0.02, 1500 + r() * 2000, 2, 0.25, 0.001, 0.03);
    },
    fork: (c, o, t) => {
      for (let i = 0; i < 3; i++) sweep(c, o, t + i * 0.08, 4000, 1500, 3, 0.25, 0.01, 0.16);
      [0.35, 0.42, 0.5].forEach((d) => noiseHit(c, o, t + d, 600, 4, 0.5, 0.001, 0.04));
    },
    mate: (c, o, t) => {
      vibrato(c, o, t, 196, 0.15, 0.08, 0.5, { type: 'sawtooth', depth: 0.005 });
      vibrato(c, o, t + 0.55, 294, 0.15, 0.06, 0.9, { type: 'sawtooth', depth: 0.008 });
      metal(c, o, t + 1.1, 420, 0.3, 0.9);
      noiseHit(c, o, t + 1.1, 120, 2, 1.2, 0.002, 0.25);
    },
  },
};

/** Toca o som de um pacote; `bundle` desconhecido não faz nada. */
export function renderPackSound(ctx: BaseAudioContext, out: AudioNode, bundle: string, event: PackEvent, now: number) {
  PACK_SOUNDS[bundle]?.[event](ctx, out, now);
}
