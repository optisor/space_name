import { Inventory } from '../voxel/inventory';
import type { Vec3 } from '../voxel/solidity';

/** A crew member lost for good, where they fell, with their backpack (on-foot design, 4.6). */
export interface Body {
  x: number;
  y: number;
  z: number;
  pack: Inventory;
}

export class Crew {
  readonly bodies: Body[] = [];
  constructor(public left: number) {}

  /** The current crew member dies at `at` carrying `pack`: 'next' when someone is left, 'over' when the run ends. */
  die(at: Vec3, pack: Inventory): 'next' | 'over' {
    this.bodies.push({ x: at.x, y: at.y, z: at.z, pack });
    this.left = Math.max(0, this.left - 1);
    return this.left > 0 ? 'next' : 'over';
  }

  /** The index of the nearest body within `reach` of a point, or −1. */
  nearBody(at: Vec3, reach: number): number {
    let best = -1, bestD = reach;
    this.bodies.forEach((b, i) => {
      const d = Math.hypot(b.x - at.x, b.y - at.y, b.z - at.z);
      if (d <= bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  }

  /** Moves a body's backpack into `into`, as much as fits (keep marks do not hold anything back on a body). */
  takeFrom(i: number, into: Inventory): { moved: number; left: number } {
    return this.bodies[i].pack.moveInto(into, true);
  }

  toJSON(): { left: number; bodies: { x: number; y: number; z: number; pack: unknown }[] } {
    return { left: this.left, bodies: this.bodies.map((b) => ({ x: b.x, y: b.y, z: b.z, pack: b.pack.toJSON() })) };
  }

  static fromJSON(j: unknown): Crew {
    const o = j as { left?: unknown; bodies?: unknown };
    if (!o || !Number.isInteger(o.left) || (o.left as number) < 0 || !Array.isArray(o.bodies)) throw new Error('Crew is corrupt');
    const c = new Crew(o.left as number);
    for (const b of o.bodies as { x?: unknown; y?: unknown; z?: unknown; pack?: unknown }[]) {
      if (![b?.x, b?.y, b?.z].every((v) => typeof v === 'number' && Number.isFinite(v))) throw new Error('Crew is corrupt');
      c.bodies.push({ x: b.x as number, y: b.y as number, z: b.z as number, pack: Inventory.fromJSON(b.pack) });
    }
    return c;
  }
}
