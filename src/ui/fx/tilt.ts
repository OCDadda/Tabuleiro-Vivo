/**
 * Inclinação 3D dos cards: o card gira de leve na direção do ponteiro e ganha
 * um reflexo de luz que segue o mouse. Um único ouvinte no documento cuida de
 * todos os cards (sem mexer em cada componente). Só com mouse/caneta e quando
 * o movimento reduzido não está ativo.
 */
const SELECTOR = '.hm-card, .hm-trainer, .daily-card, .item-card, .bundle-card';
const MAX_DEG = 7;

let current: HTMLElement | null = null;

function reduced(): boolean {
  return document.documentElement.dataset.motion === 'reduced';
}

function reset(el: HTMLElement) {
  el.classList.remove('tilt-on');
  el.style.removeProperty('--rx');
  el.style.removeProperty('--ry');
  el.style.removeProperty('--gx');
  el.style.removeProperty('--gy');
}

function onMove(e: PointerEvent) {
  if (e.pointerType === 'touch') return;
  const el = (e.target as Element | null)?.closest?.(SELECTOR) as HTMLElement | null;
  if (el !== current) {
    if (current) reset(current);
    current = el;
  }
  if (!el || reduced()) return;
  const r = el.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width;
  const y = (e.clientY - r.top) / r.height;
  el.classList.add('tilt-on');
  el.style.setProperty('--rx', `${((0.5 - y) * MAX_DEG).toFixed(2)}deg`);
  el.style.setProperty('--ry', `${((x - 0.5) * MAX_DEG).toFixed(2)}deg`);
  el.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
  el.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
}

export function initTilt() {
  if (typeof document === 'undefined') return;
  document.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerleave', () => current && (reset(current), (current = null)));
}
