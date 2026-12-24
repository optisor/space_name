import { MODULES } from '../data/modules';
import type { BuildPlacement } from '../game/buildMode';
import type { DecorField } from './field';
import { KIND, KINDS } from './kinds';
import { KIND_AT } from './shape';
import { SECTION, specOf } from '../game/yard';
import { padBounds } from '../game/yardPlace';

/** A piece's footprint box and height range. */
export interface FootBox { x0: number; z0: number; x1: number; z1: number; y0: number; y1: number }

export const VENT_IN_WAY = 'A gas vent is in the way: only a vent tap stands over one';
export const NO_VENT = 'A vent tap stands only over a gas vent';

const set = (o: FootBox, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number): FootBox => {
  o.x0 = x0; o.z0 = z0; o.x1 = x1; o.z1 = z1; o.y0 = y0; o.y1 = y1;
  return o;
};

/** The box a placement takes: a machine's turned footprint from its lowest foot to its top; a cell piece its cells. */
export function placementBox(p: BuildPlacement, out: FootBox = { x0: 0, z0: 0, x1: 0, z1: 0, y0: 0, y1: 0 }): FootBox {
  switch (p.kind) {
    case 'hatch': return set(out, p.x, p.z, p.x + 1, p.z + 1, p.y, p.y + 2);
    case 'belt': case 'pole': case 'lamp': case 'polelamp': return set(out, p.x, p.z, p.x + 1, p.z + 1, p.y, p.y + 1);
    case 'lift': return set(out, p.x, p.z, p.x + p.size, p.z + p.size, p.y0, p.y1 + 1);
    // A storage yard's whole pad, to its towers' height.
    case 'yardarm': case 'railcrane': {
      const s = specOf(p), b = padBounds(p, s);
      return set(out, b.x0, b.z0, b.x1, b.z1, p.y, p.y + s.wall);
    }
    // A rail section, its frame's cell in its row nearest the crane.
    case 'rail': {
      const s = specOf({ kind: 'railcrane' }), b = padBounds(p, s, 1 - SECTION, 0);
      return set(out, b.x0, b.z0, b.x1, b.z1, p.y, p.y + s.wall);
    }
    default: {
      const d = MODULES[p.kind], c = Math.abs(Math.cos(p.yaw)), s = Math.abs(Math.sin(p.yaw));
      const hx = c * d.half.x + s * d.half.z, hz = s * d.half.x + c * d.half.z;
      return set(out, p.x - hx, p.z - hz, p.x + hx, p.z + hz, p.y - Math.max(0, ...p.legs), p.y + d.height);
    }
  }
}

/** Why big decor refuses a piece in the box, or null (design, 9). With allowVent a vent does not (the vent tap). */
export function decorRefusal(field: DecorField, box: FootBox, allowVent: boolean): string | null {
  const id = field.under(box.x0, box.z0, box.x1, box.z1, box.y0, box.y1, allowVent);
  if (id < 0 || !field.locate(id)) return null;
  const k = field.arr[field.off + KIND_AT];
  return k === KIND.vent ? VENT_IN_WAY : `${KINDS[k].big} is in the way: break it first`;
}

/** Why big decor refuses a block placed in cell b, or null. */
export function blockRefusal(field: DecorField, b: { x: number; y: number; z: number }): string | null {
  return decorRefusal(field, { x0: b.x, z0: b.z, x1: b.x + 1, z1: b.z + 1, y0: b.y, y1: b.y + 1 }, false);
}
