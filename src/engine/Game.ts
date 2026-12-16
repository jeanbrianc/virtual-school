/**
 * Game — the 3D engine facade used by React. Owns the renderer, scene,
 * world, player, camera, input and cinematic director. The UI talks to it
 * through a small imperative API and receives callbacks; the engine never
 * touches persistence or learning logic directly.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { stationPitch, type AudioEngine } from '../audio/AudioEngine';
import { CAMERA, INTERACTION, RENDER_QUALITY } from '../config/gameConfig';
import type { TeacherId } from '../domain/teachers/teachers';
import { DEFAULT_CIRCUIT, type DanceMoveId } from '../domain/play/circuit';
import type { AvatarConfig, GraphicsQuality } from '../domain/types';
import type { WorldState } from '../domain/world/worldState';
import { AvatarModel } from './characters/avatarModel';
import type { MoveCue } from './characters/moves';
import { createPet, type PetId, type PetModel } from './characters/pets';
import { NavGrid } from './core/navGrid';
import { Tweens } from './core/tween';
import { Particles } from './fx/particles';
import { LAYOUT } from './palette';
import { canvasTexture } from './render/textures';
import { CameraRig } from './systems/cameraRig';
import { BookArrivalCutaway, bookArrivalPlan } from './systems/bookArrival';
import { InputManager } from './systems/input';
import { InteractionSystem } from './systems/interaction';
import { PlayerController } from './systems/player';
import { SchoolWorld } from './world/SchoolWorld';
import type { ShelfBook } from './world/bookshelf';
import { seatedCamera } from './world/seats';
import type { InteractableDef } from './world/types';

export interface FocusInfo {
  id: string;
  label: string;
  icon: string;
  kind: InteractableDef['kind'];
}

export interface GameCallbacks {
  onFocus(info: FocusInfo | null): void;
  onInteract(id: string): void;
  onBack?(): void;
  onSeated?(label: string | null): void;
  /** She landed on number n of the rug's dance circuit (her move has just started). */
  onStation?(n: number): void;
}

export interface GameOptions {
  container: HTMLElement;
  avatar: AvatarConfig;
  quality: GraphicsQuality;
  audio: AudioEngine;
  callbacks: GameCallbacks;
  today: Date;
  /** The learner's first name (personalizes signs and the shelf plaque). */
  childName: string;
}

/** Where the camera goes to show off each reward. */
const REWARD_SHOTS: Record<string, { pos: [number, number, number]; look: [number, number, number] }> = {
  shelf: { pos: [-9.6, 3.0, -4.4], look: [-10.4, 1.4, -9.4] },
  nook: { pos: [-9.5, 3.2, 2.2], look: [-14.5, 1.3, 2] },
  library: { pos: [-7.5, 3.6, -1.5], look: [-10, 2.6, -7] },
  greenhouse: { pos: [9.5, 4.5, -1.5], look: [16.5, 1, -4] },
  museum: { pos: [-7.5, 3.6, 2.5], look: [-10.5, 1.2, 6.5] },
  science: { pos: [7.5, 3.4, -3.5], look: [9, 1.2, -8.2] },
  pippa: { pos: [-6.2, 2.7, 17.4], look: [-8.5, 1.2, 14] },
  aquarium: { pos: [10.8, 2.3, -6.0], look: [13.4, 1.1, -7.9] },
  classroom: { pos: [0, 4.2, 9.5], look: [0, 1.8, 3.5] },
  mobile: { pos: [0, 2.2, 2.0], look: [0, 3.2, -4.4] },
  rocket: { pos: [9.5, 3.0, 5.5], look: [12.3, 1.2, 8.3] },
  art: { pos: [11.0, 3.2, 5.2], look: [15.5, 1.3, 5.7] },
};

export function shotForReward(id: string): keyof typeof REWARD_SHOTS | null {
  if (id.startsWith('shelf.') || id.startsWith('trophy.books')) return 'shelf';
  if (id === 'room.reading-nook') return 'nook';
  if (id === 'room.grand-library' || id === 'decor.reading-lamp' || id === 'effect.story-stars') return 'library';
  if (id === 'room.greenhouse') return 'greenhouse';
  if (id.startsWith('exhibit.')) return 'museum';
  if (id === 'decor.telescope') return 'science';
  if (id === 'effect.planets' || id === 'decor.art-line') return id === 'effect.planets' ? 'mobile' : 'classroom';
  if (id === 'decor.rocket' || id === 'effect.rocket-launchpad' || id === 'trophy.number-star') return 'rocket';
  if (id === 'room.art-studio') return 'art';
  return null;
}

/**
 * Quality can be overridden with `?quality=low|balanced|high`. Software
 * renderers (no GPU) automatically drop to `low` so the school stays usable.
 */
export function resolveQuality(requested: GraphicsQuality): GraphicsQuality {
  const param = new URLSearchParams(window.location.search).get('quality');
  if (param === 'low' || param === 'balanced' || param === 'high') return param;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    const name = info && gl ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    if (/swiftshader|llvmpipe|software/i.test(name)) return 'low';
  } catch {
    // Ignore — fall back to the requested quality.
  }
  return requested;
}

export class Game {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private scene = new THREE.Scene();
  private lastTime = performance.now();
  private tweens = new Tweens();
  readonly particles = new Particles();
  readonly world: SchoolWorld;
  private rig: CameraRig;
  private input = new InputManager();
  private interaction: InteractionSystem;
  private player: PlayerController;
  private pendingSeat: string | null = null;
  private seatCamera: { yaw: number; pitch: number; distance: number } | null = null;
  private avatar: AvatarModel;
  private pets = new Map<PetId, PetModel>();
  private activePets: PetId[] = [];
  private sun: THREE.DirectionalLight;
  private resizeObserver: ResizeObserver;
  private disposed = false;
  private renderSuspensions = new Set<symbol>();
  private lastFocusId: string | null = null;
  private pointerDown: { x: number; y: number; moved: number; id: number; button: number; seat: InteractableDef | null; seatAllowed: boolean } | null = null;
  private quality: GraphicsQuality;
  private maxFps = Number(new URLSearchParams(window.location.search).get('maxfps') ?? 0) || 0;
  private cinematicDepth = 0;
  private bookArrival: { book: ShelfBook; controller: AbortController; plan: ReturnType<typeof bookArrivalPlan>; phase: 'pan' | 'flight' | 'landed' } | null =
    null;
  private bookArrivalCutaway: BookArrivalCutaway | null = null;
  // ── Dance circuit on the rug ──
  private circuitMoves: DanceMoveId[] = [...DEFAULT_CIRCUIT];
  /** The rug number she's standing on (null when off the numbers). */
  private matTile: number | null = null;
  /** Where a tap-to-walk is heading (so passing over a number on the way doesn't count). */
  private walkGoal: { x: number; z: number } | null = null;
  private moveDone: Promise<void> | null = null;
  /** A tap made mid-move, done when the move ends. */
  private afterMove: (() => void) | null = null;
  private readonly motionPreference = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-reduced-motion: reduce)') : undefined;
  private reducedMotion = this.motionPreference?.matches ?? false;
  private frameCount = 0;
  fps = 0;
  private fpsTime = 0;

  static async create(opts: GameOptions): Promise<Game> {
    // Signs and book spines are painted with the UI fonts — load them first.
    if (typeof document !== 'undefined' && document.fonts) {
      await Promise.all([
        document.fonts.load('600 48px "Fredoka"'),
        document.fonts.load('700 48px "Fraunces"'),
        document.fonts.load('500 48px "Fraunces"'),
      ]).catch(() => undefined);
    }
    return new Game(opts);
  }

  private constructor(private readonly opts: GameOptions) {
    this.quality = resolveQuality(opts.quality);
    const q = RENDER_QUALITY[this.quality];
    this.renderer = new THREE.WebGLRenderer({ antialias: q.msaa === 0, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.maxPixelRatio));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.82;
    this.renderer.shadowMap.enabled = q.shadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    const canvas = this.renderer.domElement;
    canvas.className = 'game-canvas';
    canvas.setAttribute('aria-label', `${opts.childName}’s 3D school. Use arrow keys to walk, or tap where to go.`);
    canvas.tabIndex = 0;
    opts.container.appendChild(canvas);

    // Scene: warm afternoon, gentle haze.
    this.scene.background = new THREE.Color('#cfe6ee');
    this.scene.fog = new THREE.Fog('#dbeaea', 38, 90);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.3;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight('#fff1dc', '#a47a52', 0.62);
    this.scene.add(hemi);
    // Late-morning sun from the north-west, high enough to light the whole
    // dollhouse and cast soft furniture shadows.
    this.sun = new THREE.DirectionalLight('#ffe9c7', 1.45);
    this.sun.position.set(-9, 22, -12);
    this.sun.target.position.set(2, 0, 1);
    this.sun.castShadow = q.shadows;
    this.sun.shadow.mapSize.set(q.shadowMapSize, q.shadowMapSize);
    const sc = this.sun.shadow.camera;
    sc.left = -26;
    sc.right = 26;
    sc.top = 20;
    sc.bottom = -20;
    sc.near = 1;
    sc.far = 60;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.sun.target);
    // Soft fill from the south so faces aren't lost in shadow.
    const fill = new THREE.DirectionalLight('#ffe6c9', 0.55);
    fill.position.set(-4, 9, 14);
    this.scene.add(fill);

    this.world = new SchoolWorld(this.tweens, this.particles, opts.today, opts.childName);
    this.scene.add(this.world.root, this.particles.root);
    this.addSunbeams();

    this.avatar = new AvatarModel(opts.avatar);
    this.avatar.onMoveCue = (cue) => this.moveCue(cue);
    this.scene.add(this.avatar.root);
    const hall = LAYOUT.hall;
    const nav = new NavGrid(
      this.world.structure.collisions,
      { minX: LAYOUT.nook.minX, maxX: LAYOUT.greenhouse.maxX, minZ: hall.minZ, maxZ: hall.maxZ + 0.5 },
      0.32,
    );
    this.player = new PlayerController(this.avatar, this.world.structure.collisions, nav, opts.audio);
    this.player.teleport(LAYOUT.spawn.x, LAYOUT.spawn.z, Math.PI);

    this.interaction = new InteractionSystem(this.world.interactables);
    this.scene.add(this.interaction.root);

    const rect = opts.container.getBoundingClientRect();
    this.rig = new CameraRig(Math.max(1, rect.width) / Math.max(1, rect.height), this.tweens);
    this.player.onSeatChange = (seat) => {
      if (seat) {
        this.seatCamera ??= { yaw: this.rig.yaw, pitch: this.rig.pitch, distance: this.rig.distance };
        Object.assign(this.rig, seatedCamera(seat));
        this.rig.spotlight = true;
        const def = this.world.interactables.find((d) => d.seat === seat);
        for (const item of this.world.interactables) if (item.seat) this.interaction.hideMarker(item.id, item.seat === seat);
        this.opts.callbacks.onSeated?.(seat.reading ? 'Reading on the garden couch' : (def?.label.replace(/^Sit /, 'Sitting ') ?? 'Sitting'));
      } else {
        if (this.seatCamera) Object.assign(this.rig, this.seatCamera);
        this.seatCamera = null;
        for (const item of this.world.interactables) if (item.seat) this.interaction.hideMarker(item.id, false);
        this.rig.spotlight = false;
        this.opts.callbacks.onSeated?.(null);
      }
    };
    this.setupComposer();
    this.resize();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(opts.container);

    this.input.attach();
    this.attachPointer(canvas);
    this.renderer.setAnimationLoop(() => this.frame());
  }

  private setupComposer() {
    const q = RENDER_QUALITY[this.quality];
    if (!q.bloom) {
      this.composer = null;
      return;
    }
    const size = this.renderer.getSize(new THREE.Vector2());
    const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: q.msaa });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.rig.camera));
    // Reserve bloom for emissive discovery cues; pale rugs and walls should
    // retain their fabric/color detail instead of contributing a broad halo.
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.12, 0.4, 1.15));
    this.composer.addPass(new OutputPass());
  }

  private addSunbeams() {
    const tex = canvasTexture(64, 256, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(255,236,190,0.55)');
      g.addColorStop(1, 'rgba(255,236,190,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    const beamMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      opacity: 0.16,
      toneMapped: false,
    });
    for (const [x, w] of [
      [-3.6, 2.1],
      [3.6, 2.1],
      [9.5, 4.4],
    ] as const) {
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(w, 4.4), beamMat);
      beam.position.set(x, 2.1, -8.4);
      beam.rotation.x = -0.72;
      beam.renderOrder = 3;
      this.scene.add(beam);
    }
  }

  private attachPointer(canvas: HTMLCanvasElement) {
    canvas.addEventListener('pointerdown', (e) => {
      if (this.pointerDown?.seat && this.pointerDown.id !== e.pointerId) return;
      this.opts.audio.unlock();
      canvas.focus({ preventScroll: true });
      const seatAllowed = this.input.enabled && this.cinematicDepth === 0 && !this.disposed;
      const target = seatAllowed ? this.interaction.pick(this.ndc(e), this.rig.camera) : null;
      this.pointerDown = {
        x: e.clientX,
        y: e.clientY,
        moved: 0,
        id: e.pointerId,
        button: e.button,
        seat: target && this.interaction.canCommitSeatPress(target) ? target : null,
        seatAllowed,
      };
    });
    canvas.addEventListener('pointermove', (e) => {
      if (this.pointerDown && e.pointerId === this.pointerDown.id) {
        const dx = e.clientX - this.pointerDown.x;
        const dy = e.clientY - this.pointerDown.y;
        this.pointerDown.moved += Math.abs(dx) + Math.abs(dy);
        if (this.pointerDown.moved > INTERACTION.clickDragThreshold) this.pointerDown.seat = null;
        if (this.pointerDown.moved > INTERACTION.clickDragThreshold && !this.rig.inCinematic) {
          this.rig.orbit(-dx * CAMERA.dragSensitivity, dy * CAMERA.dragSensitivity * 0.6);
        }
        this.pointerDown.x = e.clientX;
        this.pointerDown.y = e.clientY;
        return;
      }
      if (e.pointerType === 'mouse') {
        const hit = this.input.enabled ? this.interaction.pick(this.ndc(e), this.rig.camera) : null;
        this.interaction.hovered = hit;
        canvas.style.cursor = hit ? 'pointer' : 'default';
      }
    });
    const up = (e: PointerEvent) => {
      const down = this.pointerDown;
      if (down?.seat && down.id !== e.pointerId) return;
      this.pointerDown = null;
      if (!down || down.moved > INTERACTION.clickDragThreshold || !this.input.enabled || this.cinematicDepth > 0) return;
      // Keep the furniture the finger actually pressed, even if the camera settles
      // during a slow touch. A replaced, disabled or cancelled target cannot commit.
      if (down.seat && (this.disposed || !this.interaction.canCommitSeatPress(down.seat))) return;
      const ndc = this.ndc(e);
      if (!down.seatAllowed && this.interaction.pick(ndc, this.rig.camera)?.seat) return;
      this.input.lastDevice = 'pointer';
      this.handleTap(ndc, down.seat);
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', (e) => {
      if (!this.pointerDown?.seat || this.pointerDown.id === e.pointerId) this.pointerDown = null;
    });
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (e.deltaY && this.pointerDown?.seat) this.pointerDown = null;
        if (!this.rig.inCinematic) this.rig.zoom(e.deltaY * CAMERA.wheelSensitivity);
      },
      { passive: false },
    );
  }

  private ndc(e: PointerEvent): THREE.Vector2 {
    const r = this.renderer.domElement.getBoundingClientRect();
    return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }

  private handleTap(ndc: THREE.Vector2, pressedSeat: InteractableDef | null = null) {
    this.standUp();
    const hit = pressedSeat ?? this.interaction.pick(ndc, this.rig.camera);
    const p = hit ? null : this.interaction.pickFloor(ndc, this.rig.camera);
    if (this.avatar.performing) {
      // Mid-move: remember the tap and go when she's done.
      this.afterMove = hit ? () => this.goInteract(hit) : p ? () => this.walkToPoint(p) : null;
      return;
    }
    if (hit) this.goInteract(hit);
    else if (p) this.walkToPoint(p);
  }

  private walkToPoint(p: THREE.Vector3) {
    this.standUp();
    const tile = this.world.danceMat.tileAt(p.x, p.z);
    if (tile !== null && tile === this.matTile) {
      // Tapping the number she's already on: do that move again.
      this.station(tile);
      return;
    }
    // A tap anywhere on a number heads for its middle (so she can't stop just short of it).
    const to = tile !== null ? this.world.danceMat.center(tile) : p;
    if (this.player.walkTo(to.x, to.z)) {
      this.walkGoal = { x: to.x, z: to.z };
      this.interaction.showDestination(to);
      this.opts.audio.play('hover', { volume: 1.5 });
    }
  }

  /** Walks to an interactable (if needed) and activates it. */
  goInteract(def: InteractableDef): void {
    if (!def.enabled || this.disposed) return;
    // Existing lesson proxies intentionally greet/walk to their teacher after blocking input.
    if (def.seat && (!this.input.enabled || this.cinematicDepth > 0)) return;
    this.standUp();
    if (def.seat) {
      this.pendingSeat = def.id;
      const arrive = () => {
        if (this.pendingSeat !== def.id || !def.enabled || !this.input.enabled || this.disposed) return;
        this.pendingSeat = null;
        this.walkGoal = null;
        if (this.player.position.distanceTo(def.approach) > 0.45) return;
        if (this.player.sit(def.seat!)) this.opts.audio.play(def.seat!.reading ? 'pageFlip' : 'pop');
      };
      if (this.player.position.distanceTo(def.approach) <= 0.45) arrive();
      else if (this.player.walkTo(def.approach.x, def.approach.z, arrive)) {
        this.walkGoal = { x: def.approach.x, z: def.approach.z };
        this.interaction.showDestination(def.approach);
      } else this.pendingSeat = null;
      return;
    }
    const dist = Math.hypot(def.position.x - this.player.position.x, def.position.z - this.player.position.z);
    const activate = () => {
      this.player.faceToward(def.position);
      this.activate(def);
    };
    if (dist <= def.radius) {
      activate();
      return;
    }
    if (!this.player.walkTo(def.approach.x, def.approach.z, activate)) activate();
    this.walkGoal = { x: def.approach.x, z: def.approach.z };
    this.interaction.showDestination(def.approach);
  }

  private activate(def: InteractableDef) {
    if (this.pointerDown?.seat) this.pointerDown = null;
    this.opts.audio.play('pop');
    if (def.kind === 'teacher') {
      this.world.teachers.get(def.id as TeacherId)?.greet();
      this.avatar.wave();
      this.opts.audio.play(def.id === 'hoot' ? 'hootGreet' : def.id === 'digit' ? 'digitGreet' : 'novaGreet');
    }
    this.opts.callbacks.onInteract(def.id);
  }

  interactById(id: string): void {
    if (id === 'stand-up') {
      this.standUp();
      return;
    }
    const def = this.interaction.byId(id);
    if (def) this.goInteract(def);
  }

  /** Ends active and pending seating before any competing movement or activity. */
  standUp(): void {
    if (this.pointerDown?.seat) this.pointerDown = null;
    this.afterMove = null;
    if (this.pendingSeat) this.player.stop();
    this.pendingSeat = null;
    this.player.stand();
  }

  get seated(): boolean {
    return this.player.seated !== null;
  }

  private frame() {
    if (this.disposed) return;
    const now = performance.now();
    // Optional frame cap (battery saver / constrained test environments).
    if (this.maxFps > 0 && now - this.lastTime < 1000 / this.maxFps) return;
    const realDt = (now - this.lastTime) / 1000;
    // Clamp so a hitch never teleports anything, but keep cinematics close to real time.
    const dt = Math.min(0.1, realDt);
    this.lastTime = now;
    this.frameCount++;
    this.fpsTime += realDt;
    if (this.fpsTime > 1) {
      this.fps = Math.round(this.frameCount / this.fpsTime);
      this.frameCount = 0;
      this.fpsTime = 0;
    }
    // Cinematics follow wall-clock time even when frames are slow.
    this.tweens.update(Math.min(0.5, realDt));
    const intents = this.input.poll();
    // Deliberate camera gestures end a held seat press; passive settling does not.
    if ((intents.cameraYaw || intents.cameraZoom) && this.pointerDown?.seat) this.pointerDown = null;
    if (!this.rig.inCinematic) {
      this.rig.orbit(intents.cameraYaw * CAMERA.keyOrbitSpeed * dt, 0);
      if (intents.cameraZoom) this.rig.zoom(intents.cameraZoom * dt * 6);
    }
    let move: { x: number; z: number } | null = null;
    const performing = this.avatar.performing;
    if (intents.moveX || intents.moveY) this.standUp();
    if (this.input.enabled && this.cinematicDepth === 0 && !performing && (intents.moveX || intents.moveY)) {
      this.standUp();
      const { forward, right } = this.rig.moveBasis();
      const v = forward.multiplyScalar(intents.moveY).add(right.multiplyScalar(intents.moveX));
      move = { x: v.x, z: v.z };
    }
    this.player.update(dt, move);
    this.updateMat();
    if (this.afterMove && !this.avatar.performing) {
      const next = this.afterMove;
      this.afterMove = null;
      if (this.input.enabled && this.cinematicDepth === 0) next();
    }

    // Focus + interaction.
    const nearby = this.input.enabled && this.cinematicDepth === 0 ? this.interaction.computeFocus(this.player.position) : null;
    const focus: FocusInfo | null = this.seated ? { id: 'stand-up', label: 'Stand up', icon: '🚶', kind: 'seat' } : nearby;
    this.interaction.focused = this.seated ? null : nearby;
    if ((focus?.id ?? null) !== this.lastFocusId) {
      this.lastFocusId = focus?.id ?? null;
      this.opts.callbacks.onFocus(focus ? { id: focus.id, label: focus.label, icon: focus.icon, kind: focus.kind } : null);
      if (focus) this.opts.audio.play('hover', { volume: 1.2 });
    }
    if (this.input.consumeInteract() && this.cinematicDepth === 0 && !this.avatar.performing) {
      if (this.seated) this.standUp();
      else if (nearby?.seat) this.goInteract(nearby);
      else if (nearby) this.activate(nearby);
      // Space / A on a number: that move again.
      else if (this.input.enabled && this.matTile !== null) this.station(this.matTile);
    }
    if (this.input.consumeBack()) {
      if (this.pointerDown?.seat) this.pointerDown = null;
      this.afterMove = null;
      if (this.seated || this.pendingSeat) this.standUp();
      else this.opts.callbacks.onBack?.();
    }

    this.interaction.update(dt, this.player.position, this.rig.camera, this.opts.container.clientHeight);
    this.world.update(dt, this.player.position);
    let slot = 0;
    for (const id of this.activePets) this.pets.get(id)?.update(dt, this.player.position, this.player.yaw, slot++);
    this.particles.update(dt);
    this.rig.update(dt, this.player.position);
    this.world.structure.updateCutaways(
      this.rig.forward,
      dt,
      this.player.position,
      this.rig.camera.position,
      this.motionPreference?.matches ?? this.reducedMotion,
    );

    this.drawFrame(dt);
  }

  private drawFrame(dt: number): void {
    if (this.renderSuspensions.size) return;
    if (this.composer) this.composer.render(dt);
    else this.renderer.render(this.scene, this.rig.camera);
  }

  /** A DOM-only activity can own a draw pause without stopping world/camera updates. */
  suspendRendering(): () => void {
    const owner = Symbol('render-suspension');
    this.renderSuspensions.add(owner);
    // A lease restores the prior state and is safe under repeated effect cleanup.
    return () => {
      this.renderSuspensions.delete(owner);
    };
  }

  // ─── Dance circuit ──────────────────────────────────────────────────────

  /** Notices her stepping onto a rug number. */
  private updateMat() {
    const p = this.player.position;
    const n = this.world.danceMat.tileAt(p.x, p.z);
    if (n === this.matTile) return;
    this.matTile = n;
    if (n === null || this.avatar.performing || this.cinematicDepth > 0 || !this.input.enabled) return;
    // Walking somewhere by tap: only the number she's heading for counts.
    if (this.player.isWalkingPath) {
      const goal = this.walkGoal;
      if (!goal || this.world.danceMat.tileAt(goal.x, goal.z) !== n) return;
    }
    this.station(n);
  }

  private station(n: number) {
    const move = this.circuitMoves[n - 1] ?? DEFAULT_CIRCUIT[n - 1] ?? 'tada';
    this.world.danceMat.flash(n);
    this.opts.audio.play('station', { pitch: stationPitch(n) });
    void this.performMove(move, this.world.danceMat.center(n));
    // After the move has started, so the UI can wait for it (untilStill).
    this.opts.callbacks.onStation?.(n);
  }

  /**
   * Izzy does a dance or gym move (on the spot, or on `at`), turned a little
   * off the camera so flips and leg lines read and her face still shows.
   * Resolves when she's standing again.
   */
  performMove(move: DanceMoveId, at?: THREE.Vector3): Promise<void> {
    this.standUp();
    this.player.stop();
    this.walkGoal = null;
    if (at) this.player.settleAt(at.x, at.z);
    const cam = this.rig.camera.position;
    const p = at ?? this.player.position;
    this.player.faceYaw(Math.atan2(cam.x - p.x, cam.z - p.z) + 0.5);
    if (!this.reducedMotion) this.rig.spotlight = true;
    const done = this.avatar.perform(move).then(() => {
      if (!this.avatar.performing) this.rig.spotlight = false;
    });
    this.moveDone = done;
    return done;
  }

  private moveCue(cue: MoveCue) {
    const audio = this.opts.audio;
    const p = this.player.position;
    switch (cue) {
      case 'boing':
        audio.play('boing');
        break;
      case 'land':
        audio.play('land');
        this.particles.sparkle(new THREE.Vector3(p.x, 0.08, p.z), { count: 14, color: '#eadcc0', speed: 1.1, gravity: 3, size: 0.12, life: 0.6 });
        break;
      case 'twirl':
        audio.play('twirl');
        break;
      case 'chime':
        audio.play('chime', { volume: 0.7 });
        break;
      case 'whoosh':
        audio.play('whoosh', { volume: 0.8 });
        break;
      case 'sparkle':
        audio.play('sparkle', { volume: 0.8 });
        this.particles.sparkle(new THREE.Vector3(p.x, 1.0, p.z), { count: 30, speed: 1.8 });
        break;
      case 'star':
        audio.play('star');
        this.particles.sparkle(new THREE.Vector3(p.x, 1.3, p.z), { count: 45, color: '#ffd24a', speed: 2.4 });
        break;
    }
  }

  /** What each number does (10 moves, 1 → 10). */
  setCircuit(moves: readonly DanceMoveId[]): void {
    this.circuitMoves = DEFAULT_CIRCUIT.map((d, i) => moves[i] ?? d);
  }

  /** Glows the number to find next (null: no circuit going). */
  setCircuitNext(n: number | null): void {
    this.world.danceMat.setNext(n);
  }

  get performing(): boolean {
    return this.avatar.performing;
  }

  /** Resolves once she's finished the move she's doing (right away if none). */
  untilStill(): Promise<void> {
    return this.avatar.performing && this.moveDone ? this.moveDone : Promise.resolve();
  }

  /** Puts her straight onto rug number n (tests and demos); the number reacts next frame. */
  stepOn(n: number): void {
    this.standUp();
    const c = this.world.danceMat.center(n);
    this.player.teleport(c.x, c.z);
  }

  resize(): void {
    this.standUp();
    const { clientWidth: w, clientHeight: h } = this.opts.container;
    if (w === 0 || h === 0) return;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.rig.camera.aspect = w / h;
    // Portrait / narrow screens: pull back so more of the room is visible.
    this.rig.camera.fov = w / h < 1 ? 55 : CAMERA.fov;
    this.rig.camera.updateProjectionMatrix();
    if (this.bookArrival) {
      const plan = this.bookArrivalShot(this.bookArrival.book);
      // Keep the same arrival promise/ID while adapting both camera and remaining flight.
      this.bookArrival.plan.position.copy(plan.position);
      this.bookArrival.plan.target.copy(plan.target);
      this.bookArrival.plan.from.copy(plan.from);
      this.bookArrival.plan.arcHeight = plan.arcHeight;
      this.bookArrival.plan.near = plan.near;
      this.bookArrival.plan.landNear = plan.landNear;
      if (this.bookArrival.phase !== 'pan') this.clipBookArrival(this.bookArrival.phase === 'landed' ? plan.landNear : plan.near, plan);
      void this.rig.shot(plan.position, plan.target, 0);
    }
    if (this.composer) {
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
    }
  }

  // ─── Public API ──────────────────────────────────────────────────────────

  async applyWorld(state: WorldState, books: ShelfBook[], animate = false): Promise<void> {
    this.world.setInteractableEnabled('nook', !state.readingNookOpen);
    if (!state.readingNookOpen && (this.player.seated?.requiresNook || this.pendingSeat?.startsWith('seat-nook-'))) this.standUp();
    for (const def of this.world.interactables) if (def.seat?.requiresNook) def.enabled = state.readingNookOpen;
    if (!state.readingNookOpen && this.player.position.x < LAYOUT.nook.maxX) this.teleport(LAYOUT.nook.maxX + 1.2, LAYOUT.nook.doorZ);
    await this.world.apply(state, books, animate);
    // The nature table only exists once it has been earned.
    this.world.setInteractableEnabled('nature', state.natureTable);
    this.syncPets(state.pets as PetId[]);
  }

  /** Interactable ids that currently exist and can be used. */
  availableInteractables(): string[] {
    return this.world.interactables.filter((i) => i.enabled).map((i) => i.id);
  }

  /** Marks things the child hasn't discovered yet with a sparkle. */
  setUndiscovered(ids: string[]): void {
    this.interaction.setFresh(ids);
  }

  /** Shows only the given pets (active one leads). */
  syncPets(ids: PetId[], active?: string | null): void {
    for (const id of ids) {
      if (!this.pets.has(id)) {
        const pet = createPet(id);
        this.pets.set(id, pet);
        this.scene.add(pet.root);
        pet.root.position.set(this.player.position.x - 0.8, 0, this.player.position.z + 0.8);
      }
    }
    for (const [id, pet] of this.pets) pet.root.visible = ids.includes(id);
    const ordered = [...ids].sort((a, b) => (a === active ? -1 : b === active ? 1 : 0));
    this.activePets = ordered;
  }

  /** Places shelf books instantly (used by milestone previews). */
  setShelfBooks(books: ShelfBook[]): void {
    this.world.bookshelf.setBooks(books);
  }

  setAvatar(cfg: AvatarConfig): void {
    this.standUp();
    this.avatar.setConfig(cfg);
  }

  setInputEnabled(enabled: boolean): void {
    this.input.enabled = enabled;
    if (!enabled) {
      this.standUp();
      this.player.stop();
    }
  }

  get inputDevice(): InputManager['lastDevice'] {
    return this.input.lastDevice;
  }

  /** Frames a teacher and Izzy for a conversation. */
  async focusTeacher(id: TeacherId): Promise<void> {
    this.standUp();
    this.cancelBookArrival();
    if (this.disposed) return;
    this.interaction.hideMarker(id, true);
    const anchor = this.world.anchors.get(`teacher:${id}`);
    if (!anchor) return;
    const p = this.player.position;
    const mid = anchor.clone().lerp(new THREE.Vector3(p.x, 1.0, p.z), 0.4);
    const away = new THREE.Vector3(p.x - anchor.x, 0, p.z - anchor.z).normalize();
    const side = new THREE.Vector3(-away.z, 0, away.x);
    const camPos = mid
      .clone()
      .add(away.multiplyScalar(3.4))
      .add(side.multiplyScalar(1.4))
      .add(new THREE.Vector3(0, 1.3, 0));
    this.player.faceToward(anchor);
    // Push the conversation toward the top of the screen (dialogue sits at the bottom).
    await this.rig.shot(camPos, mid.clone().add(new THREE.Vector3(0, id === 'pippa' && window.innerWidth / window.innerHeight < 0.9 ? -0.95 : -0.35, 0)), 0.9);
  }

  async focusAlphabet(letter: string | null, found: string[] = []): Promise<void> {
    this.standUp();
    this.cancelBookArrival();
    if (this.disposed) return;
    this.interaction.hideMarker('alphabet', true);
    this.world.alphabet.setState(letter, found);
    const mobile = window.innerWidth < 760 || window.innerWidth / window.innerHeight < 0.9;
    const landscape = window.innerHeight < 500;
    const target = letter ? this.world.alphabet.targetPosition(letter) : new THREE.Vector3(0, 4.18, -9.72);
    const x = mobile ? target.x : 0;
    await this.rig.shot(
      new THREE.Vector3(x, landscape ? target.y : 3.6, mobile ? -4.3 : -0.7),
      new THREE.Vector3(x, landscape ? target.y - 0.15 : 3.0, -9.72),
      this.reducedMotion ? 0 : 0.55,
    );
  }

  endAlphabet(): void {
    this.world.alphabet.setState(null, []);
    void this.releaseCamera();
  }

  async releaseCamera(): Promise<void> {
    this.standUp();
    this.cancelBookArrival();
    if (this.disposed) return;
    this.interaction.hideMarker('alphabet', false);
    for (const id of this.world.teachers.keys()) this.interaction.hideMarker(id, false);
    await this.rig.release(0.9);
  }

  cheer(teacher: TeacherId): void {
    this.world.teachers.get(teacher)?.cheer();
  }

  celebratePets(): void {
    for (const id of this.activePets) this.pets.get(id)?.celebrate();
    this.avatar.hop();
  }

  /**
   * The core-loop payoff: camera turns to the bookshelf, the finished book
   * flies from Professor Hoot and lands in its permanent slot.
   */
  private bookArrivalShot(book: ShelfBook) {
    const destination = this.world.bookshelf.slotTransform(book.shelfIndex, book.id).position;
    const hoot = this.world.anchors.get('teacher:hoot') ?? new THREE.Vector3(-8.3, 1.8, -5.2);
    return bookArrivalPlan(destination, hoot.clone().add(new THREE.Vector3(0.2, 0.5, 0.4)), {
      width: this.opts.container.clientWidth,
      height: this.opts.container.clientHeight,
      fov: this.rig.camera.fov,
    });
  }

  private clipBookArrival(depth: number, plan: ReturnType<typeof bookArrivalPlan>): void {
    this.bookArrivalCutaway ??= new BookArrivalCutaway(this.scene, [this.world.structure.root, this.world.bookshelf.root], this.renderer);
    this.bookArrivalCutaway.update(plan.position, plan.target, depth);
  }

  private cancelBookArrival(): void {
    this.bookArrival?.controller.abort();
    this.bookArrival = null;
    this.bookArrivalCutaway?.dispose();
    this.bookArrivalCutaway = null;
  }

  async celebrateBook(book: ShelfBook): Promise<void> {
    this.standUp();
    this.cancelBookArrival();
    if (this.disposed) return;
    const arrival = { book, controller: new AbortController(), plan: this.bookArrivalShot(book), phase: 'pan' as 'pan' | 'flight' | 'landed' };
    this.bookArrival = arrival;
    const { signal } = arrival.controller;
    this.cinematicDepth++;
    try {
      const plan = arrival.plan;
      await this.rig.shot(plan.position, plan.target, this.reducedMotion ? 0 : 1.3);
      if (signal.aborted) return;
      arrival.phase = 'flight';
      this.clipBookArrival(plan.near, plan);
      this.cheer('hoot');
      this.opts.audio.play('whoosh');
      this.opts.audio.play('pageFlip');
      await this.world.bookshelf.flyBookIn(
        book,
        plan.from,
        (at) => {
          arrival.phase = 'landed';
          this.clipBookArrival(plan.landNear, plan);
          this.opts.audio.play('bookThunk');
          this.opts.audio.play('chime');
          this.particles.sparkle(at, { count: 70, speed: 2.4 });
        },
        { signal, flight: plan },
      );
      if (!signal.aborted) await this.tweens.wait(0.9);
    } finally {
      if (this.bookArrival === arrival) this.bookArrival = null;
      this.cinematicDepth--;
    }
  }

  /** Shows newly unlocked rewards in the world with a camera visit. */
  async revealUnlocks(rewardIds: string[], state: WorldState, books: ShelfBook[], fallbackShot?: string): Promise<void> {
    this.standUp();
    this.cancelBookArrival();
    if (this.disposed) return;
    this.cinematicDepth++;
    try {
      const shots = [...new Set(rewardIds.map(shotForReward).filter((s): s is keyof typeof REWARD_SHOTS => s !== null))];
      if (shots.length === 0 && fallbackShot && fallbackShot in REWARD_SHOTS) shots.push(fallbackShot as keyof typeof REWARD_SHOTS);
      const primary = shots[0];
      if (primary) {
        const s = REWARD_SHOTS[primary];
        if (s) await this.rig.shot(new THREE.Vector3(...s.pos), new THREE.Vector3(...s.look), 1.4);
      }
      this.opts.audio.play('unlock');
      await Promise.all([this.applyWorld(state, books, true), this.tweens.wait(1.6)]);
      if (rewardIds.some((r) => r.startsWith('pet.'))) {
        this.particles.sparkle(this.player.position.clone().add(new THREE.Vector3(0, 1, 0)), { count: 90, color: '#ffc37a', speed: 3 });
        if (rewardIds.includes('pet.dragon')) this.opts.audio.play('dragon');
        this.celebratePets();
      }
      for (const extra of shots.slice(1, 3)) {
        const s = REWARD_SHOTS[extra];
        if (!s) continue;
        await this.rig.shot(new THREE.Vector3(...s.pos), new THREE.Vector3(...s.look), 1.2);
        await this.tweens.wait(1.2);
      }
      await this.tweens.wait(0.6);
    } finally {
      this.cinematicDepth--;
    }
  }

  confetti(): void {
    this.particles.confettiShower(this.player.position.clone(), 3.5);
    this.opts.audio.play('fanfare');
  }

  /** Opening flourish: a sweeping establishing shot that settles on Izzy. */
  async introSweep(): Promise<void> {
    this.cancelBookArrival();
    if (this.disposed) return;
    // Respect reduced-motion preferences: no sweeping camera moves.
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    this.cinematicDepth++;
    try {
      this.rig.update(0.016, this.player.position);
      await this.rig.shot(new THREE.Vector3(2, 15, 26), new THREE.Vector3(0, 0, -1), 0.01);
      await this.tweens.wait(0.3);
      await this.rig.shot(new THREE.Vector3(0, 9.5, 17), new THREE.Vector3(0, 0.8, 5), 2.2);
      await this.rig.release(1.1);
    } finally {
      this.cinematicDepth--;
    }
  }

  /** True while a cinematic (intro, book flight, unlock reveal) is playing. */
  get busy(): boolean {
    return this.cinematicDepth > 0;
  }

  openDirectory(): boolean {
    if (!this.input.enabled || this.busy || this.performing || this.disposed) return false;
    this.setInputEnabled(false);
    return true;
  }

  visitRoom(x: number, z: number): void {
    this.rig.yaw = 0;
    this.teleport(x, z);
    this.player.faceToward(new THREE.Vector3(x, 0, z - 1));
  }

  playerPosition(): THREE.Vector3 {
    return this.player.position.clone();
  }

  teleport(x: number, z: number): void {
    this.standUp();
    this.player.teleport(x, z);
    this.rig.snapTo(this.player.position);
  }

  teleportTo(interactId: string): void {
    this.standUp();
    const def = this.interaction.byId(interactId);
    if (def) {
      this.player.teleport(def.approach.x, def.approach.z);
      this.player.faceToward(def.position);
    }
  }

  setMotes(visible: boolean): void {
    this.particles.setMotesVisible(visible);
  }

  dispose(): void {
    this.standUp();
    this.disposed = true;
    this.cancelBookArrival();
    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    this.input.detach();
    this.tweens.clear();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry?.dispose();
      }
    });
    this.composer?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
