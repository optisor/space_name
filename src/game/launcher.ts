import { MODULES } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import { density } from '../data/densities';
import type { Drop, Drops } from '../voxel/drops';
import { DIRS, linkBelts, toLocal, type Base } from './base';
import type { BeltNet } from './belts';
import { Cargo } from './cargo';
import { formatMass } from './mass';

/** The cargo launcher (cargo launcher design): a pod is filled by belts, and shot into orbit once its coils are charged. No Three.js. */

const L = T.launcher, EPS = 1e-6;
const bad = () => new Error('A launcher is corrupt');

/** One launcher: the pod it fills. */
export class Launcher {
  /** What is in the pod, ore numbered as on its planet. The last thing in may take it over its limit. */
  readonly pod = new Cargo(Infinity);
  /** kWh in its coils. */
  charge = 0;
  /** s since the last thing came. */
  idle = 0;
  /** Pods shot since it was looked at first: not saved. */
  shots = 0;

  /** Whether it takes more into this pod, with `wayKg` on its way to it. */
  room(wayKg = 0): boolean {
    return this.pod.kg() + wayKg < L.podKg - EPS;
  }

  /** kWh it takes to shoot what is in the pod. */
  need(): number {
    return (this.pod.kg() / 1000) * L.kWhPerT;
  }

  /** Whether the pod goes as soon as the coils are charged. */
  get closed(): boolean {
    return !this.pod.empty() && (!this.room() || this.idle >= L.idle);
  }

  get charged(): boolean {
    return this.charge >= this.need() - EPS;
  }

  toJSON(id: number): unknown {
    return { id, pod: this.pod.toJSON(), charge: this.charge, idle: Math.min(this.idle, L.idle) };
  }

  static fromJSON(j: unknown): Launcher {
    const o = j as { pod?: unknown; charge?: unknown; idle?: unknown } | null, out = new Launcher();
    const num = (v: unknown): number => {
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw bad();
      return v;
    };
    if (!o || typeof o !== 'object') throw bad();
    const pod = Cargo.fromJSON(o.pod);
    if (pod.stacks.some((s) => s.item.kind === 'item')) throw bad();
    out.pod.stacks.push(...pod.stacks);
    out.charge = num(o.charge);
    out.idle = num(o.idle);
    return out;
  }
}

/** Where a launcher aimed at a place stands: square on the cells, so that a belt comes right up to it on any side. */
export function onGrid(x: number, z: number, yaw: number): { x: number; z: number; yaw: number } {
  const turn = (Math.round(yaw / (Math.PI / 2)) * Math.PI) / 2;
  return { x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5, yaw: Math.atan2(Math.sin(turn), Math.cos(turn)) };
}

/** A belt's end at a launcher's foot: its index among the base's belts, and the launcher. */
export interface FootBelt { i: number; id: number }
const footBelts = new WeakMap<Base, { rev: number; ins: FootBelt[] }>();

/** The belts' ends that point into a launcher's foot, from any side. Worked out again only when the base changes. */
export function launcherBelts(base: Base): readonly FootBelt[] {
  let f = footBelts.get(base);
  if (f && f.rev === base.revision) return f.ins;
  f = { rev: base.revision, ins: [] };
  footBelts.set(base, f);
  if (!base.launchers.size) return f.ins;
  const { next } = linkBelts(base.belts), { half } = MODULES.launcher;
  for (let i = 0; i < base.belts.length; i++) {
    const b = base.belts[i];
    if (b.fork || b.up || next[i] >= 0) continue;
    const [dx, dz] = DIRS[b.dir];
    for (const m of base.modules) {
      if (m.kind !== 'launcher' || Math.abs(b.y - m.y) > L.up) continue;
      // It stands on the belts' own grid (`onGrid`), so its foot begins right past the end, or a metre is missing.
      const [x, z] = toLocal(m, b.x + 0.5 + dx, b.z + 0.5 + dz);
      if (Math.abs(x) > half.x || Math.abs(z) > half.z) continue;
      f.ins.push({ i, id: m.id });
      break;
    }
  }
  return f.ins;
}
/** The launcher the end at index i of the base's belts feeds; −1 for none. */
export const launcherFed = (base: Base, i: number): number => launcherBelts(base).find((e) => e.i === i)?.id ?? -1;

const itemOf = (d: Drop) => (d.kind === 'block' ? { kind: 'block', material: d.material } as const : { kind: 'ore', slot: d.slot } as const);
/** The claim a launcher has on a drop for a moment: clear of the arms' keys and the yards'. */
const launcherKey = (id: number): number => -1_000_000 - id;

/**
 * Moves every launcher on by dt seconds, after the belts have moved: takes what waits at its foot into the pod, and
 * shoots a pod that is full, or has waited, once its coils are charged (Base.tick charges them). `shoot` is given the
 * pod's cargo to empty. Whether anything a save keeps changed.
 */
export function stepLaunchers(dt: number, base: Base, net: BeltNet, drops: Pick<Drops, 'take'>, shoot: (pod: Cargo, id: number) => void): boolean {
  if (!base.launchers.size) return false;
  let dirty = false;
  for (const [id, l] of base.launchers) {
    if (!base.setting(id, 'launcher').on) continue;
    if (!l.pod.empty()) l.idle += dt;
    for (const e of launcherBelts(base)) {
      if (e.id !== id || l.closed) continue;
      const d = net.endRider(e.i);
      if (!d || !net.release(d, launcherKey(id))) continue;
      drops.take(d.id);
      l.pod.add(itemOf(d), d.kind === 'block' ? density(d.material) * 1000 : d.tonnes * 1000);
      l.idle = 0;
      dirty = true;
    }
    if (!l.closed || !l.charged) continue;
    shoot(l.pod, id);
    l.pod.stacks.length = 0;
    l.charge = l.idle = 0;
    l.shots++;
    dirty = true;
  }
  return dirty;
}

export const NO_BELT_IN = 'No belt ends at its foot';

/** What a launcher is doing, for its screen. */
export function launcherLine(base: Base, id: number): { text: string; warn?: boolean } {
  const l = base.launchers.get(id)!;
  if (!base.setting(id, 'launcher').on) return { text: 'Switched off' };
  if (!l.pod.empty() && !l.charged && !((base.power.granted.get(id) ?? 0) > EPS)) return { text: 'No power', warn: true };
  if (l.closed) return { text: 'Charging to shoot' };
  if (!l.pod.empty()) return { text: 'Filling the pod' };
  return launcherBelts(base).some((e) => e.id === id) ? { text: 'Waiting for cargo' } : { text: NO_BELT_IN, warn: true };
}

/** Why no launcher can stand with its top at (x, y, z), or null: `solid` over 0 in what is in the way of its pods. */
export function skyRefusal(solid: (x: number, y: number, z: number) => number, x: number, y: number, z: number): string | null {
  for (const [ox, oz] of [[0, 0], [0.8, 0.8], [-0.8, 0.8], [0.8, -0.8], [-0.8, -0.8]]) for (let h = 0.5; h < L.sky; h++) if (solid(x + ox, y + h, z + oz) > 0) return NO_SKY;
  return null;
}
export const NO_SKY = 'It needs open sky over it';

/** Pods circling each world, by its id: ore numbered as in the mothership's stores (cargo launcher design, "Orbit"). */
export type Orbits = Map<string, Cargo>;
export const orbitsJSON = (o: Orbits): Record<string, unknown> => Object.fromEntries([...o].filter(([, c]) => !c.empty()).map(([id, c]) => [id, c.toJSON()]));
export function orbitsFrom(j: unknown): Orbits {
  const out: Orbits = new Map();
  if (j === undefined) return out;
  if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('orbits');
  for (const [id, c] of Object.entries(j)) out.set(id, Cargo.fromJSON(c));
  return out;
}

/** The mothership over `world` takes in the pods there as her hold has room; kg taken and kg left circling. */
export function gather(orbits: Orbits, world: string, stores: Cargo): { kg: number; left: number } {
  const c = orbits.get(world);
  if (!c) return { kg: 0, left: 0 };
  const had = c.kg();
  c.moveInto(stores, true);
  const left = c.kg();
  if (c.empty()) orbits.delete(world);
  return { kg: had - left, left: c.empty() ? 0 : left };
}
/** What there is to say of that: nothing when nothing circled. */
export function gatherWords(g: { kg: number; left: number }): string {
  const took = g.kg > 0 ? `${formatMass(g.kg)} from the launcher came aboard` : '';
  const waits = g.left > 0 ? `${took ? '. Her hold is full' : 'Her hold is full'}: ${formatMass(g.left)} in pods wait in orbit` : '';
  return took + waits;
}
