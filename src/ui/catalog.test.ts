import { describe, expect, it } from 'vitest';
import { CATALOG, FREE_ITEM_IDS, isFreeItem, trainerAvatarForLevel } from '../shared/catalog';
import { TRAINERS } from '../shared/trainers';
import { PIECE_SET_IDS } from './pieces/Piece';
import { ORIGAMI, PIXEL_MAPS } from './pieces/extraSets';
import { PORTRAITS } from './portraits/Portrait';
import { MATE_STYLES } from './components/MateFx';
import { MOVE_FX_MS } from './components/MoveFx';
import { SPECIAL_CAPTURES } from './components/CaptureFx';
import { FORK_FX_MS } from './components/ForkFx';

describe('catálogo cosmético', () => {
  it('todo conjunto de peças do catálogo tem desenho', () => {
    for (const item of CATALOG.filter((i) => i.kind === 'pieces')) expect(PIECE_SET_IDS, item.id).toContain(item.id);
  });

  it('avatares de pessoas e treinadores têm retrato', () => {
    for (const item of CATALOG.filter((i) => i.kind === 'avatar' && /avatar\.(p|t)-/.test(i.id))) {
      expect(PORTRAITS[item.id], item.id).toBeTruthy();
    }
  });

  it('todo efeito do catálogo tem implementação', () => {
    for (const item of CATALOG) {
      if (item.kind === 'mateFx') expect(MATE_STYLES[item.id], item.id).toBeTruthy();
      if (item.kind === 'forkFx' && item.id !== 'fork.linhas') expect(FORK_FX_MS[item.id], item.id).toBeTruthy();
      if (item.kind === 'moveFx' && !['move.deslize', 'move.rastro'].includes(item.id)) expect(MOVE_FX_MS[item.id], item.id).toBeTruthy();
      if (item.kind === 'captureFx' && !['capture.poeira', 'capture.faisca', 'capture.petalas'].includes(item.id))
        expect(SPECIAL_CAPTURES[item.id], item.id).toBeTruthy();
    }
  });

  it('ids do catálogo são únicos', () => {
    const ids = CATALOG.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('mapas de pixel têm 12×14 e só usam símbolos conhecidos', () => {
    for (const [piece, rows] of Object.entries(PIXEL_MAPS)) {
      expect(rows.length, piece).toBe(14);
      for (const r of rows) expect(r, piece).toMatch(/^[.#x]{12}$/);
    }
  });

  it('origami tem facetas para as 6 peças', () => {
    expect(Object.keys(ORIGAMI).sort()).toEqual(['b', 'k', 'n', 'p', 'q', 'r']);
  });

  it('cada treinador tem um avatar de conquista que não é gratuito', () => {
    for (const t of TRAINERS) {
      const item = trainerAvatarForLevel(t.level);
      expect(item?.id).toBe(t.avatarItemId);
      expect(isFreeItem(item!)).toBe(false);
      expect(FREE_ITEM_IDS).not.toContain(t.avatarItemId);
    }
  });

  it('o padrão de cada categoria continua gratuito', () => {
    for (const kind of ['pieces', 'board', 'avatar'] as const) {
      expect(CATALOG.some((i) => i.kind === kind && isFreeItem(i))).toBe(true);
    }
  });
});
