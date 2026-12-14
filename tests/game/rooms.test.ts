import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { BASALT, BRICK, REGOLITH } from '../../src/geology/materials';
import { EMPTY, HATCH_CELL, UNKNOWN, cellKey, checkClosed, checkRoom, escapeStart, findEscapeLeak, keyCell, openSky, worldCells, type Cell } from '../../src/game/rooms';
import { BROKEN, placedState, type BlockLookup } from '../../src/voxel/blocks';
import type { NaturalSample } from '../../src/voxel/solidity';
import { Fake, room } from './roomWorld';

const HATCH: Cell = { x: 1, y: 0, z: -1 };
const INSIDE: Cell = { x: 1, y: 0, z: 0 };
const OUTSIDE: Cell = { x: 1, y: 0, z: -2 };

describe('cell keys', () => {
  it('round-trips negative and positive cells', () => {
    for (const c of [{ x: 0, y: 0, z: 0 }, { x: -5, y: 300, z: 4100 }, { x: 8191, y: -600, z: -1 }]) expect(keyCell(cellKey(c.x, c.y, c.z))).toEqual(c);
  });
});

describe('a room', () => {
  it('is closed with brick walls on basalt, and counts its cells', () => {
    const r = checkRoom(room(), INSIDE, HATCH);
    expect(r.kind).toBe('closed');
    if (r.kind !== 'closed') return;
    expect(r.volume).toBe(18);
    expect(r.cells.has(cellKey(2, 1, 2))).toBe(true);
    expect(r.cells.has(cellKey(1, 0, -1))).toBe(false);
  });

  it('finds the leak at a gap in the wall: the gap itself', () => {
    const w = room();
    w.set(3, 1, 1, EMPTY);
    expect(checkRoom(w, INSIDE, HATCH)).toEqual({ kind: 'leak', leak: { x: 3, y: 1, z: 1 } });
  });

  it('leaks through a regolith floor at a floor cell, and holds over a brick one', () => {
    const w = room();
    w.ground = REGOLITH;
    const r = checkRoom(w, INSIDE, HATCH);
    expect(r.kind).toBe('leak');
    if (r.kind === 'leak') {
      expect(r.leak.y).toBe(-1);
      expect(r.leak.x).toBeGreaterThanOrEqual(0);
      expect(r.leak.x).toBeLessThanOrEqual(2);
    }
    for (let x = 0; x <= 2; x++) for (let z = 0; z <= 2; z++) w.set(x, -1, z, BRICK);
    // The walls stand on regolith too, but no room cell touches the ground under them.
    expect(checkRoom(w, INSIDE, HATCH).kind).toBe('closed');
  });

  it('opens onto open sky outside the hatch', () => {
    expect(checkRoom(room(), OUTSIDE, HATCH)).toEqual({ kind: 'leak', leak: OUTSIDE });
  });

  it('is no room where the face meets a wall', () => {
    const w = room();
    w.set(1, 0, 0, BRICK);
    expect(checkRoom(w, INSIDE, HATCH)).toEqual({ kind: 'wall' });
  });

  it('is not closed at the fill limit, and still finds a leak under a roof that hides the sky', () => {
    // A brick hall 12 × 11 × 12 = 1,584 cells; a basalt roof over everything at y = 30.
    const w = new Fake();
    for (let x = -60; x <= 60; x++) for (let z = -60; z <= 60; z++) w.set(x, 30, z, BASALT);
    for (let x = -1; x <= 12; x++)
      for (let z = -1; z <= 12; z++)
        for (let y = 0; y <= 11; y++) if (x === -1 || x === 12 || z === -1 || z === 12 || y === 11) w.set(x, y, z, BRICK);
    w.set(0, 0, -1, HATCH_CELL);
    w.set(0, 1, -1, HATCH_CELL);
    expect(T.base.room.maxCells).toBeLessThan(12 * 11 * 12);
    expect(checkRoom(w, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }).kind).toBe('leak');
    // The cheap closed test alone stops at the cap and leaves the leak to the search.
    expect(checkClosed(w, { x: 0, y: 0, z: 0 })).toEqual({ kind: 'open' });
  });

  it('waits for unloaded ground met before the fill escapes', () => {
    const w = room();
    w.set(3, 1, 1, EMPTY);
    w.unknownBeyond = 3;
    expect(checkRoom(w, INSIDE, HATCH)).toEqual({ kind: 'unknown' });
  });

  it('tells open sky: nothing solid for 40 m straight up', () => {
    const w = room();
    expect(openSky(w, { x: 1, y: 0, z: 1 })).toBe(false);
    expect(openSky(w, OUTSIDE)).toBe(true);
    w.set(1, 40, -2, BASALT);
    expect(openSky(w, OUTSIDE)).toBe(false);
    w.set(1, 41, 5, BASALT);
    expect(openSky(w, { x: 1, y: 0, z: 5 })).toBe(true);
  });
});

describe('the leak of a fill that escapes', () => {
  it('is the hole in the roof, not the sky beyond it', () => {
    const w = room();
    w.set(1, 2, 1, EMPTY);
    expect(checkClosed(w, INSIDE)).toEqual({ kind: 'open' });
    expect(findEscapeLeak(w, INSIDE, HATCH)).toEqual({ x: 1, y: 2, z: 1 });
  });

  it('is the gap in a wall, searched from the inside', () => {
    const w = room();
    w.set(3, 0, 2, EMPTY);
    expect(findEscapeLeak(w, INSIDE, HATCH)).toEqual({ x: 3, y: 0, z: 2 });
  });

  it('is the gap under the roof edge, though floors laid outside reach past the shell', () => {
    const w = room();
    for (let x = -1; x <= 8; x++) for (let z = -1; z <= 8; z++) if (x > 3 || z > 3) w.set(x, -1, z, BRICK);
    w.set(1, 1, 3, EMPTY);
    expect(findEscapeLeak(w, INSIDE, HATCH)).toEqual({ x: 1, y: 1, z: 3 });
  });

  it('is the hole dug under an open floor, not the floor cell over it', () => {
    const w = room();
    for (let z = 1; z <= 5; z++) w.set(1, -1, z, EMPTY);
    w.set(1, 0, 3, BRICK);
    expect(findEscapeLeak(w, INSIDE, HATCH)).toEqual({ x: 1, y: -1, z: 1 });
  });

  it('is the start when the search starts outside the shell', () => {
    const w = room();
    w.set(3, 0, 2, EMPTY);
    expect(findEscapeLeak(w, OUTSIDE, HATCH)).toEqual(OUTSIDE);
  });

  it('is the first cell under open sky when no block is placed near the hatch', () => {
    // A natural overhang over x, z −3..3; nothing placed.
    const w = new Fake();
    for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) w.set(x, 3, z, BASALT);
    w.placed = () => false;
    const leak = findEscapeLeak(w, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 });
    expect(openSky(w, leak)).toBe(true);
    expect(Math.max(Math.abs(leak.x), Math.abs(leak.z))).toBe(4);
  });

  it('is searched from the side under a roof, else from the side inside the shell', () => {
    const w = room();
    expect(escapeStart(w, [OUTSIDE, INSIDE])).toEqual(INSIDE);
    expect(escapeStart(w, [INSIDE, OUTSIDE])).toEqual(INSIDE);
    // A roof over the outside too: both starts are covered, and the one in the box of placed blocks wins.
    for (let x = -5; x <= 5; x++) for (let z = -8; z <= 5; z++) if (z < -1 || z > 3 || x < -1 || x > 3) w.set(x, 6, z, BASALT);
    expect(openSky(w, OUTSIDE)).toBe(false);
    w.placed = (x, y, z) => y < 6 && (w.put.get(cellKey(x, y, z)) ?? EMPTY) > 0;
    expect(escapeStart(w, [OUTSIDE, INSIDE])).toEqual(INSIDE);
  });
});

describe('the world as cells', () => {
  it('reads hatches, placed and broken blocks, natural centres and unloaded ground', () => {
    const field = {
      natural(x: number, y: number, _z: number, out: NaturalSample): boolean {
        if (x > 100) return false;
        out.solidity = y < 0 ? 1 : -1;
        out.material = y < 0 ? BASALT : 0;
        return true;
      },
    };
    const blocks: BlockLookup = { state: (x, y) => (x === 5 ? placedState(BRICK) : x === 6 && y === -1 ? BROKEN : 0) };
    const w = worldCells(field, blocks, (x, y, z) => x === 7 && y === 0 && z === 0);
    expect(w.cell(0, -1, 0)).toBe(BASALT);
    expect(w.cell(0, 0, 0)).toBe(EMPTY);
    expect(w.cell(5, 3, 0)).toBe(BRICK);
    expect(w.cell(6, -1, 0)).toBe(EMPTY);
    expect(w.cell(7, 0, 0)).toBe(HATCH_CELL);
    expect(w.cell(200, 0, 0)).toBe(UNKNOWN);
    expect(w.placed(5, 0, 0)).toBe(true);
    expect(w.placed(0, -1, 0)).toBe(false);
  });
});
