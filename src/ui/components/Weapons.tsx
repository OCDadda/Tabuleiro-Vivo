/**
 * "Poses de ameaça": quando uma peça dá xeque (ou mate), ela saca uma arma
 * estilizada e mira no rei. Arte original, cartunesca e sem violência
 * gráfica — nada é disparado nem atinge o rei.
 *
 * Coordenadas em unidades de casa (1 = uma casa). Cada arma é desenhada ao
 * longo do eixo +x, com a empunhadura na origem; a camada de efeitos gira o
 * desenho na direção do rei. Para criar uma arma nova: adicione um
 * componente aqui e registre-o em WEAPONS.
 */
import type { PieceSymbol } from 'chess.js';
import type { ReactNode } from 'react';

const METAL = '#d7dce8';
const METAL_EDGE = '#4a5060';
const DARK = '#2c3042';
const WOOD = '#8a5a2b';
const GOLD = '#f2b45c';
const CORAL = '#ef7a64';
const SW = 0.022;

/** Bispo: mini sniper com luneta, bipé dobrado e freio de boca. */
function Sniper() {
  return (
    <>
      {/* coronha com apoio de rosto e furo */}
      <path d="M-0.36 -0.05 L-0.03 -0.05 L-0.03 0.06 L-0.12 0.06 Q-0.2 0.15 -0.34 0.15 Q-0.39 0.05 -0.36 -0.05 Z" fill={WOOD} stroke={METAL_EDGE} strokeWidth={SW} />
      <ellipse cx="-0.2" cy="0.055" rx="0.05" ry="0.022" fill={DARK} />
      <rect x="-0.39" y="-0.06" width="0.05" height="0.22" rx="0.018" fill={DARK} stroke={METAL_EDGE} strokeWidth={SW} />
      {/* empunhadura, guarda-mato e carregador */}
      <path d="M0.02 0.05 L0.09 0.05 L0.06 0.19 L-0.01 0.18 Z" fill={WOOD} stroke={METAL_EDGE} strokeWidth={SW} />
      <path d="M0.09 0.06 Q0.13 0.13 0.18 0.06" fill="none" stroke={METAL_EDGE} strokeWidth={SW} />
      <path d="M0.19 0.05 H0.27 L0.29 0.15 H0.21 Z" fill={DARK} stroke={METAL_EDGE} strokeWidth={SW} />
      {/* bipé dobrado */}
      <path d="M0.52 0.04 L0.36 0.1 M0.55 0.04 L0.4 0.11" stroke={METAL_EDGE} strokeWidth={SW * 1.4} strokeLinecap="round" />
      {/* corpo */}
      <rect x="-0.05" y="-0.06" width="0.4" height="0.12" rx="0.025" fill={DARK} stroke={METAL_EDGE} strokeWidth={SW} />
      <path d="M0 -0.035 H0.3" stroke="#5a6070" strokeWidth={0.014} strokeLinecap="round" />
      {/* guarda-mão com respiros */}
      <rect x="0.33" y="-0.048" width="0.25" height="0.096" rx="0.02" fill="#3d4256" stroke={METAL_EDGE} strokeWidth={SW} />
      {[0.38, 0.43, 0.48, 0.53].map((x) => (
        <rect key={x} x={x} y="-0.018" width="0.03" height="0.036" rx="0.012" fill={DARK} />
      ))}
      {/* cano e freio de boca */}
      <rect x="0.57" y="-0.024" width="0.22" height="0.048" fill="#6a7080" stroke={METAL_EDGE} strokeWidth={SW} />
      <rect x="0.77" y="-0.045" width="0.07" height="0.09" rx="0.014" fill={DARK} stroke={METAL_EDGE} strokeWidth={SW} />
      <path d="M0.795 -0.045 V0.045 M0.818 -0.045 V0.045" stroke="#5a6070" strokeWidth={0.01} />
      {/* luneta */}
      <rect x="0.03" y="-0.11" width="0.04" height="0.06" fill={METAL_EDGE} />
      <rect x="0.21" y="-0.11" width="0.04" height="0.06" fill={METAL_EDGE} />
      <path d="M-0.06 -0.175 L0 -0.16 V-0.1 L-0.06 -0.085 Z" fill={DARK} stroke={METAL_EDGE} strokeWidth={SW} />
      <rect x="-0.005" y="-0.16" width="0.29" height="0.06" rx="0.02" fill={DARK} stroke={METAL_EDGE} strokeWidth={SW} />
      <path d="M0.28 -0.16 L0.35 -0.185 V-0.075 L0.28 -0.1 Z" fill={DARK} stroke={METAL_EDGE} strokeWidth={SW} />
      <rect x="0.12" y="-0.16" width="0.025" height="0.06" fill={GOLD} />
      <path d="M0.02 -0.145 H0.26" stroke="#5a6070" strokeWidth={0.012} strokeLinecap="round" />
      <ellipse className="wpn-lens" cx="0.35" cy="-0.13" rx="0.014" ry="0.045" fill="#8fd3ff" stroke={METAL_EDGE} strokeWidth={SW * 0.6} />
    </>
  );
}

/** Cavalo: lança de justa listrada, com guarda cônica, ponta de aço e flâmula de duas pontas. */
function Lance() {
  const shaft = 'M0.28 -0.05 L1.1 -0.02 L1.1 0.02 L0.28 0.05 Z';
  return (
    <>
      <defs>
        <clipPath id="wpn-lance-shaft">
          <path d={shaft} />
        </clipPath>
      </defs>
      {/* cabo com fita de couro */}
      <rect x="-0.26" y="-0.034" width="0.3" height="0.068" rx="0.03" fill="#6b4226" stroke={METAL_EDGE} strokeWidth={SW} />
      <path d="M-0.2 -0.034 L-0.17 0.034 M-0.12 -0.034 L-0.09 0.034 M-0.04 -0.034 L-0.01 0.034" stroke="#3a2214" strokeWidth={0.014} />
      <circle cx="-0.27" cy="0" r="0.04" fill={GOLD} stroke="#7a4a12" strokeWidth={SW} />
      {/* haste listrada, afinando */}
      <path d={shaft} fill="#fbf3e6" />
      <g clipPath="url(#wpn-lance-shaft)">
        {[0.32, 0.44, 0.56, 0.68, 0.8, 0.92, 1.04].map((x) => (
          <path key={x} d={`M${x} 0.06 L${x + 0.08} -0.06`} stroke={CORAL} strokeWidth={0.04} />
        ))}
      </g>
      <path d={shaft} fill="none" stroke={METAL_EDGE} strokeWidth={SW} />
      {/* guarda cônica (vamplate) */}
      <path d="M0.03 -0.17 Q0.12 -0.15 0.32 -0.05 L0.32 0.05 Q0.12 0.15 0.03 0.17 Z" fill={GOLD} stroke="#7a4a12" strokeWidth={SW} />
      <path d="M0.07 -0.13 Q0.16 -0.1 0.28 -0.04" fill="none" stroke="#fff2c2" strokeWidth={0.018} strokeLinecap="round" />
      <ellipse cx="0.03" cy="0" rx="0.03" ry="0.17" fill="#d99a3a" stroke="#7a4a12" strokeWidth={SW} />
      {/* ponta de aço */}
      <rect x="1.08" y="-0.03" width="0.035" height="0.06" rx="0.01" fill={GOLD} stroke="#7a4a12" strokeWidth={SW * 0.8} />
      <path d="M1.11 -0.04 L1.27 0 L1.11 0.04 Z" fill={METAL} stroke={METAL_EDGE} strokeWidth={SW} />
      <path d="M1.13 -0.012 L1.23 0" stroke="#ffffff" strokeWidth={0.01} strokeLinecap="round" />
      {/* flâmula */}
      <g className="wpn-flag">
        <path d="M0.98 -0.03 L0.98 -0.2 Q0.88 -0.17 0.76 -0.21 L0.82 -0.14 L0.76 -0.07 Q0.88 -0.06 0.98 -0.03 Z" fill={CORAL} stroke="#8a2f22" strokeWidth={SW * 0.8} />
        <path d="M0.97 -0.125 Q0.88 -0.11 0.8 -0.14" fill="none" stroke={GOLD} strokeWidth={0.018} />
      </g>
    </>
  );
}

/** Dama: espada curta e elegante. */
function Sword() {
  return (
    <>
      <circle cx="-0.16" cy="0" r="0.035" fill={GOLD} />
      <rect x="-0.14" y="-0.025" width="0.12" height="0.05" rx="0.02" fill="#7a4a12" />
      <rect x="-0.03" y="-0.11" width="0.04" height="0.22" rx="0.015" fill={GOLD} stroke="#7a4a12" strokeWidth={SW} />
      <path d="M0.01 -0.032 L0.66 -0.014 L0.74 0 L0.66 0.014 L0.01 0.032 Z" fill={METAL} stroke={METAL_EDGE} strokeWidth={SW} />
      <path className="wpn-shine" d="M0.08 0 L0.6 0" stroke="#ffffff" strokeWidth={0.012} opacity="0.8" />
    </>
  );
}

/** Torre: canhãozinho de muralha com pavio aceso (não dispara). */
function Cannon() {
  return (
    <>
      <circle cx="0.02" cy="0.11" r="0.1" fill={WOOD} stroke={METAL_EDGE} strokeWidth={SW} />
      <circle cx="0.02" cy="0.11" r="0.025" fill={DARK} />
      <path d="M-0.14 -0.08 L0.58 -0.055 L0.58 0.055 L-0.14 0.08 Z" fill={DARK} stroke={METAL_EDGE} strokeWidth={SW} />
      <rect x="0.56" y="-0.075" width="0.07" height="0.15" rx="0.02" fill="#3d4256" stroke={METAL_EDGE} strokeWidth={SW} />
      <rect x="0.2" y="-0.074" width="0.035" height="0.148" fill={GOLD} />
      <path d="M-0.14 -0.02 Q-0.24 -0.06 -0.26 -0.14" fill="none" stroke="#b08a5a" strokeWidth={0.018} />
      <path className="wpn-spark" d="M-0.26 -0.2 L-0.245 -0.155 L-0.2 -0.14 L-0.245 -0.125 L-0.26 -0.08 L-0.275 -0.125 L-0.32 -0.14 L-0.275 -0.155 Z" fill="#ffd36b" />
    </>
  );
}

/** Peão: lança curta de infantaria. */
function Pike() {
  return (
    <>
      <rect x="-0.14" y="-0.02" width="0.72" height="0.04" rx="0.015" fill="#b5895a" stroke={METAL_EDGE} strokeWidth={SW} />
      <path d="M0.56 -0.06 Q0.7 -0.04 0.78 0 Q0.7 0.04 0.56 0.06 Q0.6 0 0.56 -0.06 Z" fill={METAL} stroke={METAL_EDGE} strokeWidth={SW} />
      <rect x="0.5" y="-0.035" width="0.05" height="0.07" fill={GOLD} />
    </>
  );
}

export const WEAPONS: Partial<Record<PieceSymbol, { draw: () => ReactNode; name: string; motion: string }>> = {
  b: { draw: Sniper, name: 'mini sniper', motion: 'aim' },
  n: { draw: Lance, name: 'lança', motion: 'thrust' },
  q: { draw: Sword, name: 'espada', motion: 'jab' },
  r: { draw: Cannon, name: 'canhãozinho', motion: 'aim' },
  p: { draw: Pike, name: 'lança curta', motion: 'jab' },
};

/** Alcance máximo da ponta (incluindo o golpe da animação), em unidades sem escala. */
export const REACH: Partial<Record<PieceSymbol, number>> = { b: 0.86, n: 1.49, q: 0.88, r: 0.65, p: 0.92 };

export const MUZZLE_X: Partial<Record<PieceSymbol, number>> = { b: 0.84, r: 0.63 };
