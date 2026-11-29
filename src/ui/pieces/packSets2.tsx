/**
 * Peças dos pacotes Inverno e Fundo do Mar (arte original, viewBox 100×100).
 *
 * - Gelo (Inverno): as silhuetas clássicas em gelo cristalino, com brilhos
 *   que cintilam de leve.
 * - Fundo do Mar: cada peça é uma criatura — peão = peixinho, torre = farol,
 *   cavalo = cavalo-marinho, bispo = água-viva, dama = sereia, rei = polvo coroado.
 *   Como na Corte Real, cada uma fica num pedestal na cor do time.
 */
import type { Color, PieceSymbol } from 'chess.js';
import { SHAPES } from './shapes';

/* ------------------------------------------------------------------ Gelo --- */

export function IceDefs() {
  return (
    <>
      <linearGradient id="tv-ice-w" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.45" stopColor="#e3f4fd" />
        <stop offset="1" stopColor="#a9d6ef" />
      </linearGradient>
      <linearGradient id="tv-ice-b" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stopColor="#5d8fbf" />
        <stop offset="0.5" stopColor="#2a5682" />
        <stop offset="1" stopColor="#0f2846" />
      </linearGradient>
    </>
  );
}

const SHINES = ['M26 34 L44 70', 'M34 14 L46 38', 'M58 20 L64 32', 'M30 82 L40 90'];
const FROST: [number, number][] = [
  [40, 30],
  [58, 46],
  [46, 62],
  [62, 72],
  [36, 52],
  [54, 86],
];
const GLINT = 'M0 -6 L1.4 -1.4 L6 0 L1.4 1.4 L0 6 L-1.4 1.4 L-6 0 L-1.4 -1.4 Z';

function Ice({ type, color }: { type: PieceSymbol; color: Color }) {
  const white = color === 'w';
  const edge = white ? '#5d8fb4' : '#06152a';
  const body = SHAPES[type].filter((s) => !s.detail);
  return (
    <g strokeLinejoin="round" strokeLinecap="round" style={{ filter: `drop-shadow(0 2px 1.5px rgba(0,0,0,.3)) drop-shadow(0 0 2px ${white ? 'rgba(170,220,255,.6)' : 'rgba(110,180,255,.45)'})` }}>
      {body.map((s, i) =>
        s.circle ? (
          <circle key={i} cx={s.circle[0]} cy={s.circle[1]} r={s.circle[2]} fill={`url(#tv-ice-${color})`} stroke={edge} strokeWidth={2.4} />
        ) : (
          <path key={i} d={s.d} fill={`url(#tv-ice-${color})`} stroke={edge} strokeWidth={2.4} />
        ),
      )}
      <g clipPath={`url(#tv-clip-${type})`}>
        {SHINES.map((d, i) => (
          <path key={i} d={d} fill="none" stroke={white ? 'rgba(255,255,255,.95)' : 'rgba(200,235,255,.55)'} strokeWidth={i === 0 ? 3.4 : 2.2} />
        ))}
        {FROST.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={1.1} fill={white ? 'rgba(120,180,220,.55)' : 'rgba(220,240,255,.5)'} />
        ))}
        <path className="ice-glint" d={GLINT} transform={`translate(${type === 'p' ? 56 : 60} ${type === 'p' ? 30 : 28})`} fill="#ffffff" />
      </g>
    </g>
  );
}

/* ---------------------------------------------------------- Fundo do Mar --- */

interface SeaPalette {
  body: string;
  fin: string;
  accent: string;
  edge: string;
  base: string;
  rock: string;
  skin: string;
  hair: string;
  tail: string;
  stripe: string;
  tower: string;
  lamp: string;
  dark: string;
}

const SEA: Record<Color, SeaPalette> = {
  w: {
    body: '#ff8a50',
    fin: '#ff5a36',
    accent: '#fff3e0',
    edge: '#5a2414',
    base: '#f3e3c3',
    rock: '#b9a58c',
    skin: '#f1c49b',
    hair: '#d9483b',
    tail: '#2bb3a3',
    stripe: '#d93b3b',
    tower: '#fbf6ee',
    lamp: '#ffe28a',
    dark: '#2a1710',
  },
  b: {
    body: '#7c63e6',
    fin: '#5a44c7',
    accent: '#d9d3ff',
    edge: '#0d0b26',
    base: '#1f2a4d',
    rock: '#46506e',
    skin: '#9c6a4a',
    hair: '#1a1530',
    tail: '#d067e0',
    stripe: '#2d3b6e',
    tower: '#c9cfe6',
    lamp: '#ffe28a',
    dark: '#0d0b26',
  },
};

const PEDESTAL = 'M22 83 Q22 78 30 78 H70 Q78 78 78 83 V88 Q78 91 74 91 H26 Q22 91 22 88 Z';

function Eye({ x, y, r = 2.4, c }: { x: number; y: number; r?: number; c: SeaPalette }) {
  return (
    <>
      <circle cx={x} cy={y} r={r} fill="#ffffff" strokeWidth={0.8} />
      <circle cx={x + r * 0.2} cy={y + r * 0.1} r={r * 0.5} fill={c.dark} stroke="none" />
    </>
  );
}

/** Peão: peixinho sobre uma pedra. */
function Fish({ c }: { c: SeaPalette }) {
  return (
    <>
      <path d="M36 78 Q50 68 64 78 Z" fill={c.rock} />
      <path d="M33 60 L19 49 L22 60 L19 71 Z" fill={c.fin} />
      <path d="M44 46 Q50 37 57 47 Z" fill={c.fin} />
      <path d="M31 60 Q43 43 60 50 Q67 53 70 60 Q67 67 60 70 Q43 77 31 60 Z" fill={c.body} />
      <path d="M45 48 Q41 60 45 72 M57 50 Q54 60 57 70" fill="none" stroke={c.accent} strokeWidth={3.2} />
      <path d="M48 64 Q52 67 47 70" fill="none" stroke={c.fin} strokeWidth={1.6} />
      <Eye x={63} y={57} c={c} />
      <circle cx={75} cy={46} r={2.4} fill="rgba(255,255,255,.25)" strokeWidth={0.8} />
      <circle cx={79} cy={38} r={1.6} fill="rgba(255,255,255,.25)" strokeWidth={0.7} />
    </>
  );
}

/** Torre: farol numa rocha, com o facho de luz. */
function Lighthouse({ c }: { c: SeaPalette }) {
  return (
    <>
      <path d="M58 25 L80 19 V33 Z M42 25 L20 19 V33 Z" fill="rgba(255,230,140,.45)" stroke="none" />
      <path d="M29 78 Q33 69 42 69 H58 Q67 69 71 78 Z" fill={c.rock} />
      <path d="M40 70 L43 34 H57 L60 70 Z" fill={c.tower} />
      <path d="M41.2 61 L41.9 53 H58.1 L58.8 61 Z M42.5 45 L43 38 H57 L57.5 45 Z" fill={c.stripe} />
      <path d="M47.5 70 V64 Q50 60.5 52.5 64 V70 Z" fill={c.dark} />
      <path d="M37.5 34 H62.5 V30.5 H37.5 Z" fill={c.rock} />
      <path d="M43 30.5 V21.5 H57 V30.5 Z" fill={c.lamp} />
      <path d="M47.7 21.5 V30.5 M52.3 21.5 V30.5" stroke={c.edge} strokeWidth={0.9} />
      <path d="M40.5 21.5 L50 12 L59.5 21.5 Z" fill={c.stripe} />
      <circle cx={50} cy={10.5} r={1.8} fill={c.rock} />
    </>
  );
}

/** Cavalo: cavalo-marinho (virado para a esquerda), com a cauda enrolada. */
function Seahorse({ c }: { c: SeaPalette }) {
  return (
    <>
      <path d="M53 67 Q53 76 46 77 Q39 77 40 71 Q41 66 46 68" fill="none" stroke={c.body} strokeWidth={5.5} />
      <path d="M53 67 Q53 76 46 77 Q39 77 40 71 Q41 66 46 68" fill="none" stroke={c.edge} strokeWidth={0.9} />
      <path d="M61 41 Q71 46 66 56 Q63 51 60 49 Z" fill={c.fin} />
      <path d="M53 36 Q65 41 63 55 Q61 66 52 68 Q43 68 43 59 Q43 50 50 46 Q47 41 49 37 Z" fill={c.body} />
      <path d="M46.5 51 H59 M45.5 56 H61 M46 61 H60" fill="none" stroke={c.accent} strokeWidth={1.4} />
      <path d="M46 27 L31.5 28.5 Q29 30.5 31.5 33 L46 33.5 Z" fill={c.body} />
      <path d="M45 22 Q55 16 60.5 24.5 Q63 32 56.5 37 L50 38.5 Q45.5 36.5 44.5 31.5 Z" fill={c.body} />
      <path d="M47 21 L48.5 13.5 L52 19 L55.5 13.5 L57.5 20 L61 17 L60.5 24" fill={c.fin} />
      <Eye x={52.5} y={26.5} r={2.6} c={c} />
      <circle cx={30} cy={22} r={2} fill="rgba(255,255,255,.25)" strokeWidth={0.8} />
    </>
  );
}

/** Bispo: água-viva (o chapéu lembra a mitra do bispo). */
function Jellyfish({ c }: { c: SeaPalette }) {
  return (
    <>
      <g fill="none" stroke={c.body} strokeWidth={2.6}>
        <path d="M37 47 Q32 56 37 64 Q41 70 36 77" />
        <path d="M43.5 48 Q41 58 45 66 Q47 72 44 77" />
        <path d="M56.5 48 Q59 58 55 66 Q53 72 56 77" />
        <path d="M63 47 Q68 56 63 64 Q59 70 64 77" />
      </g>
      <path d="M50 47 Q46 57 50 65 Q54 72 50 77" fill="none" stroke={c.accent} strokeWidth={4.2} />
      <path d="M31 48 Q30 21 50 18 Q70 21 69 48 Q63 44 56.5 48 Q50 44 43.5 48 Q37 44 31 48 Z" fill={c.body} opacity={0.94} />
      <path d="M38 27 Q50 20 62 27" fill="none" stroke={c.accent} strokeWidth={1.8} />
      <circle cx={40} cy={33} r={1.8} fill={c.accent} stroke="none" />
      <circle cx={60} cy={33} r={1.8} fill={c.accent} stroke="none" />
      <circle cx={50} cy={27} r={1.6} fill={c.accent} stroke="none" />
      <Eye x={44} y={39} r={2.2} c={c} />
      <Eye x={56} y={39} r={2.2} c={c} />
    </>
  );
}

/** Dama: sereia com tiara. */
function Mermaid({ c }: { c: SeaPalette }) {
  return (
    <>
      <path d="M40 41 Q40 24 50 24 Q60 24 60 41 L62 54 Q56 48 50 48 Q44 48 38 54 Z" fill={c.hair} />
      <path d="M45 57 Q40 69 46 75 Q53 79 61 74 L70 78 L67.5 70 L73 65.5 L63 68 Q55 70.5 53 63 Q53 59 56 56 Z" fill={c.tail} />
      <path d="M47 64 Q50 66 52 64 M47 69 Q51 71 55 69" fill="none" stroke={c.accent} strokeWidth={1.1} />
      <path d="M42.5 57 Q42 47 50 45 Q58 47 57.5 57 Z" fill={c.skin} />
      <path d="M43 51 Q50 55 57 51 L57.2 54.5 Q50 58 42.8 54.5 Z" fill={c.fin} strokeWidth={0.9} />
      <circle cx={50} cy={35} r={7.2} fill={c.skin} />
      <circle cx={47.3} cy={35.5} r={1} fill={c.dark} stroke="none" />
      <circle cx={52.7} cy={35.5} r={1} fill={c.dark} stroke="none" />
      <path d="M48 39 Q50 40.4 52 39" fill="none" stroke={c.fin} strokeWidth={1} />
      <path d="M44 28.5 L45 22 L48 26 L50 19.5 L52 26 L55 22 L56 28.5 Z" fill={c.lamp} />
      <circle cx={50} cy={25.5} r={1.3} fill={c.tail} stroke="none" />
    </>
  );
}

/** Rei: polvo com coroa. */
function Octopus({ c }: { c: SeaPalette }) {
  const arms = [
    'M33 52 Q22 58 25 67 Q28 74 21 77',
    'M39 55 Q33 65 38 71 Q42 76 36 78',
    'M46 56 Q44 66 47 72 Q49 77 45 79',
    'M54 56 Q56 66 53 72 Q51 77 55 79',
    'M61 55 Q67 65 62 71 Q58 76 64 78',
    'M67 52 Q78 58 75 67 Q72 74 79 77',
  ];
  return (
    <>
      <g fill="none" strokeLinecap="round">
        {arms.map((d, i) => (
          <g key={i}>
            <path d={d} stroke={c.edge} strokeWidth={6.6} />
            <path d={d} stroke={c.body} strokeWidth={4.8} />
          </g>
        ))}
      </g>
      <path d="M30 51 Q27 24 50 22 Q73 24 70 51 Q60 57 50 56 Q40 57 30 51 Z" fill={c.body} />
      <circle cx={39} cy={33} r={2.2} fill={c.fin} stroke="none" />
      <circle cx={62} cy={31} r={1.6} fill={c.fin} stroke="none" />
      <Eye x={42.5} y={42} r={4.6} c={c} />
      <Eye x={57.5} y={42} r={4.6} c={c} />
      <path d="M46 50.5 Q50 53 54 50.5" fill="none" stroke={c.edge} strokeWidth={1.3} />
      <path d="M38 25 L37 13 L43 19 L50 9 L57 19 L63 13 L62 25 Z" fill={c.lamp} />
      <path d="M38.5 22 H61.5 V25.5 H38.5 Z" fill={c.lamp} strokeWidth={1} />
      <circle cx={50} cy={23.8} r={1.4} fill={c.tail} stroke="none" />
      <path d="M50 1.5 V8 M47.2 4.5 H52.8" stroke={c.lamp} strokeWidth={2} />
    </>
  );
}

const SEA_PIECES: Record<PieceSymbol, (p: { c: SeaPalette }) => JSX.Element> = {
  p: Fish,
  r: Lighthouse,
  n: Seahorse,
  b: Jellyfish,
  q: Mermaid,
  k: Octopus,
};

function Sea({ type, color }: { type: PieceSymbol; color: Color }) {
  const c = SEA[color];
  const Body = SEA_PIECES[type];
  return (
    <g stroke={c.edge} strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round" style={{ filter: 'drop-shadow(0 2px 1.5px rgba(0,0,0,.32))' }}>
      <path d={PEDESTAL} fill={c.base} strokeWidth={1.8} />
      <Body c={c} />
    </g>
  );
}

export const PACK_SETS_2 = {
  'pieces.gelo': Ice,
  'pieces.mar': Sea,
};
