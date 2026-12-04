/**
 * Peças geradas em código: cada uma é um perfil girado no torno (LatheGeometry),
 * com detalhes somados (ameias da torre, coroa da dama, cruz do rei). O cavalo,
 * que não é de revolução, é um perfil de cabeça extrudado sobre a base.
 * Unidade: 1 = lado de uma casa.
 */
import { BoxGeometry, BufferGeometry, ExtrudeGeometry, LatheGeometry, Shape, SphereGeometry, Vector2 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type PieceKind = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

const SEG = 56;

const BASE: [number, number][] = [
  [0, 0],
  [0.36, 0],
  [0.375, 0.025],
  [0.365, 0.065],
  [0.325, 0.085],
  [0.3, 0.115],
  [0.33, 0.135],
  [0.33, 0.165],
  [0.27, 0.19],
];

function lathe(profile: [number, number][], segments = SEG): BufferGeometry {
  return new LatheGeometry(
    profile.map(([r, y]) => new Vector2(Math.max(0, r), y)),
    segments,
  );
}

/** Arco de esfera como continuação de um perfil (cabeça do peão, topo do bispo). */
function arc(cy: number, r: number, from: number, to = 90, steps = 10): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    out.push([Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return out;
}

function at<T extends BufferGeometry>(g: T, x: number, y: number, z: number, ry = 0): T {
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}

function merge(parts: BufferGeometry[]): BufferGeometry {
  const flat = parts.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const name of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(name)) n.deleteAttribute(name);
    return n;
  });
  const out = mergeGeometries(flat, false)!;
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

function pawn() {
  return lathe([...BASE, [0.21, 0.24], [0.155, 0.36], [0.125, 0.47], [0.205, 0.51], [0.205, 0.545], [0.115, 0.57], ...arc(0.7, 0.155, -62)]);
}

function rook() {
  const body = lathe([...BASE, [0.265, 0.22], [0.235, 0.6], [0.295, 0.64], [0.305, 0.78], [0.215, 0.78], [0.215, 0.73], [0, 0.73]]);
  const merlons = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2;
    return at(new BoxGeometry(0.13, 0.1, 0.085), Math.sin(a) * 0.26, 0.83, Math.cos(a) * 0.26, a);
  });
  return merge([body, ...merlons]);
}

function bishop() {
  const body = lathe([
    ...BASE,
    [0.225, 0.22],
    [0.145, 0.55],
    [0.115, 0.66],
    [0.205, 0.69],
    [0.205, 0.725],
    [0.12, 0.745],
    [0.155, 0.8],
    [0.175, 0.88],
    [0.155, 0.97],
    [0.105, 1.045],
    [0.045, 1.095],
    [0, 1.105],
  ]);
  const tip = at(new SphereGeometry(0.048, 16, 12), 0, 1.15, 0);
  return merge([body, tip]);
}

function queen() {
  const body = lathe([
    ...BASE,
    [0.245, 0.22],
    [0.155, 0.62],
    [0.125, 0.8],
    [0.225, 0.84],
    [0.225, 0.875],
    [0.135, 0.9],
    [0.185, 1.02],
    [0.245, 1.12],
    [0.205, 1.135],
    [0.12, 1.085],
    [0, 1.07],
  ]);
  const beads = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * Math.PI * 2;
    return at(new SphereGeometry(0.042, 12, 10), Math.sin(a) * 0.225, 1.155, Math.cos(a) * 0.225);
  });
  const top = at(new SphereGeometry(0.065, 16, 12), 0, 1.16, 0);
  return merge([body, ...beads, top]);
}

function king() {
  const body = lathe([
    ...BASE,
    [0.255, 0.22],
    [0.165, 0.66],
    [0.135, 0.86],
    [0.235, 0.9],
    [0.235, 0.935],
    [0.145, 0.96],
    [0.205, 1.12],
    [0.175, 1.18],
    [0, 1.19],
  ]);
  const v = at(new BoxGeometry(0.065, 0.26, 0.065), 0, 1.31, 0);
  const h = at(new BoxGeometry(0.2, 0.065, 0.065), 0, 1.34, 0);
  return merge([body, v, h]);
}

function knight() {
  const base = lathe([...BASE, [0.27, 0.27], [0, 0.27]]);
  // Perfil da cabeça, olhando para +x.
  const pts: [number, number][] = [
    [-0.22, 0.24],
    [0.2, 0.24],
    [0.17, 0.44],
    [0.13, 0.54],
    [0.25, 0.62],
    [0.33, 0.71],
    [0.34, 0.79],
    [0.25, 0.87],
    [0.11, 0.97],
    [0.05, 1.08],
    [-0.02, 0.99],
    [-0.14, 0.95],
    [-0.23, 0.8],
    [-0.27, 0.6],
    [-0.25, 0.4],
  ];
  const shape = new Shape(pts.map(([x, y]) => new Vector2(x, y)));
  const head = new ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.035, bevelSegments: 4, curveSegments: 8 });
  head.translate(0, 0, -0.09);
  return merge([base, head]);
}

const BUILDERS: Record<PieceKind, () => BufferGeometry> = { p: pawn, n: knight, b: bishop, r: rook, q: queen, k: king };

/** Uma geometria por tipo de peça, compartilhada por todas as peças daquele tipo. */
export function buildPieceGeometries(): Record<PieceKind, BufferGeometry> {
  return Object.fromEntries((Object.keys(BUILDERS) as PieceKind[]).map((k) => [k, BUILDERS[k]()])) as Record<PieceKind, BufferGeometry>;
}
