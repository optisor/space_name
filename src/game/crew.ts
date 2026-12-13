import { TUNING as T } from '../data/tuning';
import type { Vec3 } from '../voxel/solidity';
import { Equipment } from './equipment';

/** A crew member lost for good, where they fell, with everything they wore and carried (equipment design, 7). */
export interface Body {
  x: number;
  y: number;
  z: number;
  kit: Equipment;
  /** Loaded onto the mule (drawn lying in its bed, its mass in the mule's load). */
  onMule: boolean;
}

/** The crew: a kit for each one still alive (the first is the one on foot), and the bodies of the lost. */
export class Crew {
  readonly bodies: Body[] = [];
  constructor(readonly kits: Equipment[]) {}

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
    this.bodies.push({ x: at.x, y: at.y, z: at.z, kit, onMule: false });
    return this.kits.length > 0 ? 'next' : 'over';
  }

  /** The index of the nearest body on the ground within `reach` of a point, or −1. */
  nearBody(at: Vec3, reach: number): number {
    let best = -1, bestD = reach;
    this.bodies.forEach((b, i) => {
      if (b.onMule) return;
      const d = Math.hypot(b.x - at.x, b.y - at.y, b.z - at.z);
      if (d <= bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  }

  toJSON(): { kits: unknown[]; bodies: { x: number; y: number; z: number; kit: unknown; onMule: boolean }[] } {
    return {
      kits: this.kits.map((k) => k.toJSON()),
      bodies: this.bodies.map((b) => ({ x: b.x, y: b.y, z: b.z, kit: b.kit.toJSON(), onMule: b.onMule })),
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
      for (const b of o.bodies as { x?: unknown; y?: unknown; z?: unknown; kit?: unknown; onMule?: unknown }[]) {
        if (![b?.x, b?.y, b?.z].every((v) => typeof v === 'number' && Number.isFinite(v)) || typeof b.onMule !== 'boolean') bad();
        c.bodies.push({ x: b.x as number, y: b.y as number, z: b.z as number, kit: Equipment.fromJSON(b.kit), onMule: b.onMule as boolean });
      }
      return c;
    } catch {
      return bad();
    }
  }
}
