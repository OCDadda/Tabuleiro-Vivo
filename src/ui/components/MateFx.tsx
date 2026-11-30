/**
 * Encerramentos de xeque-mate (cosméticos). Cada estilo define:
 * - a pose final do rei derrotado (classe na peça),
 * - uma classe opcional no tabuleiro (ex.: tremor do Terremoto),
 * - um efeito desenhado na camada de efeitos (unidades = casas).
 *
 * Estilo cartunesco e sem violência. Posição no grupo externo; animação CSS
 * no grupo interno.
 */
import type { Color, Square } from 'chess.js';
import type { CSSProperties } from 'react';
import { squarePos } from './Board';
import { Fanfare, Volcano } from './PackFx';
import { Blizzard, Shipwreck } from './PackFx2';
import { Grave, MoonPetals, Portcullis, Mummy, Overgrowth } from './PackFx3';

export const MATE_STYLES: Record<string, { kingClass: string; boardClass?: string; fxMs?: number }> = {
  'mate.coroa': { kingClass: 'king-fallen' },
  'mate.eclipse': { kingClass: 'king-eclipse' },
  'mate.coroa-voadora': { kingClass: 'king-fallen', fxMs: 2600 },
  'mate.bandeira': { kingClass: 'king-surrender', fxMs: 2900 },
  'mate.terremoto': { kingClass: 'king-sink', boardClass: 'quake', fxMs: 1800 },
  'mate.confete': { kingClass: 'king-fallen', fxMs: 2700 },
  'mate.buraco-negro': { kingClass: 'king-vortex', fxMs: 2600 },
  'mate.vulcao': { kingClass: 'king-lava', boardClass: 'lava-heat', fxMs: 3000 },
  'mate.fanfarra': { kingClass: 'king-bow', fxMs: 3000 },
  'mate.nevasca': { kingClass: 'king-frozen', boardClass: 'frost', fxMs: 3200 },
  'mate.naufragio': { kingClass: 'king-sunk', fxMs: 3000 },
  'mate.bosque': { kingClass: 'king-overgrown', fxMs: 3000 },
  'mate.mumia': { kingClass: 'king-mummy', boardClass: 'sandstorm', fxMs: 3200 },
  'mate.sakura': { kingClass: 'king-stone', fxMs: 3200 },
  'mate.lapide': { kingClass: 'king-grave', boardClass: 'haunt', fxMs: 3200 },
  'mate.cerco': { kingClass: 'king-caged', fxMs: 3000 },
};

export function mateStyle(id: string) {
  return MATE_STYLES[id] ?? MATE_STYLES['mate.coroa'];
}

export interface MateFxData {
  id: number;
  variant: string;
  king: Square;
  mating: Square;
  winner: Color;
}

const v = (vars: Record<string, string | number>) => vars as CSSProperties;

function center(sq: Square, o: Color) {
  const p = squarePos(sq, o);
  return { x: p.x + 0.5, y: p.y + 0.5 };
}

const CROWN =
  'M-0.26 0.12 L-0.3 -0.14 L-0.15 -0.02 L-0.08 -0.22 L0 -0.05 L0.08 -0.22 L0.15 -0.02 L0.3 -0.14 L0.26 0.12 Z';

function FlyingCrown({ fx, o }: { fx: MateFxData; o: Color }) {
  const k = center(fx.king, o);
  // Voa para o lado com mais espaço no tabuleiro.
  const dir = k.x > 4 ? -1 : 1;
  // Altura do voo limitada para a coroa não sair pelo topo do tabuleiro.
  const baseY = Math.max(k.y - 0.3, 0.55);
  const up = Math.max(0.05, Math.min(1.1, baseY - 0.45));
  return (
    <g transform={`translate(${k.x} ${baseY})`}>
      <g className="mt-crown" style={v({ '--dir': dir, '--up': `${up}px` })}>
        <path d={CROWN} fill="#f2c35c" stroke="#7a4a12" strokeWidth="0.035" strokeLinejoin="round" />
        <circle cx="-0.15" cy="0.04" r="0.035" fill="#ef7a64" />
        <circle cx="0" cy="0.05" r="0.04" fill="#6ff3ff" />
        <circle cx="0.15" cy="0.04" r="0.035" fill="#ef7a64" />
      </g>
    </g>
  );
}

function WhiteFlag({ fx, o }: { fx: MateFxData; o: Color }) {
  const k = center(fx.king, o);
  // Do lado com espaço e mais baixa quando o rei está na borda de cima.
  const dx = k.x > 7 ? -0.28 : 0.28;
  const dy = k.y < 1 ? 0.42 : 0.1;
  return (
    <g transform={`translate(${k.x + dx} ${k.y + dy})`}>
      <g className="mt-flag-rise">
        <line x1="0" y1="0.3" x2="0" y2="-0.62" stroke="#7a5230" strokeWidth="0.045" strokeLinecap="round" />
        <circle cx="0" cy="-0.64" r="0.04" fill="#f2c35c" />
        <g transform="translate(0.02 -0.58)">
          <path className="mt-flag-cloth" d="M0 0 Q0.18 -0.06 0.36 0.02 Q0.3 0.12 0.38 0.24 Q0.2 0.18 0 0.24 Z" fill="#ffffff" stroke="#9aa0b4" strokeWidth="0.02" />
        </g>
      </g>
    </g>
  );
}

function Quake({ fx, o }: { fx: MateFxData; o: Color }) {
  const k = center(fx.king, o);
  const cracks = [
    'M0 0 L0.25 -0.1 L0.42 0.05 L0.7 -0.05 L0.95 0.12',
    'M0 0 L-0.2 0.18 L-0.45 0.12 L-0.62 0.35 L-0.9 0.4',
    'M0 0 L0.08 0.3 L-0.05 0.55 L0.1 0.8',
    'M0 0 L-0.15 -0.28 L-0.05 -0.5 L-0.25 -0.75',
    'M0 0 L0.22 0.25 L0.45 0.3 L0.6 0.55',
  ];
  return (
    <g transform={`translate(${k.x} ${k.y + 0.2})`}>
      {cracks.map((d, i) => (
        <path key={i} className="mt-crack" d={d} fill="none" stroke="#1a1410" strokeWidth="0.045" strokeLinejoin="round" pathLength={1} style={v({ animationDelay: `${0.1 + i * 0.05}s` })} />
      ))}
      {[-0.3, 0, 0.3].map((x, i) => (
        <g key={i} transform={`translate(${x} 0.15)`}>
          <circle className="mt-rubble" r="0.12" fill="rgba(190,170,140,.7)" style={v({ animationDelay: `${0.15 + i * 0.07}s` })} />
        </g>
      ))}
    </g>
  );
}

const CONFETTI_WHITE = ['#ffffff', '#f2c35c', '#8fd3ff', '#5ccfa8', '#ef7a64'];
const CONFETTI_BLACK = ['#2b2a3a', '#b38cff', '#f2b45c', '#ff6bd6', '#5ccfa8'];

function Confetti({ fx, o }: { fx: MateFxData; o: Color }) {
  const m = center(fx.mating, o);
  const colors = fx.winner === 'w' ? CONFETTI_WHITE : CONFETTI_BLACK;
  const rnd = (n: number) => ((Math.sin(n * 91.345 + fx.id * 12.9898) * 43758.5453) % 1 + 1) % 1;
  return (
    <g transform={`translate(${m.x} ${m.y})`}>
      {Array.from({ length: 42 }, (_, i) => {
        // Explosão em todas as direções; perto da borda de cima, tende para baixo.
        const bias = m.y < 2.5 ? Math.PI / 2 : -Math.PI / 2;
        const ang = bias + (rnd(i) - 0.5) * Math.PI * 1.8;
        const speed = 0.9 + rnd(i + 50) * 1.4;
        return (
          <g key={i}>
            <rect
              className="mt-confetti"
              x="-0.075"
              y="-0.035"
              width="0.15"
              height="0.07"
              rx="0.01"
              fill={colors[i % colors.length]}
              style={v({
                '--dx': `${Math.cos(ang) * speed}px`,
                '--dy': `${Math.sin(ang) * speed}px`,
                '--fall': `${1.6 + rnd(i + 9) * 1.4}px`,
                '--rot': `${(rnd(i + 3) - 0.5) * 1440}deg`,
                animationDelay: `${rnd(i + 21) * 0.15}s`,
              })}
            />
          </g>
        );
      })}
    </g>
  );
}

function BlackHole({ fx, o }: { fx: MateFxData; o: Color }) {
  const k = center(fx.king, o);
  return (
    <g transform={`translate(${k.x} ${k.y})`}>
      <g className="mt-hole">
        <circle r="0.95" fill="url(#mt-hole-grad)" />
        <circle r="0.78" fill="none" stroke="#b38cff" strokeWidth="0.05" strokeDasharray="0.35 0.2" opacity="0.8" />
        <circle r="0.55" fill="none" stroke="#6ff3ff" strokeWidth="0.04" strokeDasharray="0.22 0.14" opacity="0.8" />
        <circle r="0.32" fill="none" stroke="#ff6bd6" strokeWidth="0.035" strokeDasharray="0.12 0.1" opacity="0.8" />
      </g>
    </g>
  );
}

const RENDERERS: Record<string, (p: { fx: MateFxData; o: Color }) => JSX.Element> = {
  'mate.coroa-voadora': FlyingCrown,
  'mate.bandeira': WhiteFlag,
  'mate.terremoto': Quake,
  'mate.confete': Confetti,
  'mate.buraco-negro': BlackHole,
  'mate.vulcao': Volcano,
  'mate.fanfarra': Fanfare,
  'mate.nevasca': Blizzard,
  'mate.naufragio': Shipwreck,
  'mate.bosque': Overgrowth,
  'mate.mumia': Mummy,
  'mate.sakura': MoonPetals,
  'mate.lapide': Grave,
  'mate.cerco': Portcullis,
};

export function MateEffect({ fx, o }: { fx: MateFxData; o: Color }) {
  const R = RENDERERS[fx.variant];
  return R ? <R fx={fx} o={o} /> : null;
}

export function MateDefs() {
  return (
    <radialGradient id="mt-hole-grad">
      <stop offset="0" stopColor="#000000" />
      <stop offset="0.45" stopColor="rgba(20,6,40,.95)" />
      <stop offset="0.8" stopColor="rgba(80,40,140,.45)" />
      <stop offset="1" stopColor="rgba(80,40,140,0)" />
    </radialGradient>
  );
}
