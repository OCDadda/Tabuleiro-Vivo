/**
 * Marcadores de casa: um quadro de luz por casa, todos num InstancedMesh.
 * Canal R = rastro de lances (intensidade), canal G = flash de impacto.
 * Acompanham a respiração do tabuleiro com a mesma onda do shader das casas.
 */
import { AdditiveBlending, Color, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial } from 'three';
import { ACCENT, squareCenter, type BoardUniforms } from './board';
import { WAVE_GLSL } from './wave';

export function createMarkers(uniforms: BoardUniforms) {
  const geo = new PlaneGeometry(0.94, 0.94);
  geo.rotateX(-Math.PI / 2);
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
    uniforms: { uTime: uniforms.uTime, uAmp: uniforms.uAmp, uAccent: { value: ACCENT } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uAmp;
      varying vec2 vUv;
      varying vec3 vI;
      ${WAVE_GLSL}
      void main() {
        vUv = uv;
        vI = instanceColor;
        vec3 c = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec4 p = instanceMatrix * vec4(position, 1.0);
        p.y += tvWave(c.xz, uTime) * uAmp + 0.006;
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uAccent;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vI;
      void main() {
        float d = max(abs(vUv.x - 0.5), abs(vUv.y - 0.5));
        float frame = smoothstep(0.36, 0.45, d) * (1.0 - smoothstep(0.47, 0.5, d));
        float fill = 1.0 - smoothstep(0.0, 0.5, d);
        float trail = vI.r;
        float flash = vI.g;
        // Casas alcançáveis (trail perto de 1) pulsam; o padrão bloqueado fica estável e fraco.
        float pulse = 0.85 + 0.15 * sin(uTime * 6.0 - d * 10.0);
        float strong = smoothstep(0.5, 1.0, trail);
        vec3 col = uAccent * trail * (frame * (3.2 + strong * 2.0) + fill * (0.5 + strong * 0.9)) * mix(1.0, pulse, strong)
          + mix(uAccent, vec3(1.0), 0.6) * flash * (fill * 1.6 + frame);
        float a = max(max(col.r, col.g), col.b);
        if (a < 0.002) discard;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new InstancedMesh(geo, mat, 64);
  const m = new Matrix4();
  const zero = new Color(0, 0, 0);
  for (let rank = 0; rank < 8; rank++) {
    for (let file = 0; file < 8; file++) {
      const [x, z] = squareCenter(file, rank);
      m.makeTranslation(x, 0, z);
      mesh.setMatrixAt(rank * 8 + file, m);
      mesh.setColorAt(rank * 8 + file, zero);
    }
  }
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;

  const trail = new Float32Array(64);
  const trailTarget = new Float32Array(64);
  const trailDelay = new Float32Array(64);
  const flash = new Float32Array(64);
  const c = new Color();

  return {
    mesh,
    /** Define o rastro: cada casa acende depois de `delay` segundos (efeito de onda). */
    setTrail(targets: Map<number, number>, delays: Map<number, number>, now: number) {
      for (let i = 0; i < 64; i++) {
        trailTarget[i] = targets.get(i) ?? 0;
        trailDelay[i] = now + (delays.get(i) ?? 0);
      }
    },
    flash(i: number, amount = 1) {
      flash[i] = Math.max(flash[i], amount);
    },
    update(now: number, dt: number) {
      let dirty = false;
      for (let i = 0; i < 64; i++) {
        const goal = now >= trailDelay[i] ? trailTarget[i] : trail[i] > trailTarget[i] ? trailTarget[i] : trail[i];
        const next = trail[i] + (goal - trail[i]) * Math.min(1, dt * (goal > trail[i] ? 14 : 7));
        const f = flash[i] * Math.exp(-dt * 4.5);
        if (Math.abs(next - trail[i]) > 1e-4 || flash[i] > 1e-3) dirty = true;
        trail[i] = next;
        flash[i] = f < 1e-3 ? 0 : f;
        mesh.setColorAt(i, c.setRGB(trail[i], flash[i], 0));
      }
      if (dirty) mesh.instanceColor!.needsUpdate = true;
    },
  };
}
