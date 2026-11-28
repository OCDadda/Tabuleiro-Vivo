import { describe, expect, it } from 'vitest';
import { aiThinkMs } from './aiPace';

describe('ritmo da IA', () => {
  it('natural fica entre ~0,8 e 2,4 s no meio-jogo', () => {
    expect(aiThinkMs('natural', 20, 30, null, () => 0)).toBe(800);
    expect(aiThinkMs('natural', 20, 30, null, () => 1)).toBe(2400);
  });
  it('rápida continua rápida; pensativa demora mais', () => {
    expect(aiThinkMs('rapida', 20, 30, null, () => 1)).toBeLessThanOrEqual(600);
    expect(aiThinkMs('pensativa', 20, 30, null, () => 0)).toBeGreaterThanOrEqual(1600);
  });
  it('abertura e lances forçados são mais rápidos', () => {
    expect(aiThinkMs('natural', 2, 30, null, () => 0)).toBeLessThan(800);
    expect(aiThinkMs('natural', 20, 1, null, () => 0)).toBeLessThan(800);
  });
  it('com relógio, respeita o tempo restante', () => {
    expect(aiThinkMs('pensativa', 20, 30, 10_000, () => 1)).toBe(400);
  });
});
