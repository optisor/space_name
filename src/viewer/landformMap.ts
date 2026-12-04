import type { GeologyMeta } from '../geology/model';
import { ORDER, landformModule, landformsNear } from '../landforms';
import { faultTrace } from '../landforms/tectonic';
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
    // The trace where the fault plane meets the base surface, the same line the cliff stands on.
    o.shape = 'line';
    o.points = faultTrace(l, size * 1.5);
    // Label at the trace point nearest the fault's own point.
    let best = Infinity;
    for (let i = 0; i < o.points.length; i += 2) {
      const d = Math.hypot(o.points[i] - l.data[3], o.points[i + 1] - l.data[5]);
      if (d < best) [best, o.x, o.z] = [d, o.points[i], o.points[i + 1]];
    }
  } else if (l.id === 'crater' || l.id === 'glassCrater') o.radius = l.data[0];
  return o;
}

export interface SummaryRow {
  id: LandformId;
  name: string;
  kind: LandformKind;
  count: number;
}

/** "32 craters", "1 caldera": a count with the landform's name, plural when it is not one, in lower case. */
export function countLabel(id: LandformId, count: number): string {
  const m = landformModule(id);
  return `${count} ${(count === 1 ? m.name : m.plural ?? `${m.name}s`).toLowerCase()}`;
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
