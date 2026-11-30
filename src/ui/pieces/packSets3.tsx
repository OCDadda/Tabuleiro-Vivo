/**
 * Peças dos pacotes Floresta, Faraó, Sakura, Doceria e Mansão Assombrada
 * (arte original, viewBox 100×100).
 *
 * - Musgo (Floresta): as silhuetas clássicas em casca de árvore, com musgo
 *   no alto e uma folhinha que balança.
 * - Faraó: silhuetas em ouro (brancas) e lápis-lazúli (pretas), com faixas
 *   gravadas e uma joia que brilha.
 * - Porcelana (Sakura): porcelana branca pintada de azul × laca preta com
 *   flores de cerejeira.
 * - Doceria: cada peça é um doce — peão = bala, torre = bolo de andares,
 *   cavalo = biscoito de cavalinho, bispo = sorvete, dama = pirulito,
 *   rei = cupcake coroado. Ficam num pratinho na cor do time.
 * - Mansão Assombrada: peão = abóbora, torre = torre torta, cavalo = gato,
 *   bispo = fantasma, dama = bruxa, rei = vampiro. Ficam numa lápide-base.
 */
import type { Color, PieceSymbol } from 'chess.js';
import { SHAPES } from './shapes';

export function PackDefs3() {
  return (
    <>
      <linearGradient id="tv-bark-w" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stopColor="#e9d3ac" />
        <stop offset="0.55" stopColor="#c9a676" />
        <stop offset="1" stopColor="#9c7649" />
      </linearGradient>
      <linearGradient id="tv-bark-b" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stopColor="#6a4a32" />
        <stop offset="0.55" stopColor="#3f2a1c" />
        <stop offset="1" stopColor="#21150d" />
      </linearGradient>
      <linearGradient id="tv-gold-w" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stopColor="#fff2b8" />
        <stop offset="0.4" stopColor="#f0c75a" />
        <stop offset="0.75" stopColor="#c8932a" />
        <stop offset="1" stopColor="#a8741c" />
      </linearGradient>
      <linearGradient id="tv-gold-b" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stopColor="#4a6fd1" />
        <stop offset="0.5" stopColor="#1f3a8f" />
        <stop offset="1" stopColor="#0d1a4a" />
      </linearGradient>
      <linearGradient id="tv-porc-w" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.6" stopColor="#f3f1ec" />
        <stop offset="1" stopColor="#d9d6cf" />
      </linearGradient>
      <linearGradient id="tv-porc-b" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stopColor="#4a2a2e" />
        <stop offset="0.5" stopColor="#1f1013" />
        <stop offset="1" stopColor="#0b0506" />
      </linearGradient>
    </>
  );
}

function Silhouette({ type, fill, edge, width = 2.6 }: { type: PieceSymbol; fill: string; edge: string; width?: number }) {
  return (
    <>
      {SHAPES[type]
        .filter((s) => !s.detail)
        .map((s, i) =>
          s.circle ? (
            <circle key={i} cx={s.circle[0]} cy={s.circle[1]} r={s.circle[2]} fill={fill} stroke={edge} strokeWidth={width} />
          ) : (
            <path key={i} d={s.d} fill={fill} stroke={edge} strokeWidth={width} />
          ),
        )}
    </>
  );
}

/* ----------------------------------------------------------------- Musgo --- */

const GRAIN = ['M34 20 Q38 50 34 88', 'M46 10 Q50 50 46 88', 'M58 14 Q54 50 60 88', 'M68 24 Q64 50 70 88'];
/** Musgo: manchas verdes no alto de cada silhueta (o recorte ajusta a forma). */
const MOSS = 'M10 0 H90 V30 Q82 36 74 31 Q66 40 58 33 Q50 41 42 33 Q34 40 26 32 Q18 38 10 31 Z';
const MOSS_BASE = 'M10 79 Q20 75 30 79 Q40 74 50 79 Q60 74 70 79 Q80 75 90 79 V92 H10 Z';

function Moss({ type, color }: { type: PieceSymbol; color: Color }) {
  const white = color === 'w';
  const edge = white ? '#5b4124' : '#0c0704';
  const moss = white ? '#7fbf4d' : '#4f8f3a';
  const top: Record<PieceSymbol, number> = { p: 21, r: 22, n: 14, b: 8, q: 16, k: 8 };
  return (
    <g strokeLinejoin="round" strokeLinecap="round" style={{ filter: 'drop-shadow(0 2px 1.5px rgba(0,0,0,.32))' }}>
      <Silhouette type={type} fill={`url(#tv-bark-${color})`} edge={edge} />
      <g clipPath={`url(#tv-clip-${type})`}>
        {GRAIN.map((d, i) => (
          <path key={i} d={d} fill="none" stroke={white ? 'rgba(110,75,40,.45)' : 'rgba(0,0,0,.45)'} strokeWidth={1.4} />
        ))}
        <path d={MOSS} transform={`translate(0 ${top[type] - 20})`} fill={moss} opacity={0.92} />
        <path d={MOSS_BASE} fill={moss} opacity={0.85} />
        <circle cx={40} cy={top[type] + 6} r={1.4} fill="#c8ef8a" />
        <circle cx={58} cy={top[type] + 4} r={1.1} fill="#c8ef8a" />
      </g>
      <g transform={`translate(${type === 'n' ? 56 : 62} ${top[type] + 6})`}>
        <g className="leaf-sway">
          <path d="M0 0 Q8 -8 14 -2 Q8 6 0 0 Z" fill={white ? '#9ad85f' : '#6fb24a'} stroke={edge} strokeWidth={1.2} />
          <path d="M1 0 L11 -2" stroke={edge} strokeWidth={0.8} />
        </g>
      </g>
    </g>
  );
}

/* ----------------------------------------------------------------- Faraó --- */

const BANDS = ['M10 62 H90', 'M10 67 H90', 'M10 40 H90'];
const GLYPHS = 'M30 50 h4 v4 h-4 z M44 49 q3 -3 6 0 q-3 3 -6 0 z M58 50 l3 4 l3 -4 z M70 49 h2 v6 h-2 z';

function Pharaoh({ type, color }: { type: PieceSymbol; color: Color }) {
  const white = color === 'w';
  const edge = white ? '#5e3e0e' : '#050a22';
  const line = white ? '#1f3a8f' : '#f0c75a';
  return (
    <g strokeLinejoin="round" strokeLinecap="round" style={{ filter: `drop-shadow(0 2px 1.5px rgba(0,0,0,.32))${white ? ' drop-shadow(0 0 2px rgba(255,210,90,.45))' : ''}` }}>
      <Silhouette type={type} fill={`url(#tv-gold-${color})`} edge={edge} />
      <g clipPath={`url(#tv-clip-${type})`}>
        {BANDS.map((d, i) => (
          <path key={i} d={d} stroke={line} strokeWidth={i === 2 ? 1.6 : 2.4} opacity={0.85} />
        ))}
        <path d={GLYPHS} fill={line} opacity={0.7} />
        <path d="M18 84 H82" stroke={line} strokeWidth={2.4} />
        <path className="gold-shine" d="M20 10 L34 10 L14 92 L0 92 Z" fill="rgba(255,255,255,.45)" />
      </g>
      <g transform={`translate(50 ${type === 'p' ? 34 : type === 'r' ? 34 : type === 'n' ? 40 : type === 'b' ? 36 : 46})`}>
        <path d="M0 -4 L3.5 0 L0 4 L-3.5 0 Z" fill={white ? '#d1324a' : '#2fc6a8'} stroke={edge} strokeWidth={1} />
      </g>
    </g>
  );
}

/* ------------------------------------------------------------- Porcelana --- */

/** Flor de 5 pétalas (centro 0,0). */
function Blossom({ r, fill, core }: { r: number; fill: string; core: string }) {
  return (
    <g>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx={0} cy={-r * 0.62} rx={r * 0.42} ry={r * 0.6} transform={`rotate(${a})`} fill={fill} />
      ))}
      <circle r={r * 0.24} fill={core} />
    </g>
  );
}

function Porcelain({ type, color }: { type: PieceSymbol; color: Color }) {
  const white = color === 'w';
  const edge = white ? '#28406e' : '#000000';
  const paint = white ? '#2f57a3' : '#e3a1b0';
  return (
    <g strokeLinejoin="round" strokeLinecap="round" style={{ filter: 'drop-shadow(0 2px 1.5px rgba(0,0,0,.3))' }}>
      <Silhouette type={type} fill={`url(#tv-porc-${color})`} edge={edge} width={2.4} />
      <g clipPath={`url(#tv-clip-${type})`}>
        {/* ramo */}
        <path d="M22 76 Q40 62 52 64 Q64 60 74 46" fill="none" stroke={white ? '#2f57a3' : '#c9a24a'} strokeWidth={1.6} />
        <g transform="translate(40 66)">
          <Blossom r={6} fill={paint} core={white ? '#ffffff' : '#c9a24a'} />
        </g>
        <g transform="translate(66 54)">
          <Blossom r={4.5} fill={paint} core={white ? '#ffffff' : '#c9a24a'} />
        </g>
        {/* ondas na base */}
        <path d="M14 86 q6 -5 12 0 q6 -5 12 0 q6 -5 12 0 q6 -5 12 0 q6 -5 12 0 q6 -5 12 0" fill="none" stroke={paint} strokeWidth={1.4} />
        <path d="M22 18 Q30 14 34 26" fill="none" stroke="rgba(255,255,255,.6)" strokeWidth={2.4} />
      </g>
    </g>
  );
}

/* --------------------------------------------------------------- Doceria --- */

interface SweetPalette {
  cream: string;
  icing: string;
  cake: string;
  accent: string;
  edge: string;
  plate: string;
  cone: string;
  candy: string;
  dark: string;
}

const SWEET: Record<Color, SweetPalette> = {
  w: {
    cream: '#fff6ea',
    icing: '#ff9ec0',
    cake: '#f6d29a',
    accent: '#e8435f',
    edge: '#6b2f3a',
    plate: '#ffffff',
    cone: '#e0a85a',
    candy: '#ff6f9c',
    dark: '#4a1f26',
  },
  b: {
    cream: '#c9f2dd',
    icing: '#6b3a22',
    cake: '#4a2615',
    accent: '#3fbf8f',
    edge: '#1a0b05',
    plate: '#9aa6b5',
    cone: '#a8743a',
    candy: '#7a3fbf',
    dark: '#1a0b05',
  },
};

const PLATE = 'M18 84 Q18 80 26 80 H74 Q82 80 82 84 Q82 90 74 90 H26 Q18 90 18 84 Z';

function SweetEyes({ x = 50, y, c, dx = 4 }: { x?: number; y: number; c: SweetPalette; dx?: number }) {
  return (
    <>
      <circle cx={x - dx} cy={y} r={1.4} fill={c.dark} stroke="none" />
      <circle cx={x + dx} cy={y} r={1.4} fill={c.dark} stroke="none" />
      <path d={`M${x - 2} ${y + 3} Q${x} ${y + 5} ${x + 2} ${y + 3}`} fill="none" stroke={c.dark} strokeWidth={1.1} />
    </>
  );
}

/** Peão: bala embrulhada. */
function Candy({ c }: { c: SweetPalette }) {
  return (
    <>
      <path d="M34 60 L20 50 L22 60 L20 70 Z M66 60 L80 50 L78 60 L80 70 Z" fill={c.icing} />
      <ellipse cx={50} cy={60} rx={17} ry={13} fill={c.candy} />
      <path d="M40 49 Q46 60 40 71 M50 47 Q56 60 50 73 M60 49 Q66 60 60 71" fill="none" stroke={c.cream} strokeWidth={2.6} />
      <SweetEyes y={58} c={c} dx={5} />
    </>
  );
}

/** Torre: bolo de três andares com cobertura escorrendo. */
function LayerCake({ c }: { c: SweetPalette }) {
  return (
    <>
      <rect x={28} y={62} width={44} height={17} rx={3} fill={c.cake} />
      <rect x={33} y={45} width={34} height={17} rx={3} fill={c.cake} />
      <rect x={38} y={29} width={24} height={16} rx={3} fill={c.cake} />
      <path d="M28 64 V62 H72 V64 Q68 70 64 64 Q60 70 56 64 Q52 70 48 64 Q44 70 40 64 Q36 70 32 64 Z" fill={c.icing} />
      <path d="M33 47 V45 H67 V47 Q63 53 59 47 Q55 53 51 47 Q47 53 43 47 Q39 53 35 47 Z" fill={c.icing} />
      <path d="M38 31 V29 H62 V31 Q58 37 54 31 Q50 37 46 31 Q42 37 38 31 Z" fill={c.icing} />
      <line x1={50} y1={18} x2={50} y2={29} stroke={c.cream} strokeWidth={2.4} />
      <path className="candle-flame" d="M50 9 Q54 14 50 18 Q46 14 50 9 Z" fill="#ffb347" strokeWidth={0.8} />
      <circle cx={36} cy={72} r={1.6} fill={c.accent} stroke="none" />
      <circle cx={50} cy={73} r={1.6} fill={c.accent} stroke="none" />
      <circle cx={64} cy={72} r={1.6} fill={c.accent} stroke="none" />
    </>
  );
}

/** Cavalo: biscoito de cavalinho com glacê. */
function CookieHorse({ c }: { c: SweetPalette }) {
  const d = 'M34 79 C34 66 40 59 48 53 C41 54 33 55 28 50 C25 44 33 31 43 25 L45 15 L53 22 C66 22 72 36 72 52 C72 63 68 72 66 79 Z';
  return (
    <>
      <path d={d} fill={c.cone} />
      <path d={d} fill="none" stroke={c.cream} strokeWidth={2} strokeDasharray="3 3" transform="translate(50 50) scale(0.86) translate(-50 -50)" />
      <circle cx={46} cy={33} r={2.4} fill={c.dark} stroke="none" />
      <circle cx={32} cy={47} r={1.4} fill={c.dark} stroke="none" />
      <path d="M58 27 Q64 36 63 50" fill="none" stroke={c.icing} strokeWidth={3} />
      <circle cx={52} cy={64} r={2.2} fill={c.accent} />
      <circle cx={60} cy={56} r={2.2} fill={c.candy} />
    </>
  );
}

/** Bispo: casquinha de sorvete com duas bolas e cereja. */
function IceCream({ c }: { c: SweetPalette }) {
  return (
    <>
      <path d="M38 52 L50 80 L62 52 Z" fill={c.cone} />
      <path d="M41 58 L59 58 M44 65 L56 65 M46 52 L54 72 M54 52 L46 72" fill="none" stroke={c.edge} strokeWidth={0.9} opacity={0.6} />
      <circle cx={50} cy={46} r={13} fill={c.cream} />
      <circle cx={50} cy={30} r={10} fill={c.icing} />
      <path d="M37 50 Q40 56 43 51 Q46 57 50 51 Q54 57 57 51 Q60 56 63 50" fill={c.cream} strokeWidth={1} />
      <circle cx={50} cy={17} r={4} fill={c.accent} />
      <path d="M50 13 Q52 8 56 7" fill="none" stroke="#4a7a2a" strokeWidth={1.4} />
      <SweetEyes y={45} c={c} dx={4} />
    </>
  );
}

/** Dama: pirulito espiral com laço e coroinha. */
function Lollipop({ c }: { c: SweetPalette }) {
  return (
    <>
      <line x1={50} y1={50} x2={50} y2={80} stroke={c.cream} strokeWidth={4} />
      <path d="M50 58 L41 53 L42 63 Z M50 58 L59 53 L58 63 Z" fill={c.accent} />
      <circle cx={50} cy={35} r={17} fill={c.cream} />
      <path d="M50 35 m0 -3 a3 3 0 1 1 -3 3 a6 6 0 1 1 6 6 a9 9 0 1 1 -9 -9 a12 12 0 1 1 12 12 a14.5 14.5 0 0 1 -14 -10" fill="none" stroke={c.candy} strokeWidth={3.4} />
      <path d="M41 19 L42 12 L46 16 L50 10 L54 16 L58 12 L59 19 Z" fill="#ffd34d" />
    </>
  );
}

/** Rei: cupcake com coroa. */
function Cupcake({ c }: { c: SweetPalette }) {
  return (
    <>
      <path d="M33 56 H67 L62 79 H38 Z" fill={c.cone} />
      <path d="M39 56 L41 79 M46 56 L47 79 M54 56 L53 79 M61 56 L59 79" stroke={c.edge} strokeWidth={0.9} opacity={0.6} />
      <path d="M30 57 Q28 46 38 44 Q38 33 50 32 Q62 33 62 44 Q72 46 70 57 Z" fill={c.icing} />
      <path d="M36 50 Q44 46 50 50 Q56 46 64 50" fill="none" stroke={c.cream} strokeWidth={2} />
      <circle cx={40} cy={42} r={1.2} fill={c.accent} stroke="none" />
      <circle cx={58} cy={40} r={1.2} fill={c.candy} stroke="none" />
      <circle cx={50} cy={46} r={1.2} fill={c.cream} stroke="none" />
      <path d="M37 32 L36 17 L43 24 L50 13 L57 24 L64 17 L63 32 Z" fill="#ffd34d" />
      <circle cx={50} cy={27} r={1.8} fill={c.accent} stroke="none" />
      <SweetEyes y={65} c={c} dx={5} />
    </>
  );
}

const SWEET_PIECES: Record<PieceSymbol, (p: { c: SweetPalette }) => JSX.Element> = {
  p: Candy,
  r: LayerCake,
  n: CookieHorse,
  b: IceCream,
  q: Lollipop,
  k: Cupcake,
};

function Sweets({ type, color }: { type: PieceSymbol; color: Color }) {
  const c = SWEET[color];
  const Body = SWEET_PIECES[type];
  return (
    <g stroke={c.edge} strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round" style={{ filter: 'drop-shadow(0 2px 1.5px rgba(0,0,0,.3))' }}>
      <path d={PLATE} fill={c.plate} strokeWidth={1.6} />
      <Body c={c} />
    </g>
  );
}

/* ------------------------------------------------------ Mansão Assombrada --- */

interface HauntPalette {
  body: string;
  shade: string;
  accent: string;
  glow: string;
  edge: string;
  base: string;
  skin: string;
  dark: string;
}

const HAUNT: Record<Color, HauntPalette> = {
  w: {
    body: '#f4efe6',
    shade: '#d8cfc0',
    accent: '#ff8a1f',
    glow: '#ffe07a',
    edge: '#3a2a3f',
    base: '#cfc8d6',
    skin: '#e9e2d6',
    dark: '#2a1f30',
  },
  b: {
    body: '#4b3b63',
    shade: '#2f2442',
    accent: '#9a4fe0',
    glow: '#7dffb0',
    edge: '#0d0814',
    base: '#3a3446',
    skin: '#9fb8a4',
    dark: '#0d0814',
  },
};

const STONE = 'M20 84 Q20 79 28 79 H72 Q80 79 80 84 V91 H20 Z';

/** Peão: abóbora com rosto. */
function Pumpkin({ c }: { c: HauntPalette }) {
  return (
    <>
      <path d="M49 44 Q48 37 53 34" fill="none" stroke="#4a7a2a" strokeWidth={3} />
      <ellipse cx={50} cy={62} rx={18} ry={15} fill={c.accent} />
      <path d="M44 48 Q38 62 44 76 M56 48 Q62 62 56 76" fill="none" stroke={c.edge} strokeWidth={1} opacity={0.5} />
      <path d="M41 58 L45 54 L48 59 Z M59 58 L55 54 L52 59 Z" fill={c.glow} strokeWidth={0.8} />
      <path d="M40 66 Q50 74 60 66 L57 67 L55 64 L52 68 L48 64 L45 68 L43 65 Z" fill={c.glow} strokeWidth={0.8} />
    </>
  );
}

/** Torre: torre torta da mansão, com janela acesa. */
function CrookedTower({ c }: { c: HauntPalette }) {
  return (
    <>
      <path d="M36 79 L39 38 L63 36 L65 79 Z" fill={c.body} />
      <path d="M33 39 L51 13 L68 37 Z" fill={c.shade} />
      <path d="M51 13 L54 6" stroke={c.edge} strokeWidth={1.4} />
      <path d="M46 50 Q51 44 56 50 V60 H46 Z" fill={c.glow} className="window-flicker" />
      <path d="M51 46 V60 M46 54 H56" stroke={c.edge} strokeWidth={1} />
      <path d="M45 79 V70 Q51 65 57 70 V79 Z" fill={c.dark} />
      <path d="M38 44 L44 46 M58 68 L63 66" stroke={c.edge} strokeWidth={1} opacity={0.6} />
    </>
  );
}

/** Cavalo: gato sentado (virado para a esquerda), olhos acesos. */
function Cat({ c }: { c: HauntPalette }) {
  return (
    <>
      <path d="M62 76 Q78 74 74 58 Q72 50 66 52" fill="none" stroke={c.body} strokeWidth={5} />
      <path d="M62 76 Q78 74 74 58 Q72 50 66 52" fill="none" stroke={c.edge} strokeWidth={0.8} opacity={0.6} />
      <path d="M36 79 Q34 56 46 48 Q60 46 64 60 Q66 72 62 79 Z" fill={c.body} />
      <path d="M33 40 L31 20 L41 28 Q48 24 55 28 L63 20 L62 40 Q60 52 48 52 Q35 52 33 40 Z" fill={c.body} />
      <path d="M41 35 Q43 32 45 35 Q43 38 41 35 Z M51 35 Q53 32 55 35 Q53 38 51 35 Z" fill={c.glow} strokeWidth={0.8} />
      <path d="M46.5 41 L48 43 L49.5 41 Z" fill={c.accent} strokeWidth={0.6} />
      <path d="M40 43 H31 M40 45 L32 47 M56 43 H65 M56 45 L64 47" stroke={c.edge} strokeWidth={0.8} />
    </>
  );
}

/** Bispo: fantasma (a ponta lembra a mitra). */
function Ghost({ c }: { c: HauntPalette }) {
  return (
    <>
      <path className="ghost-bob" d="M32 78 V44 Q32 18 50 14 Q68 18 68 44 V78 L62 72 L56 78 L50 72 L44 78 L38 72 Z" fill={c.skin} opacity={0.95} />
      <ellipse cx={43} cy={40} rx={3.4} ry={4.6} fill={c.dark} stroke="none" />
      <ellipse cx={57} cy={40} rx={3.4} ry={4.6} fill={c.dark} stroke="none" />
      <ellipse cx={50} cy={53} rx={4} ry={5} fill={c.dark} stroke="none" />
      <path d="M33 54 Q24 52 26 44 M67 54 Q76 52 74 44" fill="none" stroke={c.skin} strokeWidth={4} />
    </>
  );
}

/** Dama: bruxa de chapéu pontudo. */
function Witch({ c }: { c: HauntPalette }) {
  return (
    <>
      <path d="M36 79 L41 56 Q50 51 59 56 L64 79 Z" fill={c.shade} />
      <path d="M44 49 Q50 54 56 49 L58 58 H42 Z" fill={c.shade} />
      <circle cx={50} cy={43} r={8} fill={c.skin} />
      <circle cx={47} cy={42.5} r={1.1} fill={c.dark} stroke="none" />
      <circle cx={53} cy={42.5} r={1.1} fill={c.dark} stroke="none" />
      <path d="M50 44 L52 48 L49.5 47.5" fill="none" stroke={c.edge} strokeWidth={1} />
      <path d="M47 49.5 Q50 51 53 49.5" fill="none" stroke={c.edge} strokeWidth={0.9} />
      <path d="M30 37 Q50 31 70 37 Q50 41 30 37 Z" fill={c.dark} />
      <path d="M38 36 L52 6 Q55 5 56 9 L63 36 Z" fill={c.dark} />
      <path d="M39.5 32 H61.5 L62 35.5 H39 Z" fill={c.accent} strokeWidth={0.8} />
      <circle cx={50} cy={33.8} r={1.4} fill={c.glow} stroke="none" />
    </>
  );
}

/** Rei: vampiro de capa, com coroa. */
function Vampire({ c }: { c: HauntPalette }) {
  return (
    <>
      <path d="M26 79 Q30 56 34 48 L42 52 H58 L66 48 Q70 56 74 79 Z" fill={c.dark} />
      <path d="M34 48 L28 34 L42 46 Z M66 48 L72 34 L58 46 Z" fill={c.accent} />
      <path d="M41 79 L44 54 H56 L59 79 Z" fill={c.shade} />
      <path d="M47 54 L50 62 L53 54 Z" fill="#c22a3a" strokeWidth={0.8} />
      <path d="M41 36 Q41 26 50 26 Q59 26 59 36 Q59 48 50 50 Q41 48 41 36 Z" fill={c.skin} />
      <path d="M41 33 Q45 28 50 33 Q55 28 59 33 Q58 25 50 24 Q42 25 41 33 Z" fill={c.dark} />
      <path d="M45 37 L48 38 M55 37 L52 38" stroke="#c22a3a" strokeWidth={1.6} />
      <path d="M46 44 Q50 46 54 44 M47.5 44.6 L48 47 M52.5 44.6 L52 47" fill="none" stroke={c.edge} strokeWidth={0.9} />
      <path d="M41 25 L40 13 L45 18 L50 10 L55 18 L60 13 L59 25 Z" fill="#d9b84a" />
    </>
  );
}

const HAUNT_PIECES: Record<PieceSymbol, (p: { c: HauntPalette }) => JSX.Element> = {
  p: Pumpkin,
  r: CrookedTower,
  n: Cat,
  b: Ghost,
  q: Witch,
  k: Vampire,
};

function Haunted({ type, color }: { type: PieceSymbol; color: Color }) {
  const c = HAUNT[color];
  const Body = HAUNT_PIECES[type];
  return (
    <g stroke={c.edge} strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round" style={{ filter: `drop-shadow(0 2px 1.5px rgba(0,0,0,.35))${color === 'b' ? ' drop-shadow(0 0 2px rgba(125,255,176,.35))' : ''}` }}>
      <path d={STONE} fill={c.base} strokeWidth={1.8} />
      <Body c={c} />
    </g>
  );
}

export const PACK_SETS_3 = {
  'pieces.musgo': Moss,
  'pieces.farao': Pharaoh,
  'pieces.porcelana': Porcelain,
  'pieces.doces': Sweets,
  'pieces.assombrado': Haunted,
};
