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
  /** Timbre exclusivo de um pacote: liberado para quem tem as peças dele. */
  bundle?: string;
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


/** Parciais inarmônicas curtas: metal, porcelana, gelo. */
function partials(c: BaseAudioContext, o: AudioNode, t: number, f: number, ratios: number[], peak: number, decay: number) {
  ratios.forEach((r, i) => tone(c, o, t, f * r, peak / (1 + i * 0.7), decay / (1 + i * 0.3), 0.999));
}

/** Timbres dos pacotes temáticos: cada um tem o "toc" do material das peças. */
export const PACK_MOVE_SOUNDS: MoveSound[] = [
  {
    id: 'pack-vulcao',
    bundle: 'bundle.vulcao',
    gain: 0.95,
    name: 'Obsidiana',
    description: 'Pedra vulcânica pesada pousando, com um chiado de brasa. Pacote Vulcão.',
    knock: (c, o, t, s, p) => {
      noiseHit(c, o, t, 2200 * p, 1.2, 0.5 * s, 0.001, 0.02);
      noiseHit(c, o, t, 150 * p, 5, 1.8 * s, 0.003, 0.16);
      tone(c, o, t, 95 * p, 0.6 * s, 0.16, 0.85);
      noiseHit(c, o, t + 0.03, 5200, 2, 0.12 * s, 0.01, 0.12);
    },
  },
  {
    id: 'pack-corte',
    bundle: 'bundle.corte',
    gain: 1.4,
    name: 'Ouro real',
    description: 'Peça dourada num tabuleiro de mármore: "tlin" nobre com corpo. Pacote Corte Real.',
    knock: (c, o, t, s, p) => {
      noiseHit(c, o, t, 3800 * p, 1, 0.45 * s, 0.0008, 0.012);
      noiseHit(c, o, t, 420 * p, 5, 0.9 * s, 0.002, 0.07);
      partials(c, o, t, 1320 * p, [1, 2.76, 5.4], 0.2 * s, 0.22);
    },
  },
  {
    id: 'pack-inverno',
    bundle: 'bundle.inverno',
    gain: 1.9,
    name: 'Gelo',
    description: 'Cubo de gelo batendo no lago congelado: estalo cristalino. Pacote Inverno.',
    knock: (c, o, t, s, p) => {
      noiseHit(c, o, t, 6200 * p, 1.4, 0.6 * s, 0.0005, 0.01);
      noiseHit(c, o, t, 1500 * p, 6, 0.5 * s, 0.001, 0.03);
      partials(c, o, t, 2350 * p, [1, 1.47, 2.09], 0.14 * s, 0.18);
    },
  },
  {
    id: 'pack-mar',
    bundle: 'bundle.mar',
    gain: 1.4,
    name: 'Bolha',
    description: 'Um "blop" molhado e macio, como peça caindo na água. Pacote Fundo do Mar.',
    knock: (c, o, t, s, p) => {
      tone(c, o, t, 260 * p, 0.55 * s, 0.09, 2.6, 'sine', 0.004);
      noiseHit(c, o, t, 500 * p, 3, 0.6 * s, 0.003, 0.05);
      tone(c, o, t + 0.05, 700 * p, 0.12 * s, 0.05, 1.8, 'sine', 0.003);
    },
  },
  {
    id: 'pack-floresta',
    bundle: 'bundle.floresta',
    gain: 1.3,
    name: 'Bambu',
    description: 'Toc oco de bambu com um farfalhar de folhas. Pacote Floresta.',
    knock: (c, o, t, s, p) => {
      noiseHit(c, o, t, 2400 * p, 1.4, 0.4 * s, 0.001, 0.015);
      noiseHit(c, o, t, 620 * p, 14, 1.4 * s, 0.001, 0.1);
      tone(c, o, t, 620 * p, 0.35 * s, 0.09, 0.97);
      tone(c, o, t, 1710 * p, 0.1 * s, 0.05, 0.98);
      noiseHit(c, o, t + 0.02, 6500, 0.8, 0.08 * s, 0.015, 0.08);
    },
  },
  {
    id: 'pack-farao',
    bundle: 'bundle.farao',
    gain: 1.15,
    name: 'Arenito e ouro',
    description: 'Pedra de templo pousando, com um brilho de ouro no fim. Pacote Faraó.',
    knock: (c, o, t, s, p) => {
      noiseHit(c, o, t, 2800 * p, 1, 0.5 * s, 0.001, 0.02);
      noiseHit(c, o, t, 260 * p, 4, 1.4 * s, 0.002, 0.11);
      tone(c, o, t, 160 * p, 0.4 * s, 0.1, 0.92);
      partials(c, o, t + 0.015, 2640 * p, [1, 1.5], 0.07 * s, 0.25);
    },
  },
  {
    id: 'pack-sakura',
    bundle: 'bundle.sakura',
    gain: 1.5,
    name: 'Porcelana',
    description: 'Porcelana fina sobre laca: um "tin" delicado e limpo. Pacote Sakura.',
    knock: (c, o, t, s, p) => {
      noiseHit(c, o, t, 5200 * p, 1, 0.4 * s, 0.0005, 0.008);
      noiseHit(c, o, t, 900 * p, 5, 0.35 * s, 0.001, 0.03);
      partials(c, o, t, 1760 * p, [1, 2.32, 4.25], 0.2 * s, 0.28);
    },
  },
  {
    id: 'pack-assombrado',
    bundle: 'bundle.assombrado',
    gain: 1.3,
    name: 'Madeira rangendo',
    description: 'Toc oco de assoalho velho, com um rangido curto. Pacote Mansão Assombrada.',
    knock: (c, o, t, s, p) => {
      noiseHit(c, o, t, 1500 * p, 1, 0.35 * s, 0.002, 0.02);
      noiseHit(c, o, t, 230 * p, 9, 1.5 * s, 0.003, 0.14);
      tone(c, o, t, 140 * p, 0.4 * s, 0.13, 0.9);
      tone(c, o, t + 0.02, 520 * p, 0.05 * s, 0.12, 1.25, 'sawtooth', 0.02);
    },
  },
  {
    id: 'pack-medieval',
    bundle: 'bundle.medieval',
    gain: 1.4,
    name: 'Armadura',
    description: 'Aço batendo em pedra: um "clanc" curto e firme. Pacote Medieval.',
    knock: (c, o, t, s, p) => {
      noiseHit(c, o, t, 3400 * p, 1.2, 0.6 * s, 0.0008, 0.015);
      noiseHit(c, o, t, 300 * p, 4, 1.1 * s, 0.002, 0.08);
      partials(c, o, t, 880 * p, [1, 1.52, 2.21, 2.93], 0.16 * s, 0.14);
    },
  },
];

const ALL_MOVE_SOUNDS = [...MOVE_SOUNDS, ...PACK_MOVE_SOUNDS];

export const DEFAULT_MOVE_SOUND = 'digital';

export function getMoveSound(id: string): MoveSound {
  return ALL_MOVE_SOUNDS.find((m) => m.id === id) ?? MOVE_SOUNDS[0];
}

