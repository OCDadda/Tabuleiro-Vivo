/**
 * Rating Glicko-2 (Mark Glickman, 2012). Cada partida é tratada como um
 * período de avaliação. Usado pelo servidor; compartilhado para a interface
 * mostrar categorias e rótulos.
 */
export type RatingCategory = 'relampago' | 'rapida' | 'classica';

export const RATING_CATEGORY_LABEL: Record<RatingCategory, string> = {
  relampago: 'Relâmpago',
  rapida: 'Rápida',
  classica: 'Clássica',
};

export const RATING_CATEGORIES: RatingCategory[] = ['relampago', 'rapida', 'classica'];

/** Categoria de rating por controle de tempo (sem relógio não vale rating). */
export function categoryOf(timeControlId: string): RatingCategory | null {
  if (timeControlId === '1+0' || timeControlId === '3+2') return 'relampago';
  if (timeControlId === '5+0' || timeControlId === '10+0') return 'rapida';
  if (timeControlId === '15+10') return 'classica';
  return null;
}

export const DEFAULT_RATING = { r: 1500, rd: 350, vol: 0.06 };
/** Rating ainda "provisório" enquanto o desvio for alto. */
export const PROVISIONAL_RD = 110;

const SCALE = 173.7178;
const TAU = 0.5;

export interface GlickoState {
  r: number;
  rd: number;
  vol: number;
}

/**
 * Atualiza um jogador após um conjunto de partidas (score: 1 vitória, 0,5 empate, 0 derrota).
 */
export function glicko2(player: GlickoState, games: { opp: GlickoState; score: number }[]): GlickoState {
  const mu = (player.r - 1500) / SCALE;
  const phi = player.rd / SCALE;
  if (games.length === 0) {
    const phiStar = Math.sqrt(phi * phi + player.vol * player.vol);
    return { r: player.r, rd: Math.min(350, phiStar * SCALE), vol: player.vol };
  }
  const g = (p: number) => 1 / Math.sqrt(1 + (3 * p * p) / (Math.PI * Math.PI));
  const E = (m: number, mj: number, pj: number) => 1 / (1 + Math.exp(-g(pj) * (m - mj)));

  let vInv = 0;
  let deltaSum = 0;
  for (const { opp, score } of games) {
    const mj = (opp.r - 1500) / SCALE;
    const pj = opp.rd / SCALE;
    const e = E(mu, mj, pj);
    vInv += g(pj) * g(pj) * e * (1 - e);
    deltaSum += g(pj) * (score - e);
  }
  const v = 1 / vInv;
  const delta = v * deltaSum;

  // Nova volatilidade (algoritmo de Illinois).
  const a = Math.log(player.vol * player.vol);
  const f = (x: number) => {
    const ex = Math.exp(x);
    return (ex * (delta * delta - phi * phi - v - ex)) / (2 * (phi * phi + v + ex) ** 2) - (x - a) / (TAU * TAU);
  };
  let A = a;
  let B: number;
  if (delta * delta > phi * phi + v) B = Math.log(delta * delta - phi * phi - v);
  else {
    let k = 1;
    while (f(a - k * TAU) < 0) k++;
    B = a - k * TAU;
  }
  let fA = f(A);
  let fB = f(B);
  for (let i = 0; i < 100 && Math.abs(B - A) > 1e-6; i++) {
    const C = A + ((A - B) * fA) / (fB - fA);
    const fC = f(C);
    if (fC * fB <= 0) {
      A = B;
      fA = fB;
    } else fA /= 2;
    B = C;
    fB = fC;
  }
  const vol = Math.exp(A / 2);

  const phiStar = Math.sqrt(phi * phi + vol * vol);
  const phiNew = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v);
  const muNew = mu + phiNew * phiNew * deltaSum;
  return { r: muNew * SCALE + 1500, rd: Math.max(30, Math.min(350, phiNew * SCALE)), vol };
}
