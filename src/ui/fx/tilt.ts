/**
 * Inclinação 3D dos cards: o card gira de leve na direção do ponteiro e ganha
 * um reflexo de luz que segue o mouse. Um único ouvinte no documento cuida de
 * todos os cards (sem mexer em cada componente). Só com mouse/caneta e quando
 * o movimento reduzido não está ativo.
 *
 * Desempenho: a posição do card é medida uma vez, quando o ponteiro entra; a
 * escrita acontece no máximo uma vez por quadro e é suavizada pelo tempo do
 * quadro (fica igual em 60 e 120 Hz). Só `transform` muda — nada de layout.
 */
const SELECTOR = '.hm-card, .hm-trainer, .daily-card, .item-card, .bundle-card';
const MAX_DEG = 7;

interface Active {
  el: HTMLElement;
  rect: DOMRect;
  /** Alvo e valor atual em 0..1 (posição do ponteiro dentro do card). */
  tx: number;
  ty: number;
  x: number;
  y: number;
  /** 0..1: entra e sai suave. */
  on: number;
  leaving: boolean;
}

const active = new Map<HTMLElement, Active>();
let raf = 0;
let last = 0;

function reduced(): boolean {
  return document.documentElement.dataset.motion === 'reduced';
}

function write(a: Active) {
  const rx = (0.5 - a.y) * MAX_DEG * a.on;
  const ry = (a.x - 0.5) * MAX_DEG * a.on;
  a.el.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translate3d(0, ${(-4 * a.on).toFixed(2)}px, 0) scale(${(1 + 0.015 * a.on).toFixed(4)})`;
  a.el.style.setProperty('--gx', `${(a.x * 100).toFixed(1)}%`);
  a.el.style.setProperty('--gy', `${(a.y * 100).toFixed(1)}%`);
}

function tick(now: number) {
  raf = 0;
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
  last = now;
  const k = 1 - Math.exp(-dt * 14);
  const kOn = 1 - Math.exp(-dt * 10);
  for (const a of active.values()) {
    a.x += (a.tx - a.x) * k;
    a.y += (a.ty - a.y) * k;
    a.on += ((a.leaving ? 0 : 1) - a.on) * kOn;
    if (a.leaving && a.on < 0.01) {
      a.el.classList.remove('tilt-on');
      a.el.style.removeProperty('transform');
      active.delete(a.el);
      continue;
    }
    write(a);
  }
  if (active.size) raf = requestAnimationFrame(tick);
  else last = 0;
}

function kick() {
  if (!raf) raf = requestAnimationFrame(tick);
}

function onMove(e: PointerEvent) {
  if (e.pointerType === 'touch' || reduced()) return;
  const el = (e.target as Element | null)?.closest?.(SELECTOR) as HTMLElement | null;
  for (const a of active.values()) if (a.el !== el) a.leaving = true;
  if (el) {
    let a = active.get(el);
    if (!a) {
      a = { el, rect: el.getBoundingClientRect(), tx: 0.5, ty: 0.5, x: 0.5, y: 0.5, on: 0, leaving: false };
      active.set(el, a);
      el.classList.add('tilt-on');
    }
    a.leaving = false;
    a.tx = Math.max(0, Math.min(1, (e.clientX - a.rect.left) / a.rect.width));
    a.ty = Math.max(0, Math.min(1, (e.clientY - a.rect.top) / a.rect.height));
  }
  kick();
}

/** A página rolou: as posições medidas ficaram velhas. */
function onScroll() {
  for (const a of active.values()) a.rect = a.el.getBoundingClientRect();
}

export function initTilt() {
  if (typeof document === 'undefined') return;
  document.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('scroll', onScroll, { passive: true, capture: true });
  document.addEventListener('pointerleave', () => {
    for (const a of active.values()) a.leaving = true;
    kick();
  });
}
