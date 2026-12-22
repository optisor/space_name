import { TUNING as T } from '../data/tuning';
import { oreSlot } from '../geology/materials';
import type { Vec3 } from './solidity';
import type { BrokenBlock } from './tools';

/** An item a broken block dropped, or one set down (block-digging design, 6; hold design, 2). */
export interface Drop {
  id: number;
  /** A block of its material, or an ore lump carrying tonnes of its commodity. */
  kind: 'block' | 'ore';
  material: number;
  /** Ore slot (1 to 15) of an ore lump; 0 for a block. */
  slot: number;
  tonnes: number;
  x: number;
  y: number;
  z: number;
  vy: number;
  /** Seconds since it dropped. */
  age: number;
  resting: boolean;
  /** Its turn about the vertical, radians. */
  spin: number;
  /** Seconds since it started flying to the camera; −1 while it lies. */
  flight: number;
  from: Vec3;
  /** Handed to a taker when its flight began, so it is not returned on arrival. */
  taken?: boolean;
  /** Restored from a save: it looks at its ground once that is loaded (it may lie in or over it). */
  unsettled?: boolean;
  /** Gripped by a machine's arm (machine arms design, 2): it rides in the claw, where the arm moves it. */
  held?: boolean;
}

/** A drop as a save keeps it: what it holds and where it lies. */
export interface SavedDrop {
  kind: 'block' | 'ore';
  material: number;
  slot: number;
  tonnes: number;
  x: number;
  y: number;
  z: number;
}

/** Metres a drop climbs per step out of the ground it lands in. */
export const CLIMB = 0.025;

/** Metres under a resting thing's lowest point that its ground is looked at again (does it still lie on something). */
export const REST_PROBE = 0.02;

/** The owner a drop no arm has claimed reports. */
export const NO_OWNER = -1;

/** Most CLIMB steps a thing takes out of the ground it landed in. */
export const LAND_CLIMB_STEPS = 40;

/** Whether F can't aim at a drop: one flying to the camera or held in a claw. One function, so aiming allocates nothing. */
const unaimable = (d: Drop): boolean => d.flight >= 0 || d.held === true;

/** A resting drop's starting turn about the vertical, from where it lies. */
export const dropSpin = (x: number, z: number): number => (x * 0.7 + z * 1.3) % (2 * Math.PI);

type Solidity = (x: number, y: number, z: number) => number;

/** Whether a point is ground: solid, or unknown (NaN, tiles not loaded), so nothing falls through unloaded rock. */
export const isGround = (solidity: Solidity, x: number, y: number, z: number): boolean => !(solidity(x, y, z) <= 0);

/**
 * The height a thing centred at y comes to once it climbs out of the ground in CLIMB steps, at most `steps` of them;
 * `half` is how far its lowest point lies under its centre.
 */
export function climbOut(solidity: Solidity, x: number, y: number, z: number, steps: number, half: number): number {
  let top = y;
  for (let j = 0; j < steps && isGround(solidity, x, top - half, z); j++) top += CLIMB;
  return top;
}

/** Whether solid or unknown ground lies on the ray within dist: probes every raymarchStep, as the block aim does. */
export function hiddenByGround(solidity: Solidity, o: Vec3, d: Vec3, dist: number): boolean {
  const step = T.voxel.raymarchStep;
  for (let t = 0; t < dist; t += step) if (isGround(solidity, o.x + d.x * t, o.y + d.y * t, o.z + d.z * t)) return true;
  return false;
}

/** How many sub-steps a fall of dt seconds takes so a lag spike or a fast fall cannot skip over a thin floor. */
export const fallSteps = (vy: number, gravity: number, dt: number): number =>
  Math.min(400, Math.max(1, Math.ceil(((Math.abs(vy) + gravity * dt) * dt) / 0.25)));

/**
 * The thing nearest along the ray whose aim point (`up` over its x, y, z) lies within `radius` of it, in front and
 * within reach; `skip` leaves some out. Its distance along the ray goes to out.dist. Allocates nothing.
 */
export function aimAlong<A extends Vec3>(
  list: readonly A[], o: Vec3, d: Vec3, reach: number, radius: number, up: number, skip: ((a: A) => boolean) | null, out: { dist: number },
): A | null {
  const r2 = radius * radius;
  let best: A | null = null, bestT = Infinity;
  for (const it of list) {
    if (skip && skip(it)) continue;
    const px = it.x - o.x, py = it.y + up - o.y, pz = it.z - o.z;
    const t = px * d.x + py * d.y + pz * d.z;
    if (t < 0 || t > reach || t >= bestT) continue;
    if (px * px + py * py + pz * pz - t * t > r2) continue;
    best = it;
    bestT = t;
  }
  out.dist = bestT;
  return best;
}

/** What a pickup adds to the stock. */
export interface Pickup {
  kind: 'block' | 'ore';
  material: number;
  slot: number;
  tonnes: number;
}

/**
 * The drops lying in the world: they pop out of their block, fall under the planet's gravity, rest on the first solid
 * surface, turn slowly, vanish after dropLife (or never, setLife), and fly to the camera over pickupTime once it comes within pickupRadius.
 */
export class Drops {
  readonly items: Drop[] = [];
  /** Counts the times drops came or went, so a renderer can skip work while the set is the same. */
  revision = 0;
  private next = 1;
  /** Seconds a drop lies before it vanishes (setLife). */
  private life: number = T.blockDig.dropLife;
  /** The block grids changed since the last step: resting drops look at their ground again. */
  private groundDirty = false;
  private readonly aim = { dist: 0 };
  /** Which arm has claimed each drop (machine arms design, 2), by drop id. */
  private readonly claims = new Map<number, number>();

  constructor(private readonly solidity: (x: number, y: number, z: number) => number, private readonly gravity: number) {}

  /** Seconds a drop lies before it vanishes; Infinity keeps drops until taken (the game, where pickup is by hand). */
  setLife(seconds: number): void {
    this.life = seconds;
  }

  /** The drops lying (not flying, not in a claw), as a save keeps them: the newest maxDrops. */
  saved(): SavedDrop[] {
    const out: SavedDrop[] = [];
    for (const d of this.items) if (d.flight < 0 && !d.held) out.push({ kind: d.kind, material: d.material, slot: d.slot, tonnes: d.tonnes, x: d.x, y: d.y, z: d.z });
    return out.slice(-T.blockDig.maxDrops);
  }

  /**
   * Puts saved drops back, resting where they lay; each settles onto its ground (climbing out of it, or falling) once
   * that ground is loaded. Past maxDrops the oldest go.
   */
  restore(list: readonly SavedDrop[]): void {
    for (const s of list) {
      this.items.push({
        id: this.next++, kind: s.kind, material: s.material, slot: s.slot, tonnes: s.tonnes, x: s.x, y: s.y, z: s.z, vy: 0, age: 0,
        resting: true, spin: dropSpin(s.x, s.z), flight: -1, from: { x: s.x, y: s.y, z: s.z }, unsettled: true,
      });
    }
    this.trim();
    this.revision++;
  }

  /** While set, what breaks leaves nothing: a meteor's rubble must not push out drops that lie already, nor fill their room. */
  muted = false;

  /**
   * Lays pickups down as drops, one at each point of `at` (the hold design's set-down, 2): they fall from there and
   * rest like any drop. Refused, adding none, when the drops would pass maxDrops, so nothing set down pushes one out;
   * with `evict` (lumps of broken decor, as digging) they are laid and the oldest drops go instead.
   */
  put(list: readonly Pickup[], at: readonly Vec3[], evict = false): boolean {
    if (this.muted) return false;
    if (!evict && this.items.length + list.length > T.blockDig.maxDrops) return false;
    list.forEach((p, i) => {
      const a = at[i] ?? at[at.length - 1];
      this.items.push({
        id: this.next++, kind: p.kind, material: p.material, slot: p.slot, tonnes: p.tonnes, x: a.x, y: a.y, z: a.z, vy: 0, age: 0,
        resting: false, spin: dropSpin(a.x, a.z), flight: -1, from: { x: a.x, y: a.y, z: a.z },
      });
    });
    if (evict) this.trim();
    this.revision++;
    return true;
  }

  /**
   * Lays the lumps of broken decor as a dug block's drops (procedural decor design, 5): each pops up from its point at
   * dropPop and falls; past maxDrops the oldest go, as when digging.
   */
  burst(list: readonly Pickup[], at: readonly Vec3[]): void {
    if (this.muted) return;
    list.forEach((p, i) => {
      const a = at[i] ?? at[at.length - 1];
      this.items.push({
        id: this.next++, kind: p.kind, material: p.material, slot: p.slot, tonnes: p.tonnes, x: a.x, y: a.y, z: a.z,
        vy: T.blockDig.dropPop, age: 0, resting: false, spin: dropSpin(a.x, a.z), flight: -1, from: { x: a.x, y: a.y, z: a.z },
      });
    });
    this.trim();
    this.revision++;
  }

  /** A block item for every broken block that keeps its drops, and an ore lump for one that held ore. */
  spawn(b: BrokenBlock): void {
    if (!b.drops || this.muted) return;
    const make = (kind: Drop['kind'], dx: number, slot: number, tonnes: number) => {
      const x = b.x + 0.5 + dx, y = b.y + 0.5, z = b.z + 0.5;
      this.items.push({
        id: this.next++, kind, material: b.material, slot, tonnes, x, y, z, vy: T.blockDig.dropPop, age: 0, resting: false,
        spin: dropSpin(b.x, b.z), flight: -1, from: { x, y, z },
      });
    };
    make('block', 0, 0, 0);
    const slot = oreSlot(b.ore);
    if (b.tonnes > 0 && slot > 0) make('ore', 0.25, slot, b.tonnes);
    // A long borer shaft breaks thousands of blocks: keep the newest maxDrops, as the oldest lie farthest behind.
    this.trim();
    this.revision++;
  }

  /**
   * The drop nearest along the ray whose centre lies within aimRadius of it, in front and within reach, unless solid
   * ground lies between (unknown ground counts as solid). Allocates nothing.
   */
  aimed(o: Vec3, d: Vec3, reach: number): Drop | null {
    const best = aimAlong(this.items, o, d, reach, T.blockDig.dropAimRadius, 0, unaimable, this.aim);
    return best && !hiddenByGround(this.solidity, o, d, this.aim.dist) ? best : null;
  }

  /**
   * Whether solid or unknown ground lies on the straight way from a to b (a machine arm's shoulder to a drop's grip
   * point), probed every raymarchStep as the aim is, b itself left out. Allocates nothing.
   */
  groundBetween(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.hypot(dx, dy, dz), step = T.voxel.raymarchStep;
    for (let t = 0; t < len; t += step) {
      const k = t / len;
      if (isGround(this.solidity, ax + dx * k, ay + dy * k, az + dz * k)) return true;
    }
    return false;
  }

  /** Past maxDrops the oldest drops go, with their claims; never one held in a claw. One pass, in place. */
  private trim(): void {
    let over = this.items.length - T.blockDig.maxDrops;
    if (over <= 0) return;
    let w = 0;
    for (let r = 0; r < this.items.length; r++) {
      const d = this.items[r];
      if (over > 0 && !d.held) {
        this.claims.delete(d.id);
        over--;
        continue;
      }
      this.items[w++] = d;
    }
    this.items.length = w;
  }

  /** Claims a lying drop for an arm; false when another arm has it. */
  claim(d: Drop, owner: number): boolean {
    const o = this.claims.get(d.id);
    if (o !== undefined) return o === owner;
    this.claims.set(d.id, owner);
    return true;
  }

  /** The arm that claimed a drop, or NO_OWNER. */
  owner(id: number): number {
    return this.claims.get(id) ?? NO_OWNER;
  }

  /** Gives up an arm's claim; the drop stays where it lies. */
  release(id: number, owner: number): void {
    if (this.claims.get(id) === owner) this.claims.delete(id);
  }

  /**
   * The claiming arm grips its drop: it rides in the claw, moved by the arm; it neither falls, turns nor ages, is not
   * aimed at or saved, and is never pushed out. False when the arm has no claim on it.
   */
  hold(d: Drop, owner: number): boolean {
    if (this.claims.get(d.id) !== owner) return false;
    d.held = true;
    return true;
  }

  /**
   * A drop made in an arm's claw (a storage unit's arm handing a block out, logistics design 3): claimed by `owner`,
   * held, resting, at `at`. Like any held drop it is not saved and never pushed out.
   */
  putHeld(kind: 'block' | 'ore', material: number, slot: number, tonnes: number, at: Vec3, owner: number): Drop {
    const d: Drop = {
      id: this.next++, kind, material, slot, tonnes, x: at.x, y: at.y, z: at.z, vy: 0, age: 0, resting: true,
      spin: dropSpin(at.x, at.z), flight: -1, from: { x: at.x, y: at.y, z: at.z }, held: true,
    };
    this.items.push(d);
    this.claims.set(d.id, owner);
    this.trim();
    this.revision++;
    return d;
  }

  /** A held drop's claim, and so its hold, passes from one owner to another (an arm to a belt and back); false when `fromKey` is not its owner. */
  transfer(d: Drop, fromKey: number, toKey: number): boolean {
    if (this.claims.get(d.id) !== fromKey) return false;
    this.claims.set(d.id, toKey);
    return true;
  }

  /** The arm lets its drop go where it is (its machine was taken back): it falls from there, unclaimed. */
  letGo(d: Drop, owner: number): void {
    if (this.claims.get(d.id) !== owner) return;
    d.held = false;
    d.resting = false;
    d.vy = 0;
    this.claims.delete(d.id);
  }

  /** Removes the drop and returns what it holds; null when it is gone. */
  take(id: number): Pickup | null {
    const i = this.items.findIndex((it) => it.id === id);
    if (i < 0) return null;
    const [d] = this.items.splice(i, 1);
    this.claims.delete(id);
    this.revision++;
    return { kind: d.kind, material: d.material, slot: d.slot, tonnes: d.tonnes };
  }

  /** The ground changed (blocks broken or placed): resting drops check whether they still lie on something. */
  groundChanged(): void {
    this.groundDirty = true;
  }

  /**
   * Moves every drop on by dt seconds. Drops within `radius` of the eye fly to it. Without `take` they are returned
   * when they arrive. With `take`, a drop is offered to it when it comes in range: taken drops fly in and are not
   * returned; refused ones keep lying and are offered again on later steps.
   */
  step(dt: number, eye: Vec3, take?: (p: Pickup) => boolean, radius: number = T.blockDig.pickupRadius): Pickup[] {
    const b = T.blockDig, half = b.dropSize / 2, got: Pickup[] = [];
    // Unknown solidity (NaN: tiles not loaded) counts as ground, so nothing falls through unloaded rock.
    const ground = (x: number, y: number, z: number) => isGround(this.solidity, x, y, z);
    const climb = (x: number, y: number, z: number, steps: number) => climbOut(this.solidity, x, y, z, steps, half);
    const recheck = this.groundDirty, before = this.items.length;
    this.groundDirty = false;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const d = this.items[i];
      // In a claw: the arm moves it.
      if (d.held) continue;
      d.age += dt;
      if (d.age >= this.life) {
        this.claims.delete(d.id);
        this.items.splice(i, 1);
        continue;
      }
      d.spin += b.dropSpin * dt;
      if (d.flight < 0 && Math.hypot(d.x - eye.x, d.y - eye.y, d.z - eye.z) <= radius) {
        if (!take || take({ kind: d.kind, material: d.material, slot: d.slot, tonnes: d.tonnes })) {
          d.flight = 0;
          this.claims.delete(d.id);
          d.from = { x: d.x, y: d.y, z: d.z };
          d.taken = !!take;
        }
      }
      if (d.flight >= 0) {
        d.flight += dt;
        const t = Math.min(1, d.flight / b.pickupTime);
        d.x = d.from.x + (eye.x - d.from.x) * t;
        d.y = d.from.y + (eye.y - d.from.y) * t;
        d.z = d.from.z + (eye.z - d.from.z) * t;
        if (t >= 1) {
          this.items.splice(i, 1);
          if (!d.taken) got.push({ kind: d.kind, material: d.material, slot: d.slot, tonnes: d.tonnes });
        }
        continue;
      }
      if (d.resting) {
        // A restored drop waits for its ground to load (unknown ground would lift it), then looks at it once.
        let look = recheck;
        if (d.unsettled) {
          if (Number.isNaN(this.solidity(d.x, d.y - half - REST_PROBE, d.z)) || Number.isNaN(this.solidity(d.x, d.y - half, d.z))) continue;
          d.unsettled = false;
          look = true;
        }
        // The ground only changes with the block grids. A block placed onto a resting drop lifts it onto the block (a
        // whole metre and its own half, at most); ground broken away under one lets it fall again.
        if (look && ground(d.x, d.y - half, d.z)) {
          d.y = climb(d.x, d.y, d.z, Math.ceil((1 + half) / CLIMB) + 1);
          // Its ground changed under it: an arm reaching for it goes back.
          this.claims.delete(d.id);
        } else if (look && !ground(d.x, d.y - half - REST_PROBE, d.z)) {
          d.resting = false;
          this.claims.delete(d.id);
        }
        if (d.resting) continue;
      }
      // Sub-step the fall so a lag spike or a fast drop cannot skip over a thin floor.
      const n = fallSteps(d.vy, this.gravity, dt);
      const h = dt / n;
      for (let k = 0; k < n && !d.resting; k++) {
        d.vy -= this.gravity * h;
        const y = d.y + d.vy * h;
        if (d.vy < 0 && ground(d.x, y - half, d.z)) {
          // Rest on the surface: climb back out of the ground in small steps.
          d.y = climb(d.x, y, d.z, LAND_CLIMB_STEPS);
          d.vy = 0;
          d.resting = true;
        } else d.y = y;
      }
    }
    if (this.items.length !== before) this.revision++;
    return got;
  }
}
