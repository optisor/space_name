import { formatTonnes, formatVolume } from '../core/format';
import { resource, type CommodityId } from '../data/resources';
import { material } from '../geology/materials';
import { CHUNK } from '../voxel/solidity';
import type { DigReport } from '../voxel/tools';

export interface ReportLine {
  text: string;
  warn?: boolean;
}

const TOOL_NAMES: Record<DigReport['tool'], string> = { laser: 'Hand laser', charge: 'Charge', borer: 'Shaft borer', vehicle: 'Mining vehicle' };
/** Blocks are 1 m cubes: a count is a volume. Large ones read like the rest of the viewer. */
const vol = (m3: number) => (m3 < 100 ? `${m3} m³` : formatVolume(m3));
const tonnes = (t: number) => (t < 100 ? `${t.toFixed(2)} t` : formatTonnes(t));

/** Blocks per material, most first, and their total. */
function perMaterial(counts: Record<number, number>): [(readonly [number, number])[], number] {
  const list = Object.entries(counts)
    .map(([m, n]) => [Number(m), n] as const)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  return [list, list.reduce((s, [, n]) => s + n, 0)];
}

/**
 * The dig report panel's lines for one break, a charge blast (what it broke and what it only damaged), or the running total of a borer shaft or a vehicle
 * drive; `note` (why the borer stopped) goes last.
 */
export function reportLines(r: DigReport, commodities: readonly CommodityId[], note?: ReportLine): ReportLine[] {
  const lines: ReportLine[] = [{ text: `${TOOL_NAMES[r.tool]} · tier ${r.tier}` }];
  const [removed, total] = perMaterial(r.removed), [damaged, hurt] = perMaterial(r.damaged);
  const blocks = (n: number) => `${n} block${n === 1 ? '' : 's'}`;
  const names = (list: (readonly [number, number])[]) => list.map(([m, n]) => `${material(m).name} ${n}`).join(', ');
  if (total > 0) lines.push({ text: `Broke ${blocks(total)} (${vol(total)}): ${names(removed)}` });
  // Damage that broke nothing yet: how many blocks, and how far the most worn one has gone (never shown as 100%).
  if (hurt > 0) lines.push({ text: `Damaged ${blocks(hurt)}: ${names(damaged)}, up to ${Math.min(99, Math.floor(r.worst * 100))}%` });
  if (total === 0 && hurt === 0) lines.push({ text: 'Broke nothing' });
  r.ore.forEach((t, i) => {
    if (t >= 0.005 && commodities[i]) lines.push({ text: `Ore: ${resource(commodities[i]).name} ${tonnes(t)}` });
  });
  if (r.gas) lines.push({ text: 'Broke into a gas pocket', warn: true });
  if (r.water) lines.push({ text: 'Broke into water', warn: true });
  if (r.brine) lines.push({ text: 'Broke into brine', warn: true });
  if (r.fractured) lines.push({ text: 'Dug in fractured rock', warn: true });
  if (r.incomplete) lines.push({ text: 'Some blocks were skipped: the underground there is still loading', warn: true });
  if (note) lines.push(note);
  return lines;
}

/** One map marker per changed 32 m column, at its centre. */
export function editPoints(grids: { changedColumns(): Set<string> }): { x: number; z: number }[] {
  return [...grids.changedColumns()].map((k) => {
    const [cx, cz] = k.split(',').map(Number);
    return { x: (cx + 0.5) * CHUNK, z: (cz + 0.5) * CHUNK };
  });
}
