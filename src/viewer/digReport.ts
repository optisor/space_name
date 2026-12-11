import { formatTonnes, formatVolume } from '../core/format';
import { resource, type CommodityId } from '../data/resources';
import { material } from '../geology/materials';
import type { DigGrids } from '../voxel/digGrid';
import { CHUNK } from '../voxel/solidity';
import type { DigReport } from '../voxel/tools';

export interface ReportLine {
  text: string;
  warn?: boolean;
}

const TOOL_NAMES: Record<DigReport['tool'], string> = { laser: 'Hand laser', charge: 'Charge', borer: 'Shaft borer', vehicle: 'Mining vehicle' };
/** Small cuts need a decimal; large ones read like the rest of the viewer. */
const vol = (m3: number) => (m3 < 100 ? `${m3.toFixed(1)} m³` : formatVolume(m3));
const tonnes = (t: number) => (t < 100 ? `${t.toFixed(2)} t` : formatTonnes(t));

/**
 * The dig report panel's lines for one cut, or for the running total of a borer shaft or a vehicle drive; `note` (why
 * the borer stopped) goes last.
 */
export function reportLines(r: DigReport, commodities: readonly CommodityId[], note?: ReportLine): ReportLine[] {
  const lines: ReportLine[] = [{ text: `${TOOL_NAMES[r.tool]} · tier ${r.tier}` }];
  const removed = Object.entries(r.removed)
    .map(([m, v]) => [Number(m), v] as const)
    .filter(([, v]) => v >= 0.05)
    .sort((a, b) => b[1] - a[1]);
  const total = removed.reduce((s, [, v]) => s + v, 0);
  lines.push({ text: total > 0 ? `Removed ${vol(total)}: ${removed.map(([m, v]) => `${material(m).name} ${vol(v)}`).join(', ')}` : 'Removed nothing' });
  r.ore.forEach((t, i) => {
    if (t >= 0.005 && commodities[i]) lines.push({ text: `Ore: ${resource(commodities[i]).name} ${tonnes(t)}` });
  });
  if (r.gas) lines.push({ text: 'Broke into a gas pocket', warn: true });
  if (r.water) lines.push({ text: 'Broke into water', warn: true });
  if (r.brine) lines.push({ text: 'Broke into brine', warn: true });
  if (r.fractured) lines.push({ text: 'Dug in fractured rock', warn: true });
  if (r.blocked > 0 && r.hardest) lines.push({ text: `${material(r.hardest).name} needs tier ${material(r.hardest).hardness}: left standing`, warn: true });
  if (r.incomplete) lines.push({ text: 'Part of the cut was skipped: the underground there is still loading', warn: true });
  if (note) lines.push(note);
  return lines;
}

/** One map marker per dug 32 m column, at its centre. */
export function editPoints(digs: DigGrids): { x: number; z: number }[] {
  return [...digs.columns()].map((k) => {
    const [cx, cz] = k.split(',').map(Number);
    return { x: (cx + 0.5) * CHUNK, z: (cz + 0.5) * CHUNK };
  });
}
