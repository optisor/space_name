import { TUNING as T } from '../data/tuning';
import { isShipId, NO_PARTS, shipSpec, type Parts, type ShipId, type ShipSpec } from '../data/ships';
import type { Vec3 } from '../voxel/solidity';
import { Cargo } from './cargo';

/** Where a base's first lander stood, and the way it faced: a ship set down there meets the base's belts (flight design). */
export interface Mark extends Vec3 { yaw: number }
/** A ship lost, and what is still in it. */
export interface Wreck extends Mark { cargo: Cargo; ship: ShipId; /** The work it was put there for (contracts design). */ job?: string }

/** Where the ship is, as a save keeps it: on the ground, on its way down to a place, or away with nowhere chosen yet. */
export type Leg = { kind: 'ground' } | { kind: 'descent'; x: number; z: number } | { kind: 'away' };

const bad = () => new Error('Ship is corrupt');
const num = (v: unknown): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw bad();
  return v;
};
export const markOf = (j: unknown): Mark => {
  const o = j as Partial<Mark> | null;
  if (!o || typeof o !== 'object') throw bad();
  return { x: num(o.x), y: num(o.y), z: num(o.z), yaw: num(o.yaw) };
};

export const wreckJSON = (w: Wreck): unknown => ({ x: w.x, y: w.y, z: w.z, yaw: w.yaw, ship: w.ship, cargo: w.cargo.toJSON(), ...(w.job ? { job: w.job } : {}) });
/** One from before there were other ships is the basic lander's. */
export const wreckOf = (w: unknown): Wreck => {
  const o = w as { cargo?: unknown; ship?: unknown; job?: unknown };
  if (o?.ship !== undefined && !isShipId(o.ship)) throw bad();
  return { ...markOf(w), cargo: Cargo.fromJSON(o.cargo), ship: (o.ship as ShipId | undefined) ?? 'basic', ...(typeof o.job === 'string' ? { job: o.job } : {}) };
};

/**
 * The ship as the record keeps it (flight design, part 1). It is not touched in flight: it says where the flight began
 * and with what fuel, so a game left in the air comes back at the start of the descent, or on the ground it rose from.
 */
export class ShipState {
  id: ShipId = 'basic';
  /** What it is made of now; the fleet keeps them, so they are not saved here. */
  parts: Parts = NO_PARTS();
  /** Share of the tank. */
  fuel = 1;
  /** The bent leg, 0 to 3, or −1; and how much of its mending is done, s. */
  bent = -1;
  mended = 0;
  kits: number = T.flight.kits;
  /** s until the fuel that was called for is down, or null; then where it lies, until it is taken; and whether you have it. */
  relief: number | null = null;
  pod: { x: number; z: number } | null = null;
  carried = false;
  /** s until the next lander is down, or null: until then there is none. */
  next: number | null = null;
  yaw = 0;
  tiltF = 0;
  tiltR = 0;
  leg: Leg = { kind: 'ground' };
  marks: Mark[] = [];
  wrecks: Wreck[] = [];

  constructor(readonly at: Vec3) {}

  get spec(): ShipSpec {
    if (this.made?.key !== this.key) this.made = { key: this.key, spec: shipSpec(this.id, this.parts) };
    return this.made!.spec;
  }
  private made: { key: string; spec: ShipSpec } | null = null;
  /** The same for the same ship with the same parts. */
  get key(): string {
    const p = this.parts;
    return `${this.id} ${p.engine}${p.tank}${p.legs}${p.hold}${p.steering}${p.autopilot}`;
  }

  /** The ship is another one, or the same one better; mended. */
  become(id: ShipId, parts: Readonly<Parts>): void {
    this.id = id;
    this.parts = { ...parts };
    this.renew();
  }

  /** Mended, with what it needs aboard; the tank is the lander tanks' to fill (leasing design). */
  renew(): void {
    this.bent = -1;
    this.mended = 0;
    this.kits = T.flight.kits;
    this.noFuelComes();
    this.next = null;
  }

  /** Nothing is on its way, or lies about any more. */
  noFuelComes(): void {
    this.relief = this.pod = null;
    this.carried = false;
  }

  toJSON(): unknown {
    const { id, fuel, bent, mended, kits, relief, pod, carried, next, yaw, tiltF, tiltR, leg, marks, at } = this;
    return { id, fuel, bent, mended, kits, relief, pod, carried, next, yaw, tiltF, tiltR, leg, marks, at: { x: at.x, y: at.y, z: at.z }, wrecks: this.wrecks.map(wreckJSON) };
  }

  static fromJSON(j: unknown): ShipState {
    const o = j as Record<string, unknown> | null;
    if (!o || typeof o !== 'object' || !isShipId(o.id) || !Array.isArray(o.marks) || !Array.isArray(o.wrecks)) throw bad();
    const at = markOf({ ...(o.at as object), yaw: 0 }), s = new ShipState({ x: at.x, y: at.y, z: at.z });
    const within = (v: unknown, lo: number, hi: number): number => {
      const n = num(v);
      if (n < lo || n > hi) throw bad();
      return n;
    };
    const left = (v: unknown, most: number): number | null => (v === null ? null : within(v, 0, most));
    s.id = o.id;
    s.fuel = within(o.fuel, 0, 1);
    s.bent = within(o.bent, -1, 3);
    s.kits = within(o.kits, 0, 1e6);
    if (!Number.isInteger(s.bent) || !Number.isInteger(s.kits)) throw bad();
    s.mended = within(o.mended, 0, T.flight.mend[1]);
    s.relief = left(o.relief, T.flight.relief);
    s.next = left(o.next, T.flight.next);
    // Older ones have neither.
    const pod = (o.pod ?? null) as { x?: unknown; z?: unknown } | null;
    s.pod = pod && { x: num(pod.x), z: num(pod.z) };
    s.carried = o.carried === true;
    s.yaw = num(o.yaw);
    s.tiltF = within(o.tiltF, -1, 1);
    s.tiltR = within(o.tiltR, -1, 1);
    const g = o.leg as { kind?: unknown; x?: unknown; z?: unknown } | null;
    if (g?.kind === 'descent') s.leg = { kind: 'descent', x: num(g.x), z: num(g.z) };
    else if (g?.kind === 'ground' || g?.kind === 'away') s.leg = { kind: g.kind };
    else throw bad();
    s.marks = o.marks.map(markOf);
    s.wrecks = o.wrecks.map(wreckOf);
    return s;
  }
}
