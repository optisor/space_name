import { describe, expect, it } from 'vitest';
import { MODULES } from '../../src/data/modules';
import { TUNING as T } from '../../src/data/tuning';
import { Base, dirFacing, pieceBox, pieceKind, type Box, type Piece } from '../../src/game/base';
import { beltDir, pieceYaw } from '../../src/game/buildMode';
import { liftTop, towerTop } from '../../src/game/lift';

const v = (x: number, y: number, z: number) => ({ x, y, z });
const close = (b: Box, min: [number, number, number], max: [number, number, number]) => {
  for (const [got, want] of [[b.min, min], [b.max, max]] as const) {
    expect(got.x).toBeCloseTo(want[0], 9);
    expect(got.y).toBeCloseTo(want[1], 9);
    expect(got.z).toBeCloseTo(want[2], 9);
  }
};

describe('the box round a piece', () => {
  const base = new Base();

  it('fits a machine from its legs\' feet to its top, its footprint turned', () => {
    const d = MODULES.generator;
    const m = base.add({ kind: 'generator', x: 10, y: 1, z: 4, yaw: 0, legs: [0.2, 0.5, 0.3, 0.2], fromKit: true });
    close(pieceBox(base, { kind: 'module', module: m }), [10 - d.half.x, 0.5, 4 - d.half.z], [10 + d.half.x, 1 + d.height, 4 + d.half.z]);
    // A quarter turn swaps its sides.
    m.yaw = Math.PI / 2;
    close(pieceBox(base, { kind: 'module', module: m }), [10 - d.half.z, 0.5, 4 - d.half.x], [10 + d.half.z, 1 + d.height, 4 + d.half.x]);
    // An eighth turn: each side's half is (hx + hz) / √2.
    m.yaw = Math.PI / 4;
    const h = (d.half.x + d.half.z) / Math.SQRT2;
    close(pieceBox(base, { kind: 'module', module: m }), [10 - h, 0.5, 4 - h], [10 + h, 1 + d.height, 4 + h]);
  });

  it('fits a hatch\'s two cells, a belt metre, an upright metre, poles, lamps and a lift\'s run and tower', () => {
    const hatch = base.addHatch({ x: 3, y: 2, z: -1, dir: 1, fromKit: true });
    close(pieceBox(base, { kind: 'hatch', hatch }), [3, 2, -1], [4, 4, 0]);
    const belt = base.addBelt({ x: 5, y: 0, z: 5, dir: 0, fromKit: true, floor: 0.25 });
    close(pieceBox(base, { kind: 'belt', belt }), [5, 0, 5], [6, 0.25 + T.belts.height, 6]);
    const up = base.addBelt({ x: 7, y: 1, z: 5, dir: 0, fromKit: true, up: true });
    close(pieceBox(base, { kind: 'belt', belt: up }), [7, 1, 5], [8, 2, 6]);
    const pole = base.addPole({ x: 1, y: 0, z: 9, bracket: false, fromKit: true });
    close(pieceBox(base, { kind: 'pole', pole }), [1, 0, 9], [2, T.power.poleHeight, 10]);
    const bracket = base.addPole({ x: 2, y: 3, z: 9, bracket: true, fromKit: true, face: 3 });
    close(pieceBox(base, { kind: 'pole', pole: bracket }), [2, 3, 9], [3, 4, 10]);
    const lamp = base.addLamp({ kind: 'lamp', x: 4, y: 1, z: 9, fromKit: true, face: 1 });
    close(pieceBox(base, { kind: 'lamp', lamp }), [4, 1, 9], [5, 2, 10]);
    const polelamp = base.addLamp({ kind: 'polelamp', x: 6, y: 0, z: 9, fromKit: true });
    close(pieceBox(base, { kind: 'lamp', lamp: polelamp }), [6, 0, 9], [7, 2, 10]);
    const lift = base.addLift({ x: 20, z: 20, y0: -6, y1: 0, fromKit: true });
    // A lift's whole run and its power tower over it.
    close(pieceBox(base, { kind: 'lift', lift }), [20, -6, 20], [21, towerTop(lift) + 1, 21]);
    expect(towerTop(lift)).toBeGreaterThan(liftTop(lift));
  });

  it('writes into the box given', () => {
    const out: Box = { min: v(0, 0, 0), max: v(0, 0, 0) };
    const hatch = base.addHatch({ x: 30, y: 0, z: 0, dir: 0, fromKit: true });
    expect(pieceBox(base, { kind: 'hatch', hatch }, out)).toBe(out);
    close(out, [30, 0, 0], [31, 2, 1]);
  });
});

describe('a piece\'s kind and turn', () => {
  const base = new Base();
  it('names each piece by its build kind', () => {
    const m = base.add({ kind: 'storage', x: 0, y: 0.2, z: 0, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2], fromKit: true });
    const pieces: [Piece, string][] = [
      [{ kind: 'module', module: m }, 'storage'],
      [{ kind: 'hatch', hatch: base.addHatch({ x: 9, y: 0, z: 0, dir: 0, fromKit: true }) }, 'hatch'],
      [{ kind: 'belt', belt: base.addBelt({ x: 12, y: 0, z: 0, dir: 0, fromKit: true }) }, 'belt'],
      [{ kind: 'belt', belt: base.addBelt({ x: 14, y: 0, z: 0, dir: 0, fromKit: true, up: true }) }, 'upbelt'],
      [{ kind: 'pole', pole: base.addPole({ x: 16, y: 0, z: 0, bracket: true, fromKit: true, face: 3 }) }, 'pole'],
      [{ kind: 'lamp', lamp: base.addLamp({ kind: 'polelamp', x: 18, y: 0, z: 0, fromKit: true }) }, 'polelamp'],
      [{ kind: 'lift', lift: base.addLift({ x: 30, z: 30, y0: -4, y1: 0, fromKit: true }) }, 'lift'],
    ];
    for (const [p, k] of pieces) expect(pieceKind(p)).toBe(k);
  });

  it('turns a ghost as the piece stood: a machine by its yaw, a hatch by its facing, a belt by the way it carries', () => {
    const m = base.add({ kind: 'solar', x: 40, y: 0.2, z: 0, yaw: 0.7, legs: [0.2, 0.2, 0.2, 0.2], fromKit: true });
    expect(pieceYaw({ kind: 'module', module: m })).toBe(0.7);
    for (const dir of [0, 1, 2, 3] as const) {
      const hatch = base.addHatch({ x: 50 + 3 * dir, y: 0, z: 0, dir, fromKit: true });
      expect(dirFacing(pieceYaw({ kind: 'hatch', hatch }))).toBe(dir);
      const belt = base.addBelt({ x: 50 + 3 * dir, y: 0, z: 9, dir, fromKit: true });
      expect(beltDir(pieceYaw({ kind: 'belt', belt }))).toBe(dir);
    }
  });
});
