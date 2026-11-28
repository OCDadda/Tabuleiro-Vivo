import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Square } from 'chess.js';
import type { Pose } from './moveFeedback';

/**
 * Pose temporária das peças durante um xeque: quem ataca se ergue com a arma
 * e o rei ameaçado treme. No mate, a pose fica até a próxima mudança.
 */
export function usePose(ms = 1500) {
  const [pose, setPose] = useState<Pose | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const show = useCallback(
    (p: Pose | null) => {
      clearTimeout(timer.current);
      setPose(p);
      if (p && !p.mate) timer.current = setTimeout(() => setPose(null), ms);
    },
    [ms],
  );
  useEffect(() => () => clearTimeout(timer.current), []);

  const classes = useMemo(() => {
    const c: Partial<Record<Square, string>> = {};
    if (!pose) return c;
    for (const a of pose.attackers) c[a] = 'attacker-pose';
    if (!pose.mate) c[pose.king] = 'king-threatened';
    return c;
  }, [pose]);

  return { pose, show, clear: () => show(null), classes };
}

export function mergeClasses(...maps: Partial<Record<Square, string>>[]): Partial<Record<Square, string>> {
  const out: Partial<Record<Square, string>> = {};
  for (const m of maps) for (const [k, v] of Object.entries(m) as [Square, string][]) out[k] = out[k] ? `${out[k]} ${v}` : v;
  return out;
}
