import * as THREE from 'three';
import type { PlanetData } from '../planetgen/generate';
import type { OreCell, OreColors } from './geoRender';
import { aimedPoint, DIFFICULTY_COLORS, TIER_NAMES, typeOf } from './model';

/** Chunks are CHUNK × CHUNK grid cells; every LOD step below divides CHUNK. */
const CHUNK = 100;
/** Level of detail by distance from the camera: [max distance in metres, cell step]. */
const LODS: [number, number][] = [[260, 1], [600, 2], [1300, 4], [Infinity, 10]];
const BASE_SPEED = 40; // m/s
const LOOK = 0.0022; // radians per pixel
const TURN = 1.6; // radians per second with the arrow keys

export interface FlyStatus {
  x: number;
  z: number;
  /** Height above the ground (negative when underground). */
  above: number;
  speed: number;
  underground: boolean;
  target: { name: string; tier: string; grade: number; depth: number; dist: number } | null;
}

interface Chunk {
  ci: number;
  ck: number;
  step: number;
  mesh: THREE.Mesh | null;
}

/**
 * Free-flight 3D view of the whole planet. The terrain is split into chunks whose detail follows the camera.
 * Flying below the surface turns the ground into a faint ceiling so the buried ore can be seen.
 */
export class View3D {
  onStatus: (s: FlyStatus) => void = () => {};
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(65, 1, 0.2, 9000);
  private planet: PlanetData | null = null;
  private chunks: Chunk[] = [];
  private terrainMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  /** Skirts hide cracks between detail levels; they are hidden whenever the ground is see-through. */
  private skirtMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  private ore: THREE.InstancedMesh | null = null;
  private oreCells: OreCell[] = [];
  private oreNames: readonly string[] = [];
  private hemi = new THREE.HemisphereLight(0xffffff, 0x404050, 1.1);
  private lamp = new THREE.PointLight(0xfff2dd, 0, 60, 1.2);
  private fog = new THREE.Fog(0x000000, 1, 2);
  private plain: THREE.Mesh | null = null;
  private ghost = false;
  private underground = false;
  private yaw = 0;
  private pitch = -0.35;
  private speedMul = 1;
  private keys = new Set<string>();
  private dragging = false;
  private running = false;
  private last = 0;
  private sinceLod = 0;
  private sinceStatus = 0;
  private resizeObs = new ResizeObserver(() => this.resize());
  private skyColour = new THREE.Color();
  private fogRange: [number, number] = [1500, 5000];

  constructor(private host: HTMLElement) {}

  open(p: PlanetData, cx: number, cz: number, ghost: boolean, ore: OreCell[], colors: OreColors, names: readonly string[]): void {
    this.close();
    this.planet = p;
    this.ghost = ghost;
    const type = typeOf(p);
    // Temporary: the old per-type sky, ambient and sun colours, until the viewer uses AtmosphereRig (Task 7).
    const legacy = ({
      moon: { sky: 0x07080f, ambient: 0x8890a8, sun: 0xffffff },
      storm: { sky: 0x3a2550, ambient: 0x8a6aa8, sun: 0xffd6f0 },
      asteroid: { sky: 0x000000, ambient: 0x6a6258, sun: 0xfff2dd },
      giant: { sky: 0xb0562a, ambient: 0xa0603a, sun: 0xffe0b0 },
      ice: { sky: 0x0a1020, ambient: 0x8fa8c8, sun: 0xe8f4ff },
    } as const)[type.id];
    const f = p.heights;
    const { min } = f.minMax();

    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true }));
    r.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.host.appendChild(r.domElement);
    r.domElement.tabIndex = 0;
    this.resizeObs.observe(this.host);

    this.scene = new THREE.Scene();
    this.skyColour.set(legacy.sky);
    this.fogRange = [1200, 4800];
    this.scene.fog = this.fog;
    this.hemi = new THREE.HemisphereLight(0xffffff, legacy.ambient, 1.1);
    this.scene.add(this.hemi);
    const sun = new THREE.DirectionalLight(legacy.sun, 1.7);
    sun.position.set(-1, 1.4, -0.8);
    this.scene.add(sun);
    this.lamp = new THREE.PointLight(0xfff2dd, 0, 60, 1.2);
    this.scene.add(this.lamp);

    // Plain around the survey area, matching the height field's flat surroundings.
    const plain = (this.plain = new THREE.Mesh(
      new THREE.PlaneGeometry(f.size + 16000, f.size + 16000),
      new THREE.MeshLambertMaterial({ color: type.surface[0] }),
    ));
    plain.rotation.x = -Math.PI / 2;
    plain.position.set(f.size / 2, min - 0.3, f.size / 2);
    this.scene.add(plain);

    const per = f.size / f.spacing / CHUNK;
    for (let ck = 0; ck < per; ck++) for (let ci = 0; ci < per; ci++) this.chunks.push({ ci, ck, step: 0, mesh: null });

    this.oreCells = ore;
    this.oreNames = names;
    this.buildOre(ore, colors, p.meta.geology.grid.cell);
    this.buildPads(p);

    this.camera.position.set(cx - 60, f.height(cx, cz) + 45, cz + 60);
    this.yaw = -Math.PI / 4; // looking towards the chosen point
    this.pitch = -0.4;
    this.updateLod(Infinity);
    this.applyMode(true);
    this.bindInput(r.domElement);
    this.resize();
    this.running = true;
    this.last = performance.now();
    const loop = (now: number) => {
      if (!this.running || !this.renderer) return;
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      this.tick(dt);
      this.renderer.render(this.scene, this.camera);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  setGhost(on: boolean): void {
    this.ghost = on;
    this.applyMode(true);
  }

  close(): void {
    this.running = false;
    this.resizeObs.disconnect();
    this.unbind?.();
    this.unbind = null;
    if (document.pointerLockElement) document.exitPointerLock();
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        if (!Array.isArray(o.material)) (o.material as THREE.Material).dispose();
      }
    });
    this.chunks = [];
    this.ore = null;
    this.oreCells = [];
    this.planet = null;
    this.keys.clear();
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.domElement.remove();
      this.renderer = null;
    }
  }

  // ---------- building ----------

  private buildChunk(c: Chunk, step: number): void {
    const p = this.planet!;
    const f = p.heights, s = f.spacing;
    const type = typeOf(p);
    const { min, max } = f.minMax();
    const pal = type.surface.map((v) => new THREE.Color(v));
    const per = CHUNK / step + 1;
    const i0 = c.ci * CHUNK, k0 = c.ck * CHUNK;
    const last = f.size / s / CHUNK - 1;
    // Grid vertices, then a skirt ring hanging below the edges to hide cracks between detail levels.
    const ring = 4 * (per - 1);
    const pos = new Float32Array((per * per + ring) * 3);
    const col = new Float32Array((per * per + ring) * 3);
    const tmp = new THREE.Color();
    const put = (idx: number, x: number, y: number, z: number, h: number) => {
      pos.set([x, y, z], idx * 3);
      const t = Math.max(0, Math.min(0.999, (h - min) / Math.max(1e-6, max - min))) * (pal.length - 1);
      const a = Math.floor(t);
      tmp.copy(pal[a]).lerp(pal[a + 1], t - a);
      col.set([tmp.r, tmp.g, tmp.b], idx * 3);
    };
    for (let b = 0; b < per; b++)
      for (let a = 0; a < per; a++) {
        const i = i0 + a * step, k = k0 + b * step;
        const h = f.get(i, k);
        put(b * per + a, i * s, h, k * s, h);
      }
    const index: number[] = [];
    for (let b = 0; b < per - 1; b++)
      for (let a = 0; a < per - 1; a++) {
        const v = b * per + a;
        index.push(v, v + per, v + 1, v + 1, v + per, v + per + 1);
      }
    // Edge loop in order, clockwise round the chunk.
    const edge: number[] = [];
    for (let a = 0; a < per - 1; a++) edge.push(a);
    for (let b = 0; b < per - 1; b++) edge.push(b * per + per - 1);
    for (let a = per - 1; a > 0; a--) edge.push((per - 1) * per + a);
    for (let b = per - 1; b > 0; b--) edge.push(b * per);
    const border = c.ci === 0 || c.ck === 0 || c.ci === last || c.ck === last;
    const drop = step * s * 3;
    edge.forEach((v, n) => {
      const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
      put(per * per + n, x, border ? Math.min(y - drop, min - 0.3) : y - drop, z, y);
    });
    const surfaceCount = index.length;
    for (let n = 0; n < edge.length; n++) {
      const a = edge[n], b = edge[(n + 1) % edge.length];
      const sa = per * per + n, sb = per * per + ((n + 1) % edge.length);
      index.push(a, b, sa, b, sb, sa);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(index);
    g.addGroup(0, surfaceCount, 0);
    g.addGroup(surfaceCount, index.length - surfaceCount, 1);
    g.computeBoundingSphere();
    if (c.mesh) {
      c.mesh.geometry.dispose();
      c.mesh.geometry = g;
    } else {
      c.mesh = new THREE.Mesh(g, [this.terrainMat, this.skirtMat]);
      this.scene.add(c.mesh);
    }
    c.step = step;
  }

  private updateLod(budget: number): void {
    const f = this.planet!.heights;
    const cam = this.camera.position;
    const span = CHUNK * f.spacing;
    const wanted = this.chunks.map((c) => {
      const dx = Math.max(0, Math.abs(cam.x - (c.ci + 0.5) * span) - span / 2);
      const dz = Math.max(0, Math.abs(cam.z - (c.ck + 0.5) * span) - span / 2);
      const d = Math.hypot(dx, dz);
      return { c, d, step: LODS.find(([lim]) => d < lim)![1] };
    });
    wanted.sort((a, b) => a.d - b.d);
    for (const w of wanted) {
      if (budget <= 0) break;
      if (w.c.step !== w.step) {
        this.buildChunk(w.c, w.step);
        budget--;
      }
    }
  }

  /** One box per ore cell, sized by grade and coloured by resource. */
  private buildOre(ore: OreCell[], colors: OreColors, cell: number): void {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshLambertMaterial({ emissive: 0x222222 });
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, ore.length));
    mesh.count = ore.length;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), at = new THREE.Vector3();
    const colour = new THREE.Color();
    ore.forEach((o, i) => {
      const size = cell * (0.3 + (o.grade / 15) * 0.6);
      sc.set(size, size, size);
      at.set(o.x, o.y, o.z);
      mesh.setMatrixAt(i, m.compose(at, q, sc));
      mesh.setColorAt(i, colour.set(colors[o.tier - 1]));
    });
    mesh.renderOrder = 3;
    this.ore = mesh;
    this.scene.add(mesh);
  }

  private buildPads(p: PlanetData): void {
    for (const a of p.meta.landingAreas) {
      const colour = DIFFICULTY_COLORS[a.difficulty];
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(a.radius - 0.5, a.radius, 40),
        new THREE.MeshBasicMaterial({ color: colour, side: THREE.DoubleSide }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(a.x, a.y + 0.1, a.z);
      this.scene.add(ring);
      // Beacon so pads can be found from the air.
      const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 0.4, 120, 6, 1, true),
        new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.35, depthWrite: false }),
      );
      beacon.position.set(a.x, a.y + 60, a.z);
      this.scene.add(beacon);
    }
  }

  // ---------- modes ----------

  private applyMode(force = false): void {
    const p = this.planet;
    if (!p) return;
    const cam = this.camera.position;
    const under = cam.y < p.heights.height(cam.x, cam.z) - 0.3;
    if (under === this.underground && !force) return;
    this.underground = under;
    const type = typeOf(p);
    const see = under || this.ghost;
    this.terrainMat.transparent = see;
    this.terrainMat.opacity = under ? 0.16 : this.ghost ? 0.4 : 1;
    this.terrainMat.depthWrite = !see;
    this.terrainMat.side = under ? THREE.DoubleSide : THREE.FrontSide;
    this.terrainMat.needsUpdate = true;
    this.skirtMat.visible = !see;
    // The plain sits at the lowest ground height, above the deepest ore, so it would hide that ore.
    if (this.plain) this.plain.visible = !see;
    const bg = under ? new THREE.Color(type.rock[1]).multiplyScalar(0.35) : this.skyColour;
    this.scene.background = bg;
    this.fog.color.copy(bg);
    [this.fog.near, this.fog.far] = under ? [15, 220] : this.fogRange;
    this.lamp.intensity = under ? 40 : 0;
    this.hemi.intensity = under ? 1.6 : 1.1;
  }

  // ---------- input and movement ----------

  private unbind: (() => void) | null = null;

  private bindInput(el: HTMLCanvasElement): void {
    const typing = (e: KeyboardEvent) => e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement;
    const down = (e: KeyboardEvent) => {
      if (typing(e)) return;
      this.keys.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    };
    const up = (e: KeyboardEvent) => this.keys.delete(e.code);
    const look = (dx: number, dy: number) => {
      this.yaw -= dx * LOOK;
      this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch - dy * LOOK));
    };
    const move = (e: MouseEvent) => {
      if (document.pointerLockElement === el || this.dragging) look(e.movementX, e.movementY);
    };
    const press = (e: MouseEvent) => {
      el.focus();
      if (e.button === 0 && document.pointerLockElement !== el) {
        this.dragging = true;
        Promise.resolve(el.requestPointerLock?.()).catch(() => {});
      }
    };
    const release = () => (this.dragging = false);
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      this.speedMul = Math.max(0.1, Math.min(10, this.speedMul * Math.exp(-e.deltaY * 0.001)));
    };
    const blur = () => this.keys.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', release);
    el.addEventListener('mousedown', press);
    el.addEventListener('wheel', wheel, { passive: false });
    this.unbind = () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', release);
      el.removeEventListener('mousedown', press);
      el.removeEventListener('wheel', wheel);
    };
  }

  private tick(dt: number): void {
    const p = this.planet!;
    const f = p.heights;
    const k = this.keys;
    const fwd = new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const v = new THREE.Vector3();
    if (k.has('KeyW')) v.add(fwd);
    if (k.has('KeyS')) v.sub(fwd);
    if (k.has('KeyD')) v.add(right);
    if (k.has('KeyA')) v.sub(right);
    // Arrow keys look around, for use without the mouse.
    if (k.has('ArrowLeft')) this.yaw += TURN * dt;
    if (k.has('ArrowRight')) this.yaw -= TURN * dt;
    if (k.has('ArrowUp')) this.pitch = Math.min(1.5, this.pitch + TURN * dt);
    if (k.has('ArrowDown')) this.pitch = Math.max(-1.5, this.pitch - TURN * dt);
    if (k.has('Space') || k.has('KeyE')) v.y += 1;
    if (k.has('KeyC') || k.has('KeyQ')) v.y -= 1;
    // Slower underground, where everything is close.
    const speed = BASE_SPEED * this.speedMul * (k.has('ShiftLeft') || k.has('ShiftRight') ? 5 : 1) * (this.underground ? 0.25 : 1);
    if (v.lengthSq() > 0) this.camera.position.addScaledVector(v.normalize(), speed * dt);
    const cam = this.camera.position;
    const { min } = f.minMax();
    const pad = 3000;
    cam.x = Math.max(-pad, Math.min(f.size + pad, cam.x));
    cam.z = Math.max(-pad, Math.min(f.size + pad, cam.z));
    cam.y = Math.max(min - 40, Math.min(3000, cam.y));
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    this.lamp.position.copy(cam);

    this.applyMode();
    this.sinceLod += dt;
    if (this.sinceLod > 0.2) {
      this.sinceLod = 0;
      this.updateLod(8);
    }
    this.sinceStatus += dt;
    if (this.sinceStatus > 0.1) {
      this.sinceStatus = 0;
      this.onStatus(this.status(speed));
    }
  }

  private status(speed: number): FlyStatus {
    const p = this.planet!;
    const cam = this.camera.position;
    let target: FlyStatus['target'] = null;
    if (this.underground || this.ghost) {
      const dir = this.camera.getWorldDirection(new THREE.Vector3());
      const i = aimedPoint(this.oreCells, cam, dir, 80, 0.06);
      if (i >= 0) {
        const o = this.oreCells[i];
        target = {
          name: this.oreNames[o.tier - 1],
          tier: TIER_NAMES[o.tier - 1],
          grade: o.grade,
          depth: p.heights.height(o.x, o.z) - o.y,
          dist: Math.hypot(o.x - cam.x, o.y - cam.y, o.z - cam.z),
        };
      }
    }
    return { x: cam.x, z: cam.z, above: cam.y - p.heights.height(cam.x, cam.z), speed, underground: this.underground, target };
  }

  private resize(): void {
    if (!this.renderer) return;
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
