import type { GeologyMeta } from '../geology/model';
import { ORDER, landformModule, landformsNear } from '../landforms';
import type { Landform, LandformId, LandformKind } from '../landforms/types';

export const KIND_COLORS: Record<LandformKind, string> = { built: '#ffb347', cut: '#5ec8ff', raised: '#c49bff' };

export interface Outline {
  id: LandformId;
  name: string;
  kind: LandformKind;
  color: string;
  shape: 'circle' | 'path' | 'line';
  /** Label position. */
  x: number;
  z: number;
  /** Circles only. */
  radius: number;
  /** Paths and lines: [x0, z0, x1, z1, …]. */
  points: number[];
  /** Paths only: half-width of the channel. */
  width: number;
}

const CHANNELS: readonly LandformId[] = ['canyon', 'trough', 'rille', 'lavaFlow'];

/** What to draw on the map for one landform. `size` is the planet width, used to run fault traces across it. */
export function outline(l: Landform, size: number): Outline {
  const m = landformModule(l.id);
  const o: Outline = { id: l.id, name: m.name, kind: m.kind, color: KIND_COLORS[m.kind], shape: 'circle', x: l.x, z: l.z, radius: l.radius, points: [], width: 0 };
  if (CHANNELS.includes(l.id)) {
    o.shape = 'path';
    o.points = l.data.slice(2);
    o.width = l.data[0];
    const mid = 2 * Math.floor(o.points.length / 4);
    o.x = o.points[mid];
    o.z = o.points[mid + 1];
  } else if (l.id === 'faultCliff') {
    // The trace where the fault plane meets its own reference height: through the fault point, along its strike.
    const [nx, , nz, fx, , fz] = l.data;
    const len = Math.hypot(nx, nz) || 1, dx = -nz / len, dz = nx / len;
    o.shape = 'line';
    o.points = [fx - dx * size * 1.5, fz - dz * size * 1.5, fx + dx * size * 1.5, fz + dz * size * 1.5];
    o.x = fx;
    o.z = fz;
  } else if (l.id === 'crater' || l.id === 'glassCrater') o.radius = l.data[0];
  return o;
}

export interface SummaryRow {
  id: LandformId;
  name: string;
  kind: LandformKind;
  count: number;
}

/** How many of each landform, in application order. */
export function landformSummary(list: readonly Landform[]): SummaryRow[] {
  const counts = new Map<LandformId, number>();
  for (const l of list) counts.set(l.id, (counts.get(l.id) ?? 0) + 1);
  return ORDER.filter((id) => counts.has(id)).map((id) => {
    const m = landformModule(id);
    return { id, name: m.name, kind: m.kind, count: counts.get(id)! };
  });
}

/** The landform under (x, z): the last applied one that counts the point as inside. Null if none. */
export function landformAt(g: GeologyMeta, x: number, z: number): Landform | null {
  const near = landformsNear(g, x, z);
  for (let i = near.length - 1; i >= 0; i--) if (landformModule(near[i].id).inside(near[i], x, z)) return near[i];
  return null;
}

/** The display name of the landform under (x, z), or null. */
export function landformNameAt(g: GeologyMeta, x: number, z: number): string | null {
  const l = landformAt(g, x, z);
  return l ? landformModule(l.id).name : null;
}
