import type { BlockPos } from '../voxel/tools';

/** Ground not loaded yet. */
export const UNKNOWN = -1;

/**
 * The survey helmet's visor display (equipment design, 2): the aimed block's material, then up to `depth` blocks
 * behind it, deeper along the aim (away from the face the aim entered by). 0 is open space, UNKNOWN unloaded ground.
 */
export function surveyColumn(block: BlockPos, normal: BlockPos, depth: number,
  info: (b: BlockPos) => { exists: boolean; material: number } | null, out: number[] = []): number[] {
  out.length = 0;
  const p = { x: 0, y: 0, z: 0 };
  for (let k = 0; k <= depth; k++) {
    p.x = block.x - normal.x * k;
    p.y = block.y - normal.y * k;
    p.z = block.z - normal.z * k;
    const i = info(p);
    out.push(i ? (i.exists ? i.material : 0) : UNKNOWN);
  }
  return out;
}

/** "Granite · behind: Iron-nickel, open, ?". */
export function surveyText(ids: readonly number[], name: (id: number) => string): string {
  const word = (id: number) => (id === UNKNOWN ? '?' : id === 0 ? 'open' : name(id));
  return ids.length <= 1 ? word(ids[0] ?? UNKNOWN) : `${word(ids[0])} · behind: ${ids.slice(1).map(word).join(', ')}`;
}
