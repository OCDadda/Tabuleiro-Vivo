import { describe, expect, it } from 'vitest';
import { DAILY_POOL, brDate, dailyNumber, dailyPuzzle, dailyStreak, resultGrid, shareText, type DailyResult } from './daily';

const r = (date: string, solved = true, mistakes = 0, hints = 0): DailyResult => ({ date, solved, mistakes, hints });

describe('desafio diário', () => {
  it('numera a partir da estreia', () => {
    expect(dailyNumber('2026-12-03')).toBe(1);
    expect(dailyNumber('2026-12-04')).toBe(2);
    expect(dailyNumber('2027-01-01')).toBe(30);
  });

  it('é o mesmo problema para a mesma data e não repete no rodízio', () => {
    expect(dailyPuzzle('2026-12-10').id).toBe(dailyPuzzle('2026-12-10').id);
    const ids = new Set<string>();
    const start = Date.parse('2026-12-03T00:00:00Z');
    for (let i = 0; i < DAILY_POOL.length; i++) ids.add(dailyPuzzle(new Date(start + i * 86_400_000).toISOString().slice(0, 10)).id);
    expect(ids.size).toBe(DAILY_POOL.length);
    expect(DAILY_POOL.length).toBeGreaterThan(100);
  });

  it('usa o dia de Brasília', () => {
    expect(brDate(new Date('2026-12-04T02:00:00Z'))).toBe('2026-12-03');
    expect(brDate(new Date('2026-12-04T03:30:00Z'))).toBe('2026-12-04');
  });

  it('conta a sequência até hoje ou ontem', () => {
    const res = { '2026-12-03': r('2026-12-03'), '2026-12-04': r('2026-12-04'), '2026-12-05': r('2026-12-05') };
    expect(dailyStreak(res, '2026-12-05')).toBe(3);
    expect(dailyStreak(res, '2026-12-06')).toBe(3);
    expect(dailyStreak(res, '2026-12-07')).toBe(0);
    expect(dailyStreak({ ...res, '2026-12-04': r('2026-12-04', false) }, '2026-12-05')).toBe(1);
  });

  it('monta o texto para compartilhar', () => {
    expect(resultGrid(r('2026-12-03', true, 2, 1))).toBe('🟥🟥💡🟩');
    expect(resultGrid(r('2026-12-03', false, 1))).toBe('🟥⬛');
    const t = shareText(r('2026-12-05', true, 1), 3, 'https://x.y/#desafio');
    expect(t).toBe('♟️ Tabuleiro Vivo · Desafio #3\nResolvi em 2 tentativas 🟥🟩\n🔥 3 dias seguidos\nhttps://x.y/#desafio');
    expect(shareText(r('2026-12-05'), 1, 'u')).toContain('Resolvi de primeira! 🟩');
  });
});
