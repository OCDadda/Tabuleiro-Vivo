/**
 * O tabuleiro: 64 casas num único InstancedMesh (uma chamada de desenho),
 * mármore claro e obsidiana polida feitos no shader, e a onda de relevo que
 * faz o tabuleiro "respirar". Por baixo, um bloco de metal escuro com um fio
 * de luz âmbar nas bordas.
 */
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  Points,
  ShaderMaterial,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { WAVE_GLSL } from './wave';

/** Cor de acento da cena: um objeto só, compartilhado pelos shaders (muda com o tema). */
export const ACCENT = new Color('#ffb547');

/** Centro da casa (arquivo 0–7 = a–h, fileira 0–7 = 1–8). Brancas perto da câmera. */
export function squareCenter(file: number, rank: number): [number, number] {
  return [file - 3.5, 3.5 - rank];
}

export interface BoardUniforms {
  uTime: { value: number };
  uAmp: { value: number };
  uSpread: { value: number };
}

export function createBoard(uniforms: BoardUniforms) {
  const group = new Group();

  // ---------- Casas ----------
  const geo = new RoundedBoxGeometry(0.955, 0.42, 0.955, 3, 0.045);
  geo.translate(0, -0.21, 0);
  const mat = new MeshPhysicalMaterial({
    roughness: 0.16,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1,
  });
  mat.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms, { uAccent: { value: ACCENT } });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uAmp;
        uniform float uSpread;
        attribute float aLight;
        varying float vLight;
        varying vec2 vBoardXZ;
        varying float vLift;
        varying float vLocalY;
        ${WAVE_GLSL}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 tvCenter = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float tvH = tvWave(tvCenter.xz, uTime) * uAmp;
        transformed.y += tvH;
        vBoardXZ = (instanceMatrix * vec4(position, 1.0)).xz;
        vLift = tvH;
        vLocalY = position.y;
        vLight = aLight;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uAccent;
        uniform float uAmp;
        varying vec2 vBoardXZ;
        varying float vLift;
        varying float vLocalY;
        varying float vLight;
        float tvHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float tvNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(tvHash(i), tvHash(i + vec2(1, 0)), u.x), mix(tvHash(i + vec2(0, 1)), tvHash(i + vec2(1, 1)), u.x), u.y);
        }
        float tvFbm(vec2 p) {
          float v = 0.0, a = 0.5;
          for (int i = 0; i < 5; i++) { v += a * tvNoise(p); p = p * 2.03 + 11.7; a *= 0.5; }
          return v;
        }
        float tvLight;
        float tvVein;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        tvLight = vLight;
        float tvN = tvFbm(vBoardXZ * 1.15);
        tvVein = 1.0 - smoothstep(0.0, 0.07, abs(sin((vBoardXZ.x * 0.8 + vBoardXZ.y * 1.25) * 2.4 + tvN * 7.0)));
        float tvFine = 1.0 - smoothstep(0.0, 0.05, abs(sin((vBoardXZ.x * 2.1 - vBoardXZ.y * 1.4) * 3.1 + tvN * 11.0)));
        // Mármore: veios cinza-quentes. Obsidiana: fumaça e fios dourados quase invisíveis.
        vec3 marble = diffuseColor.rgb * (0.9 + tvN * 0.16) - vec3(0.2, 0.21, 0.23) * (tvVein * 0.8 + tvFine * 0.25);
        vec3 obsidian = diffuseColor.rgb * (0.7 + tvN * 0.9) + uAccent * 0.05 * tvVein;
        diffuseColor.rgb = mix(obsidian, marble, tvLight);
        // Laterais um pouco mais escuras: a borda da casa aparece no relevo.
        diffuseColor.rgb *= mix(0.55, 1.0, smoothstep(-0.12, -0.02, vLocalY));`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (tvVein * 0.18) - tvLight * 0.04, 0.04, 1.0);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // As casas na crista da onda acendem um brilho âmbar bem leve.
        float tvCrest = smoothstep(0.35, 1.0, vLift / max(uAmp, 0.0001));
        totalEmissiveRadiance += uAccent * tvCrest * (0.05 + tvVein * 0.25) * (1.0 - tvLight);`,
      );
  };

  const isLight = new Float32Array(64);
  geo.setAttribute('aLight', new InstancedBufferAttribute(isLight, 1));
  const squares = new InstancedMesh(geo, mat, 64);
  const m = new Matrix4();
  const light = new Color('#e9e4da');
  const dark = new Color('#0d0d10');
  for (let rank = 0; rank < 8; rank++) {
    for (let file = 0; file < 8; file++) {
      const i = rank * 8 + file;
      const [x, z] = squareCenter(file, rank);
      m.makeTranslation(x, 0, z);
      squares.setMatrixAt(i, m);
      isLight[i] = (file + rank) % 2;
      squares.setColorAt(i, isLight[i] ? light : dark);
    }
  }
  squares.receiveShadow = true;
  squares.frustumCulled = false;
  group.add(squares);

  // ---------- Bloco de base ----------
  const slab = new Mesh(
    new RoundedBoxGeometry(8.7, 0.5, 8.7, 4, 0.08),
    new MeshPhysicalMaterial({ color: '#0a0a0c', metalness: 0.9, roughness: 0.38, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
  );
  slab.position.y = -0.62;
  slab.receiveShadow = true;
  group.add(slab);

  // Fio de luz nas bordas do bloco (HDR: o bloom pega).
  const glow = new MeshBasicMaterial({ color: ACCENT.clone().multiplyScalar(2.2), toneMapped: false });
  const edge = 8.62;
  for (const [w, d, x, z] of [
    [edge, 0.018, 0, edge / 2],
    [edge, 0.018, 0, -edge / 2],
    [0.018, edge, edge / 2, 0],
    [0.018, edge, -edge / 2, 0],
  ] as const) {
    const bar = new Mesh(new BoxGeometry(w, 0.018, d), glow);
    bar.position.set(x, -0.38, z);
    group.add(bar);
  }

  /** Pinta as casas nas cores do tema e acerta o fio de luz da base. */
  function setColors(lightColor: Color, darkColor: Color) {
    for (let i = 0; i < 64; i++) squares.setColorAt(i, isLight[i] ? lightColor : darkColor);
    squares.instanceColor!.needsUpdate = true;
    glow.color.copy(ACCENT).multiplyScalar(2.2);
  }

  return { group, squares, material: mat, setColors };
}

/** Poeira suspensa na névoa: pontos que derivam devagar (tudo no shader). */
export function createDust(count: number, uniforms: { uTime: { value: number } }, pixelRatio: number) {
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 26;
    pos[i * 3 + 1] = Math.random() * 9 - 1.5;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 26;
    seed[i] = Math.random();
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new BufferAttribute(seed, 1));
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: uniforms.uTime, uPR: { value: pixelRatio }, uColor: { value: ACCENT } },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform float uPR;
      varying float vAlpha;
      varying float vWarm;
      void main() {
        vec3 p = position;
        p.y += mod(uTime * (0.08 + aSeed * 0.12) + aSeed * 9.0, 9.0) - 4.5 + 3.0;
        p.x += sin(uTime * 0.2 + aSeed * 40.0) * 0.4;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (1.2 + aSeed * 2.2) * uPR * (8.0 / -mv.z);
        vAlpha = (0.25 + 0.75 * fract(aSeed * 13.0)) * smoothstep(30.0, 6.0, -mv.z);
        vWarm = step(0.7, aSeed);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vAlpha;
      varying float vWarm;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vAlpha;
        gl_FragColor = vec4(mix(vec3(0.75, 0.8, 0.9), uColor * 1.6, vWarm) * a, a);
      }`,
  });
  const pts = new Points(geo, mat);
  pts.frustumCulled = false;
  return pts;
}
