/**
 * Dados com texto (catálogo, problemas, treinadores…) são traduzidos no lugar:
 * guardamos o original em português e reescrevemos os campos ao trocar de idioma.
 * Assim toda tela que mostra `item.name` já aparece no idioma certo.
 */
import { getLang, t } from './index';
import { CATALOG, BUNDLES, KIND_LABEL } from '../shared/catalog';
import { PUZZLES, TRACKS, LESSON_TRACKS, THEME_LABEL } from '../shared/puzzles';
import { TRAINERS } from '../shared/trainers';
import { TIME_CONTROLS } from '../shared/timeControls';
import { AI_LEVELS } from '../chess/ai';
import { DAILY_CHALLENGES } from '../shared/rewards';
import { RATING_CATEGORY_LABEL } from '../shared/rating';
import { END_REASON_PT, PIECE_NAME_PT, COLOR_NAME_PT } from '../chess/core';
import { MOVE_SOUNDS, PACK_MOVE_SOUNDS } from '../audio/moveSounds';
import { PACK_SOUNDS } from '../audio/packSounds';
import { SCENARIOS } from '../ui/showcase/scenarios';
import { STUCK_TEXT } from '../ui/components/Board';
import { SOUND_LABELS } from '../audio/sound';
import { EMOTES } from '../shared/online-protocol';
import { WEAPONS } from '../ui/components/Weapons';
import { MOVE_CLASS_INFO } from '../analysis/classify';

type Obj = Record<string, unknown>;
const originals = new WeakMap<object, Obj>();

function tr(v: unknown): unknown {
  if (typeof v === 'string') return t(v);
  if (Array.isArray(v)) return v.map(tr);
  return v;
}

function loc(obj: object, fields: string[]) {
  const o = obj as Obj;
  let orig = originals.get(obj);
  if (!orig) {
    orig = {};
    for (const f of fields) orig[f] = o[f];
    originals.set(obj, orig);
  }
  for (const f of fields) if (orig[f] !== undefined) o[f] = tr(orig[f]);
}

function locAll(rec: object) {
  loc(rec, Object.keys(rec));
}

let done: string | null = null;

export function localizeData() {
  const lang = getLang();
  if (done === lang) return;
  done = lang;
  for (const i of CATALOG) {
    loc(i, ['name', 'description']);
    const u = (i as { unlock?: object }).unlock;
    if (u) loc(u, ['hint', 'label', 'description']);
  }
  for (const b of BUNDLES) loc(b, ['name', 'description', 'tagline']);
  for (const p of PUZZLES) loc(p, ['title', 'goal', 'hint', 'explanation']);
  for (const tk of TRACKS) loc(tk, ['title', 'lesson', 'description', 'concept']);
  for (const l of LESSON_TRACKS) loc(l, ['title', 'description']);
  for (const tn of TRAINERS) {
    loc(tn, ['title', 'bio']);
    locAll(tn.lines);
  }
  for (const tc of TIME_CONTROLS) loc(tc, ['label', 'group']);
  for (const a of AI_LEVELS) loc(a, ['name', 'description']);
  for (const d of DAILY_CHALLENGES) loc(d, ['title', 'description']);
  for (const s of [...MOVE_SOUNDS, ...PACK_MOVE_SOUNDS]) loc(s, ['name', 'description']);
  for (const k of Object.keys(PACK_SOUNDS)) loc(PACK_SOUNDS[k], ['name']);
  for (const s of SCENARIOS) loc(s, ['group', 'title', 'description']);
  for (const c of Object.values(MOVE_CLASS_INFO)) loc(c, ['name', 'text']);
  for (const e of EMOTES) loc(e, ['text']);
  for (const w of Object.values(WEAPONS)) if (w) loc(w, ['name']);
  [STUCK_TEXT, SOUND_LABELS, KIND_LABEL, THEME_LABEL, RATING_CATEGORY_LABEL, END_REASON_PT, PIECE_NAME_PT, COLOR_NAME_PT].forEach(locAll);
}
