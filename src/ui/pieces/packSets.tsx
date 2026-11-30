/**
 * Peças dos pacotes temáticos (arte original deste projeto, viewBox 100×100).
 *
 * - Obsidiana (pacote Vulcão): as silhuetas clássicas em rocha vulcânica,
 *   com rachaduras de lava que pulsam devagar.
 * - Corte Real: cada peça é literalmente o que o nome diz — um soldado,
 *   uma torre de castelo, um cavaleiro montado, um bispo de mitra, a rainha e o rei.
 *
 * Para ler bem em tamanho pequeno, toda peça da Corte fica num pedestal
 * na cor do time (marfim × índigo).
 */
import type { Color, PieceSymbol } from 'chess.js';
import { SHAPES } from './shapes';
import { IceDefs, PACK_SETS_2 } from './packSets2';
import { PackDefs3, PACK_SETS_3 } from './packSets3';

/* ------------------------------------------------------------ Obsidiana --- */

/** Rachaduras genéricas; o recorte pelo corpo da peça faz cada uma caber. */
const CRACKS = [
  'M44 6 L48 22 L43 35 L50 47 L46 61 L53 73 L49 92',
  'M48 22 L58 29 L63 41',
  'M50 47 L39 53 L33 65',
  'M46 61 L59 66 L66 79',
  'M22 86 L36 83 L49 89 L61 84 L78 87',
];

export function ObsidianDefs() {
  return (
    <>
      <linearGradient id="tv-obs-w" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stopColor="#efe8df" />
        <stop offset="0.55" stopColor="#cfc4b8" />
        <stop offset="1" stopColor="#a8998c" />
      </linearGradient>
      <linearGradient id="tv-obs-b" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stopColor="#3d3344" />
        <stop offset="0.5" stopColor="#1d1722" />
        <stop offset="1" stopColor="#0b080d" />
      </linearGradient>
      <IceDefs />
      <PackDefs3 />
      {(Object.keys(SHAPES) as PieceSymbol[]).map((t) => (
        <clipPath key={t} id={`tv-clip-${t}`}>
          {SHAPES[t]
            .filter((s) => !s.detail)
            .map((s, i) => (s.circle ? <circle key={i} cx={s.circle[0]} cy={s.circle[1]} r={s.circle[2]} /> : <path key={i} d={s.d} />))}
        </clipPath>
      ))}
    </>
  );
}

function Obsidian({ type, color }: { type: PieceSymbol; color: Color }) {
  const white = color === 'w';
  const edge = white ? '#4a3a33' : '#000000';
  return (
    <g strokeLinejoin="round" strokeLinecap="round" style={{ filter: `drop-shadow(0 2px 1.5px rgba(0,0,0,.35))${white ? '' : ' drop-shadow(0 0 2px rgba(255,110,30,.45))'}` }}>
      {SHAPES[type]
        .filter((s) => !s.detail)
        .map((s, i) =>
          s.circle ? (
            <circle key={i} cx={s.circle[0]} cy={s.circle[1]} r={s.circle[2]} fill={`url(#tv-obs-${color})`} stroke={edge} strokeWidth={2.6} />
          ) : (
            <path key={i} d={s.d} fill={`url(#tv-obs-${color})`} stroke={edge} strokeWidth={2.6} />
          ),
        )}
      <g clipPath={`url(#tv-clip-${type})`} fill="none" className="lava-crack">
        {CRACKS.map((d, i) => (
          <g key={i}>
            <path d={d} stroke={white ? 'rgba(255,120,40,.35)' : 'rgba(255,90,10,.55)'} strokeWidth={white ? 4 : 5} />
            <path d={d} stroke={white ? '#e8692a' : '#ffb347'} strokeWidth={white ? 1.3 : 1.7} />
          </g>
        ))}
      </g>
    </g>
  );
}

/* ----------------------------------------------------------- Corte Real --- */

interface Palette {
  robe: string;
  shade: string;
  accent: string;
  trim: string;
  metal: string;
  edge: string;
  skin: string;
  hair: string;
  base: string;
  horse: string;
  dark: string;
}

const COURT: Record<Color, Palette> = {
  w: {
    robe: '#f6eddc',
    shade: '#dccaa8',
    accent: '#d6a335',
    trim: '#b23a36',
    metal: '#dfe2ea',
    edge: '#3b2a1c',
    skin: '#f1c49b',
    hair: '#7a4a24',
    base: '#f4ead8',
    horse: '#f2ece2',
    dark: '#3b2a1c',
  },
  b: {
    robe: '#3a3660',
    shade: '#24213d',
    accent: '#c3c8da',
    trim: '#7a4bb3',
    metal: '#9aa1b8',
    edge: '#0b0a14',
    skin: '#a8714d',
    hair: '#1d1410',
    base: '#2c2944',
    horse: '#3b2b25',
    dark: '#0b0a14',
  },
};

const PEDESTAL = 'M22 83 Q22 78 30 78 H70 Q78 78 78 83 V88 Q78 91 74 91 H26 Q22 91 22 88 Z';

function Eyes({ y, c, dx = 3.2 }: { y: number; c: Palette; dx?: number }) {
  return (
    <>
      <circle cx={50 - dx} cy={y} r={1.1} fill={c.dark} stroke="none" />
      <circle cx={50 + dx} cy={y} r={1.1} fill={c.dark} stroke="none" />
    </>
  );
}

function Pawn({ c }: { c: Palette }) {
  return (
    <>
      {/* lança */}
      <line x1="69" y1="12" x2="69" y2="79" stroke="#8a5a2b" strokeWidth="2.6" />
      <path d="M69 3 L73 13 H65 Z" fill={c.metal} />
      {/* túnica e cinto */}
      <path d="M37 78 L40 55 Q50 49 60 55 L63 78 Z" fill={c.robe} />
      <path d="M39.4 63 H60.6 L61 67 H39 Z" fill={c.accent} strokeWidth="1" />
      {/* braço segurando a lança */}
      <path d="M58 56 Q64 58 67 60" fill="none" stroke={c.robe} strokeWidth="5" />
      <circle cx="68" cy="60" r="3" fill={c.skin} />
      {/* escudo */}
      <path d="M27 53 Q34 50 40 54 L39 69 Q34 76 28 69 Z" fill={c.trim} />
      <circle cx="33.5" cy="61" r="2.2" fill={c.accent} />
      {/* cabeça e capacete */}
      <circle cx="50" cy="41" r="8" fill={c.skin} />
      <Eyes y={43} c={c} dx={2.8} />
      <path d="M40 38 Q40 27 50 27 Q60 27 60 38 Z" fill={c.metal} />
      <path d="M36 38 H64 Q63 41.5 59 41.5 H41 Q37 41.5 36 38 Z" fill={c.metal} />
    </>
  );
}

function Rook({ c }: { c: Palette }) {
  const stone = c === COURT.w ? '#ece3d2' : '#4b4768';
  const mortar = c === COURT.w ? '#b9a988' : '#2a2742';
  return (
    <>
      {/* bandeira */}
      <line x1="50" y1="27" x2="50" y2="6" stroke={c.edge} strokeWidth="1.6" />
      <path d="M50 6 L63 9.5 L50 13 Z" fill={c.trim} />
      {/* corpo e ameias */}
      <path d="M33 78 L35 41 H65 L67 78 Z" fill={stone} />
      <path d="M30 42 V27 H38 V32 H46 V27 H54 V32 H62 V27 H70 V42 Z" fill={stone} />
      {/* pedras */}
      <g stroke={mortar} strokeWidth="1.1" fill="none">
        <path d="M34.6 51 H65.4 M34 62 H66 M33.4 72 H66.6" />
        <path d="M43 41 V51 M57 41 V51 M38 51 V62 M50 51 V56 M62 51 V62 M45 62 V72 M56 62 V72" />
      </g>
      {/* janela e portão */}
      <path d="M47.5 55 V49 Q50 45.5 52.5 49 V55 Z" fill={c === COURT.w ? '#f2c35c' : '#f2c35c'} />
      <path d="M43 78 V69 Q50 60 57 69 V78 Z" fill="#2a1d14" />
      <path d="M46 78 V67 M50 78 V64.5 M54 78 V67 M43.5 72 H56.5" stroke="#6b5a48" strokeWidth="1" fill="none" />
    </>
  );
}

function Knight({ c }: { c: Palette }) {
  return (
    <>
      {/* rabo */}
      <path d="M73 56 Q81 60 78 72" fill="none" stroke={c.hair} strokeWidth="3.4" />
      {/* pernas */}
      <g stroke={c.horse} strokeWidth="4.2" fill="none">
        <path d="M36 66 L34 78 M43 67 L44 78 M62 67 L61 78 M69 66 L71 78" />
      </g>
      <g fill={c.dark} stroke="none">
        <rect x="31.8" y="76.5" width="4.6" height="2.5" rx="0.8" />
        <rect x="41.8" y="76.5" width="4.6" height="2.5" rx="0.8" />
        <rect x="58.8" y="76.5" width="4.6" height="2.5" rx="0.8" />
        <rect x="68.8" y="76.5" width="4.6" height="2.5" rx="0.8" />
      </g>
      {/* corpo do cavalo */}
      <path d="M30 61 Q30 51 42 50 H64 Q75 50 75 60 Q75 68 66 69 H38 Q30 69 30 61 Z" fill={c.horse} />
      {/* pescoço e cabeça (virado para a esquerda) */}
      <path d="M34 60 Q30 47 30.5 37 Q30 28 23.5 26.5 L18 28.5 Q11.5 33 8.5 40.5 Q7.5 46 13 46.5 Q18.5 46.5 22 42.5 Q24.5 51 31 61 Z" fill={c.horse} />
      <path d="M23.5 27.5 L25 20.5 L29 28.5 Z" fill={c.horse} />
      <path d="M29.5 29 Q33.5 41 36 53" fill="none" stroke={c.hair} strokeWidth="3.6" />
      <circle cx="20.5" cy="33.5" r="1.4" fill={c.dark} stroke="none" />
      <circle cx="11" cy="42.5" r="0.9" fill={c.dark} stroke="none" />
      <path d="M11 41 L21.5 35.5 L25.5 41.5" fill="none" stroke={c.trim} strokeWidth="1.3" />
      {/* manta */}
      <path d="M38 51 H67 L68.5 64 Q60 69 53 64 Q46 69 37 64 Z" fill={c.trim} />
      <path d="M37.4 62 Q46 67 53 62 Q60 67 68.4 62" fill="none" stroke={c.accent} strokeWidth="1.6" />
      {/* cavaleiro */}
      <path d="M46 52 L47 37 Q52 33 57 37 L58 52 Z" fill={c.metal} />
      <path d="M46 35 Q46 24 52 24 Q58 24 58 35 Z" fill={c.metal} />
      <path d="M47.5 30 H56.5" stroke={c.dark} strokeWidth="1.3" />
      <path d="M52 24 Q55 15 63 17" fill="none" stroke={c.trim} strokeWidth="3.2" />
      {/* lança */}
      <line x1="62" y1="49" x2="40" y2="11" stroke="#8a5a2b" strokeWidth="2.2" />
      <path d="M36.5 3.5 L43.5 10 L38.5 12.8 Z" fill={c.metal} />
      <circle cx="58" cy="45" r="2.8" fill={c.metal} />
    </>
  );
}

function Bishop({ c }: { c: Palette }) {
  const beard = c === COURT.w ? '#e8e2d6' : '#cfc8bd';
  return (
    <>
      {/* báculo */}
      <line x1="68" y1="30" x2="68" y2="79" stroke={c.accent} strokeWidth="2.4" />
      <path d="M68 31 Q68 20 73 20 Q78 20 78 25 Q78 29.5 73.5 28.5" fill="none" stroke={c.accent} strokeWidth="2.4" />
      {/* veste */}
      <path d="M33 78 L39 50 Q50 45 61 50 L67 78 Z" fill={c.robe} />
      <path d="M47 49 H53 V78 H47 Z" fill={c.trim} strokeWidth="1" />
      <path d="M50 55 V63 M46.5 58.5 H53.5" stroke={c.accent} strokeWidth="1.6" />
      <circle cx="67" cy="57" r="3" fill={c.skin} />
      {/* rosto e barba */}
      <circle cx="50" cy="38" r="8" fill={c.skin} />
      <Eyes y={37} c={c} dx={3} />
      <path d="M42.5 39 Q43.5 50 50 51.5 Q56.5 50 57.5 39 Q50 43.5 42.5 39 Z" fill={beard} />
      {/* mitra */}
      <path d="M42 31 Q42 18 50 8 Q58 18 58 31 Z" fill={c.robe} />
      <path d="M50 13.5 V26 M46 18.5 H54" stroke={c.accent} strokeWidth="1.8" />
      <path d="M42 28.5 H58 V31.5 H42 Z" fill={c.accent} strokeWidth="1" />
    </>
  );
}

function Queen({ c }: { c: Palette }) {
  return (
    <>
      {/* cabelo longo (atrás) */}
      <path d="M40.5 40 Q40 27 50 27 Q60 27 59.5 40 L61 53 Q55.5 49 50 49 Q44.5 49 39 53 Z" fill={c.hair} />
      {/* vestido */}
      <path d="M31 78 Q37 62 42 51 Q50 47 58 51 Q63 62 69 78 Z" fill={c.trim} />
      <path d="M44 51 Q50 64 56 51" fill="none" stroke={c.accent} strokeWidth="1.6" />
      <path d="M36 70 Q50 74 64 70" fill="none" stroke={c.accent} strokeWidth="1.6" />
      {/* cetro */}
      <line x1="64" y1="64" x2="70" y2="35" stroke={c.accent} strokeWidth="2.2" />
      <circle cx="70.5" cy="33" r="3.3" fill={c.accent} />
      <circle cx="63.5" cy="63" r="2.8" fill={c.skin} />
      {/* rosto */}
      <circle cx="50" cy="39" r="7.5" fill={c.skin} />
      <Eyes y={39.5} c={c} dx={2.8} />
      <path d="M47.8 43.2 Q50 44.6 52.2 43.2" fill="none" stroke={c.trim} strokeWidth="1" />
      {/* coroa */}
      <path d="M41 31.5 L40 20 L45 25.5 L50 17 L55 25.5 L60 20 L59 31.5 Z" fill={c.accent} />
      <circle cx="50" cy="27.5" r="1.8" fill={c.trim} stroke="none" />
      <circle cx="40" cy="19.5" r="1.4" fill={c.accent} />
      <circle cx="50" cy="16.5" r="1.4" fill={c.accent} />
      <circle cx="60" cy="19.5" r="1.4" fill={c.accent} />
    </>
  );
}

function King({ c }: { c: Palette }) {
  return (
    <>
      {/* capa */}
      <path d="M29 78 Q33 58 40 50 Q50 46 60 50 Q67 58 71 78 Z" fill={c.trim} />
      <path d="M45 52 L44 78 H56 L55 52 Z" fill={c.robe} />
      {/* gola de arminho */}
      <path d="M38.5 50.5 Q50 57 61.5 50.5 Q60 45.5 50 46.5 Q40 45.5 38.5 50.5 Z" fill="#f8f5ef" />
      <g fill="#1b1b1b" stroke="none">
        <circle cx="43" cy="51" r="0.9" />
        <circle cx="50" cy="53" r="0.9" />
        <circle cx="57" cy="51" r="0.9" />
      </g>
      {/* orbe */}
      <circle cx="35" cy="61" r="4.4" fill={c.accent} />
      <path d="M35 53.5 V56.6 M33.5 55 H36.5" stroke={c.accent} strokeWidth="1.4" />
      {/* rosto e barba */}
      <circle cx="50" cy="38" r="8" fill={c.skin} />
      <Eyes y={37} c={c} dx={3} />
      <path d="M42 38.5 Q43 50.5 50 52 Q57 50.5 58 38.5 Q50 43.5 42 38.5 Z" fill={c.hair} />
      {/* coroa grande com cruz */}
      <path d="M40 31 L39 17 L44.5 23 L50 13 L55.5 23 L61 17 L60 31 Z" fill={c.accent} />
      <path d="M40 27.5 H60 V31.5 H40 Z" fill={c.accent} strokeWidth="1" />
      <circle cx="45" cy="29.5" r="1.2" fill={c.trim} stroke="none" />
      <circle cx="50" cy="29.5" r="1.4" fill="#4fa3e0" stroke="none" />
      <circle cx="55" cy="29.5" r="1.2" fill={c.trim} stroke="none" />
      <path d="M50 4.5 V12 M46.8 7.6 H53.2" stroke={c.accent} strokeWidth="2" />
    </>
  );
}

const COURT_PIECES: Record<PieceSymbol, (p: { c: Palette }) => JSX.Element> = {
  p: Pawn,
  r: Rook,
  n: Knight,
  b: Bishop,
  q: Queen,
  k: King,
};

function Court({ type, color }: { type: PieceSymbol; color: Color }) {
  const c = COURT[color];
  const Body = COURT_PIECES[type];
  return (
    <g stroke={c.edge} strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round" style={{ filter: 'drop-shadow(0 2px 1.5px rgba(0,0,0,.32))' }}>
      <path d={PEDESTAL} fill={c.base} strokeWidth={1.8} />
      <Body c={c} />
    </g>
  );
}

export const PACK_SETS = {
  'pieces.obsidiana': Obsidian,
  'pieces.corte': Court,
  ...PACK_SETS_2,
  ...PACK_SETS_3,
};
