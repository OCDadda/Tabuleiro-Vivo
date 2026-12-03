/**
 * Desafio diário: o mesmo problema para todo mundo no mesmo dia (horário de Brasília),
 * com resultado para compartilhar no estilo Wordle.
 */
import { PUZZLES, type Puzzle } from './puzzles';
import { t } from '../i18n';

/** Dia do desafio nº 1. */
export const DAILY_EPOCH = '2026-12-03';

const DAY_MS = 86_400_000;

/** Data de hoje em Brasília, no formato AAAA-MM-DD. */
export function brDate(now: Date = new Date()): string {
  return now.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
}

function dayIndex(date: string): number {
  return Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(DAILY_EPOCH + 'T00:00:00Z')) / DAY_MS);
}

/** Número do desafio (1 no dia de estreia). */
export function dailyNumber(date: string): number {
  return dayIndex(date) + 1;
}

/** Problemas que entram no rodízio: nem fáceis demais, nem os mais pesados. */
export const DAILY_POOL: Puzzle[] = PUZZLES.filter((p) => p.difficulty >= 2 && p.difficulty <= 3);

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/** Passo coprimo com o tamanho do rodízio: percorre todos antes de repetir. */
const STRIDE = (() => {
  let s = 97;
  while (gcd(s, DAILY_POOL.length) !== 1) s++;
  return s;
})();

export function dailyPuzzle(date: string): Puzzle {
  const n = DAILY_POOL.length;
  const i = (((dayIndex(date) * STRIDE + 13) % n) + n) % n;
  return DAILY_POOL[i];
}

export interface DailyResult {
  date: string;
  solved: boolean;
  mistakes: number;
  hints: number;
}

/** Dias seguidos resolvidos (sem ver a solução), contando até hoje ou ontem. */
export function dailyStreak(results: Record<string, DailyResult>, today: string): number {
  let d = dayIndex(today);
  const key = (i: number) => new Date(Date.parse(DAILY_EPOCH + 'T00:00:00Z') + i * DAY_MS).toISOString().slice(0, 10);
  if (!results[key(d)]?.solved) d--;
  let streak = 0;
  while (results[key(d)]?.solved) {
    streak++;
    d--;
  }
  return streak;
}

/** Quadradinhos: 🟥 por erro, 💡 por dica, 🟩 no acerto (ou ⬛ se viu a solução). */
export function resultGrid(r: DailyResult): string {
  return '🟥'.repeat(Math.min(r.mistakes, 8)) + '💡'.repeat(r.hints) + (r.solved ? '🟩' : '⬛');
}

export function resultLine(r: DailyResult): string {
  if (!r.solved) return t('Não resolvi hoje');
  const tries = r.mistakes + 1;
  return tries === 1 ? t('Resolvi de primeira!') : t('Resolvi em {tries} tentativas', { tries: tries });
}

export function shareText(r: DailyResult, streak: number, url: string): string {
  const lines = [`♟️ Tabuleiro Vivo · ${t('Desafio #{n}', { n: dailyNumber(r.date) })}`, `${resultLine(r)} ${resultGrid(r)}`];
  if (streak > 1) lines.push(`🔥 ${t('{n} dias seguidos', { n: streak })}`);
  lines.push(url);
  return lines.join('\n');
}
