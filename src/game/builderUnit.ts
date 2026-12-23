import { RECIPES, RECIPE_IDS, accepts, isRecipeId, type RecipeId } from '../data/recipes';
import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import type { Cargo } from './cargo';
import { ArmInput } from './machineArm';
import { itemKg, type ItemKind } from './mass';

const BU = T.base.builder;
const EPS = 1e-9;

/**
 * Where a job's block goes (conveyor belts, 10): the outbox its arm puts onto a belt, or the tray. 'tray' is what nobody
 * chose: such a block goes back to a store by itself once a belt leads from the builder to one (material network), and
 * 'keep' is the tray as you chose it, where the block stays.
 */
export type JobOut = 'tray' | 'belt' | 'keep';
const isOut = (v: unknown): v is JobOut => v === 'tray' || v === 'belt' || v === 'keep';
/** The job the builder is working on: its recipe, the real seconds left, and `out` unless it is 'tray'. */
export interface Job { recipe: RecipeId; left: number; out?: 'belt' | 'keep' }
export interface BuilderJSON {
  v: 1; x: number; y: number; z: number; yaw: number; queue: RecipeId[]; job: Job | null; tray: Record<RecipeId, number>;
  input?: ReturnType<Cargo['toJSON']>; out?: JobOut[]; outbox?: ReturnType<Cargo['toJSON']>;
  /** How many of the tray's blocks stay there; left out when none. */
  kept?: Record<RecipeId, number>;
}

/** Blocks of one material held across the sources. */
export function held(material: number, sources: readonly Cargo[]): number {
  return sources.reduce((n, c) => n + c.count(material), 0);
}

/** Blocks a recipe accepts held across the sources. */
export function available(r: RecipeId, sources: readonly Cargo[]): number {
  let n = 0;
  for (const c of sources) for (const s of c.stacks) if (s.item.kind === 'block' && accepts(r, s.item.material)) n += s.count;
  return n;
}

/** How many blocks of a recipe the sources hold the inputs for now. */
export const canMake = (r: RecipeId, sources: readonly Cargo[]): number => Math.floor(available(r, sources) / RECIPES[r].count);

/** Takes one job's inputs, in source order and stack order within a source; all or nothing. */
function takeInputs(r: RecipeId, sources: readonly Cargo[]): boolean {
  let need = RECIPES[r].count;
  if (available(r, sources) < need) return false;
  for (const c of sources) {
    for (const s of [...c.stacks]) {
      if (s.item.kind !== 'block' || !accepts(r, s.item.material)) continue;
      const m = s.item.material;
      while (need > 0 && c.take(m)) need--;
      if (need === 0) return true;
    }
  }
  return need === 0;
}

const emptyTray = (): Record<RecipeId, number> => ({ brick: 0, glass: 0, cutStone: 0 });

/**
 * The builder unit (base part 1b, 3): an outside machine with its own panel and battery. Jobs wait in a queue; the
 * first whose inputs are at hand starts and takes them; finished blocks go to the tray, with no limit, or for a Belt job
 * (or by themselves, when a belt leads back to a store) to the outbox, which its arm puts onto belts (conveyor belts, 10).
 */
export class BuilderUnit {
  queue: RecipeId[] = [];
  /** Where each queued job's block goes, in step with `queue`. */
  out: JobOut[] = [];
  job: Job | null = null;
  readonly tray: Record<RecipeId, number> = emptyTray();
  /** How many of the tray's blocks you chose the tray for: these stay. */
  readonly kept: Record<RecipeId, number> = emptyTray();
  /** Whether a belt leads from its arm to a store (material network), as its arm last found; not saved. */
  returns = false;
  /** What its arm brought (machine arms design, 2): the first of its sources. */
  input = new ArmInput();
  /** Belt jobs' finished blocks, waiting for its arm to put them onto a belt: no limit. */
  outbox = new ArmInput();
  /** Scratch for `wanted`: the input's blocks left per stack while they are shared out, and which extra blocks are used. */
  private readonly share: number[] = [];
  private readonly used: boolean[] = [];
  /** How many blocks of the material last asked about the queue is short of. */
  private shortN = 0;

  constructor(readonly x: number, readonly y: number, readonly z: number, readonly yaw: number) {}

  /** Queues up to n jobs, to the queue's limit, their blocks going `out`; returns how many were queued. */
  enqueue(r: RecipeId, n: number, out: JobOut = 'tray'): number {
    const k = Math.max(0, Math.min(Math.floor(n), BU.queueMax - this.queue.length));
    for (let i = 0; i < k; i++) {
      this.queue.push(r);
      this.out.push(out);
    }
    return k;
  }

  /** Whether a job with this `out` sends its block onto a belt, as things stand. */
  goesOut(out: JobOut | undefined): boolean {
    return out === 'belt' || (this.returns && out !== 'keep');
  }

  /** Switches queued job i between the tray and the belt; nothing for no such job. */
  flip(i: number): void {
    if (i >= 0 && i < this.out.length) this.out[i] = !this.goesOut(this.out[i]) ? 'belt' : this.returns ? 'keep' : 'tray';
  }

  /** Puts a made block in the outbox, for its arm to put onto a belt. */
  private toBelt(r: RecipeId): void {
    const item: ItemKind = { kind: 'block', material: RECIPES[r].output };
    this.outbox.put.add(item, itemKg(item));
  }

  /** Drops the waiting jobs (the running one finishes); returns how many. */
  clear(): number {
    const n = this.queue.length;
    this.queue = [];
    this.out = [];
    return n;
  }

  /**
   * Whether its arm should bring a block of `material` (machine arms design, 2): the queued jobs, in order, are given the
   * input's blocks as a job start takes them; the first job still short that takes `material` gives its index (the
   * arm's rank). −1 when no job is short of it, so the arm never brings more than the queue needs. The first `extraN`
   * materials of `extra` are blocks on their way (riding a belt to it, in a claw), shared out after the input's.
   * Allocates nothing.
   */
  wanted(material: number, extra: readonly number[] | null = null, extraN = 0): number {
    let first = -1;
    this.shortN = 0;
    const st = this.input.put.stacks, sh = this.share, used = this.used;
    for (let i = 0; i < st.length; i++) sh[i] = st[i].item.kind === 'block' ? st[i].count : 0;
    for (let i = 0; i < extraN; i++) used[i] = false;
    for (let j = 0; j < this.queue.length; j++) {
      const r = this.queue[j];
      let need = RECIPES[r].count;
      for (let i = 0; i < st.length && need > 0; i++) {
        const it = st[i].item;
        if (it.kind !== 'block' || !accepts(r, it.material)) continue;
        const k = Math.min(need, sh[i]);
        sh[i] -= k;
        need -= k;
      }
      for (let i = 0; i < extraN && need > 0; i++) {
        if (used[i] || !accepts(r, extra![i])) continue;
        used[i] = true;
        need--;
      }
      if (need > 0 && accepts(r, material)) {
        if (first < 0) first = j;
        this.shortN += need;
      }
    }
    return first;
  }

  /** How many blocks of `material` its queue is short of, counting as `wanted` does. */
  short(material: number, extra: readonly number[] | null = null, extraN = 0): number {
    this.wanted(material, extra, extraN);
    return this.shortN;
  }

  /** Runs dt real seconds: starts jobs whose inputs are at hand, finishes them into the tray; returns what finished. */
  step(dt: number, sources: readonly Cargo[]): RecipeId[] {
    const done: RecipeId[] = [];
    let t = Math.max(0, dt);
    // What was made before there was a belt back to a store goes back too.
    if (this.returns) {
      for (const r of RECIPE_IDS) for (; this.tray[r] > this.kept[r]; this.tray[r]--) this.toBelt(r);
    }
    for (;;) {
      if (!this.job) {
        const i = this.queue.findIndex((r) => takeInputs(r, sources));
        if (i < 0) break;
        const r = this.queue[i], out = this.out[i];
        this.queue.splice(i, 1);
        this.out.splice(i, 1);
        this.job = out !== 'tray' ? { recipe: r, left: RECIPES[r].seconds, out } : { recipe: r, left: RECIPES[r].seconds };
      }
      if (t <= 0) break;
      const use = Math.min(t, this.job.left);
      this.job.left -= use;
      t -= use;
      if (this.job.left > EPS) break;
      if (this.goesOut(this.job.out)) this.toBelt(this.job.recipe);
      else {
        this.tray[this.job.recipe]++;
        if (this.job.out === 'keep') this.kept[this.job.recipe]++;
      }
      done.push(this.job.recipe);
      this.job = null;
    }
    return done;
  }

  /**
   * "Take all": each tray block, in card order, then the outbox's, then (with no job queued) what the arm brought, while
   * `into` takes it; returns how many moved.
   */
  takeAll(into: (item: ItemKind, kg: number) => boolean): number {
    let n = 0;
    for (const r of RECIPE_IDS) {
      const item: ItemKind = { kind: 'block', material: RECIPES[r].output };
      const kg = itemKg(item);
      while (this.tray[r] > 0 && into(item, kg)) {
        this.tray[r]--;
        this.kept[r] = Math.min(this.kept[r], this.tray[r]);
        n++;
      }
    }
    n += takeStacks(this.outbox.put, into);
    // With no job waiting, blocks the arm brought that no job will use come back too.
    if (!this.queue.length) n += takeStacks(this.input.put, into);
    return n;
  }

  trayCount(): number {
    return RECIPE_IDS.reduce((n, r) => n + this.tray[r], 0);
  }

  /** What "Take all" would hand back now: the tray, the outbox, and (with no job queued) the blocks the arm brought. */
  takeable(): number {
    let n = this.trayCount();
    for (const s of this.outbox.put.stacks) n += s.count;
    if (!this.queue.length) for (const s of this.input.put.stacks) n += s.count;
    return n;
  }

  toJSON(): BuilderJSON {
    return {
      v: 1, x: this.x + 0, y: this.y + 0, z: this.z + 0, yaw: this.yaw + 0, queue: [...this.queue],
      job: this.job ? { ...this.job } : null, tray: { ...this.tray }, input: this.input.toJSON(), out: [...this.out],
      outbox: this.outbox.toJSON(), ...(RECIPE_IDS.some((r) => this.kept[r] > 0) ? { kept: { ...this.kept } } : {}),
    };
  }

  /** Rebuilds a builder unit, checking every field; a job is held to today's recipe time. */
  static fromJSON(j: unknown): BuilderUnit {
    const bad = () => new Error('Builder unit is corrupt');
    const o = j as Partial<BuilderJSON> | null;
    const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
    if (!o || typeof o !== 'object' || o.v !== 1 || ![o.x, o.y, o.z, o.yaw].every(fin)) throw bad();
    if (!Array.isArray(o.queue) || !o.queue.every(isRecipeId) || o.queue.length > BU.queueMax) throw bad();
    const u = new BuilderUnit(o.x as number, o.y as number, o.z as number, o.yaw as number);
    u.queue = [...o.queue];
    // Older records have no outs: every job is for the tray.
    if (o.out === undefined) u.out = o.queue.map((): JobOut => 'tray');
    else if (!Array.isArray(o.out) || o.out.length !== o.queue.length || !o.out.every(isOut)) throw bad();
    else u.out = [...o.out];
    if (o.job !== null) {
      const jb = o.job as Partial<Job> | undefined;
      if (!jb || !isRecipeId(jb.recipe) || !fin(jb.left) || jb.left < 0 || (jb.out !== undefined && jb.out !== 'belt' && jb.out !== 'keep')) throw bad();
      u.job = { recipe: jb.recipe, left: Math.min(jb.left, RECIPES[jb.recipe].seconds) };
      if (jb.out) u.job.out = jb.out;
    }
    const tray = o.tray as Partial<Record<RecipeId, unknown>> | undefined;
    if (!tray || typeof tray !== 'object') throw bad();
    for (const r of RECIPE_IDS) {
      const n = tray[r];
      if (!Number.isInteger(n) || (n as number) < 0) throw bad();
      u.tray[r] = n as number;
      const k = o.kept === undefined ? 0 : (o.kept as Partial<Record<RecipeId, unknown>> | null)?.[r];
      if (!Number.isInteger(k) || (k as number) < 0 || (k as number) > (n as number)) throw bad();
      u.kept[r] = k as number;
    }
    // Older records have no input or outbox: they start empty. They hold blocks only.
    const blocks = (j: unknown): ArmInput => {
      let input: ArmInput;
      try {
        input = ArmInput.fromJSON(j);
      } catch {
        throw bad();
      }
      if (!input.put.stacks.every((s) => s.item.kind === 'block')) throw bad();
      return input;
    };
    if (o.input !== undefined) u.input = blocks(o.input);
    if (o.outbox !== undefined) u.outbox = blocks(o.outbox);
    return u;
  }
}

/** Takes a cargo's stacks out, last first, one at a time while `into` takes them; how many moved. */
function takeStacks(c: Cargo, into: (item: ItemKind, kg: number) => boolean): number {
  let n = 0;
  for (let i = c.stacks.length - 1; i >= 0; i--) {
    const s = c.stacks[i], kg = s.kg / s.count;
    while (c.stacks[i] === s && into(s.item, kg)) {
      c.takeAt(i, 1);
      n++;
    }
  }
  return n;
}

/** Where the builder stands: its middle on the ground, and its turn. */
export interface Spot { x: number; y: number; z: number; yaw: number }

/**
 * Where the lander unloads the builder (base part 1b, 3): the nearest whole-metre point within `search` of
 * the point `fromLander` out on the door side (+z) from the lander's point rounded to whole metres, at least landerClear
 * from the lander's real point, whose ground under the box's
 * corners and middle slopes under maxSlope; else the least sloped. It stands on the highest of that ground, its front
 * (+z of its frame, the tray) turned toward the lander. A spot where it would not `fit` (the loading port there) is passed
 * over. Null when no candidate has known ground.
 */
export function builderSpot(ground: (x: number, z: number) => number, lander: Vec3, fits: (s: Spot) => boolean = () => true): Spot | null {
  const [w, , d] = BU.size;
  const tx = Math.round(lander.x), tz = Math.round(lander.z) + BU.fromLander, r = BU.search;
  const cands: [number, number][] = [];
  for (let dz = -r; dz <= r; dz++)
    for (let dx = -r; dx <= r; dx++) {
      if (Math.hypot(dx, dz) > r + EPS) continue;
      const x = tx + dx, z = tz + dz;
      if (Math.hypot(x - lander.x, z - lander.z) < T.base.landerClear) continue;
      cands.push([x, z]);
    }
  // A stable sort: equally near candidates keep the order they were listed in.
  cands.sort((a, b) => Math.hypot(a[0] - tx, a[1] - tz) - Math.hypot(b[0] - tx, b[1] - tz));
  let best: Spot | null = null, bestSlope = Infinity;
  for (const [x, z] of cands) {
    const hs = [[0, 0], [-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([ox, oz]) => ground(x + ox, z + oz));
    if (!hs.every(Number.isFinite)) continue;
    const top = Math.max(...hs), slope = (Math.atan((top - Math.min(...hs)) / Math.hypot(w, d)) * 180) / Math.PI;
    const spot: Spot = { x, y: top, z, yaw: Math.PI };
    if (!fits(spot)) continue;
    if (slope < BU.maxSlope) return spot;
    if (slope < bestSlope) [best, bestSlope] = [spot, slope];
  }
  return best;
}
