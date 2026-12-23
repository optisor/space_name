import { Dose } from './dose';
import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import { Cargo } from './cargo';
import { Equipment, SLOT_IDS, put } from './equipment';

/** A crew member lost for good, where they fell, with everything they wore and carried (equipment design, 7). */
export interface Body {
  x: number;
  y: number;
  z: number;
  kit: Equipment;
  /** Loaded onto the mule (drawn lying in its bed, its mass in the mule's load). */
  onMule: boolean;
}

export interface BodyJSON { x: number; y: number; z: number; kit: unknown; onMule: boolean }
export const bodyJSON = (b: Body): BodyJSON => ({ x: b.x, y: b.y, z: b.z, kit: b.kit.toJSON(), onMule: b.onMule });
/** A saved body, checked; throws on anything wrong. */
export function bodyFrom(j: unknown): Body {
  const b = j as Partial<BodyJSON> | null;
  if (![b?.x, b?.y, b?.z].every((v) => typeof v === 'number' && Number.isFinite(v)) || typeof b!.onMule !== 'boolean') throw new Error('Body is corrupt');
  return { x: b!.x!, y: b!.y!, z: b!.z!, kit: Equipment.fromJSON(b!.kit), onMule: b!.onMule };
}

/**
 * The body nearest along a line of sight (equipment design, 7: F aimed at the body): its chest within `radius` of the
 * ray, ahead and within `reach`; −1 for none. Bodies already on the mule are not aimed at.
 */
export function aimedBody(bodies: readonly Body[], eye: Vec3, dir: Vec3, reach: number, radius: number): number {
  let best = -1, bestT = Infinity;
  bodies.forEach((b, i) => {
    if (b.onMule) return;
    const dx = b.x - eye.x, dy = b.y - eye.y, dz = b.z - eye.z;
    const t = dx * dir.x + dy * dir.y + dz * dir.z;
    if (t <= 0 || t > reach || t >= bestT) return;
    if (Math.hypot(dx - dir.x * t, dy - dir.y * t, dz - dir.z * t) <= radius) {
      best = i;
      bestT = t;
    }
  });
  return best;
}

/**
 * Everything on a kit into the locker; a backpack's blocks and ore into the hold, or the locker past its room. Returns
 * how many blocks and lumps went into the locker.
 */
function stow(kit: Equipment, locker: Cargo, hold: Cargo): number {
  let toLocker = 0;
  for (const s of SLOT_IDS) {
    const it = kit.slots[s];
    if (!it) continue;
    const bag = it.contents;
    if (bag) {
      for (let i = bag.stacks.length - 1; i >= 0; i--) {
        const st = bag.stacks[i];
        if (st.item.kind !== 'item') continue;
        for (let k = 0; k < st.count; k++) locker.add(st.item, st.kg / st.count);
        bag.stacks.splice(i, 1);
      }
      bag.moveInto(hold, true);
      toLocker += bag.moveInto(locker, true).moved; // what the hold has no room for: nothing is lost
      it.contents = undefined;
    }
    put(locker, it);
    kit.slots[s] = null;
  }
  return toLocker;
}

/** The crew: a kit for each one still alive (the first is the one on foot), and the bodies of the lost. */
export class Crew {
  /** The lost, lying round the base you are at (flight design, part 2): each base keeps its own. */
  bodies: Body[] = [];
  /** Each living crew member's radiation dose (day and night design, 9), as `kits`. */
  readonly doses: Dose[];
  constructor(readonly kits: Equipment[]) {
    this.doses = kits.map(() => new Dose());
  }

  /** A new run: every crew member with the starting kit. */
  static start(newPack: () => number): Crew {
    return new Crew(Array.from({ length: T.onFoot.crew }, () => Equipment.start(newPack)));
  }

  get left(): number {
    return this.kits.length;
  }

  /** The kit of the crew member on foot; null once the run is over. */
  current(): Equipment | null {
    return this.kits[0] ?? null;
  }

  /** The crew member on foot dies at `at` in their kit: 'next' when someone is left, 'over' when the run ends. */
  die(at: Vec3): 'next' | 'over' {
    const kit = this.kits.shift() ?? Equipment.dressed();
    this.doses.shift();
    this.bodies.push({ x: at.x, y: at.y, z: at.z, kit, onMule: false });
    return this.kits.length > 0 ? 'next' : 'over';
  }

  /** The index of the nearest body within `reach` of a point, or −1; a body on the mule is where the mule is. */
  nearBody(at: Vec3, reach: number, mule?: Vec3): number {
    let best = -1, bestD = reach;
    this.bodies.forEach((b, i) => {
      const p = b.onMule ? mule : b;
      if (!p) return;
      const d = Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z);
      if (d <= bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  }

  /** A body on the mule weighs about bodyKg plus everything it wears and carries. */
  bodyKg(i: number): number {
    return T.equip.bodyKg + this.bodies[i].kit.kitKg();
  }

  loadOnMule(i: number): void {
    const b = this.bodies[i];
    if (b) b.onMule = true;
  }

  /** The bodies' mass in the mule's bed. */
  muleKg(): number {
    let kg = 0;
    this.bodies.forEach((b, i) => {
      if (b.onMule) kg += this.bodyKg(i);
    });
    return kg;
  }

  /** The mule's load now: its bed's stacks and the bodies on it, weighed afresh (their kits may have changed since). */
  muleLoadKg(bed: Cargo): number {
    return bed.kg() - bed.extraKg + this.muleKg();
  }

  /**
   * Boarding with the mule near: each body on it is brought aboard, its kit stowed, and laid to rest. How many, and how
   * many blocks and lumps of ore went into the locker for want of room in the hold.
   */
  bringAboard(locker: Cargo, hold: Cargo): { brought: number; toLocker: number } {
    let brought = 0, toLocker = 0;
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      if (!this.bodies[i].onMule) continue;
      toLocker += stow(this.bodies[i].kit, locker, hold);
      this.bodies.splice(i, 1);
      brought++;
    }
    return { brought, toLocker };
  }

  toJSON(): { kits: unknown[]; bodies: BodyJSON[]; doses?: unknown[] } {
    return {
      ...(this.doses.some((d) => d.share > 0) ? { doses: this.doses.map((d) => d.toJSON()) } : {}),
      kits: this.kits.map((k) => k.toJSON()),
      bodies: this.bodies.map(bodyJSON),
    };
  }

  static fromJSON(j: unknown): Crew {
    const bad = (): never => {
      throw new Error('Crew is corrupt');
    };
    const o = j as { kits?: unknown; bodies?: unknown } | null;
    if (!o || typeof o !== 'object' || !Array.isArray(o.kits) || !Array.isArray(o.bodies)) return bad();
    try {
      const c = new Crew((o.kits as unknown[]).map((k) => Equipment.fromJSON(k)));
      // Older records have none.
      const doses = (o as { doses?: unknown }).doses;
      if (Array.isArray(doses)) for (let i = 0; i < c.doses.length; i++) c.doses[i] = Dose.fromJSON(doses[i]);
      for (const b of o.bodies as unknown[]) c.bodies.push(bodyFrom(b));
      return c;
    } catch {
      return bad();
    }
  }
}
