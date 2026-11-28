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

/** Bispo: mini sniper com luneta e mira laser. */
function Sniper() {
  return (
    <>
      <path d="M-0.26 0.03 L-0.04 -0.01 L-0.04 0.08 L-0.3 0.13 Z" fill={WOOD} stroke={METAL_EDGE} strokeWidth={SW} />
      <rect x="-0.06" y="-0.04" width="0.44" height="0.08" rx="0.018" fill={DARK} stroke={METAL_EDGE} strokeWidth={SW} />
      <rect x="0.36" y="-0.02" width="0.42" height="0.04" fill="#5a6070" stroke={METAL_EDGE} strokeWidth={SW} />
      <rect x="0.76" y="-0.032" width="0.06" height="0.064" rx="0.01" fill={DARK} />
      <path d="M0.1 0.04 L0.06 0.13 M0.16 0.04 L0.2 0.13" stroke={METAL_EDGE} strokeWidth={SW} />
      <rect x="0.02" y="-0.125" width="0.26" height="0.06" rx="0.025" fill={DARK} stroke={METAL_EDGE} strokeWidth={SW} />
      <circle className="wpn-lens" cx="0.285" cy="-0.095" r="0.026" fill="#8fd3ff" />
    </>
  );
}

/** Cavalo: lança de cavaleiro com guarda cônica e flâmula. */
function Lance() {
  return (
    <>
      <rect x="-0.22" y="-0.025" width="1.28" height="0.05" rx="0.02" fill="#c79a66" stroke={METAL_EDGE} strokeWidth={SW} />
      <path d="M0.04 -0.1 L0.26 -0.035 L0.26 0.035 L0.04 0.1 Z" fill={GOLD} stroke="#7a4a12" strokeWidth={SW} />
      <path d="M1.04 -0.055 L1.22 0 L1.04 0.055 Z" fill={METAL} stroke={METAL_EDGE} strokeWidth={SW} />
      <path className="wpn-flag" d="M0.8 -0.03 L1.0 -0.03 L0.86 -0.17 Z" fill={CORAL} stroke="#8a2f22" strokeWidth={SW * 0.8} />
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
export const REACH: Partial<Record<PieceSymbol, number>> = { b: 0.84, n: 1.44, q: 0.88, r: 0.65, p: 0.92 };

export const MUZZLE_X: Partial<Record<PieceSymbol, number>> = { b: 0.82, r: 0.63 };
