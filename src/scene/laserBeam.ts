import * as THREE from 'three';
import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';

/** The ripple of the beam (tuning.laserBeam). */
export interface BeamShape {
  amplitude: number;
  upShare: number;
  sideWaves: number;
  upWaves: number;
  sideSpeed: number;
  upSpeed: number;
}

/**
 * Where a line from `start` toward the centre of the 1 m cube whose low corner is `block` enters that cube, written
 * to `out`. A start inside the cube gives the start itself.
 */
export function beamEnd(start: Vec3, block: Vec3, out: Vec3): Vec3 {
  const dx = block.x + 0.5 - start.x, dy = block.y + 0.5 - start.y, dz = block.z + 0.5 - start.z;
  // The entry is the latest of the three slab entries; the centre (t = 1) is inside every slab, so it is at most 1.
  let t = Math.max(0, slabEntry(start.x, dx, block.x), slabEntry(start.y, dy, block.y), slabEntry(start.z, dz, block.z));
  t = Math.min(1, t);
  out.x = start.x + dx * t;
  out.y = start.y + dy * t;
  out.z = start.z + dz * t;
  return out;
}

/** Where a ray from s along d enters the slab [lo, lo + 1]; −∞ when it runs along the slab (it is then inside it). */
function slabEntry(s: number, d: number, lo: number): number {
  if (Math.abs(d) < 1e-12) return -Infinity;
  const a = (lo - s) / d, b = (lo + 1 - s) / d;
  return Math.min(a, b);
}

/**
 * Two unit vectors across the direction (dx, dy, dz): `side` level with the ground, and `up` square to both. A
 * vertical or zero direction takes +x as its side.
 */
export function beamFrame(dx: number, dy: number, dz: number, side: Vec3, up: Vec3): void {
  const len = Math.hypot(dx, dy, dz);
  const h = Math.hypot(dx, dz);
  let sx = 1, sz = 0;
  if (len > 1e-9 && h > 1e-4 * len) {
    // d × (0, 1, 0) = (−dz, 0, dx), levelled
    sx = -dz / h;
    sz = dx / h;
  }
  side.x = sx;
  side.y = 0;
  side.z = sz;
  if (len <= 1e-9) {
    up.x = 0;
    up.y = 1;
    up.z = 0;
    return;
  }
  const nx = dx / len, ny = dy / len, nz = dz / len;
  // up = side × d
  up.x = 0 * nz - sz * ny;
  up.y = sz * nx - sx * nz;
  up.z = sx * ny - 0 * nx;
}

const SIDE: Vec3 = { x: 0, y: 0, z: 0 };
const UP: Vec3 = { x: 0, y: 0, z: 0 };

/**
 * The beam's points from `start` to `end` at time `t`, written to `out` (x, y, z per point; out.length / 3 points, at
 * least 2): the straight line, moved sideways and up by travelling waves under a sin(π s) envelope, so both ends stay
 * put. Beams shorter than a metre ripple in proportion to their length.
 */
export function beamPoints(start: Vec3, end: Vec3, t: number, shape: BeamShape, out: Float32Array): void {
  const n = out.length / 3 - 1;
  const dx = end.x - start.x, dy = end.y - start.y, dz = end.z - start.z;
  beamFrame(dx, dy, dz, SIDE, UP);
  const amp = shape.amplitude * Math.min(1, Math.hypot(dx, dy, dz));
  for (let i = 0; i <= n; i++) {
    const s = i / n, env = Math.sin(Math.PI * s);
    const a = amp * env * Math.sin(s * shape.sideWaves - t * shape.sideSpeed);
    const b = amp * shape.upShare * env * Math.cos(s * shape.upWaves - t * shape.upSpeed);
    out[i * 3] = start.x + dx * s + SIDE.x * a + UP.x * b;
    out[i * 3 + 1] = start.y + dy * s + SIDE.y * a + UP.y * b;
    out[i * 3 + 2] = start.z + dz * s + SIDE.z * a + UP.z * b;
  }
  out[0] = start.x;
  out[1] = start.y;
  out[2] = start.z;
  out[n * 3] = end.x;
  out[n * 3 + 1] = end.y;
  out[n * 3 + 2] = end.z;
}

type Curved = <M extends THREE.Material>(mat: M) => M;

/**
 * The hand laser's beam: a bright core and a wider additive halo, both tubes rewritten in place each frame, a glowing
 * spot at the hit point, a flickering light there and sparks in the cut material's colour. Nothing casts or receives
 * shadows. The light stays in the scene for the whole visit at intensity 0 when the beam is off (a light added or
 * removed later would recompile every lit material).
 */
export class LaserBeam {
  /** The drawn parts; hidden while the beam is off. */
  readonly group = new THREE.Group();
  readonly light: THREE.PointLight;
  private readonly core: THREE.Mesh;
  private readonly halo: THREE.Mesh;
  private readonly spot: THREE.Mesh;
  private readonly sparks: THREE.Points;
  private readonly points: Float32Array;
  private readonly cos: Float32Array;
  private readonly sin: Float32Array;
  private readonly sparkPos: Float32Array;
  private readonly sparkCol: Float32Array;
  private readonly sparkVel: Float32Array;
  private readonly sparkLife: Float32Array;
  private readonly heat: THREE.Color;
  private readonly lastColour = new THREE.Color(-1, -1, -1);
  private readonly start: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly end: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly side: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly up: Vec3 = { x: 0, y: 0, z: 0 };
  private clock = 0;
  private on = false;

  constructor(curved: Curved) {
    const B = T.laserBeam;
    const n = B.segments, sides = B.sides;
    this.points = new Float32Array((n + 1) * 3);
    this.cos = new Float32Array(sides);
    this.sin = new Float32Array(sides);
    for (let j = 0; j < sides; j++) {
      this.cos[j] = Math.cos((2 * Math.PI * j) / sides);
      this.sin[j] = Math.sin((2 * Math.PI * j) / sides);
    }
    this.core = new THREE.Mesh(
      tube(n, sides),
      curved(new THREE.MeshBasicMaterial({ color: B.coreColor, side: THREE.DoubleSide })),
    );
    this.halo = new THREE.Mesh(
      tube(n, sides),
      curved(
        new THREE.MeshBasicMaterial({
          color: B.haloColor, transparent: true, opacity: B.haloOpacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        }),
      ),
    );
    this.spot = new THREE.Mesh(new THREE.SphereGeometry(B.spotRadius, 16, 12), curved(new THREE.MeshBasicMaterial({ color: B.spotColor })));
    const count = B.sparks;
    this.sparkPos = new Float32Array(count * 3);
    this.sparkCol = new Float32Array(count * 3);
    this.sparkVel = new Float32Array(count * 3);
    this.sparkLife = new Float32Array(count);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.sparkCol, 3).setUsage(THREE.DynamicDrawUsage));
    this.sparks = new THREE.Points(
      g,
      curved(new THREE.PointsMaterial({ size: B.sparkSize, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })),
    );
    this.heat = new THREE.Color(B.haloColor);
    // The parts move every frame; their bounds are never recomputed, so they are never culled.
    this.core.frustumCulled = this.halo.frustumCulled = this.sparks.frustumCulled = false;
    this.core.renderOrder = 1;
    this.halo.renderOrder = 2;
    this.sparks.renderOrder = 2;
    this.group.add(this.core, this.halo, this.spot, this.sparks);
    this.group.visible = false;
    this.light = new THREE.PointLight(B.lightColor, 0, B.lightRange, 2);
  }

  /**
   * Draws the beam this frame from `start` to where the line toward the centre of the block at `block` (its low
   * corner) enters it; sparks fall under `gravity` m/s² in `colour`, the cut material's.
   */
  show(start: Vec3, block: Vec3, dt: number, gravity: number, colour: THREE.Color): void {
    const s = this.start, e = this.end;
    s.x = start.x;
    s.y = start.y;
    s.z = start.z;
    beamEnd(s, block, e);
    this.draw(dt, gravity, colour);
  }

  /** Draws the beam this frame from `start` to `end` (a decor hit): as `show`, without finding a block's face. */
  showTo(start: Vec3, end: Vec3, dt: number, gravity: number, colour: THREE.Color): void {
    const s = this.start, e = this.end;
    s.x = start.x;
    s.y = start.y;
    s.z = start.z;
    e.x = end.x;
    e.y = end.y;
    e.z = end.z;
    this.draw(dt, gravity, colour);
  }

  /** The beam from `this.start` to `this.end`: its tubes, spot, light and sparks. */
  private draw(dt: number, gravity: number, colour: THREE.Color): void {
    const B = T.laserBeam;
    const s = this.start, e = this.end;
    this.clock += dt;
    beamPoints(s, e, this.clock, B, this.points);
    const dx = e.x - s.x, dy = e.y - s.y, dz = e.z - s.z, len = Math.hypot(dx, dy, dz) || 1;
    beamFrame(dx, dy, dz, this.side, this.up);
    this.writeTube(this.core, B.coreRadius);
    this.writeTube(this.halo, B.haloRadius);
    this.spot.position.set(e.x, e.y, e.z);
    const back = B.lightBack / len;
    this.light.position.set(e.x - dx * back, e.y - dy * back, e.z - dz * back);
    this.light.intensity = B.light + Math.random() * B.flicker;
    if (!colour.equals(this.lastColour)) this.colourSparks(colour);
    this.stepSparks(dt, gravity, -dx / len, -dy / len, -dz / len, !this.on);
    this.on = true;
    this.group.visible = true;
  }

  /** Stand-ins on `g` wearing the beam's materials, for compiling their programs ahead of the first firing. */
  standIns(g: THREE.BufferGeometry): THREE.Object3D[] {
    const mat = (o: THREE.Mesh | THREE.Points) => o.material as THREE.Material;
    return [new THREE.Mesh(g, mat(this.core)), new THREE.Mesh(g, mat(this.halo)), new THREE.Mesh(g, mat(this.spot)), new THREE.Points(g, mat(this.sparks))];
  }

  /** Hides the beam at once; the light stays in the scene, dark. */
  hide(): void {
    if (!this.on) return;
    this.on = false;
    this.group.visible = false;
    this.light.intensity = 0;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.light.removeFromParent();
    for (const o of [this.core, this.halo, this.spot, this.sparks]) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
    this.light.dispose();
  }

  /** Rings of `sides` vertices round each beam point, square to the straight beam. */
  private writeTube(mesh: THREE.Mesh, r: number): void {
    const attr = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const v = attr.array as Float32Array, p = this.points, side = this.side, up = this.up;
    const sides = this.cos.length, n = p.length / 3;
    let k = 0;
    for (let i = 0; i < n; i++) {
      const px = p[i * 3], py = p[i * 3 + 1], pz = p[i * 3 + 2];
      for (let j = 0; j < sides; j++) {
        const c = this.cos[j] * r, sn = this.sin[j] * r;
        v[k++] = px + side.x * c + up.x * sn;
        v[k++] = py + side.y * c + up.y * sn;
        v[k++] = pz + side.z * c + up.z * sn;
      }
    }
    attr.needsUpdate = true;
  }

  private colourSparks(colour: THREE.Color): void {
    this.lastColour.copy(colour);
    const h = T.laserBeam.sparkHeat, c = this.sparkCol;
    const r = colour.r + (this.heat.r - colour.r) * h, g = colour.g + (this.heat.g - colour.g) * h, b = colour.b + (this.heat.b - colour.b) * h;
    for (let i = 0; i < c.length; i += 3) {
      c[i] = r;
      c[i + 1] = g;
      c[i + 2] = b;
    }
    this.sparks.geometry.getAttribute('color').needsUpdate = true;
  }

  /** Sparks fly from the hit point back off the face and fall; a spent spark starts again there. A fresh beam starts them all. */
  private stepSparks(dt: number, gravity: number, bx: number, by: number, bz: number, fresh: boolean): void {
    const B = T.laserBeam, [lo, hi] = B.sparkLife;
    const p = this.sparkPos, v = this.sparkVel, life = this.sparkLife, e = this.end, side = this.side;
    for (let i = 0; i < life.length; i++) {
      const k = i * 3;
      life[i] -= dt;
      if (fresh || life[i] <= 0) {
        // A fresh beam spreads the first lives out, so the sparks do not all start again together.
        life[i] = fresh ? Math.random() * hi : lo + Math.random() * (hi - lo);
        const back = Math.random() * B.sparkBack, across = (Math.random() - 0.5) * B.sparkSpread, rise = Math.random() * B.sparkUp;
        v[k] = bx * back + side.x * across;
        v[k + 1] = by * back + side.y * across + rise;
        v[k + 2] = bz * back + side.z * across;
        p[k] = e.x;
        p[k + 1] = e.y;
        p[k + 2] = e.z;
        continue;
      }
      v[k + 1] -= gravity * dt;
      p[k] += v[k] * dt;
      p[k + 1] += v[k + 1] * dt;
      p[k + 2] += v[k + 2] * dt;
    }
    this.sparks.geometry.getAttribute('position').needsUpdate = true;
  }
}

/** A tube of n + 1 rings of `sides` vertices, its triangles fixed; the positions are written each frame. */
function tube(n: number, sides: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * sides * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const index: number[] = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j, b = i * sides + ((j + 1) % sides), c = a + sides, d = b + sides;
      index.push(a, c, b, b, c, d);
    }
  }
  g.setIndex(index);
  return g;
}
