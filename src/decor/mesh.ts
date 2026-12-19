import { GeoOut, LOOKS, genPiece } from './gen';
import { KINDS } from './kinds';
import { CY, H, KIND_AT, LIFT, R, SHADE, SIZE, STRIDE, X, Y, Z, pieceQuat } from './shape';
import { axesOf, pieceSeed, sideOf, themeOf } from './themes';

/** A kind's colours in linear RGB (0 to 1): its body and its accent. */
export interface Painter {
  base(kind: number): readonly number[];
  accent(kind: number): readonly number[];
}

const q8 = (v: number): number => Math.round(Math.min(1, Math.max(0, v)) * 255);
const n8 = (v: number): number => Math.round(Math.min(1, Math.max(-1, v)) * 127);

/**
 * Buffers start empty and grow on demand, so a square with few pieces holds little.
 * Pieces of one look placed in the world (procedural decor design, 4): positions, 8-bit normals and colours,
 * triangles, and per piece its id, its middle (x, z), its vertex range (vs, vc) and its index range (is, ic).
 */
export class MeshOut {
  pos = new Float32Array(0);
  nrm = new Int8Array(0);
  col = new Uint8Array(0);
  idx = new Uint32Array(0);
  nv = 0;
  ni = 0;
  readonly ids: number[] = [];
  readonly xz: number[] = [];
  readonly vs: number[] = [];
  readonly vc: number[] = [];
  readonly is: number[] = [];
  readonly ic: number[] = [];

  /**
   * Appends a unit-space part, scaled by (sx, sy, sz), turned by the quaternion q and moved to (px, py, pz); coloured
   * base × shade × tone, mixed toward accent by its accent share; recorded under id with its middle (mx, mz).
   */
  add(id: number, mx: number, mz: number, g: GeoOut, px: number, py: number, pz: number, q: ArrayLike<number>,
    sx: number, sy: number, sz: number, base: readonly number[], accent: readonly number[], shade: number): void {
    this.room(g.nv, g.ni);
    const v0 = this.nv, i0 = this.ni, qx = q[0], qy = q[1], qz = q[2], qw = q[3];
    for (let v = 0; v < g.nv; v++) {
      const s = v * 3, d = (v0 + v) * 3;
      // Position: scale, then turn (v + w·t + q × t with t = 2 q × v), then move.
      let x = g.pos[s] * sx, y = g.pos[s + 1] * sy, z = g.pos[s + 2] * sz;
      let tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
      this.pos[d] = x + qw * tx + (qy * tz - qz * ty) + px;
      this.pos[d + 1] = y + qw * ty + (qz * tx - qx * tz) + py;
      this.pos[d + 2] = z + qw * tz + (qx * ty - qy * tx) + pz;
      // Normal: divided by the scale, normalised, turned.
      x = g.nrm[s] / sx;
      y = g.nrm[s + 1] / sy;
      z = g.nrm[s + 2] / sz;
      const l = Math.hypot(x, y, z) || 1;
      x /= l;
      y /= l;
      z /= l;
      tx = 2 * (qy * z - qz * y);
      ty = 2 * (qz * x - qx * z);
      tz = 2 * (qx * y - qy * x);
      this.nrm[d] = n8(x + qw * tx + (qy * tz - qz * ty));
      this.nrm[d + 1] = n8(y + qw * ty + (qz * tx - qx * tz));
      this.nrm[d + 2] = n8(z + qw * tz + (qx * ty - qy * tx));
      const t = g.tone[v] * shade, a = g.acc[v];
      this.col[d] = q8(base[0] * t * (1 - a) + accent[0] * a);
      this.col[d + 1] = q8(base[1] * t * (1 - a) + accent[1] * a);
      this.col[d + 2] = q8(base[2] * t * (1 - a) + accent[2] * a);
    }
    for (let i = 0; i < g.ni; i++) this.idx[i0 + i] = g.idx[i] + v0;
    this.nv += g.nv;
    this.ni += g.ni;
    this.ids.push(id);
    this.xz.push(mx, mz);
    this.vs.push(v0);
    this.vc.push(g.nv);
    this.is.push(i0);
    this.ic.push(g.ni);
  }

  /** Copies the pieces of another list that `keep` keeps, their triangles moved onto their new vertex range. */
  append(o: MeshOut, keep: (id: number) => boolean): void {
    for (let k = 0; k < o.ids.length; k++) {
      if (!keep(o.ids[k])) continue;
      const vs = o.vs[k], vc = o.vc[k], is = o.is[k], ic = o.ic[k];
      this.room(vc, ic);
      const v0 = this.nv, shift = v0 - vs;
      this.pos.set(o.pos.subarray(vs * 3, (vs + vc) * 3), v0 * 3);
      this.nrm.set(o.nrm.subarray(vs * 3, (vs + vc) * 3), v0 * 3);
      this.col.set(o.col.subarray(vs * 3, (vs + vc) * 3), v0 * 3);
      for (let i = 0; i < ic; i++) this.idx[this.ni + i] = o.idx[is + i] + shift;
      this.ids.push(o.ids[k]);
      this.xz.push(o.xz[2 * k], o.xz[2 * k + 1]);
      this.vs.push(v0);
      this.vc.push(vc);
      this.is.push(this.ni);
      this.ic.push(ic);
      this.nv += vc;
      this.ni += ic;
    }
  }

  private room(nv: number, ni: number): void {
    if ((this.nv + nv) * 3 > this.pos.length) {
      const n = Math.max(this.pos.length * 2, (this.nv + nv) * 3, 768), pos = new Float32Array(n), nrm = new Int8Array(n), col = new Uint8Array(n);
      pos.set(this.pos);
      nrm.set(this.nrm);
      col.set(this.col);
      this.pos = pos;
      this.nrm = nrm;
      this.col = col;
    }
    if (this.ni + ni > this.idx.length) {
      const idx = new Uint32Array(Math.max(this.idx.length * 2, this.ni + ni, 1536));
      idx.set(this.idx);
      this.idx = idx;
    }
  }
}

/** One empty list per look. */
export const newOuts = (): MeshOut[] => Array.from({ length: LOOKS }, () => new MeshOut());

/** The lists of several squares joined, look by look, leaving out the pieces `keep` refuses (broken, moved away). */
export function joinOuts(parts: Iterable<readonly MeshOut[]>, keep: (id: number) => boolean): MeshOut[] {
  const outs = newOuts();
  for (const p of parts) for (let l = 0; l < LOOKS; l++) outs[l].append(p[l], keep);
  return outs;
}

/** Where a piece's unit shape is anchored: a rock look's drawn middle, any other kind's foot. */
export function anchorOf(a: ArrayLike<number>, o: number, out: number[]): number[] {
  out[0] = a[o + X];
  out[1] = KINDS[a[o + KIND_AT]].rockLook ? a[o + CY] : a[o + Y] + a[o + LIFT];
  out[2] = a[o + Z];
  return out;
}

const SCRATCH = Array.from({ length: LOOKS }, () => new GeoOut());
const QUAT: [number, number, number, number] = [0, 0, 0, 1], IDENT = [0, 0, 0, 1], AT = [0, 0, 0], AX = { y: 1, z: 1 };

/** Generates the piece at offset o (id `id`) and places it into `outs` by look (procedural decor design, 4). */
export function drawPiece(a: ArrayLike<number>, o: number, id: number, seed: number, round: boolean, paint: Painter,
  turn: ArrayLike<number> | null, outs: readonly MeshOut[], local = false): void {
  for (const s of SCRATCH) s.reset();
  const kind = a[o + KIND_AT], rock = KINDS[kind].rockLook;
  genPiece(pieceSeed(seed, id), kind, themeOf(a, o), sideOf(a, o), a[o + SIZE], rock ? axesOf(a, o) : AX, round, SCRATCH);
  const q = local ? IDENT : turn ?? pieceQuat(a, o, QUAT);
  if (local) AT[0] = AT[1] = AT[2] = 0;
  else anchorOf(a, o, AT);
  const sx = rock ? a[o + SIZE] / 2 : a[o + R], sy = rock ? a[o + SIZE] / 2 : a[o + H];
  for (let look = 0; look < LOOKS; look++) {
    const g = SCRATCH[look];
    if (g.ni) outs[look].add(id, a[o + X], a[o + Z], g, AT[0], AT[1], AT[2], q, sx, sy, sx, paint.base(kind), paint.accent(kind), a[o + SHADE]);
  }
}

/** Every piece of a list (STRIDE floats each, with its ids), each with its own turn when `turn` gives one. */
export function drawPieces(data: Float32Array, ids: ArrayLike<number>, seed: number, round: boolean, paint: Painter,
  turn: ((i: number) => ArrayLike<number> | null) | null, outs: readonly MeshOut[]): void {
  for (let i = 0; i < ids.length; i++) drawPiece(data, i * STRIDE, ids[i], seed, round, paint, turn ? turn(i) : null, outs);
}
