import { MODULES, type ModuleKind } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import type { Solidity } from './player';

const B = T.base, W = B.wall, D = B.door, SO = B.solar;

/** Everything with a collision shape: the modules, a hatch and the builder unit. */
export type ShapeKind = ModuleKind | 'hatch' | 'builder';

/** A shape's footprint half extents and height. */
interface Extent { readonly hx: number; readonly hz: number; readonly height: number }
const EXTENTS: Readonly<Record<ShapeKind, Extent>> = Object.freeze({
  habitat: { hx: MODULES.habitat.half.x, hz: MODULES.habitat.half.z, height: MODULES.habitat.height },
  corridor: { hx: MODULES.corridor.half.x, hz: MODULES.corridor.half.z, height: MODULES.corridor.height },
  airlock: { hx: MODULES.airlock.half.x, hz: MODULES.airlock.half.z, height: MODULES.airlock.height },
  solar: { hx: MODULES.solar.half.x, hz: MODULES.solar.half.z, height: MODULES.solar.height },
  extractor: { hx: MODULES.extractor.half.x, hz: MODULES.extractor.half.z, height: MODULES.extractor.height },
  generator: { hx: MODULES.generator.half.x, hz: MODULES.generator.half.z, height: MODULES.generator.height },
  hatch: { hx: B.hatch.size[0] / 2, hz: B.hatch.size[2] / 2, height: B.hatch.size[1] },
  builder: { hx: B.builder.size[0] / 2, hz: B.builder.size[2] / 2, height: B.builder.size[1] },
});

/** The cached extent of a shape: no allocation per call. */
export const extent = (kind: ShapeKind): Extent => EXTENTS[kind];

/** A module as its collision shape sees it: where it stands and which of its doors are open. */
export interface ShapeModule {
  kind: ShapeKind;
  /** The middle of its walking floor, m. */
  x: number; y: number; z: number;
  yaw: number;
  /** Per door: a habitat's and a corridor's by port; an airlock's inner end (its port), then its outer end. */
  open: readonly boolean[];
}

/** In a door opening's width and height (the caller knows it is at a wall). */
const inDoor = (lx: number, h: number): boolean => Math.abs(lx) <= D.width / 2 && h <= D.height;

/** The habitat (base design, 2): a floor, a straight wall to habitatWall with a door at each port, a dome over it. */
function habitatSolid(open: readonly boolean[], lx: number, h: number, lz: number): boolean {
  const d = MODULES.habitat, R = d.half.x, wall = B.habitatWall, rho2 = lx * lx + lz * lz;
  if (h < 0) return rho2 <= R * R;
  if (h <= wall) {
    if (rho2 > R * R || rho2 < (R - W) * (R - W)) return false;
    return inDoor(lx, h) ? !open[lz < 0 ? 0 : 1] : true;
  }
  const cap = d.height - wall, k = h - wall;
  if (rho2 / (R * R) + (k * k) / (cap * cap) > 1) return false;
  const ri = R - W, ci = cap - W;
  return rho2 / (ri * ri) + (k * k) / (ci * ci) >= 1;
}

/** A corridor or an airlock: a box room with walls, roof and floor; each end shut but for its door when open. */
function tubeSolid(kind: 'corridor' | 'airlock', open: readonly boolean[], lx: number, h: number, lz: number): boolean {
  const d = MODULES[kind];
  if (h < 0) return true;
  if (Math.abs(lx) > d.half.x - W || h > d.height - W) return true;
  if (Math.abs(lz) > d.half.z - W) return inDoor(lx, h) ? !open[lz < 0 ? 0 : 1] : true;
  return false;
}

/** Whether a point in a module's frame (h above its floor) is wall, floor, roof or machine. */
export function solidIn(kind: ShapeKind, open: readonly boolean[], lx: number, h: number, lz: number): boolean {
  const e = extent(kind);
  if (Math.abs(lx) > e.hx || Math.abs(lz) > e.hz || h > e.height) return false;
  switch (kind) {
    case 'habitat': return h >= -B.slab && habitatSolid(open, lx, h, lz);
    case 'airlock':
    case 'corridor': return h >= -B.slab && tubeSolid(kind, open, lx, h, lz);
    // A mast up to the panel, then the panel as a slab: you walk under it.
    case 'solar': return h >= 0 && ((Math.abs(lx) <= SO.mast && Math.abs(lz) <= SO.mast) || h >= SO.panelLow);
    default: return h >= 0;
  }
}

/** Whether a point in a module's frame is in a pressurised room (its doorways count). */
export function roomIn(kind: ShapeKind, lx: number, h: number, lz: number): boolean {
  if (kind === 'hatch' || kind === 'builder') return false;
  const d = MODULES[kind];
  if (!d.pressurised || h < 0 || Math.abs(lx) > d.half.x || Math.abs(lz) > d.half.z) return false;
  if (kind === 'habitat') {
    const R = d.half.x, wall = B.habitatWall, rho2 = lx * lx + lz * lz;
    if (h <= wall) return rho2 < (R - W) * (R - W) || (inDoor(lx, h) && rho2 <= R * R);
    const ri = R - W, ci = d.height - wall - W, k = h - wall;
    return rho2 / (ri * ri) + (k * k) / (ci * ci) < 1;
  }
  return Math.abs(lx) <= d.half.x - W && h <= d.height - W;
}

/** Whether a point in a module's frame is in the space it takes up above its floor (ground there blocks building). */
export function hullIn(kind: ModuleKind, lx: number, h: number, lz: number): boolean {
  const d = MODULES[kind];
  if (h < 0 || h > d.height || Math.abs(lx) > d.half.x || Math.abs(lz) > d.half.z) return false;
  if (kind === 'habitat') {
    const R = d.half.x, wall = B.habitatWall, rho2 = lx * lx + lz * lz;
    if (h <= wall) return rho2 <= R * R;
    const cap = d.height - wall, k = h - wall;
    return rho2 / (R * R) + (k * k) / (cap * cap) <= 1;
  }
  if (kind === 'solar') return solidIn('solar', [], lx, h, lz);
  return true;
}

interface Placed { m: ShapeModule; c: number; s: number; r2: number }

/**
 * The modules' collision shapes together (base design, 4): what the player, the mule and the shoulder camera move
 * against, with the world's blocks. Built once per change of the base; answering allocates nothing and returns at
 * once outside the base's bounding box.
 */
export class BaseShape {
  private readonly mods: Placed[];
  private readonly lo = { x: Infinity, y: Infinity, z: Infinity };
  private readonly hi = { x: -Infinity, y: -Infinity, z: -Infinity };

  constructor(mods: readonly ShapeModule[]) {
    this.mods = mods.map((m) => {
      const e = extent(m.kind), r = Math.hypot(e.hx, e.hz);
      this.lo.x = Math.min(this.lo.x, m.x - r);
      this.hi.x = Math.max(this.hi.x, m.x + r);
      this.lo.z = Math.min(this.lo.z, m.z - r);
      this.hi.z = Math.max(this.hi.z, m.z + r);
      this.lo.y = Math.min(this.lo.y, m.y - B.slab);
      this.hi.y = Math.max(this.hi.y, m.y + e.height);
      return { m, c: Math.cos(m.yaw), s: Math.sin(m.yaw), r2: r * r };
    });
  }

  get count(): number {
    return this.mods.length;
  }

  private outside(x: number, y: number, z: number): boolean {
    return x < this.lo.x || x > this.hi.x || y < this.lo.y || y > this.hi.y || z < this.lo.z || z > this.hi.z;
  }

  /** Whether any module is solid at a world point. */
  solid(x: number, y: number, z: number): boolean {
    if (this.outside(x, y, z)) return false;
    for (const p of this.mods) {
      const dx = x - p.m.x, dz = z - p.m.z;
      if (dx * dx + dz * dz > p.r2) continue;
      if (solidIn(p.m.kind, p.m.open, dx * p.c - dz * p.s, y - p.m.y, dx * p.s + dz * p.c)) return true;
    }
    return false;
  }

  /** The index of the module whose pressurised room holds a world point, or −1. */
  room(x: number, y: number, z: number): number {
    if (this.outside(x, y, z)) return -1;
    for (let i = 0; i < this.mods.length; i++) {
      const p = this.mods[i], dx = x - p.m.x, dz = z - p.m.z;
      if (dx * dx + dz * dz > p.r2) continue;
      if (roomIn(p.m.kind, dx * p.c - dz * p.s, y - p.m.y, dx * p.s + dz * p.c)) return i;
    }
    return -1;
  }

  /** The world's solidity with the modules added: 1 where a module is solid, else the world's own value. */
  over(world: Solidity): Solidity {
    return (x, y, z) => (this.solid(x, y, z) ? 1 : world(x, y, z));
  }
}

/** No modules. */
export const NO_SHAPE = new BaseShape([]);
