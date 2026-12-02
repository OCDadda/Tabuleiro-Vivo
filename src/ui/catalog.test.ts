import { describe, expect, it } from 'vitest';
import { BOTS } from '../shared/bots';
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

  it('cada robô da IA tem um avatar de conquista que não é gratuito', () => {
    for (const b of BOTS) {
      const item = trainerAvatarForLevel(b.level);
      expect(item?.id).toBe(`avatar.bot-${b.level}`);
      expect(item?.unlock?.hint).toContain(b.name);
      expect(isFreeItem(item!)).toBe(false);
      expect(FREE_ITEM_IDS).not.toContain(item!.id);
    }
  });

  it('os avatares dos treinadores agora são gratuitos', () => {
    for (const t of TRAINERS) expect(FREE_ITEM_IDS).toContain(t.avatarItemId);
  });

  it('o padrão de cada categoria continua gratuito', () => {
    for (const kind of ['pieces', 'board', 'avatar'] as const) {
      expect(CATALOG.some((i) => i.kind === kind && isFreeItem(i))).toBe(true);
    }
  });
});

describe('pacotes temáticos', () => {
  it('cada pacote tem um item de cada tipo, todos à venda', async () => {
    const { BUNDLES, getItem } = await import('../shared/catalog');
    for (const b of BUNDLES) {
      const kinds = b.items.map((id) => getItem(id)!.kind).sort();
      expect(kinds, b.id).toEqual(['avatar', 'board', 'captureFx', 'forkFx', 'frame', 'mateFx', 'moveFx', 'pieces']);
      for (const id of b.items) expect(getItem(id)!.price, id).toBeGreaterThan(0);
    }
  });

  it('cada pacote tem sons próprios', async () => {
    const { BUNDLES } = await import('../shared/catalog');
    const { PACK_SOUNDS } = await import('../audio/packSounds');
    for (const b of BUNDLES) expect(PACK_SOUNDS[b.id], b.id).toBeTruthy();
  });

  it('o desconto vale só para os itens que faltam', async () => {
    const { BUNDLES, bundleQuote, getItem } = await import('../shared/catalog');
    const b = BUNDLES[0];
    const full = b.items.reduce((s, id) => s + getItem(id)!.price, 0);
    const none = bundleQuote(b, []);
    expect(none.full).toBe(full);
    expect(none.price).toBe(Math.round((full * 0.75) / 5) * 5);
    const some = bundleQuote(b, [b.items[0], b.items[1]]);
    expect(some.missing).toHaveLength(b.items.length - 2);
    expect(some.price).toBeLessThan(none.price);
    expect(bundleQuote(b, b.items).missing).toHaveLength(0);
  });
});
