import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import { Cargo } from './cargo';

/**
 * Blocks and ore thrown out of an inventory (throwing away design), on one heap where they fell. x, y, z is the ground
 * under its middle. Things are taken back from it on the equipment screen; no arm or mule touches it, and it never goes
 * by itself. One with nothing left is gone.
 */
export interface Heap extends Vec3 { cargo: Cargo }

const H = T.gear.heap;

/** m from a heap's middle to its foot, for the mass on it: a cone of loose rock, up to the widest one drawn. */
export const heapRadius = (kg: number): number => Math.max(H.radius[0], Math.min(H.radius[1], Math.cbrt((3 * kg) / (Math.PI * H.slope * H.density))));
export const heapHeight = (kg: number): number => heapRadius(kg) * H.slope;

/** The heap near a point that more thrown there joins, or null. */
export function heapAt(list: readonly Heap[], x: number, y: number, z: number, within: number = H.join): Heap | null {
  let best: Heap | null = null, bestD = within;
  for (const h of list) {
    const d = Math.hypot(h.x - x, h.z - z);
    if (d <= bestD && Math.abs(h.y - y) < H.level) (best = h), (bestD = d);
  }
  return best;
}

/** The heap whose edge is within `reach` of a point, the nearest; or null. */
export function heapNear(list: readonly Heap[], p: Vec3, reach: number): Heap | null {
  let best: Heap | null = null, bestD = reach;
  for (const h of list) {
    const d = Math.hypot(h.x - p.x, h.z - p.z) - heapRadius(h.cargo.kg());
    if (d <= bestD && Math.abs(h.y - p.y) < H.level) (best = h), (bestD = d);
  }
  return best;
}

/** Whether the view from `eye` along `dir` meets the heap. */
export function heapLooked(h: Heap, eye: Vec3, dir: Vec3): boolean {
  const kg = h.cargo.kg(), r = Math.max(0.5, heapRadius(kg) * 0.8), px = h.x - eye.x, py = h.y + heapHeight(kg) / 2 - eye.y, pz = h.z - eye.z;
  const t = px * dir.x + py * dir.y + pz * dir.z;
  return t > 0 && px * px + py * py + pz * pz - t * t <= r * r;
}

/** Where somebody at (x, z) must stand to be out of the heap: null when they are, or stand over it. */
export function outOfHeap(h: Heap, x: number, y: number, z: number): { x: number; z: number } | null {
  const kg = h.cargo.kg(), r = heapRadius(kg) * H.firm, dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz);
  if (d >= r || y > h.y + heapHeight(kg) * 0.7 || y < h.y - H.level) return null;
  return d < 1e-3 ? { x: h.x + r, z: h.z } : { x: h.x + (dx / d) * r, z: h.z + (dz / d) * r };
}

/** Where the ship's chute throws to: the points round it to try, straight out on the side away from the loading port first. */
export function chuteSpots(ship: { x: number; z: number; yaw: number }, footOut: number): { x: number; z: number }[] {
  return [0, 1].flatMap((ring) => H.turns.map((a) => {
    // The ship's −x side, turned by a.
    const out = footOut + H.out + ring * H.ring, lx = -Math.cos(a) * out, lz = Math.sin(a) * out, c = Math.cos(ship.yaw), s = Math.sin(ship.yaw);
    return { x: ship.x + lx * c + lz * s, z: ship.z - lx * s + lz * c };
  }));
}

const rnd = (k: number): number => {
  const v = Math.sin(k * 127.1 + 3.7) * 43758.5453;
  return v - Math.floor(v);
};

/** One rock of a heap as it is drawn: from its middle, `size` across; `key`: a block's material, or −the ore's slot. */
export interface HeapRock extends Vec3 { size: number; turn: number; key: number }

/** How many rocks stand for so much. */
export const rockCount = (kg: number): number => Math.round(Math.max(H.rocks[0], Math.min(H.rocks[1], H.rocks[0] + kg / H.perRock)));

/** The rocks of a heap: each kind in the share of its mass, and each lying where it did as the heap grows. */
export function heapRocks(cargo: Cargo): HeapRock[] {
  const kg = cargo.kg(), r = heapRadius(kg), h = heapHeight(kg);
  return Array.from({ length: kg > 0 ? rockCount(kg) : 0 }, (_, i) => {
    const out = Math.sqrt(rnd(i)), a = i * 2.399, size = r * (0.26 + 0.2 * rnd(i + 300));
    let left = rnd(i + 700) * kg, k = 0;
    while (k < cargo.stacks.length - 1 && (left -= cargo.stacks[k].kg) > 0) k++;
    const it = cargo.stacks[k].item, key = it.kind === 'block' ? it.material : it.kind === 'ore' ? -it.slot : 0;
    return { x: Math.cos(a) * out * r * 0.85, y: Math.max(size * 0.2, (1 - out) * h - size * 0.1), z: Math.sin(a) * out * r * 0.85, size, turn: rnd(i + 900) * 6.283, key };
  });
}

/** Rocks on their way to a heap: which are still in the air, and when the first left. */
interface Fall { from: Vec3; first: number; at: number }

/** Every heap's rocks as they lie or fall now, for the scene to draw. */
export class HeapRocks {
  readonly list: HeapRock[] = [];
  private readonly shapes = new Map<Heap, { kg: number; rocks: HeapRock[]; fall: Fall | null }>();
  private clock = 0;
  private drawn = '';

  /** Something was thrown on it from a point: its last rocks fly there. */
  thrown(h: Heap, from: Vec3, n: number): void {
    const s = this.shape(h);
    s.fall = { from: { ...from }, first: Math.max(0, s.rocks.length - Math.max(3, Math.min(H.falling, n))), at: this.clock };
    this.drawn = '';
  }

  private shape(h: Heap): { kg: number; rocks: HeapRock[]; fall: Fall | null } {
    const kg = h.cargo.kg(), had = this.shapes.get(h);
    if (had && had.kg === kg) return had;
    const s = { kg, rocks: heapRocks(h.cargo), fall: had?.fall ?? null };
    this.shapes.set(h, s);
    return s;
  }

  /** Works the rocks out again; whether anything is to be drawn anew. */
  step(dt: number, heaps: readonly Heap[]): boolean {
    this.clock += dt;
    for (const h of this.shapes.keys()) if (!heaps.includes(h)) this.shapes.delete(h);
    let falling = false;
    for (const h of heaps) {
      const s = this.shape(h);
      if (s.fall && this.clock - s.fall.at > H.fallSeconds + H.falling * H.apart) (s.fall = null), (this.drawn = '');
      falling ||= !!s.fall;
    }
    const key = heaps.map((h) => `${h.x},${h.y},${h.z},${h.cargo.kg()}`).join('|');
    if (!falling && key === this.drawn) return false;
    this.drawn = falling ? '' : key || 'none';
    if (!falling && !key && !this.list.length) return false;
    this.list.length = 0;
    for (const h of heaps) {
      const { rocks, fall } = this.shape(h);
      rocks.forEach((r, i) => {
        const to = { x: h.x + r.x, y: h.y + r.y, z: h.z + r.z };
        if (!fall || i < fall.first) return void this.list.push({ ...r, ...to });
        const u = (this.clock - fall.at - (i - fall.first) * H.apart) / H.fallSeconds, f = fall.from;
        if (u <= 0) return;
        const v = Math.min(1, u), size = r.size * (0.4 + 0.6 * v);
        this.list.push({ ...r, x: f.x + (to.x - f.x) * v, y: f.y + (to.y - f.y) * v * v, z: f.z + (to.z - f.z) * v, size, turn: r.turn + (1 - v) * 6 });
      });
    }
    return true;
  }
}

export const heapJSON = (h: Heap): unknown => ({ x: h.x, y: h.y, z: h.z, cargo: h.cargo.toJSON() });
/** The saved heaps (none in a ground from before there were any); throws on anything wrong. */
export function heapsOf(j: unknown): Heap[] {
  if (j === undefined) return [];
  if (!Array.isArray(j)) throw new Error('heaps');
  return j.map((o: Record<string, unknown> | null) => {
    if (!o || ![o.x, o.y, o.z].every((v) => typeof v === 'number' && Number.isFinite(v))) throw new Error('heaps');
    const cargo = Cargo.fromJSON(o.cargo);
    if (cargo.stacks.some((s) => s.item.kind === 'item')) throw new Error('heaps');
    return { x: o.x as number, y: o.y as number, z: o.z as number, cargo };
  });
}
