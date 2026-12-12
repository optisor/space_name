import { describe, expect, it } from 'vitest';
import { DigSession } from '../../src/scene/digSession';
import { BlockDamage } from '../../src/voxel/damage';
import { BlockGrids } from '../../src/voxel/blocks';
import { Inventory } from '../../src/voxel/inventory';
import { FakeVolume, SEED, groundHeight, makeHeights } from '../voxel/fixtures';

const heights = makeHeights();
const session = () => new DigSession({ heights, volume: new FakeVolume(heights), seed: SEED, commodities: 4, gravity: 1.6 }, new BlockGrids(), new BlockDamage());
const top = (x: number, z: number) => Math.floor(groundHeight(x + 0.5, z + 0.5)) - 1;

describe('dig session', () => {
  it('breaks a block, reports the change and drops it, and a taker collects it', () => {
    const s = session(), changes: string[][] = [];
    s.onChange = (c) => changes.push(c.changed);
    const at = { x: 30, y: top(30, 30) + 1, z: 30 }; // the surface block itself, so nothing rests on it
    const r = s.hit('laser', [at], Infinity, 5);
    expect(Object.values(r.removed).reduce((a, b) => a + b, 0)).toBe(1);
    expect(changes).toHaveLength(1);
    const pack = new Inventory(8, 50);
    const eye = { x: 30.5, y: at.y + 1.2, z: 30.5 };
    for (let t = 0; t < 4; t += 1 / 60) s.stepDrops(1 / 60, eye, (p) => pack.add(p), 1.5);
    expect(pack.total()).toBeGreaterThanOrEqual(1);
    expect(s.drops.items.filter((d) => d.kind === 'block')).toHaveLength(0);
  });

  it('leaves the drop on the ground when the taker refuses', () => {
    const s = session();
    const at = { x: 40, y: top(40, 40), z: 40 };
    s.hit('laser', [at], Infinity, 5);
    const eye = { x: 40.5, y: at.y + 1.2, z: 40.5 };
    for (let t = 0; t < 4; t += 1 / 60) s.stepDrops(1 / 60, eye, () => false, 1.5);
    expect(s.drops.items.some((d) => d.kind === 'block')).toBe(true);
  });

  it('places from a source, refusing a block that would overlap the player', () => {
    const s = session();
    const at = { x: 50, y: top(50, 50) + 2, z: 50 };
    const pack = new Inventory(2, 50);
    pack.add({ kind: 'block', material: 7, slot: 0, tonnes: 0 });
    const eye = { x: 53.5, y: at.y + 1.5, z: 50.5 };
    expect(s.place(at, 7, eye, pack, () => true)).toEqual({ ok: false, reason: 'player' });
    expect(pack.count(7)).toBe(1);
    const r = s.place(at, 7, eye, pack, () => false);
    expect(r.ok).toBe(true);
    expect(pack.count(7)).toBe(0);
    expect(s.solidAt(at.x + 0.5, at.y + 0.5, at.z + 0.5)).toBeGreaterThan(0);
  });

  it('aims at a drop and takes it', () => {
    const s = session();
    const at = { x: 60, y: top(60, 60) + 1, z: 60 };
    s.hit('laser', [at], Infinity, 5);
    for (let t = 0; t < 4; t += 1 / 60) s.stepDrops(1 / 60, { x: 500, y: 500, z: 500 });
    const d = s.drops.items.find((i) => i.kind === 'block')!;
    const eye = { x: d.x, y: d.y + 3, z: d.z }, dir = { x: 0, y: -1, z: 0 };
    expect(s.aimDrop(eye, dir, 7)?.id).toBe(d.id);
    expect(s.aimDrop(eye, dir, 2)).toBeNull();
    const rev = s.drops.revision;
    expect(s.takeDrop(d.id)).toMatchObject({ kind: 'block' });
    expect(s.drops.revision).toBe(rev + 1);
    expect(s.aimDrop(eye, dir, 7)).toBeNull();
  });
});
