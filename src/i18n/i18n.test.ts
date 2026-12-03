import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { hasTranslation, tIn, type Lang } from './index';
import { CATALOG, BUNDLES, KIND_LABEL } from '../shared/catalog';
import { PUZZLES, TRACKS, THEME_LABEL } from '../shared/puzzles';
import { TRAINERS } from '../shared/trainers';
import { TIME_CONTROLS } from '../shared/timeControls';
import { AI_LEVELS } from '../chess/ai';
import { DAILY_CHALLENGES } from '../shared/rewards';
import { END_REASON_PT, PIECE_NAME_PT, COLOR_NAME_PT } from '../chess/core';
import { MOVE_SOUNDS, PACK_MOVE_SOUNDS } from '../audio/moveSounds';
import { SCENARIOS } from '../ui/showcase/scenarios';
import { MOVE_CLASS_INFO } from '../analysis/classify';
import { EMOTES } from '../shared/online-protocol';

const LANGS: Exclude<Lang, 'pt'>[] = ['en', 'es'];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) && !f.includes('.test.') ? [p] : [];
  });
}

describe('i18n', () => {
  it('traduz com variáveis e mantém o português como chave', () => {
    expect(tIn('pt', 'Resolvi em {n} tentativas', { n: 2 })).toBe('Resolvi em 2 tentativas');
    expect(tIn('en', 'Resolvi em {n} tentativas', { n: 2 })).toBe('Solved in 2 tries');
    expect(tIn('es', 'Resolvi em {n} tentativas', { n: 3 })).toBe('Resuelto en 3 intentos');
    expect(tIn('en', 'texto sem tradução')).toBe('texto sem tradução');
  });

  it('troca sequências de lances entre «» e traduz frase a frase', () => {
    const exp = 'A sequência é «Nf4+», «Ke4», «Nxh3». O cavalo ataca duas peças de uma vez, e o adversário só consegue salvar uma.';
    expect(tIn('en', exp)).toBe('The line is «Nf4+», «Ke4», «Nxh3». The knight attacks two pieces at once, and the opponent can only save one.');
    expect(tIn('es', exp)).toContain('La secuencia es «Nf4+», «Ke4», «Nxh3».');
  });

  it('todo texto marcado com t() no código tem tradução', () => {
    const missing: string[] = [];
    for (const f of files('src')) {
      const code = readFileSync(f, 'utf8');
      for (const m of code.matchAll(/\bt\(\s*'((?:[^'\\]|\\.)*)'/g)) {
        const k = m[1].replace(/\\'/g, "'");
        for (const l of LANGS) if (!hasTranslation(l, k)) missing.push(`${l}: ${k} (${f})`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('dados com texto (catálogo, problemas, treinadores…) têm tradução', () => {
    const texts: string[] = [];
    CATALOG.forEach((i) => texts.push(i.name, i.description, ...(i.unlock ? [i.unlock.hint] : [])));
    BUNDLES.forEach((b) => texts.push(b.name, b.description));
    PUZZLES.forEach((p) => texts.push(p.title, p.goal, p.hint, p.explanation));
    TRACKS.forEach((x) => texts.push(x.title, x.lesson));
    TRAINERS.forEach((x) => texts.push(x.title, x.bio, ...Object.values(x.lines).flat()));
    TIME_CONTROLS.forEach((x) => texts.push(x.label, x.group));
    AI_LEVELS.forEach((x) => texts.push(x.name, x.description));
    DAILY_CHALLENGES.forEach((x) => texts.push(x.title, x.description));
    [...MOVE_SOUNDS, ...PACK_MOVE_SOUNDS].forEach((x) => texts.push(x.name, x.description));
    SCENARIOS.forEach((x) => texts.push(x.group, x.title, x.description));
    EMOTES.forEach((x) => texts.push(x.text));
    Object.values(MOVE_CLASS_INFO).forEach((x) => texts.push(x.name, x.text));
    [KIND_LABEL, THEME_LABEL, END_REASON_PT, PIECE_NAME_PT, COLOR_NAME_PT].forEach((r) => texts.push(...Object.values(r)));
    const missing = texts.filter((s) => /[A-Za-zÀ-ú]{2}/.test(s)).flatMap((s) => LANGS.filter((l) => !hasTranslation(l, s)).map((l) => `${l}: ${s}`));
    expect([...new Set(missing)]).toEqual([]);
  });

  it('as traduções mantêm as mesmas variáveis', async () => {
    const { EN } = await import('./en');
    const { ES } = await import('./es');
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    for (const d of [EN, ES]) for (const [k, v] of Object.entries(d)) expect(vars(v), k).toBe(vars(k));
  });
});
