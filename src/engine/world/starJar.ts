import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const MAX_VISIBLE = 84;
const ease = (x: number) => 1 - Math.pow(1 - x, 3);
const clamp = (x: number) => Math.min(1, Math.max(0, x));

function starShape() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const angle = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? 0.22 : 0.105;
    const x = Math.cos(angle) * r,
      y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

/** Standalone keepsake stage, independent from the school camera and world. */
export class StarJarScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
  private controls: OrbitControls;
  private resize: ResizeObserver;
  private frame = 0;
  private stars = new THREE.Group();
  private lid = new THREE.Group();
  private jar = new THREE.Group();
  private flight: {
    mesh: THREE.Mesh;
    start: number;
    target: THREE.Vector3;
    count: number;
    land: () => void;
    landed: boolean;
  } | null = null;
  private sparkles: THREE.Points;
  private sparklePositions = new Float32Array(48 * 3);
  private env: THREE.WebGLRenderTarget;
  private starGeometry = new THREE.ExtrudeGeometry(starShape(), {
    depth: 0.085,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 3,
    steps: 1,
  });
  private gold = new THREE.MeshStandardMaterial({
    color: '#f7bd45',
    metalness: 0.72,
    roughness: 0.24,
    emissive: '#b56b0c',
    emissiveIntensity: 0.11,
  });
  private motion = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  constructor(private host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;
    host.append(this.renderer.domElement);
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    this.camera.position.set(3.7, 3.1, 6.5);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 1.65, 0);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minDistance = 6.3;
    this.controls.maxDistance = 12;
    this.controls.minPolarAngle = 0.45;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.04;
    this.controls.rotateSpeed = 0.65;
    this.controls.update();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.env = pmrem.fromScene(room, 0.04);
    this.scene.environment = this.env.texture;
    room.dispose();
    pmrem.dispose();
    this.scene.add(new THREE.HemisphereLight('#fff4dd', '#6f5550', 2.3));
    const key = new THREE.DirectionalLight('#fff0d2', 3.5);
    key.position.set(-3, 6, 4);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight('#d3efef', 2.1);
    rim.position.set(4, 4, -4);
    this.scene.add(rim);
    const brass = new THREE.MeshStandardMaterial({
      color: '#c29a4e',
      metalness: 0.77,
      roughness: 0.28,
    });
    const cream = new THREE.MeshStandardMaterial({
      color: '#f4e7ca',
      roughness: 0.45,
    });
    const stone = new THREE.MeshStandardMaterial({
      color: '#d0bda5',
      roughness: 0.65,
    });
    const cylinder = (r1: number, r2: number, h: number, y: number, mat: THREE.Material, parent = this.jar) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 72), mat);
      mesh.position.y = y;
      parent.add(mesh);
      return mesh;
    };
    const ring = (r: number, tube: number, y: number, mat: THREE.Material, parent = this.jar) => {
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 96), mat);
      mesh.rotation.x = Math.PI / 2;
      mesh.position.y = y;
      parent.add(mesh);
    };
    cylinder(1.6, 1.69, 0.17, -0.02, stone);
    cylinder(1.57, 1.59, 0.1, 0.112, brass);
    cylinder(1.49, 1.55, 0.16, 0.24, cream);
    ring(1.43, 0.035, 0.33, brass);
    const profile = [
      [0, 0.34],
      [0.89, 0.34],
      [1.17, 0.38],
      [1.27, 0.51],
      [1.29, 0.76],
      [1.29, 1.95],
      [1.25, 2.17],
      [1.1, 2.36],
      [0.85, 2.52],
      [0.8, 2.65],
      [0.8, 2.9],
    ];
    const glass = new THREE.MeshPhysicalMaterial({
      color: '#e0f4ee',
      transparent: true,
      opacity: 0.23,
      roughness: 0.08,
      metalness: 0.08,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const vessel = new THREE.Mesh(
      new THREE.LatheGeometry(
        profile.map(([x, y]) => new THREE.Vector2(x, y)),
        100,
      ),
      glass,
    );
    vessel.renderOrder = 2;
    this.jar.add(vessel);
    ring(0.8, 0.044, 2.89, brass);
    ring(1.19, 0.025, 0.46, brass);
    this.lid.position.set(0, 2.91, 0);
    cylinder(0.92, 0.91, 0.13, 0.065, brass, this.lid);
    cylinder(0.84, 0.9, 0.07, 0.16, cream, this.lid);
    ring(0.83, 0.025, 0.2, brass, this.lid);
    cylinder(0.12, 0.19, 0.12, 0.26, brass, this.lid);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.16, 32, 20), brass);
    knob.position.y = 0.39;
    this.lid.add(knob);
    this.jar.add(this.lid, this.stars);
    this.scene.add(this.jar);
    const sparkleGeo = new THREE.BufferGeometry();
    sparkleGeo.setAttribute('position', new THREE.BufferAttribute(this.sparklePositions, 3));
    this.sparkles = new THREE.Points(
      sparkleGeo,
      new THREE.PointsMaterial({
        color: '#ffce65',
        size: 0.075,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.sparkles.frustumCulled = false;
    this.scene.add(this.sparkles);
    this.resize = new ResizeObserver(() => this.layout());
    this.resize.observe(host);
    this.layout();
    this.frame = requestAnimationFrame(this.tick);
  }
  private layout() {
    const w = Math.max(1, this.host.clientWidth),
      h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  private slot(i: number) {
    const layer = Math.floor(i / 9),
      k = i % 9;
    const a = k * 2.39996 + layer * 0.7;
    const r = k === 0 ? 0.12 : 0.28 + (k % 3) * 0.33;
    return new THREE.Vector3(Math.cos(a) * r, 0.53 + layer * 0.2 + (k % 3) * 0.025, Math.sin(a) * r);
  }
  setCount(count: number) {
    this.renderer.domElement.dataset.stars = String(count);
    const visible = Math.min(count, MAX_VISIBLE);
    while (this.stars.children.length > visible) this.stars.remove(this.stars.children.at(-1)!);
    while (this.stars.children.length < visible) {
      const i = this.stars.children.length;
      const mesh = new THREE.Mesh(this.starGeometry, this.gold);
      mesh.position.copy(this.slot(i));
      mesh.rotation.set(-Math.PI / 2 + (i % 3) * 0.32, i * 2.4, i * 0.8);
      this.stars.add(mesh);
    }
  }
  celebrate(count: number, land: () => void) {
    if (this.flight) this.finishFlight();
    if (!this.motion) {
      this.setCount(count);
      land();
      return;
    }
    this.setCount(Math.max(0, count - 1));
    const mesh = new THREE.Mesh(this.starGeometry, this.gold);
    this.jar.add(mesh);
    this.renderer.domElement.dataset.celebrating = 'true';
    this.flight = {
      mesh,
      start: performance.now(),
      target: this.slot(Math.min(count - 1, MAX_VISIBLE - 1)),
      count,
      land,
      landed: false,
    };
  }
  private finishFlight() {
    const f = this.flight;
    if (!f) return;
    this.jar.remove(f.mesh);
    this.setCount(f.count);
    if (!f.landed) f.land();
    this.lid.position.set(0, 2.91, 0);
    this.lid.rotation.z = 0;
    (this.sparkles.material as THREE.PointsMaterial).opacity = 0;
    this.flight = null;
    this.renderer.domElement.dataset.celebrating = 'false';
  }
  resetCamera() {
    this.camera.position.set(3.7, 3.1, 6.5);
    this.controls.target.set(0, 1.65, 0);
    this.controls.update();
  }
  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick);
    this.controls.update();
    if (this.flight) {
      const f = this.flight;
      const t = (now - f.start) / 1000;
      const open = ease(clamp(t / 0.45)) * (1 - ease(clamp((t - 1.8) / 0.5)));
      this.lid.position.set(-open * 1.04, 2.91 + open * 0.72, 0);
      this.lid.rotation.z = open * 0.65;
      if (t < 0.55) {
        f.mesh.position.set(1.65, 2.6, 0.65);
        f.mesh.scale.setScalar(0.01 + ease(clamp(t / 0.55)) * 1.65);
        f.mesh.rotation.y = t * 6;
      } else if (t < 1.25) {
        const k = clamp((t - 0.55) / 0.7);
        f.mesh.position.set(1.65 * (1 - k), 2.6 + 1.15 * Math.sin((k * Math.PI) / 2), 0.65 * (1 - k));
        f.mesh.rotation.set(k * 3, k * 7, k * 2);
        f.mesh.scale.setScalar(1.65 - k * 0.65);
      } else if (t < 1.8) {
        const k = clamp((t - 1.25) / 0.55);
        f.mesh.position.set(f.target.x * k, 3.75 + (f.target.y - 3.75) * k * k, f.target.z * k);
        f.mesh.rotation.set((-Math.PI / 2) * k, 7 + k * 6, k * 2);
      } else if (!f.landed) {
        f.landed = true;
        this.jar.remove(f.mesh);
        this.setCount(f.count);
        f.land();
      }
      if (f.landed) {
        const k = clamp((t - 1.8) / 0.85);
        for (let i = 0; i < 48; i++) {
          const angle = i * 2.39996;
          const radius = 0.1 + k * (0.65 + (i % 5) * 0.25);
          this.sparklePositions[i * 3] = Math.cos(angle) * radius;
          this.sparklePositions[i * 3 + 1] = 2.35 + k * (0.4 + (i % 7) * 0.14);
          this.sparklePositions[i * 3 + 2] = Math.sin(angle) * radius;
        }
        this.sparkles.geometry.attributes.position!.needsUpdate = true;
        (this.sparkles.material as THREE.PointsMaterial).opacity = Math.sin(k * Math.PI);
        if (t >= 2.65) this.finishFlight();
      }
    }
    this.renderer.render(this.scene, this.camera);
  };
  syncCount(count: number) {
    if (!this.flight) this.setCount(count);
    else if (count !== this.flight.count) {
      this.finishFlight();
      this.setCount(count);
    }
  }
  dispose() {
    cancelAnimationFrame(this.frame);
    this.resize.disconnect();
    this.controls.dispose();
    this.finishFlight();
    const geometries = new Set<THREE.BufferGeometry>([this.starGeometry]);
    const materials = new Set<THREE.Material>([this.gold]);
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
        geometries.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
      }
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    this.env.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
