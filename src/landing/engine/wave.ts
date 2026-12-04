/**
 * A "respiração" do tabuleiro: um relevo em ondas que faz as casas subirem e
 * descerem. A mesma fórmula roda na GPU (shader das casas) e na CPU (altura
 * das peças), para a peça acompanhar exatamente a casa onde está.
 */
export const WAVE_GLSL = /* glsl */ `
float tvWave(vec2 p, float t) {
  float a = sin(p.x * 0.55 + t * 0.9) * cos(p.y * 0.45 - t * 0.7);
  float b = sin(length(p) * 0.9 - t * 1.3);
  return a * 0.55 + b * 0.45;
}
`;

export function wave(x: number, z: number, t: number): number {
  const a = Math.sin(x * 0.55 + t * 0.9) * Math.cos(z * 0.45 - t * 0.7);
  const b = Math.sin(Math.hypot(x, z) * 0.9 - t * 1.3);
  return a * 0.55 + b * 0.45;
}
