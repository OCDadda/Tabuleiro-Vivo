import { describe, expect, it } from 'vitest';
import { categoryOf, glicko2 } from './rating';

describe('Glicko-2', () => {
  it('reproduz o exemplo do artigo de Glickman', () => {
    // Jogador 1500/200/0.06 contra 1400/30 (vitória), 1550/100 (derrota), 1700/300 (derrota).
    const r = glicko2({ r: 1500, rd: 200, vol: 0.06 }, [
      { opp: { r: 1400, rd: 30, vol: 0.06 }, score: 1 },
      { opp: { r: 1550, rd: 100, vol: 0.06 }, score: 0 },
      { opp: { r: 1700, rd: 300, vol: 0.06 }, score: 0 },
    ]);
    expect(r.r).toBeCloseTo(1464.06, 1);
    expect(r.rd).toBeCloseTo(151.52, 1);
    expect(r.vol).toBeCloseTo(0.05999, 4);
  });

  it('vencer um adversário igual sobe o rating; perder desce', () => {
    const me = { r: 1500, rd: 350, vol: 0.06 };
    expect(glicko2(me, [{ opp: me, score: 1 }]).r).toBeGreaterThan(1500);
    expect(glicko2(me, [{ opp: me, score: 0 }]).r).toBeLessThan(1500);
    expect(glicko2(me, [{ opp: me, score: 0.5 }]).r).toBeCloseTo(1500, 0);
  });

  it('categorias por controle de tempo', () => {
    expect(categoryOf('3+2')).toBe('relampago');
    expect(categoryOf('10+0')).toBe('rapida');
    expect(categoryOf('15+10')).toBe('classica');
    expect(categoryOf('none')).toBeNull();
  });
});
