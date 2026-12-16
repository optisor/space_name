import { TUNING as T } from '../data/tuning';
import { NO_OWNER, type Drop, type Drops } from '../voxel/drops';
import type { Vec3 } from '../voxel/solidity';
import { DIRS, type Belt } from './base';

/** The owner a drop riding a belt reports (conveyor belts, 6). */
export const BELT_OWNER = -2;

/** What the belts use of the drops. */
export type BeltDrops = Pick<Drops, 'putHeld' | 'transfer' | 'letGo' | 'owner'>;

/** A rider as a save keeps it: the belt metre it is on, what it is (an item, as the arms see it, plus an ore lump's tonnes) and how far along. */
export interface RiderSave { id: number; item: unknown; progress: number }

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/**
 * The belt metres as a graph, and what rides them (conveyor belts, 5 and 6). Pure: tests use plain belt lists. A rider
 * is a drop held and claimed by BELT_OWNER; each metre carries at most one, `progress` of the way (0..1) from its top
 * middle to the next metre's. The run graph is rebuilt only in `rebuild`; `step` allocates nothing.
 */
export class BeltNet {
  private ids: number[] = [];
  private nxt = new Int32Array(0);
  private hasIn = new Uint8Array(0);
  /** Each metre's top middle (a) and its next's (b; its own for an end). */
  private ax = new Float64Array(0);
  private ay = new Float64Array(0);
  private az = new Float64Array(0);
  private bx = new Float64Array(0);
  private by = new Float64Array(0);
  private bz = new Float64Array(0);
  /** The metres from the end back to the starts, so a queue moves on from its head. Loops come last. */
  private order = new Int32Array(0);
  private rider: (Drop | null)[] = [];
  private prog = new Float64Array(0);
  private drops: BeltDrops | null = null;

  /**
   * The graph of a belt list: a metre's next is the belt one step along its direction at the same height, else a step
   * up, else down. A rider whose metre is gone is let go where it is, unclaimed, into the drops last given.
   */
  rebuild(belts: readonly Belt[]): void {
    const n = belts.length, H = T.belts.height;
    // What rides stays with its metre by id.
    const kept = new Map<number, { d: Drop; p: number }>();
    for (let i = 0; i < this.ids.length; i++) {
      const d = this.rider[i];
      if (d) kept.set(this.ids[i], { d, p: this.prog[i] });
    }
    const cell = new Map<string, number>();
    belts.forEach((b, i) => cell.set(`${b.x},${b.y},${b.z}`, i));
    this.ids = belts.map((b) => b.id);
    this.nxt = new Int32Array(n).fill(-1);
    this.hasIn = new Uint8Array(n);
    this.ax = new Float64Array(n);
    this.ay = new Float64Array(n);
    this.az = new Float64Array(n);
    this.bx = new Float64Array(n);
    this.by = new Float64Array(n);
    this.bz = new Float64Array(n);
    this.rider = new Array<Drop | null>(n).fill(null);
    this.prog = new Float64Array(n);
    belts.forEach((b, i) => {
      const [dx, dz] = DIRS[b.dir];
      for (const dy of [0, 1, -1]) {
        const j = cell.get(`${b.x + dx},${b.y + dy},${b.z + dz}`);
        if (j === undefined) continue;
        const [ex, ez] = DIRS[belts[j].dir];
        // Not one pointing straight back at this metre.
        if (belts[j].x + ex === b.x && belts[j].z + ez === b.z) continue;
        this.nxt[i] = j;
        this.hasIn[j] = 1;
        break;
      }
    });
    belts.forEach((b, i) => {
      this.ax[i] = b.x + 0.5;
      this.ay[i] = b.y + H;
      this.az[i] = b.z + 0.5;
    });
    for (let i = 0; i < n; i++) {
      const j = this.nxt[i] < 0 ? i : this.nxt[i];
      this.bx[i] = this.ax[j];
      this.by[i] = this.ay[j];
      this.bz[i] = this.az[j];
    }
    // Steps to the end (Infinity round a loop), then from the nearest end back.
    const depth = new Array<number>(n).fill(Infinity);
    for (let i = 0; i < n; i++) {
      let j = i, k = 0;
      while (this.nxt[j] >= 0 && k <= n) (j = this.nxt[j], k++);
      if (this.nxt[j] < 0) depth[i] = k;
    }
    this.order = Int32Array.from(depth.map((_, i) => i).sort((a, b) => depth[a] - depth[b] || a - b));
    for (let i = 0; i < n; i++) {
      const r = kept.get(this.ids[i]);
      if (!r) continue;
      this.rider[i] = r.d;
      this.prog[i] = this.nxt[i] < 0 ? 0 : r.p;
      kept.delete(this.ids[i]);
    }
    for (const r of kept.values()) this.drops?.letGo(r.d, BELT_OWNER);
  }

  /** Rebuilds for a new visit and remakes the riders from the belts' saved ones, as held drops of `drops`. */
  load(belts: readonly Belt[], drops: BeltDrops): void {
    this.ids = [];
    this.drops = drops;
    this.rebuild(belts);
    const at = { x: 0, y: 0, z: 0 };
    belts.forEach((b, i) => {
      const s = b.rider?.item as Record<string, unknown> | null | undefined;
      if (!s || typeof s !== 'object' || !isNum(b.rider?.progress)) return;
      const kind = s.kind;
      if (kind !== 'block' && kind !== 'ore') return;
      const material = isNum(s.material) ? s.material : 0, slot = isNum(s.slot) ? s.slot : 0, tonnes = isNum(s.tonnes) ? s.tonnes : 0;
      this.top(i, at);
      const d = drops.putHeld(kind, material, slot, tonnes, at, BELT_OWNER);
      this.rider[i] = d;
      this.prog[i] = this.nxt[i] < 0 ? 0 : Math.min(1, Math.max(0, b.rider!.progress));
      this.place(i);
    });
  }

  /** The riders for a save, each as the belt metre's id, its item and its progress. */
  riders(): readonly RiderSave[] {
    const out: RiderSave[] = [];
    this.rider.forEach((d, i) => {
      if (!d) return;
      const item = d.kind === 'block' ? { kind: 'block', material: d.material } : { kind: 'ore', slot: d.slot, material: d.material, tonnes: d.tonnes };
      out.push({ id: this.ids[i], item, progress: this.prog[i] });
    });
    return out;
  }

  next(i: number): number {
    return this.nxt[i];
  }

  /** A start: nothing points into it. */
  isStart(i: number): boolean {
    return this.hasIn[i] === 0;
  }

  /** An end: it has no next. */
  isEnd(i: number): boolean {
    return this.nxt[i] < 0;
  }

  /** A metre's top middle, written into `out`. */
  top(i: number, out: Vec3): Vec3 {
    out.x = this.ax[i];
    out.y = this.ay[i];
    out.z = this.az[i];
    return out;
  }

  /**
   * Puts a drop the arm `fromKey` holds onto a free start; it passes to BELT_OWNER. False when the start is taken, the
   * drop is not held, or `fromKey` is not the arm holding it (a drop already riding is the belt's, not any arm's).
   */
  accept(d: Drop, i: number, fromKey: number): boolean {
    if (!this.drops || i < 0 || i >= this.ids.length || !this.isStart(i) || this.rider[i] || !d.held) return false;
    if (fromKey === NO_OWNER || fromKey === BELT_OWNER || !this.drops.transfer(d, fromKey, BELT_OWNER)) return false;
    this.rider[i] = d;
    this.prog[i] = 0;
    this.place(i);
    return true;
  }

  /** Whether a rider is on metre i, and the rider there (or null). */
  taken(i: number): boolean {
    return !!this.rider[i];
  }

  riderAt(i: number): Drop | null {
    return this.rider[i] ?? null;
  }

  /** The belt id of metre i, and the metre of a belt id (−1 when it has none). */
  idAt(i: number): number {
    return this.ids[i];
  }

  indexOf(id: number): number {
    return this.ids.indexOf(id);
  }

  /** How many metres the graph has. */
  get length(): number {
    return this.ids.length;
  }

  /** The rider waiting on an end, or null. */
  endRider(i: number): Drop | null {
    return this.nxt[i] < 0 ? this.rider[i] ?? null : null;
  }

  /** Hands an end's waiting rider to an arm: its claim and hold move to `toKey` and it leaves the belt. */
  release(d: Drop, toKey: number): boolean {
    const i = this.rider.indexOf(d);
    if (i < 0 || !this.drops || this.nxt[i] >= 0 || !this.drops.transfer(d, BELT_OWNER, toKey)) return false;
    this.rider[i] = null;
    return true;
  }

  /** A metre is taken back: its rider is let go where it is, unclaimed, and falls to rest. */
  drop(i: number, drops: BeltDrops): void {
    const d = this.rider[i];
    if (!d) return;
    drops.letGo(d, BELT_OWNER);
    this.rider[i] = null;
  }

  /** Moves the riders on by dt seconds, the head of each queue first, and writes where their drops are. Allocates nothing. */
  step(dt: number, drops: BeltDrops): void {
    this.drops = drops;
    const adv = dt * T.belts.speed;
    for (let k = 0; k < this.order.length; k++) {
      let i = this.order[k];
      const d = this.rider[i];
      if (!d) continue;
      const j = this.nxt[i];
      if (j < 0) this.prog[i] = 0;
      else {
        let p = this.prog[i] + adv;
        if (this.rider[j]) {
          // Held up behind a rider: it comes no nearer than a metre behind it.
          p = Math.min(p, Math.max(this.prog[i], this.prog[j]));
        } else if (p >= 1) {
          this.rider[j] = d;
          this.rider[i] = null;
          this.prog[j] = this.nxt[j] < 0 ? 0 : Math.min(1, p - 1);
          i = j;
          p = this.prog[j];
        }
        this.prog[i] = p;
      }
      this.place(i);
    }
  }

  /** Writes a metre's rider where its progress puts it: on the path from this metre's top to the next's, half a drop up. */
  private place(i: number): void {
    const d = this.rider[i];
    if (!d) return;
    const p = this.prog[i];
    d.x = this.ax[i] + (this.bx[i] - this.ax[i]) * p;
    d.y = this.ay[i] + (this.by[i] - this.ay[i]) * p + T.blockDig.dropSize / 2;
    d.z = this.az[i] + (this.bz[i] - this.az[i]) * p;
  }
}
