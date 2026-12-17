import { MODULES, type ModuleKind } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import type { Solidity } from './player';

const B = T.base, SO = B.solar, LP = T.loadingPort, AR = B.arm;

/**
 * Everything with a collision shape: the machines, a hatch, the builder unit, the lander's loading port and a machine
 * arm's post, a belt metre's slab, a floor power pole's post (brackets and lamps have none).
 */
export type ShapeKind = ModuleKind | 'hatch' | 'builder' | 'port' | 'post' | 'belt' | 'pole';

/** A shape's footprint half extents and height. */
interface Extent { readonly hx: number; readonly hz: number; readonly height: number }
const EXTENTS: Readonly<Record<ShapeKind, Extent>> = Object.freeze({
  solar: { hx: MODULES.solar.half.x, hz: MODULES.solar.half.z, height: MODULES.solar.height },
  extractor: { hx: MODULES.extractor.half.x, hz: MODULES.extractor.half.z, height: MODULES.extractor.height },
  generator: { hx: MODULES.generator.half.x, hz: MODULES.generator.half.z, height: MODULES.generator.height },
  storage: { hx: MODULES.storage.half.x, hz: MODULES.storage.half.z, height: MODULES.storage.height },
  battery: { hx: MODULES.battery.half.x, hz: MODULES.battery.half.z, height: MODULES.battery.height },
  hatch: { hx: B.hatch.size[0] / 2, hz: B.hatch.size[2] / 2, height: B.hatch.size[1] },
  builder: { hx: B.builder.size[0] / 2, hz: B.builder.size[2] / 2, height: B.builder.size[1] },
  port: { hx: LP.size[0] / 2, hz: LP.size[2] / 2, height: LP.size[1] },
  post: { hx: AR.postWidth / 2, hz: AR.postWidth / 2, height: AR.shoulder },
  belt: { hx: 0.5, hz: 0.5, height: T.belts.height },
  pole: { hx: T.power.poleWidth / 2, hz: T.power.poleWidth / 2, height: T.power.poleHeight },
});

/** The cached extent of a shape: no allocation per call. */
export const extent = (kind: ShapeKind): Extent => EXTENTS[kind];

/** A piece as its collision shape sees it: where it stands (the middle of its floor) and its turn. */
export interface ShapeModule { kind: ShapeKind; x: number; y: number; z: number; yaw: number }

/**
 * Whether a point in a piece's frame (h above its floor) is solid: a box from the floor up, but for the solar array,
 * a mast up to the panel and then the panel as a slab, so you walk under it.
 */
export function solidIn(kind: ShapeKind, lx: number, h: number, lz: number): boolean {
  const e = extent(kind);
  if (h < 0 || h > e.height || Math.abs(lx) > e.hx || Math.abs(lz) > e.hz) return false;
  if (kind === 'solar') return (Math.abs(lx) <= SO.mast && Math.abs(lz) <= SO.mast) || h >= SO.panelLow;
  return true;
}

/** Whether a point in a machine's frame is in the space it takes up above its floor (ground there blocks building). */
export const hullIn = (kind: ModuleKind, lx: number, h: number, lz: number): boolean => solidIn(kind, lx, h, lz);

interface Placed { m: ShapeModule; c: number; s: number; r2: number }

/**
 * A lift's cage as its collision shape sees it (mines stage 4): its column's low corner (x, z), the run's bottom cell
 * y0 and top cell `top` (the bounds it moves within), its floor's height y, m, which `setCage` moves, and its size, 1 or 2
 * cells a side (left out means 1).
 */
export interface ShapeCage { id: number; x: number; z: number; y0: number; top: number; y: number; size?: number }

/**
 * Whether a point in a cage (lx, lz from its low corner, 0..size) h above its floor is solid: the floor, lift.floor
 * thick under its top, over the whole size × size, and the four outer corner posts up to the cage's height. The sides
 * between the posts are open.
 */
export function cageSolid(lx: number, h: number, lz: number, size = 1): boolean {
  const L = T.lift;
  if (lx < 0 || lx > size || lz < 0 || lz > size || h < -L.floor || h > L.cageHeight) return false;
  if (h <= 0) return true;
  return (lx < L.post || lx > size - L.post) && (lz < L.post || lz > size - L.post);
}

/**
 * The pieces' collision shapes together (base part 1b, 4): what the player, the mule and the shoulder camera move
 * against, with the world's blocks. Built once per change of the base; answering allocates nothing and returns at
 * once outside the base's bounding box.
 */
export class BaseShape {
  private readonly mods: Placed[];
  private readonly lo = { x: Infinity, y: Infinity, z: Infinity };
  private readonly hi = { x: -Infinity, y: -Infinity, z: -Infinity };
  private readonly cages: ShapeCage[];

  constructor(mods: readonly ShapeModule[], cages: readonly ShapeCage[] = []) {
    this.mods = mods.map((m) => {
      const e = extent(m.kind), r = Math.hypot(e.hx, e.hz);
      this.lo.x = Math.min(this.lo.x, m.x - r);
      this.hi.x = Math.max(this.hi.x, m.x + r);
      this.lo.z = Math.min(this.lo.z, m.z - r);
      this.hi.z = Math.max(this.hi.z, m.z + r);
      this.lo.y = Math.min(this.lo.y, m.y);
      this.hi.y = Math.max(this.hi.y, m.y + e.height);
      return { m, c: Math.cos(m.yaw), s: Math.sin(m.yaw), r2: r * r };
    });
    // A cage's bounds are its whole run, so moving it never needs them again.
    this.cages = cages.map((c) => {
      this.lo.x = Math.min(this.lo.x, c.x);
      const n = c.size ?? 1;
      this.hi.x = Math.max(this.hi.x, c.x + n);
      this.lo.z = Math.min(this.lo.z, c.z);
      this.hi.z = Math.max(this.hi.z, c.z + n);
      this.lo.y = Math.min(this.lo.y, c.y0 - T.lift.floor);
      this.hi.y = Math.max(this.hi.y, c.top + 1);
      return { ...c, size: n };
    });
  }

  /** Moves a lift's cage floor to height y, m, in place (no rebuild, no allocation); false for no such cage. */
  setCage(id: number, y: number): boolean {
    for (const c of this.cages) {
      if (c.id !== id) continue;
      c.y = y;
      return true;
    }
    return false;
  }

  get count(): number {
    return this.mods.length;
  }

  /** The number of lift cages. */
  get cageCount(): number {
    return this.cages.length;
  }

  /** Whether any piece is solid at a world point; pieces of the `ignore` kind are not counted (drops pass belt slabs). */
  solid(x: number, y: number, z: number, ignore?: ShapeKind): boolean {
    if (x < this.lo.x || x > this.hi.x || y < this.lo.y || y > this.hi.y || z < this.lo.z || z > this.hi.z) return false;
    for (const p of this.mods) {
      if (p.m.kind === ignore) continue;
      const dx = x - p.m.x, dz = z - p.m.z;
      if (dx * dx + dz * dz > p.r2) continue;
      if (solidIn(p.m.kind, dx * p.c - dz * p.s, y - p.m.y, dx * p.s + dz * p.c)) return true;
    }
    for (const c of this.cages) if (cageSolid(x - c.x, y - c.y, z - c.z, c.size)) return true;
    return false;
  }

  /**
   * Whether ground point (x, z) lies under a piece, at any height (under the solar panel too), its footprint grown by
   * `margin`. Allocates nothing.
   */
  covers(x: number, z: number, margin: number): boolean {
    if (x < this.lo.x - margin || x > this.hi.x + margin || z < this.lo.z - margin || z > this.hi.z + margin) return false;
    for (const p of this.mods) {
      const e = extent(p.m.kind), dx = x - p.m.x, dz = z - p.m.z;
      if (Math.abs(dx * p.c - dz * p.s) <= e.hx + margin && Math.abs(dx * p.s + dz * p.c) <= e.hz + margin) return true;
    }
    return false;
  }

  /** The world's solidity with the pieces added: 1 where a piece is solid, else the world's own value. */
  over(world: Solidity): Solidity {
    return (x, y, z) => (this.solid(x, y, z) ? 1 : world(x, y, z));
  }
}

/** No pieces. */
export const NO_SHAPE = new BaseShape([]);
