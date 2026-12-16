import { describe, expect, it } from 'vitest';
import { DigSession } from '../../src/scene/digSession';
import { BlockDamage } from '../../src/voxel/damage';
import { BlockGrids } from '../../src/voxel/blocks';
import { Cargo } from '../../src/game/cargo';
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
    const pack = new Cargo(Infinity);
    const eye = { x: 30.5, y: at.y + 1.2, z: 30.5 };
    for (let t = 0; t < 4; t += 1 / 60) s.stepDrops(1 / 60, eye, (p) => p.kind === 'block' && pack.add({ kind: 'block', material: p.material }, 1), 1.5);
    expect(pack.kg()).toBeGreaterThanOrEqual(1);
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
    const pack = new Cargo(Infinity);
    pack.add({ kind: 'block', material: 7 }, 1);
    const eye = { x: 53.5, y: at.y + 1.5, z: 50.5 };
    expect(s.place(at, 7, eye, pack, () => true)).toEqual({ ok: false, reason: 'player' });
    expect(pack.count(7)).toBe(1);
    const r = s.place(at, 7, eye, pack, () => false);
    expect(r.ok).toBe(true);
    expect(pack.count(7)).toBe(0);
    expect(s.solidAt(at.x + 0.5, at.y + 0.5, at.z + 0.5)).toBeGreaterThan(0);
  });

  /** Aims straight down at column (x, z): the block the surface is in, part ground and part air. */
  const aimDown = (s: DigSession, x: number, z: number) => {
    const a = s.aim({ x: x + 0.5, y: groundHeight(x + 0.5, z + 0.5) + 3, z: z + 0.5 }, { x: 0, y: -1, z: 0 }, 6)!;
    expect(s.info(a.block)).toMatchObject({ exists: true, placed: false, surface: true });
    return a;
  };
  const stocked = (m: number) => {
    const pack = new Cargo(Infinity);
    pack.add({ kind: 'block', material: m }, 1);
    return pack;
  };
  const far = { x: 500, y: 500, z: 500 };

  it('puts a block in place of the partial ground it is aimed at, and that ground is gone with no drop', () => {
    const s = session(), a = aimDown(s, 70, 70), changes: string[][] = [];
    s.onChange = (c) => changes.push(c.changed);
    const t = s.placeTarget(a);
    expect(t).toEqual({ at: a.block, replace: true });
    const pack = stocked(53);
    expect(s.place(t.at, 53, far, pack, () => false, t.replace).ok).toBe(true);
    expect(pack.count(53)).toBe(0);
    expect(s.info(a.block)).toMatchObject({ exists: true, placed: true, material: 53 });
    expect(s.info({ ...a.block, y: a.block.y - 1 })).toMatchObject({ exists: true, placed: false });
    expect(s.drops.items).toHaveLength(0);
    expect(changes.length).toBeGreaterThan(0);
  });

  it('places in front of a placed block, and of partial ground it may not touch', () => {
    const s = session(), a = aimDown(s, 74, 70);
    expect(s.placeTarget(a, (b) => b.x === a.block.x && b.y === a.block.y && b.z === a.block.z)).toEqual({ at: a.place, replace: false });
    const t = s.placeTarget(a);
    s.place(t.at, 53, far, stocked(53), () => false, t.replace);
    const b = s.aim({ x: 74.5, y: a.block.y + 3, z: 70.5 }, { x: 0, y: -1, z: 0 }, 6)!;
    expect(b.block).toEqual(a.block);
    expect(s.placeTarget(b)).toEqual({ at: { ...a.block, y: a.block.y + 1 }, replace: false });
  });

  it('clears partial ground with no drop for a piece laid there, and leaves other ground alone', () => {
    const s = session(), a = aimDown(s, 82, 70), changes: string[][] = [];
    s.onChange = (c) => changes.push(c.changed);
    expect(s.clearGround(a.place)).toBe(false);
    expect(s.clearGround({ ...a.block, y: a.block.y - 1 })).toBe(false);
    expect(changes).toHaveLength(0);
    expect(s.clearGround(a.block)).toBe(true);
    expect(s.info(a.block)).toMatchObject({ exists: false });
    expect(s.info({ ...a.block, y: a.block.y - 1 })).toMatchObject({ exists: true, placed: false });
    expect(s.drops.items).toHaveLength(0);
    expect(changes.length).toBeGreaterThan(0);
  });

  it('leaves the partial ground whole when the block is refused', () => {
    const s = session(), a = aimDown(s, 78, 70), t = s.placeTarget(a), pack = stocked(53);
    const camera = { x: a.block.x + 0.5, y: a.block.y + 1.2, z: a.block.z + 0.5 };
    expect(s.place(t.at, 53, far, pack, () => true, true)).toEqual({ ok: false, reason: 'player' });
    expect(s.place(t.at, 53, camera, pack, () => false, true)).toEqual({ ok: false, reason: 'camera' });
    expect(s.place(t.at, 53, far, stocked(7), () => false, true)).toEqual({ ok: false, reason: 'empty' });
    expect(s.info(a.block)).toMatchObject({ exists: true, placed: false, surface: true });
    expect(s.drops.items).toHaveLength(0);
    expect(pack.count(53)).toBe(1);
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
