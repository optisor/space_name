import { mulberry32 } from '../core/random';
import { TUNING as T } from '../data/tuning';
import { valueNoise3 } from '../world/noise';
import { KIND, KINDS } from './kinds';
import { BOX_W } from './shape';
import { THEMES, type Theme } from './themes';

const TAU = Math.PI * 2;

/** The drawn looks, one material each (procedural decor design, 4). */
export const STONE = 0, ICY = 1, METAL = 2, GLASSY = 3, LOOKS = 4;
/** A kind's body look. */
export const LOOK_OF: readonly number[] = KINDS.map((k) =>
  k.id === KIND.meteorite || k.id === KIND.wreck ? METAL
    : k.id === KIND.iceBoulder || k.id === KIND.iceSpike || k.id === KIND.stainedIce ? ICY
      : k.id === KIND.glass ? GLASSY : STONE);
/**
 * Each kind's accent colour (display hex), in KIND order: what `acc` mixes toward. Frost on ice, rust on meteorites
 * and concretions, pale strata on pillars, crust on vents and sulfur, salt stain on stained ice.
 */
export const ACCENT: readonly number[] = [
  0x2e2b28, 0x7a4326, 0xffffff, 0xffffff, 0x8f8a84, 0xd8b896, 0xe8e2d6, 0x5c6168, 0xf2e7a0, 0x3d434a, 0x55606e, 0x8a4b2a, 0xfff6c8, 0x7a4a2a,
  0x2e2b28, 0x8a3b22,
];

/**
 * Growable vertex lists for one look: positions, normals, a tone (brightness, about 0.5 to 1.2) and an accent share
 * (0 to 1) per vertex, and triangles. Reused from piece to piece: reset() keeps the buffers.
 */
export class GeoOut {
  pos = new Float32Array(768);
  nrm = new Float32Array(768);
  tone = new Float32Array(256);
  acc = new Float32Array(256);
  idx = new Uint32Array(1536);
  nv = 0;
  ni = 0;

  reset(): void {
    this.nv = 0;
    this.ni = 0;
  }

  /** Adds a vertex with its tone and accent share; returns its index. */
  vert(x: number, y: number, z: number, tone = 1, acc = 0): number {
    if (this.nv === this.tone.length) this.grow();
    const v = this.nv++, p = v * 3;
    this.pos[p] = x;
    this.pos[p + 1] = y;
    this.pos[p + 2] = z;
    this.tone[v] = tone;
    this.acc[v] = acc;
    return v;
  }

  tri(a: number, b: number, c: number): void {
    if (this.ni + 3 > this.idx.length) {
      const idx = new Uint32Array(this.idx.length * 2);
      idx.set(this.idx);
      this.idx = idx;
    }
    this.idx[this.ni++] = a;
    this.idx[this.ni++] = b;
    this.idx[this.ni++] = c;
  }

  /** Area-weighted normals of the vertices from v0, from the triangles from i0. */
  normals(v0: number, i0: number): void {
    const p = this.pos, n = this.nrm, t = this.idx;
    n.fill(0, v0 * 3, this.nv * 3);
    for (let i = i0; i < this.ni; i += 3) {
      const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
      const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      n[a] += x; n[a + 1] += y; n[a + 2] += z;
      n[b] += x; n[b + 1] += y; n[b + 2] += z;
      n[c] += x; n[c + 1] += y; n[c + 2] += z;
    }
    for (let v = v0; v < this.nv; v++) {
      const q = v * 3, l = Math.hypot(n[q], n[q + 1], n[q + 2]) || 1;
      n[q] /= l;
      n[q + 1] /= l;
      n[q + 2] /= l;
    }
  }

  private grow(): void {
    const n = this.tone.length * 2, pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), tone = new Float32Array(n), acc = new Float32Array(n);
    pos.set(this.pos);
    nrm.set(this.nrm);
    tone.set(this.tone);
    acc.set(this.acc);
    this.pos = pos;
    this.nrm = nrm;
    this.tone = tone;
    this.acc = acc;
  }
}

// ---------- unit spheres: an icosahedron split 0, 1 and 2 times (outward, counter-clockwise faces) ----------

const PHI = (1 + Math.sqrt(5)) / 2;
const ICO_V = [-1, PHI, 0, 1, PHI, 0, -1, -PHI, 0, 1, -PHI, 0, 0, -1, PHI, 0, 1, PHI, 0, -1, -PHI, 0, 1, -PHI, PHI, 0, -1, PHI, 0, 1, -PHI, 0, -1, -PHI, 0, 1];
const ICO_T = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];

function unit(v: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < v.length; i += 3) {
    const l = Math.hypot(v[i], v[i + 1], v[i + 2]);
    out.push(v[i] / l, v[i + 1] / l, v[i + 2] / l);
  }
  return out;
}

/** Each triangle into four, the new vertices pushed out onto the sphere; the winding is kept. */
function split(s: { v: number[]; t: number[] }): { v: number[]; t: number[] } {
  const v = [...s.v], t: number[] = [], mid = new Map<number, number>();
  const at = (a: number, b: number): number => {
    const key = Math.min(a, b) * 65536 + Math.max(a, b), m = mid.get(key);
    if (m !== undefined) return m;
    const x = s.v[a * 3] + s.v[b * 3], y = s.v[a * 3 + 1] + s.v[b * 3 + 1], z = s.v[a * 3 + 2] + s.v[b * 3 + 2], l = Math.hypot(x, y, z);
    v.push(x / l, y / l, z / l);
    mid.set(key, v.length / 3 - 1);
    return v.length / 3 - 1;
  };
  for (let i = 0; i < s.t.length; i += 3) {
    const a = s.t[i], b = s.t[i + 1], c = s.t[i + 2], ab = at(a, b), bc = at(b, c), ca = at(c, a);
    t.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  return { v, t };
}

const S0 = { v: unit(ICO_V), t: ICO_T }, S1 = split(S0), S2 = split(S1);
/** Unit spheres by detail: 12, 42 and 162 vertices; 20, 80 and 320 triangles. */
export const SPHERES: readonly { v: Float32Array; t: Uint16Array }[] = [S0, S1, S2].map((s) => ({ v: Float32Array.from(s.v), t: Uint16Array.from(s.t) }));

/** A body's detail by the piece's size: 0 under look.detail[0] m, 1 under look.detail[1] m, else 2. */
export const detailOf = (size: number): number => (size < T.decor.look.detail[0] ? 0 : size < T.decor.look.detail[1] ? 1 : 2);

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ---------- building blocks: rings round the y axis, in increasing angle (x toward z) ----------

/** n vertices round the y axis from angle a0, at radius rad(j, a) and height hy(j, a); returns the first index. */
function ring(out: GeoOut, n: number, a0: number, rad: (j: number, a: number) => number, hy: (j: number, a: number) => number, tone: number, acc = 0): number {
  const first = out.nv;
  for (let j = 0; j < n; j++) {
    const a = a0 + (j * TAU) / n, r = rad(j, a);
    out.vert(Math.cos(a) * r, hy(j, a), Math.sin(a) * r, tone, acc);
  }
  return first;
}

/** The side between a ring and the next one up (or in, for a lip), facing out. */
function band(out: GeoOut, a: number, b: number, n: number): void {
  for (let j = 0; j < n; j++) {
    const j1 = (j + 1) % n;
    out.tri(a + j, b + j, a + j1);
    out.tri(a + j1, b + j, b + j1);
  }
}

/** A fan from a top vertex c to a ring, facing up. */
function capTop(out: GeoOut, b: number, n: number, c: number): void {
  for (let j = 0; j < n; j++) out.tri(c, b + ((j + 1) % n), b + j);
}

/** Corner i of a box is (x1 if i & 1, y1 if i & 2, z1 if i & 4); two triangles a face, facing out. */
const BOX_FACES = [1, 3, 7, 1, 7, 5, 0, 6, 2, 0, 4, 6, 2, 6, 7, 2, 7, 3, 0, 1, 5, 0, 5, 4, 4, 5, 7, 4, 7, 6, 0, 2, 3, 0, 3, 1];
function box(out: GeoOut, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tone: number): number {
  const v = out.nv;
  for (let i = 0; i < 8; i++) out.vert(i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0, tone, 0);
  for (let i = 0; i < BOX_FACES.length; i += 3) out.tri(v + BOX_FACES[i], v + BOX_FACES[i + 1], v + BOX_FACES[i + 2]);
  return v;
}

/** A six-sided crystal from (bx, by, bz) along (dx, dy, dz): a prism to 70% of its length, then a point. 13 vertices. */
function prism(out: GeoOut, bx: number, by: number, bz: number, dx: number, dy: number, dz: number, len: number, rad: number): void {
  const l = Math.hypot(dx, dy, dz), v0 = out.nv, i0 = out.ni;
  dx /= l;
  dy /= l;
  dz /= l;
  // u across the axis and w = u × d, so (u, d, w) turn as (x, y, z) do and the rings face out.
  let ux = Math.abs(dy) < 0.9 ? dz : 0, uy = Math.abs(dy) < 0.9 ? 0 : -dz, uz = Math.abs(dy) < 0.9 ? -dx : dy;
  const ul = Math.hypot(ux, uy, uz);
  ux /= ul;
  uy /= ul;
  uz /= ul;
  const wx = uy * dz - uz * dy, wy = uz * dx - ux * dz, wz = ux * dy - uy * dx;
  for (let k = 0; k < 2; k++) {
    const t = k === 0 ? 0 : 0.7 * len, rr = k === 0 ? rad : 0.9 * rad;
    for (let j = 0; j < 6; j++) {
      const a = (j * TAU) / 6, c = Math.cos(a) * rr, s = Math.sin(a) * rr;
      out.vert(bx + dx * t + ux * c + wx * s, by + dy * t + uy * c + wy * s, bz + dz * t + uz * c + wz * s, k === 0 ? 0.8 : 1.1, 0);
    }
  }
  const tip = out.vert(bx + dx * len, by + dy * len, bz + dz * len, 1.2, 0);
  band(out, v0, v0 + 6, 6);
  for (let j = 0; j < 6; j++) out.tri(v0 + 6 + j, tip, v0 + 6 + ((j + 1) % 6));
  out.normals(v0, i0);
}

/** A low base of 8 + 8 + 1 vertices (17) the make-up stands on, reaching about `rad` at the ground. Normals are the caller's. */
function mound(r: () => number, out: GeoOut, rad: number, tone: number, acc: number): void {
  const n = 8, a0 = r() * TAU;
  const base = ring(out, n, a0, () => rad * (0.94 + 0.06 * r()), () => -0.05, tone * 0.9, acc);
  const mid = ring(out, n, a0, () => rad * (0.66 + 0.1 * r()), () => 0.14 + 0.06 * r(), tone, acc);
  band(out, base, mid, n);
  capTop(out, mid, n, out.vert(0, 0.2 + 0.05 * r(), 0, tone * 1.1, acc));
}

/** n from a theme's [least, most] parts. */
const partsOf = (r: () => number, th: Theme): number => th.parts[0] + Math.floor(r() * (th.parts[1] - th.parts[0] + 1));

// ---------- the kinds ----------

/**
 * A rock look: a sphere pushed out and in by noise (lump), pitted (meteorites), cut flat by planes (cuts, from detail 1),
 * cracked (dark tone along planes through it), frosted toward the top (frost) or spotted (rust, crust), then squashed to
 * its axes. Wind-rounded worlds halve the lumps and cuts.
 */
function rockLook(r: () => number, nz: number, th: Theme, detail: number, ax: { y: number; z: number }, round: boolean, kind: number, out: GeoOut): void {
  const s = SPHERES[detail], v0 = out.nv, i0 = out.ni, k = round ? 0.5 : 1;
  const lump = th.lump * k * (0.6 + 0.9 * r()), squeeze = 0.05 - 0.35 * r(), cuts = detail === 0 ? 0 : Math.round(th.cuts * k);
  const planes: number[] = [], cracks: number[] = [], pits: number[] = [];
  for (let c = 0; c < cuts; c++) {
    const a = r() * TAU, e = (r() - 0.3) * 0.9, ce = Math.cos(e);
    planes.push(Math.cos(a) * ce, Math.sin(e), Math.sin(a) * ce, 0.8 + 0.12 * r());
  }
  for (let c = 0; c < th.cracks; c++) {
    const a = r() * TAU, e = (r() - 0.5) * 1.2, ce = Math.cos(e);
    cracks.push(Math.cos(a) * ce, Math.sin(e), Math.sin(a) * ce, (r() - 0.5) * 0.6);
  }
  for (let c = 0; c < th.pits; c++) {
    const a = r() * TAU, e = r() * 1.2 - 0.2, ce = Math.cos(e);
    pits.push(Math.cos(a) * ce, Math.sin(e), Math.sin(a) * ce, 0.2 + 0.15 * r(), 0.05 + 0.06 * r());
  }
  const spots = kind === KIND.meteorite || kind === KIND.sulfur ? 0.5 : kind === KIND.bomb ? 0.35 : 0;
  for (let i = 0; i < s.v.length; i += 3) {
    let x = s.v[i], y = s.v[i + 1], z = s.v[i + 2], tone = 0.9 + 0.2 * valueNoise3(x * 4, y * 4, z * 4, nz + 7), acc = 0;
    for (let c = 0; c < pits.length; c += 5) {
      const d = Math.hypot(x - pits[c], y - pits[c + 1], z - pits[c + 2]);
      if (d >= pits[c + 3]) continue;
      const sink = 1 - pits[c + 4] * (1 - d / pits[c + 3]);
      x *= sink;
      y *= sink;
      z *= sink;
      tone *= 0.75;
    }
    const n = 1 + lump * (2 * valueNoise3(x * th.freq + 3.1, y * th.freq, z * th.freq, nz) - 1);
    x *= n;
    y *= n;
    z *= n;
    for (let c = 0; c < planes.length; c += 4) {
      const d = x * planes[c] + y * planes[c + 1] + z * planes[c + 2] - planes[c + 3];
      if (d <= 0) continue;
      x -= d * planes[c];
      y -= d * planes[c + 1];
      z -= d * planes[c + 2];
      tone *= 0.97;
    }
    for (let c = 0; c < cracks.length; c += 4) if (Math.abs(x * cracks[c] + y * cracks[c + 1] + z * cracks[c + 2] - cracks[c + 3]) < 0.06) tone *= 0.55;
    if (th.frost > 0) acc = th.frost * smooth(0.05, 0.6, y + 0.3 * (valueNoise3(x * 3, y * 7, z * 3, nz + 11) - 0.5));
    if (spots > 0) acc = Math.max(acc, spots * smooth(0.62, 0.8, valueNoise3(x * 3, y * 3, z * 3, nz + 13)));
    const pear = 1 + squeeze * y;
    out.vert(x * pear, y * ax.y, z * ax.z * pear, tone, acc);
  }
  for (let i = 0; i < s.t.length; i += 3) out.tri(v0 + s.t[i], v0 + s.t[i + 1], v0 + s.t[i + 2]);
  out.normals(v0, i0);
}

/**
 * A geode half: a dome, its lumps only inward, cut flat through the group's middle (side 0 is the +x half, cut at
 * x = −0.57), the cut face dark and cracked, with 2 to 9 crystals standing out of it (glassy).
 */
function geode(r: () => number, nz: number, th: Theme, detail: number, side: number, shell: GeoOut, gems: GeoOut): void {
  const s = SPHERES[detail], v0 = shell.nv, i0 = shell.ni, sign = side === 0 ? 1 : -1, cut = 0.57, cracks: number[] = [];
  for (let c = 0; c < th.cracks; c++) cracks.push(r() * TAU, (r() - 0.5) * 0.6);
  for (let i = 0; i < s.v.length; i += 3) {
    const k = 1 - th.lump * valueNoise3(s.v[i] * 2.2 + 1, s.v[i + 1] * 2.2, s.v[i + 2] * 2.2, nz);
    let x = s.v[i] * k;
    const y = Math.max(0, s.v[i + 1] * k), z = s.v[i + 2] * k, flat = sign > 0 ? x < -cut : x > cut;
    if (flat) x = -sign * cut;
    let tone = flat ? 0.55 : 0.9 + 0.2 * valueNoise3(x * 4, y * 4, z * 4, nz + 7);
    for (let c = 0; c < cracks.length; c += 2) if (Math.abs(Math.cos(cracks[c]) * y + Math.sin(cracks[c]) * z - cracks[c + 1]) < 0.05) tone *= 0.6;
    shell.vert(x, y, z, tone, flat ? 0.6 : 0);
  }
  for (let i = 0; i < s.t.length; i += 3) shell.tri(v0 + s.t[i], v0 + s.t[i + 1], v0 + s.t[i + 2]);
  shell.normals(v0, i0);
  for (let c = 0, n = partsOf(r, th); c < n; c++) {
    const by = 0.12 + 0.33 * r(), bz = (r() - 0.5) * 0.6;
    prism(gems, -sign * cut, by, bz, -sign, (r() - 0.5) * 0.4, (r() - 0.5) * 0.4, 0.05 + 0.05 * r(), 0.025 + 0.025 * r());
  }
}

/** Ice blades in a fan: the first upright in the middle, the rest round it, each tip inside the cone; frost toward the tips. */
function spikes(r: () => number, th: Theme, out: GeoOut): void {
  const n = partsOf(r, th), v0 = out.nv, i0 = out.ni, a0 = r() * TAU;
  mound(r, out, 0.88 + 0.07 * r(), 0.85, th.frost * 0.5);
  for (let j = 0; j < n; j++) {
    const a = a0 + (j * TAU) / n + (r() - 0.5) * 0.6, rho = j === 0 ? 0 : 0.25 + 0.35 * r(), w = 0.1 + 0.12 * r(), d = 0.05;
    const h = j === 0 ? 0.97 : Math.min(0.97 - 0.3 * rho, 0.5 + 0.45 * r());
    const rx = Math.cos(a), rz = Math.sin(a), cx = rx * rho, cz = rz * rho, c0 = out.nv;
    // Corners in increasing angle round the blade's middle, across (radial) and along (tangent) the blade.
    for (let q = 0; q < 4; q++) {
      const f = Math.PI / 4 + (q * Math.PI) / 2, u = Math.sign(Math.cos(f)) * d, v = Math.sign(Math.sin(f)) * w;
      out.vert(cx + rx * u - rz * v, -0.05, cz + rz * u + rx * v, 0.85, 0);
    }
    const tip = out.vert(rx * rho * 0.3, h, rz * rho * 0.3, 1.1, th.frost);
    for (let q = 0; q < 4; q++) out.tri(c0 + q, tip, c0 + ((q + 1) % 4));
    out.tri(c0, c0 + 1, c0 + 2);
    out.tri(c0, c0 + 2, c0 + 3);
  }
  out.normals(v0, i0);
}

/**
 * A wind pillar's stem: 8 to 12 sides, tapering by 0.12 to 0.28 (the theme's band count give or take one), its strata as
 * rings alternately cut in (darker) and paler, at jittered heights, with a waist and a lean that stays inside the cone's taper.
 */
function pillar(r: () => number, nz: number, th: Theme, detail: number, out: GeoOut): void {
  const n = 8 + 2 * detail, rings = 2 * Math.max(2, th.bands + Math.floor(r() * 3) - 1), v0 = out.nv, i0 = out.ni;
  const taper = 0.12 + 0.16 * r(), notch = 0.84 + 0.1 * r(), waist = 0.12 * r(), waistAt = 0.3 + 0.4 * r(), pal = r() < 0.5 ? 0 : 1;
  const la = r() * TAU, lean = 0.8 * taper * r(), lx = Math.cos(la) * lean, lz = Math.sin(la) * lean;
  let prev = -1;
  for (let m = 0; m <= rings; m++) {
    const y = m === 0 ? -0.05 : m === rings ? 1 : Math.min(0.99, m / rings + ((r() - 0.5) * 0.6) / rings), yy = Math.max(0, y);
    const w = 1 - waist * Math.exp(-(((yy - waistAt) / 0.2) ** 2)), cut = m % 2 === 1 ? notch : 1, pale = (Math.floor(m / 2) + pal) % 2 === 1 ? 0.35 : 0;
    const at = ring(out, n, 0, (_j, a) => (1 - taper * yy) * w * cut * (1 - th.lump * valueNoise3(Math.cos(a) * 2, yy * 3, Math.sin(a) * 2, nz)), () => y, m % 2 === 1 ? 0.8 : 1, pale);
    for (let j = at; j < at + n; j++) {
      out.pos[j * 3] += lx * yy;
      out.pos[j * 3 + 2] += lz * yy;
    }
    if (prev >= 0) band(out, prev, at, n);
    prev = at;
  }
  capTop(out, prev, n, out.vert(lx, 1, lz, 1, 0));
  out.normals(v0, i0);
}

/** A basalt column: a six-sided prism with corners 90 to 100% out, 0 to 2 dark crack rings, a chamfered top tilted by its theme. */
function basalt(r: () => number, th: Theme, out: GeoOut): void {
  const v0 = out.nv, i0 = out.ni, a0 = r() * (TAU / 6), corner = [0, 1, 2, 3, 4, 5].map(() => 0.9 + 0.1 * r());
  const tilt = 0.03 * th.cuts * r(), face = r() * TAU, top = (a: number) => 1 - (tilt * (1 + Math.cos(a - face))) / 2;
  const cracks: number[] = [];
  for (let c = 0; c < th.cracks; c++) cracks.push(0.2 + 0.6 * r());
  cracks.sort((a, b) => a - b);
  let prev = ring(out, 6, a0, (j) => corner[j], () => -0.05, 0.9);
  for (const y of cracks) {
    const at = ring(out, 6, a0, (j) => corner[j] * 0.97, () => y, 0.6);
    band(out, prev, at, 6);
    prev = at;
  }
  const bevel = ring(out, 6, a0, (j) => corner[j], (_j, a) => top(a) - 0.05, 1);
  band(out, prev, bevel, 6);
  const rim = ring(out, 6, a0, (j) => corner[j] * 0.88, (_j, a) => top(a), 1.1);
  band(out, bevel, rim, 6);
  capTop(out, rim, 6, out.vert(0, 1 - tilt / 2, 0, 1.1, 0));
  out.normals(v0, i0);
}

/** A gas vent: a mound, a crusted rim and a dark crater floor, each with its own slope, rim height and lip lumps. 49 vertices. */
function vent(r: () => number, nz: number, th: Theme, out: GeoOut): void {
  const v0 = out.nv, i0 = out.ni, n = 12, lump = (a: number, y: number) => 1 - th.lump * valueNoise3(Math.cos(a) * 2, y * 2, Math.sin(a) * 2, nz);
  const midR = 0.58 + 0.14 * r(), midY = 0.35 + 0.15 * r(), rimR = 0.26 + 0.06 * r(), rimY = 0.86 + 0.06 * r();
  const inR = rimR * (0.6 + 0.15 * r()), floor = 0.45 + 0.25 * r(), a0 = r() * TAU;
  const base = ring(out, n, a0, (_j, a) => lump(a, 0), () => -0.05, 0.9);
  const mid = ring(out, n, a0, (_j, a) => midR * lump(a, 0.45), () => midY, 0.95, 0.3);
  const rim = ring(out, n, a0, (_j, a) => rimR * lump(a, 0.9) * (0.9 + 0.2 * r()), () => rimY + 0.03 * r(), 1, 1);
  const inner = ring(out, n, a0, () => inR, () => rimY - 0.04 - 0.04 * r(), 0.8, 1);
  band(out, base, mid, n);
  band(out, mid, rim, n);
  band(out, rim, inner, n);
  capTop(out, inner, n, out.vert(0, floor, 0, 0.45, 0));
  out.normals(v0, i0);
}

/**
 * A crag (mountain decor design, 4): the theme's bands, or one more, layers of rock stacked as boxes from y -0.3 (its
 * foot, sunk into the slope) to 1, each narrower than the one under it by the theme's cuts and shifted within it, each
 * its own tone (strata); a cracked theme darkens every other layer. Inside its unit box: x +-1, z +-BOX_W. 8 vertices a layer.
 */
function crag(r: () => number, th: Theme, out: GeoOut): void {
  const v0 = out.nv, i0 = out.ni, n = th.bands + (r() < 0.5 ? 0 : 1), step = 1.3 / n;
  let y = -0.3, hx = 0.97 + 0.03 * r(), hz = BOX_W * (0.85 + 0.15 * r()), cx = 0, cz = 0;
  for (let k = 0; k < n; k++) {
    const top = k === n - 1 ? 1 : -0.3 + step * (k + 1) + step * 0.5 * (r() - 0.5);
    const tone = 0.8 + 0.3 * r() - (th.cracks > 0 && k % 2 === 1 ? 0.15 : 0);
    box(out, cx - hx, y, cz - hz, cx + hx, top, cz + hz, tone);
    y = top;
    // The next layer narrower, shifted but inside this one.
    const nx = hx * (1 - 0.04 * th.cuts - 0.06 * r()), nz = hz * (1 - 0.02 * th.cuts - 0.04 * r());
    cx += (hx - nx) * (2 * r() - 1);
    cz += (hz - nz) * (2 * r() - 1);
    hx = nx;
    hz = nz;
  }
  out.normals(v0, i0);
}

/** An iron concretion: 1 to 4 fused balls inside its dome, the first the largest, with rust spots. */
function concretion(r: () => number, nz: number, th: Theme, out: GeoOut): void {
  const s = SPHERES[0], v0 = out.nv, i0 = out.ni;
  mound(r, out, 0.88 + 0.07 * r(), 0.9, 0.4);
  for (let b = 0, n = partsOf(r, th); b < n; b++) {
    let rad = b === 0 ? 0.52 + 0.1 * r() : 0.22 + 0.16 * r();
    const a = r() * TAU, y = b === 0 ? 0.45 : 0.45 * rad;
    const sx = b === 0 ? 0.9 + 0.15 * r() : 1, sz = b === 0 ? 0.9 + 0.15 * r() : 1, off = b === 0 ? 0.07 * r() : 0;
    // The first ball, widened and set off centre, stays inside the solid dome.
    if (b === 0) rad = Math.min(rad, (1.01 - Math.hypot(off, y)) / Math.max(sx, sz, 1));
    const far = b === 0 ? 0 : Math.min(0.4 + 0.2 * r(), Math.sqrt(Math.max(0, (0.98 - rad) ** 2 - y * y)));
    const cx = Math.cos(a) * (far + off), cz = Math.sin(a) * (far + off), first = out.nv;
    for (let i = 0; i < s.v.length; i += 3) {
      const x = s.v[i], yy = s.v[i + 1], z = s.v[i + 2], k = rad * (1 - th.lump * valueNoise3(x * 2 + b, yy * 2, z * 2, nz));
      out.vert(cx + x * k * sx, y + yy * k, cz + z * k * sz, 0.9 + 0.2 * valueNoise3(x * 5, yy * 5, z * 5, nz + b), 0.6 * smooth(0.6, 0.8, valueNoise3(x * 3, yy * 3, z * 3, nz + 17 + b)));
    }
    for (let i = 0; i < s.t.length; i += 3) out.tri(first + s.t[i], first + s.t[i + 1], first + s.t[i + 2]);
  }
  out.normals(v0, i0);
}

// A probe's body by theme: half length, half width (of BOX_W), height, chance of a wing, of a second wing, of an antenna.
const PROBE = [[0.9, 0.78, 0.98, 0.6, 0, 0.5], [0.84, 0.62, 0.96, 0.8, 0.5, 0.4], [0.95, 0.7, 0.95, 0.4, 0, 0.7], [0.76, 0.84, 0.97, 0.7, 0.3, 0.3]];

/**
 * An old probe: a dented, sheared body whose proportions follow the theme; an antenna on the −x end (metal) of its own
 * length and bend; one or two folded solar wings on the ±z sides (glassy) of their own length and tilt.
 */
function wreck(r: () => number, theme: number, body: GeoOut, glassy: GeoOut): void {
  const v0 = body.nv, i0 = body.ni, W = BOX_W, [len, wide, high, pWing, pTwo, pAnt] = PROBE[theme & 3], wb = wide + 0.04 * r(), h = high - 0.02 * r();
  box(body, -len, 0, -wb * W, len, h, wb * W, 0.95);
  const shear = (r() - 0.5) * 0.14;
  for (const c of [2, 3, 6, 7]) {
    const p = (v0 + c) * 3;
    body.pos[p] = body.pos[p] * (1 - 0.1 * r()) + shear;
    body.pos[p + 1] -= 0.05 * r();
    body.pos[p + 2] *= 1 - 0.1 * r();
  }
  if (r() < pAnt) {
    const top = 0.7 + 0.28 * r(), bend = (r() - 0.5) * 0.3 * W;
    box(body, -0.98, 0.3, -0.02, -0.94, top, 0.02, 0.8);
    box(body, -0.99, top - 0.06, bend - 0.08, -0.9, top + 0.02, bend + 0.08, 1.1);
  }
  body.normals(v0, i0);
  if (r() < pWing) {
    const wings = r() < pTwo ? 2 : 1;
    for (let k = 0; k < wings; k++) {
      const g0 = glassy.nv, gi = glassy.ni, sgn = k === 0 ? 1 : -1, x0 = -0.85 + 0.2 * r(), x1 = Math.min(len, x0 + 0.6 + 0.5 * r()), tilt = r() * 0.04 * W;
      box(glassy, x0, 0.15, Math.min(wb, 0.88) * W * (sgn > 0 ? 1 : -1) - (sgn > 0 ? 0 : 0.07 * W), x1, 0.85, Math.min(wb, 0.88) * W * (sgn > 0 ? 1 : -1) + (sgn > 0 ? 0.07 * W : 0), 1);
      for (let c = 0; c < 8; c++) if (c & 2) glassy.pos[(g0 + c) * 3 + 2] += sgn * tilt;
      glassy.normals(g0, gi);
    }
  }
}

/**
 * Draws one piece in unit space into `outs` by look (procedural decor design, 1 and 3), from its own seed, its kind,
 * its area's theme, its side (a geode's half), its size (the detail) and, for a rock look, its axes. Appends; the
 * caller resets the outs.
 */
export function genPiece(seed: number, kind: number, theme: number, side: number, size: number, ax: { y: number; z: number }, round: boolean, outs: readonly GeoOut[]): void {
  const r = mulberry32(seed ^ 0x2545f491), nz = seed & 0xffff, th = THEMES[kind][theme & 3], d = detailOf(size), out = outs[LOOK_OF[kind]];
  if (KINDS[kind].rockLook) return rockLook(r, nz, th, d, ax, round, kind, out);
  switch (kind) {
    case KIND.iceSpike: return spikes(r, th, out);
    case KIND.geode: return geode(r, nz, th, Math.max(1, d), side, out, outs[GLASSY]);
    case KIND.pillar: return pillar(r, nz, th, d, out);
    case KIND.basalt: return basalt(r, th, out);
    case KIND.vent: return vent(r, nz, th, out);
    case KIND.concretion: return concretion(r, nz, th, out);
    case KIND.crag: return crag(r, th, out);
    default: return wreck(r, theme, out, outs[GLASSY]);
  }
}
