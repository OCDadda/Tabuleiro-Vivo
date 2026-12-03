/** Timbres exclusivos dos pacotes: liberados para quem tem as peças do pacote. */
import { CATALOG, type CatalogItem } from '../shared/catalog';
import { DEFAULT_MOVE_SOUND, getMoveSound, type MoveSound } from './moveSounds';

/** Peças que liberam o timbre (null se o timbre é livre). */
export function moveSoundUnlockItem(m: MoveSound): CatalogItem | null {
  if (!m.bundle) return null;
  return CATALOG.find((i) => i.kind === 'pieces' && i.bundle === m.bundle) ?? null;
}

export function moveSoundUnlocked(m: MoveSound, owned: Iterable<string>): boolean {
  const item = moveSoundUnlockItem(m);
  return !item || new Set(owned).has(item.id);
}

/** Timbre que de fato toca: um exclusivo sem as peças volta ao padrão. */
export function effectiveMoveSound(id: string, owned: Iterable<string>): string {
  return moveSoundUnlocked(getMoveSound(id), owned) ? id : DEFAULT_MOVE_SOUND;
}
