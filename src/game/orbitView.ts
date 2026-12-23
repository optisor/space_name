import * as THREE from 'three';
import { PLANET_TYPES, type PlanetTypeId } from '../data/planetTypes';
import { buildLander, setLegs } from './landerModel';

/** s the docking takes when nobody skips it. */
export const DOCK_S = 8;
const PLANET_R = 260;

const hash = (x: number, y: number, z: number): number => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Smooth noise in space, 0 to 1: on a ball it has no seam. */
function noise(x: number, y: number, z: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), s = (t: number) => t * t * (3 - 2 * t);
  const u = s(x - xi), v = s(y - yi), w = s(z - zi), mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const row = (j: number, k: number) => mix(hash(xi, yi + j, zi + k), hash(xi + 1, yi + j, zi + k), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w);
}

/** A planet's surface as a picture to wrap round a ball, in the four colours of its kind. */
export function ballPixels(type: PlanetTypeId, w: number, h: number): Uint8ClampedArray {
  const cols = PLANET_TYPES[type].surface, out = new Uint8ClampedArray(w * h * 4), seed = Object.keys(PLANET_TYPES).indexOf(type) * 17.3;
  for (let j = 0; j < h; j++) {
    const lat = ((j + 0.5) / h - 0.5) * Math.PI, r = Math.cos(lat), y = Math.sin(lat);
    for (let i = 0; i < w; i++) {
      const a = (i / w) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
      let n = 0, amp = 0.5;
      for (let o = 0, f = 2.2; o < 5; o++, f *= 2.1, amp *= 0.55) n += amp * noise(x * f + seed, y * f + 9, z * f + 4);
      const v = Math.max(0, Math.min(2.999, ((n / 1.05 - 0.25) / 0.5) * 3)), k = Math.floor(v), t = v - k;
      for (let c = 0; c < 3; c++) {
        const sh = 16 - c * 8;
        out[(j * w + i) * 4 + c] = ((cols[k] >> sh) & 255) * (1 - t) + ((cols[k + 1] >> sh) & 255) * t;
      }
      out[(j * w + i) * 4 + 3] = 255;
    }
  }
  return out;
}

/** The mothership: a long spine, a turning ring where the crew lives, two solar wings, engines, and an open bay below. */
function buildMothership(): { root: THREE.Group; ring: THREE.Group } {
  const root = new THREE.Group(), ring = new THREE.Group();
  const mat = (color: number, emissive = 0) => new THREE.MeshLambertMaterial({ color, emissive });
  const hull = mat(0xaeb6c2), dark = mat(0x4b5362), panel = mat(0x20407a, 0x050c1c), glow = mat(0xffe2a8, 0xffc46a), blue = mat(0x9fe8ff, 0x58c8ff);
  const put = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = root) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    to.add(o);
    return o;
  };
  put(new THREE.CylinderGeometry(5, 5, 90, 16), hull, 0, 0, 0).rotation.x = Math.PI / 2;
  for (const z of [-34, -18, 20, 36]) put(new THREE.CylinderGeometry(5.6, 5.6, 2, 16), dark, 0, 0, z).rotation.x = Math.PI / 2;
  // The head, with its windows.
  put(new THREE.SphereGeometry(8, 20, 14), hull, 0, 0, -50);
  put(new THREE.CylinderGeometry(8.1, 8.1, 1.6, 24, 1, true), glow, 0, 0.8, -50);
  // Living ring and spokes.
  put(new THREE.TorusGeometry(24, 3.2, 10, 48), hull, 0, 0, 0, ring);
  for (let i = 0; i < 4; i++) {
    const s = put(new THREE.CylinderGeometry(1, 1, 48, 8), dark, 0, 0, 0, ring);
    s.rotation.z = (i * Math.PI) / 4;
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    put(new THREE.BoxGeometry(1.2, 1.2, 6.8), glow, Math.cos(a) * 24, Math.sin(a) * 24, 0, ring);
  }
  ring.position.z = -22;
  root.add(ring);
  // Wings.
  for (const x of [-1, 1]) {
    put(new THREE.BoxGeometry(14, 1, 1), dark, x * 11, 0, 30);
    for (let k = 0; k < 3; k++) put(new THREE.BoxGeometry(13, 0.4, 20), panel, x * (25 + k * 14), 0, 30);
  }
  // Engines.
  for (const [x, y] of [[-3.5, -3.5], [3.5, -3.5], [-3.5, 3.5], [3.5, 3.5]]) {
    put(new THREE.CylinderGeometry(1.6, 3, 6, 14), dark, x, y, 48).rotation.x = -Math.PI / 2;
    put(new THREE.CircleGeometry(2.4, 14), blue, x, y, 51.05);
  }
  // The bay: a box open below, lit inside.
  for (const x of [-1, 1]) put(new THREE.BoxGeometry(1, 12, 18), hull, x * 8.5, -11, 6);
  for (const z of [-1, 1]) put(new THREE.BoxGeometry(18, 12, 1), hull, 0, -11, 6 + z * 9);
  put(new THREE.BoxGeometry(16, 0.5, 17), glow, 0, -5.4, 6);
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(new THREE.BoxGeometry(1.4, 1.4, 1.4), blue, x * 8.6, -17, 6 + z * 9);
  return { root, ring };
}

const BAY = new THREE.Vector3(0, -15.5, 6);
const ease = (t: number) => t * t * (3 - 2 * t);

/**
 * Above the planets (flight design, part 2): the lander coming home into the mothership's bay, and the mothership over
 * the planet as the picture behind her screen. It has its own canvas and draws only while it is shown.
 */
export class OrbitView {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(42, 1, 0.5, 4000);
  private readonly ship = buildMothership();
  private readonly lander = buildLander();
  private readonly flame: THREE.Mesh;
  private readonly planet: THREE.Mesh<THREE.SphereGeometry, THREE.MeshLambertMaterial>;
  private readonly balls = new Map<PlanetTypeId, THREE.Texture>();
  private type: PlanetTypeId | null = null;
  private shown = false;
  private token = 0;
  private last = 0;
  private time = 0;
  /** s into the docking, or null when nothing docks. */
  private at: number | null = null;
  private done: (() => void) | null = null;
  private readonly from = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly skip = (e: Event): void => {
    if (this.at === null) return;
    e.preventDefault();
    e.stopPropagation();
    this.finish();
  };

  constructor(host: HTMLElement) {
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true }));
    r.domElement.className = 'orbit';
    r.domElement.style.display = 'none';
    host.appendChild(r.domElement);
    const s = this.scene;
    s.background = new THREE.Color(0x03040a);
    s.add(new THREE.AmbientLight(0x46506a, 1.1));
    const sun = new THREE.DirectionalLight(0xfff2dc, 3.2);
    sun.position.set(300, 220, 260);
    s.add(sun, this.ship.root, this.lander);
    const n = 1600, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const y = 2 * hash(i, 1, 5) - 1, a = hash(i, 2, 5) * Math.PI * 2, q = Math.sqrt(1 - y * y);
      pos.set([Math.cos(a) * q * 2500, y * 2500, Math.sin(a) * q * 2500], i * 3);
    }
    s.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false })));
    this.planet = new THREE.Mesh(new THREE.SphereGeometry(PLANET_R, 64, 40), new THREE.MeshLambertMaterial());
    this.planet.position.set(-150, -400, -260);
    s.add(this.planet);
    this.lander.getObjectByName('loadingPortRig')?.removeFromParent();
    setLegs(this.lander, -1);
    this.flame = new THREE.Mesh(new THREE.ConeGeometry(0.7, 5, 12), new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.75 }));
    this.flame.rotation.x = Math.PI;
    this.flame.position.y = -1.3;
    this.lander.add(this.flame);
    // Its shaders and one picture now, so the first docking starts without a stop.
    this.setPlanet('moon');
    r.setSize(8, 8, false);
    this.pose(0);
    r.render(s, this.camera);
  }

  /** The planet below. */
  setPlanet(type: PlanetTypeId): void {
    if (type === this.type) return;
    this.type = type;
    let t = this.balls.get(type);
    if (!t) {
      const w = 512, h = 256, c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      c.getContext('2d')?.putImageData(new ImageData(ballPixels(type, w, h) as Uint8ClampedArray<ArrayBuffer>, w, h), 0, 0);
      t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      this.balls.set(type, t);
    }
    this.planet.material.map = t;
    this.planet.material.needsUpdate = true;
  }

  /** Shows the mothership over the planet until hidden. */
  show(): void {
    if (this.shown) return;
    this.shown = true;
    this.renderer.domElement.style.display = 'block';
    this.last = performance.now();
    const token = ++this.token;
    const loop = (now: number) => {
      if (token !== this.token) return;
      const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      this.step(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  hide(): void {
    this.token++;
    this.shown = false;
    this.at = null;
    this.done = null;
    this.unbind();
    this.renderer.domElement.style.display = 'none';
  }

  /** The lander comes home; resolves when it is in the bay, or at any key or click. */
  dock(): Promise<void> {
    this.show();
    this.at = 0;
    window.addEventListener('keydown', this.skip, true);
    window.addEventListener('mousedown', this.skip, true);
    return new Promise((ok) => (this.done = ok));
  }

  private unbind(): void {
    window.removeEventListener('keydown', this.skip, true);
    window.removeEventListener('mousedown', this.skip, true);
  }

  private finish(): void {
    const done = this.done;
    this.at = this.done = null;
    this.unbind();
    done?.();
  }

  private step(dt: number): void {
    this.time += dt;
    const el = this.renderer.domElement, w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight), dpr = Math.min(2, window.devicePixelRatio || 1);
    if (el.width !== Math.floor(w * dpr) || el.height !== Math.floor(h * dpr)) {
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    if (this.at !== null) this.at += dt;
    this.pose(this.at === null ? 1 : Math.min(1, this.at / DOCK_S));
    this.renderer.render(this.scene, this.camera);
    if (this.at !== null && this.at >= DOCK_S) this.finish();
  }

  /** Everything where it is at share `t` of the docking; 1 is at rest. */
  private pose(t: number): void {
    this.ship.ring.rotation.z = this.time * 0.12;
    this.planet.rotation.y = this.time * 0.006;
    const cam = this.camera, l = this.lander, rest = this.at === null;
    // First a long climb to under the bay, then straight up into it.
    const a = ease(Math.min(1, t / 0.68)), b = ease(Math.max(0, (t - 0.62) / 0.38));
    this.from.set(-60, -150, 120);
    l.position.set(BAY.x, BAY.y - 16, BAY.z).lerpVectors(this.from, l.position, a);
    l.position.y += b * 16;
    l.rotation.set((1 - a) * 0.5, 0.6 * (1 - a), (1 - a) * 0.35);
    this.flame.visible = !rest && t < 0.97;
    this.flame.scale.setScalar(0.35 + 0.65 * (1 - a) + 0.12 * Math.sin(this.time * 47));
    if (rest) {
      const w = this.time * 0.02;
      cam.position.set(Math.sin(0.9 + Math.sin(w) * 0.25) * 128, 26, Math.cos(0.9 + Math.sin(w) * 0.25) * 128);
      cam.lookAt(this.look.set(0, -4, 0));
      return;
    }
    // Behind the lander, swinging out to its side as it nears.
    const near = 26 + 26 * ease(t), turn = 0.35 + 1.05 * ease(t);
    cam.position.set(l.position.x + Math.sin(turn) * near, l.position.y - 7 + 9 * ease(t), l.position.z + Math.cos(turn) * near);
    this.look.copy(l.position).lerp(BAY, 0.12 + 0.4 * ease(t));
    cam.lookAt(this.look);
  }
}
