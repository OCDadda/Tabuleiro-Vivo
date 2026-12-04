/**
 * Palco 3D da landing: renderer, câmera, luzes, névoa, pós-processamento e o
 * laço de render. O laço para sozinho quando o herói sai da tela ou a aba
 * some — a partida e o resto do app nunca disputam GPU com ele.
 */
import {
  AgXToneMapping,
  Color,
  DirectionalLight,
  FogExp2,
  Group,
  HemisphereLight,
  Mesh,
  MeshPhysicalMaterial,
  NoToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  PointLight,
  Raycaster,
  Scene,
  SpotLight,
  SRGBColorSpace,
  Timer,
  Vector2,
  Vector3,
  WebGLRenderer,
  HalfFloatType,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BloomEffect, EffectComposer, EffectPass, NoiseEffect, RenderPass, ToneMappingEffect, ToneMappingMode, VignetteEffect, BlendFunction } from 'postprocessing';
import { ACCENT, createBoard, createDust, squareCenter, type BoardUniforms } from './board';
import { buildPieceGeometries, type PieceKind } from './pieces';
import { paletteFor, squareColors } from './palettes';
import { wave } from './wave';
import { createMarkers } from './markers';
import { pieceReach, type Occupant } from './moves';
import { gsap } from 'gsap';

export type Quality = 'high' | 'low';

export interface StageOptions {
  canvas: HTMLCanvasElement;
  quality: Quality;
  /** Tudo parado: um quadro bonito e nada de laço. */
  still: boolean;
  onProgress?: (p: number, label: string) => void;
  /** Tabuleiro equipado em Personalizar (define as cores). */
  boardId: string;
}

interface PieceInstance {
  mesh: Mesh;
  kind: PieceKind;
  color: 'w' | 'b';
  file: number;
  rank: number;
  baseScale: number;
  baseRot: number;
  /** Altura extra da entrada (cai do alto até 0). */
  drop: number;
  /** Achatamento no impacto (1 = normal). */
  squash: number;
  /** 0–1: o quanto está erguida pelo mouse. */
  lift: number;
}

const BG = new Color('#050506');
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
/** A respiração: amplitude em unidades de casa. */
const AMP = 0.13;

/** Espera o navegador respirar entre etapas pesadas (o progresso aparece na tela). */
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

export class Stage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(30, 1, 0.1, 80);
  readonly uniforms: BoardUniforms = { uTime: { value: 0 }, uAmp: { value: AMP }, uSpread: { value: 0 } };
  readonly pieces: PieceInstance[] = [];
  /** Tabuleiro + peças: girar/mover este grupo leva tudo junto. */
  readonly root = new Group();
  private composer: EffectComposer | null = null;
  private timer = new Timer();
  private raf = 0;
  private running = false;
  private visible = true;
  private disposed = false;
  private wanted = false;
  private boardColors: ((l: Color, d: Color) => void) | null = null;
  private rim: SpotLight | null = null;
  private elapsed = 0;
  private camBase = new Vector3(0, 2.15, 10.6);
  private lookAt = new Vector3(0, 0.15, 0.2);
  private opts: StageOptions;
  private markers: ReturnType<typeof createMarkers> | null = null;
  private impact: PointLight | null = null;
  private raycaster = new Raycaster();
  private pointer = new Vector2();
  private pointerIn = false;
  private pointerDirty = false;
  /** Parallax: alvo e valor suavizado (-1..1). */
  private par = { x: 0, y: 0, tx: 0, ty: 0 };
  /** Entrada da câmera: 1 = longe e alta, 0 = posição final. */
  private intro = { cam: 0 };
  private hovered: PieceInstance | null = null;
  private hiMats = new Map<Mesh['material'], Mesh['material']>();
  private baseMats = new Map<Mesh['material'], Mesh['material']>();
  private introDone = false;
  private introTimer = 0;

  constructor(opts: StageOptions) {
    this.opts = opts;
    const high = opts.quality === 'high';
    this.renderer = new WebGLRenderer({ canvas: opts.canvas, antialias: !high, powerPreference: 'high-performance', alpha: false, stencil: false });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, high ? 2 : 1.5));
    this.renderer.outputColorSpace = SRGBColorSpace;
    // Com pós-processamento, o tone mapping vai no fim da cadeia.
    this.renderer.toneMapping = NoToneMapping;
    this.renderer.shadowMap.enabled = high;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.setClearColor(BG, 1);
    this.scene.background = BG;
    this.scene.fog = new FogExp2(BG, 0.052);
  }

  /** Monta a cena em etapas, avisando o progresso real de cada uma. */
  async build() {
    const report = this.opts.onProgress ?? (() => {});
    const high = this.opts.quality === 'high';

    report(0.45, 'ambiente');
    await frame();
    const pmrem = new PMREMGenerator(this.renderer);
    const env = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(env, 0.035).texture;
    this.scene.environmentIntensity = 0.42;
    env.dispose();
    pmrem.dispose();

    report(0.55, 'tabuleiro');
    await frame();
    const board = createBoard(this.uniforms);
    this.boardColors = board.setColors;
    this.root.rotation.y = -0.32;
    this.root.add(board.group);
    this.scene.add(this.root);
    this.scene.add(createDust(high ? 700 : 260, this.uniforms, this.renderer.getPixelRatio()));
    this.markers = createMarkers(this.uniforms);
    this.root.add(this.markers.mesh);

    report(0.65, 'peças');
    await frame();
    this.buildPieces();

    report(0.72, 'luz');
    this.buildLights(high);
    this.resize();

    if (high) {
      report(0.78, 'pós');
      await frame();
      this.composer = new EffectComposer(this.renderer, { frameBufferType: HalfFloatType, multisampling: 4 });
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      const noise = new NoiseEffect({ premultiply: true, blendFunction: BlendFunction.SCREEN });
      noise.blendMode.opacity.value = 0.045;
      this.composer.addPass(
        new EffectPass(
          this.camera,
          new BloomEffect({ intensity: 0.7, luminanceThreshold: 0.78, luminanceSmoothing: 0.25, mipmapBlur: true, radius: 0.72 }),
          new ToneMappingEffect({ mode: ToneMappingMode.AGX }),
          new VignetteEffect({ offset: 0.28, darkness: 0.78 }),
          noise,
        ),
      );
      this.resize();
    } else {
      // Sem pós: tone mapping direto no renderer.
      this.renderer.toneMapping = AgXToneMapping;
    }

    this.setBoard(this.opts.boardId);
    report(0.86, 'shaders');
    await this.renderer.compileAsync(this.scene, this.camera);
    // Compila também as versões acesas, para o primeiro hover não engasgar.
    const sample = this.pieces.filter((p, i, all) => all.findIndex((q) => q.color === p.color) === i);
    for (const p of sample) p.mesh.material = this.hiMats.get(p.mesh.material)!;
    await this.renderer.compileAsync(this.scene, this.camera);
    for (const p of sample) p.mesh.material = this.baseMats.get(p.mesh.material)!;
    report(1, 'pronto');
    this.renderOnce();
  }

  private buildPieces() {
    const geos = buildPieceGeometries();
    // Brancas: cristal. Pretas: metal escovado escuro.
    const crystal = new MeshPhysicalMaterial({
      color: '#f3f6ff',
      metalness: 0,
      roughness: 0.015,
      transmission: this.opts.quality === 'high' ? 1 : 0,
      thickness: 1.1,
      ior: 1.62,
      dispersion: 3,
      attenuationColor: new Color('#c4d8ff'),
      attenuationDistance: 2.4,
      specularIntensity: 1,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      iridescence: 0.25,
      iridescenceIOR: 1.3,
      envMapIntensity: 2.6,
    });
    crystal.onBeforeCompile = fresnelGlow(new Color('#d6e6ff'), 0.7);
    const metal = new MeshPhysicalMaterial({
      color: '#202027',
      metalness: 1,
      roughness: 0.3,
      anisotropy: 0.85,
      clearcoat: 0.6,
      clearcoatRoughness: 0.18,
      envMapIntensity: 1.25,
    });
    metal.onBeforeCompile = fresnelGlow(ACCENT, 0.22);
    this.renderer.transmissionResolutionScale = 0.5;
    // Versões "acesas" para a peça sob o cursor: contorno no acento e brilho próprio.
    for (const [base, strength] of [[crystal, 1.8], [metal, 1.6]] as const) {
      const hi = base.clone();
      hi.emissive = ACCENT;
      hi.emissiveIntensity = 0.12;
      hi.onBeforeCompile = fresnelGlow(ACCENT, strength);
      this.hiMats.set(base, hi);
      this.baseMats.set(hi, base);
    }

    const rows = START.split('/');
    rows.forEach((row, i) => {
      const rank = 7 - i;
      let file = 0;
      for (const ch of row) {
        if (/\d/.test(ch)) {
          file += Number(ch);
          continue;
        }
        const kind = ch.toLowerCase() as PieceKind;
        const color = ch === ch.toUpperCase() ? 'w' : 'b';
        const mesh = new Mesh(geos[kind], color === 'w' ? crystal : metal);
        const [x, z] = squareCenter(file, rank);
        mesh.position.set(x, 0, z);
        const baseScale = kind === 'p' ? 0.92 : 1.02;
        mesh.scale.setScalar(baseScale);
        // Cavalos olham para o adversário; o resto ganha um giro leve para a luz variar.
        const baseRot = kind === 'n' ? (color === 'w' ? Math.PI / 2 : -Math.PI / 2) : file * 0.7;
        mesh.rotation.y = baseRot;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.root.add(mesh);
        const p: PieceInstance = { mesh, kind, color, file, rank, baseScale, baseRot, drop: 0, squash: 1, lift: 0 };
        mesh.userData.piece = p;
        this.pieces.push(p);
        file++;
      }
    });
  }

  private buildLights(high: boolean) {
    this.scene.add(new HemisphereLight('#9fb3d9', '#050505', 0.25));

    const key = new DirectionalLight('#e8eeff', 2.4);
    key.position.set(-6, 10, 5);
    if (high) {
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      const c = key.shadow.camera;
      c.left = -6;
      c.right = 6;
      c.top = 6;
      c.bottom = -6;
      c.near = 1;
      c.far = 30;
      key.shadow.bias = -0.0004;
      key.shadow.normalBias = 0.02;
      key.shadow.radius = 4;
    }
    this.scene.add(key);

    // Contraluz âmbar atrás do tabuleiro: recorta as silhuetas das peças.
    const rim = new SpotLight(ACCENT, 90, 30, 0.7, 1, 2);
    this.rim = rim;
    rim.position.set(1.5, 4.5, -9);
    rim.target.position.set(0, 0, 0);
    this.scene.add(rim, rim.target);

    // Luz do impacto: pula para a casa onde a peça acabou de cair e se apaga.
    this.impact = new PointLight(ACCENT, 0, 4, 2);
    this.root.add(this.impact);

    // Recorte frio do lado oposto, bem fraco.
    const cool = new SpotLight('#9ec5ff', 35, 26, 0.6, 1, 2);
    cool.position.set(-8, 3, -3);
    cool.target.position.set(0, 0, 0);
    this.scene.add(cool, cool.target);
  }

  /** Enquadra o tabuleiro: em telas estreitas, a câmera recua. */
  resize() {
    const canvas = this.opts.canvas;
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    const aspect = w / h;
    this.camera.aspect = aspect;
    const wide = aspect > 1.25;
    // Telas largas: o tabuleiro fica à direita do título. Retrato: tabuleiro em cima, texto embaixo.
    this.camera.fov = aspect < 0.8 ? 40 : 30;
    this.lookAt.set(wide ? -2.3 : 0, wide ? -0.2 : -3.6, wide ? 0.4 : 0.6);
    const tanH = Math.tan((this.camera.fov * Math.PI) / 360) * aspect;
    const dist = Math.max(14.8, (wide ? 8.4 : 5) / tanH);
    const dir = new Vector3(0, 3.1, 12.6).normalize();
    this.camBase.copy(dir.multiplyScalar(dist)).add(new Vector3(wide ? -1.2 : 0, 0, 0));
    // A névoa acompanha a distância: o tabuleiro nunca some nela.
    (this.scene.fog as FogExp2).density = 0.75 / dist;
    this.updateCamera();
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer?.setSize(w, h, false);
    if (!this.running) this.renderOnce();
  }

  /** Troca as cores do tabuleiro (e o acento da cena) para as do tema equipado. */
  setBoard(boardId: string) {
    const { light, dark, accent } = squareColors(paletteFor(boardId));
    ACCENT.copy(accent);
    this.rim?.color.copy(accent);
    this.boardColors?.(light, dark);
    if (!this.running) this.renderOnce();
  }

  private updateCamera() {
    const c = this.intro.cam;
    this.camera.position.set(
      this.camBase.x + this.par.x * 0.9,
      this.camBase.y - this.par.y * 0.55 + c * 5.5,
      this.camBase.z + c * 6,
    );
    this.camera.lookAt(this.lookAt.x + this.par.x * 0.15, this.lookAt.y - c * 0.8, this.lookAt.z);
  }

  /** Ponteiro em coordenadas normalizadas do canvas (-1..1). */
  setPointer(nx: number, ny: number, parallax = true) {
    this.par.tx = parallax ? nx : 0;
    this.par.ty = parallax ? ny : 0;
    this.pointer.set(nx, -ny);
    this.pointerIn = true;
    this.pointerDirty = true;
  }

  clearPointer() {
    this.par.tx = 0;
    this.par.ty = 0;
    this.pointerIn = false;
    this.pointerDirty = true;
  }

  private occupancy(): (Occupant | null)[] {
    const b: (Occupant | null)[] = Array(64).fill(null);
    for (const p of this.pieces) b[p.rank * 8 + p.file] = { kind: p.kind, color: p.color };
    return b;
  }

  private pick() {
    this.pointerDirty = false;
    let hit: PieceInstance | null = null;
    if (this.pointerIn && this.introDone) {
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const found = this.raycaster.intersectObjects(this.pieces.map((p) => p.mesh), false)[0];
      hit = (found?.object.userData.piece as PieceInstance | undefined) ?? null;
    }
    if (hit === this.hovered) return;
    if (this.hovered) this.hovered.mesh.material = this.baseMats.get(this.hovered.mesh.material) ?? this.hovered.mesh.material;
    this.hovered = hit;
    const targets = new Map<number, number>();
    const delays = new Map<number, number>();
    if (hit) {
      hit.mesh.material = this.hiMats.get(hit.mesh.material) ?? hit.mesh.material;
      const from = hit.rank * 8 + hit.file;
      const { reach, ray } = pieceReach(this.occupancy(), hit.file, hit.rank);
      const delay = (i: number) => Math.hypot((i % 8) - hit!.file, Math.floor(i / 8) - hit!.rank) * 0.045;
      targets.set(from, 0.55);
      for (const i of ray) (targets.set(i, 0.3), delays.set(i, delay(i)));
      for (const i of reach) (targets.set(i, 1), delays.set(i, delay(i)));
    }
    this.markers?.setTrail(targets, delays, this.elapsed);
    this.opts.canvas.style.cursor = hit ? 'pointer' : '';
  }

  private update(t: number, dt = 0) {
    this.uniforms.uTime.value = t;
    if (this.pointerDirty) this.pick();
    // Parallax suave.
    const k = Math.min(1, dt * 3.2);
    this.par.x += (this.par.tx - this.par.x) * k;
    this.par.y += (this.par.ty - this.par.y) * k;
    this.updateCamera();

    const amp = this.uniforms.uAmp.value;
    for (const p of this.pieces) {
      const [x, z] = squareCenter(p.file, p.rank);
      const goal = p === this.hovered ? 1 : 0;
      p.lift += (goal - p.lift) * Math.min(1, dt * (goal ? 9 : 6));
      p.mesh.position.y = wave(x, z, t) * amp + p.drop + easeOutBack(p.lift) * 0.42;
      p.mesh.rotation.y = p.baseRot + p.lift * Math.sin(t * 1.6) * 0.35;
      p.mesh.scale.set(p.baseScale * (2 - p.squash) ** 0.5, p.baseScale * p.squash, p.baseScale * (2 - p.squash) ** 0.5);
    }
    this.markers?.update(t, dt);
    if (this.impact) this.impact.intensity *= Math.exp(-dt * 6);
  }

  /** Entrada: as peças caem do alto e encaixam com mola, uma depois da outra. */
  private playIntro() {
    if (this.introDone || this.opts.still) return (this.introDone = true);
    const order = [...this.pieces].sort((a, b) => {
      const da = Math.hypot(a.file - 3.5, a.rank - 3.5) + (a.color === 'b' ? 0.6 : 0);
      const db = Math.hypot(b.file - 3.5, b.rank - 3.5) + (b.color === 'b' ? 0.6 : 0);
      return da - db;
    });
    for (const p of this.pieces) p.drop = 9;
    this.intro.cam = 1;
    gsap.to(this.intro, { cam: 0, duration: 2.6, ease: 'power3.out' });
    const tl = gsap.timeline({ delay: 0.25, onComplete: () => (this.introDone = true) });
    // Em máquinas lentas o GSAP estica o tempo; o hover não espera mais que isso.
    this.introTimer = window.setTimeout(() => (this.introDone = true), 3200);
    order.forEach((p, i) => {
      const at = i * 0.045;
      tl.to(p, { drop: 0, duration: 0.55, ease: 'power3.in' }, at);
      tl.call(() => this.land(p), undefined, at + 0.55);
      tl.fromTo(p, { squash: 0.72 }, { squash: 1, duration: 0.9, ease: 'elastic.out(1.1, 0.32)', immediateRender: false }, at + 0.55);
    });
  }

  /** Impacto: flash na casa e a luz pontual pula para lá. */
  private land(p: PieceInstance) {
    const i = p.rank * 8 + p.file;
    this.markers?.flash(i, p.kind === 'k' || p.kind === 'q' ? 1.4 : 0.9);
    if (this.impact) {
      const [x, z] = squareCenter(p.file, p.rank);
      this.impact.position.set(x, 0.6, z);
      this.impact.intensity = p.kind === 'p' ? 6 : 14;
    }
  }

  private draw() {
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  renderOnce() {
    if (this.disposed) return;
    this.update(this.uniforms.uTime.value);
    this.draw();
  }

  private loop = (now: number) => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.loop);
    this.timer.update(now);
    // Passo limitado: ao voltar de uma pausa, a animação continua de onde parou.
    const dt = Math.min(this.timer.getDelta(), 1 / 20);
    this.elapsed += dt;
    this.update(this.elapsed, dt);
    this.draw();
  };

  setVisible(v: boolean) {
    this.visible = v;
    this.sync();
  }

  start() {
    this.wanted = true;
    this.playIntro();
    this.sync();
  }

  /** Liga ou desliga o laço conforme visibilidade, aba e preferência de movimento. */
  sync = () => {
    const should = this.wanted && this.visible && !document.hidden && !this.opts.still && !this.disposed;
    if (should && !this.running) {
      this.running = true;
      this.timer.reset();
      this.raf = requestAnimationFrame(this.loop);
    } else if (!should && this.running) {
      this.running = false;
      cancelAnimationFrame(this.raf);
    }
  };

  dispose() {
    this.disposed = true;
    this.running = false;
    clearTimeout(this.introTimer);
    gsap.killTweensOf(this.intro);
    for (const p of this.pieces) gsap.killTweensOf(p);
    for (const m of this.hiMats.values()) (m as { dispose(): void }).dispose();
    cancelAnimationFrame(this.raf);
    this.composer?.dispose();
    this.scene.traverse((o) => {
      const m = o as Mesh;
      m.geometry?.dispose();
      const mat = m.material as { dispose?: () => void } | undefined;
      mat?.dispose?.();
    });
    this.renderer.dispose();
  }
}

/** Borda luminosa (fresnel): o contorno da peça acende de leve contra a luz. */
function fresnelGlow(color: Color, strength: number) {
  return (shader: WebGLProgramParametersWithUniforms) => {
    shader.uniforms.uGlow = { value: color };
    shader.uniforms.uGlowStrength = { value: strength };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uGlow;\nuniform float uGlowStrength;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float tvF = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 3.0);
        totalEmissiveRadiance += uGlow * tvF * uGlowStrength;`,
      );
  };
}

function easeOutBack(x: number) {
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2;
}
