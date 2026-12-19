import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GeoOut, LOOKS, LOOK_OF, genPiece } from '../../src/decor/gen';
import { KIND, KINDS } from '../../src/decor/kinds';
import { anchorOf, drawPiece, drawPieces, drawSome, joinOuts, newOuts, type Painter } from '../../src/decor/mesh';
import { KIND_AT, SIZE } from '../../src/decor/shape';
import { axesOf, pieceSeed, shapeCode, sideOf, themeOf } from '../../src/decor/themes';
import { pieceMatrix } from '../../src/render/decorView';

const paint: Painter = { base: () => [0.5, 0.5, 0.5], accent: () => [1, 1, 1] };
/** x, y, z, r, h, lift, yaw, tilt, shade, kind, shape, group, size, cy. */
const rock = Float32Array.from([10, 2, 20, 0.6, 0.5, 0, 0.7, 0.3, 1.1, KIND.rock, shapeCode(0, 2), 0, 1.4, 2.2]);
const column = Float32Array.from([5, 1, 6, 0.4, 3, 0, 1.2, 0.5, 0.9, KIND.basalt, shapeCode(0, 1), 0, 3, 1]);

describe('placing generated pieces (procedural decor design, 4)', () => {
  it('places a piece as the instanced drawing does: the same matrix on its unit shape', () => {
    for (const a of [rock, column]) {
      const outs = newOuts(), unit = Array.from({ length: LOOKS }, () => new GeoOut()), kind = a[KIND_AT];
      drawPiece(a, 0, 77, 9, false, paint, null, outs);
      genPiece(pieceSeed(9, 77), kind, themeOf(a, 0), sideOf(a, 0), a[SIZE], KINDS[kind].rockLook ? axesOf(a, 0) : { y: 1, z: 1 }, false, unit);
      const m = pieceMatrix(a, 0, null, new THREE.Matrix4()), g = unit[LOOK_OF[kind]], o = outs[LOOK_OF[kind]], v = new THREE.Vector3();
      expect(o.nv).toBe(g.nv);
      for (let i = 0; i < g.nv; i++) {
        v.set(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]).applyMatrix4(m);
        expect(o.pos[i * 3]).toBeCloseTo(v.x, 4);
        expect(o.pos[i * 3 + 1]).toBeCloseTo(v.y, 4);
        expect(o.pos[i * 3 + 2]).toBeCloseTo(v.z, 4);
      }
    }
  });

  it('joins squares, leaving out pieces that are gone, each triangle still on its own vertices', () => {
    const a = newOuts(), b = newOuts();
    drawPiece(rock, 0, 1, 9, false, paint, null, a);
    drawPiece(column, 0, 2, 9, false, paint, null, b);
    const stone = joinOuts([a, b], () => true)[0];
    expect(stone.ids).toEqual([1, 2]);
    expect(stone.xz).toEqual([10, 20, 5, 6]);
    expect(stone.is[1]).toBe(a[0].ni);
    expect(Math.min(...stone.idx.subarray(stone.is[1], stone.is[1] + stone.ic[1]))).toBe(stone.vs[1]);
    const kept = joinOuts([a, b], (id) => id === 2)[0];
    expect(kept.ids).toEqual([2]);
    expect(kept.nv).toBe(b[0].nv);
    expect(Array.from(kept.idx.subarray(0, kept.ni))).toEqual(Array.from(b[0].idx.subarray(0, b[0].ni)));
  });

  it('colours each vertex from its kind, shade and tone, and keeps normals unit length', () => {
    const outs = newOuts();
    drawPiece(column, 0, 2, 9, false, paint, null, outs);
    const o = outs[0];
    for (let v = 0; v < o.nv; v++) {
      const n = Math.hypot(o.nrm[v * 3], o.nrm[v * 3 + 1], o.nrm[v * 3 + 2]) / 127;
      expect(n).toBeGreaterThan(0.95);
      expect(n).toBeLessThan(1.05);
    }
    // Base 0.5 × shade 0.9 × a basalt tone of 0.6 to 1.1, and no accent on basalt.
    expect(Math.min(...o.col.subarray(0, o.nv * 3))).toBeGreaterThanOrEqual(Math.floor(0.5 * 0.9 * 0.6 * 255) - 1);
    expect(Math.max(...o.col.subarray(0, o.nv * 3))).toBeLessThanOrEqual(Math.ceil(0.5 * 0.9 * 1.1 * 255) + 1);
  });

  it('draws a piece in its own frame for a rolling mesh: scaled, not turned or moved', () => {
    const outs = newOuts();
    drawPiece(rock, 0, 1, 9, false, paint, null, outs, true);
    expect(anchorOf(rock, 0, [0, 0, 0])).toEqual([10, expect.closeTo(2.2, 5), 20]);
    let most = 0;
    for (let i = 0; i < outs[0].nv * 3; i++) most = Math.max(most, Math.abs(outs[0].pos[i]));
    expect(most).toBeLessThanOrEqual(0.7 * 1.25 + 1e-6);
  });

  it('keeps a box round every vertex it holds, joined lists included', () => {
    const a = newOuts(), b = newOuts();
    drawPiece(rock, 0, 1, 9, false, paint, null, a);
    drawPiece(column, 0, 2, 9, false, paint, null, b);
    const o = joinOuts([a, b], () => true)[0];
    for (let v = 0; v < o.nv; v++) for (let c = 0; c < 3; c++) {
      expect(o.pos[v * 3 + c]).toBeGreaterThanOrEqual(o.min[c]);
      expect(o.pos[v * 3 + c]).toBeLessThanOrEqual(o.max[c]);
    }
    expect(o.max[1] - o.min[1]).toBeLessThan(5);
  });
});

describe('drawing a square over several frames (procedural decor design, 4: the build budget)', () => {
  const list = Float32Array.from([...rock, ...column, ...rock.map((v, i) => (i === 0 ? v + 3 : v))]), ids = [1, 2, 3];

  it('draws pieces while the budget allows, at least one, and resumes where it stopped', () => {
    const outs = newOuts(), job = { data: list, ids, i: 0 };
    let calls = 0;
    // A budget that allows one more piece after the first: the first piece is always drawn.
    expect(drawSome(job, 9, false, paint, outs, () => ++calls <= 1)).toBe(false);
    expect(job.i).toBe(2);
    expect(drawSome(job, 9, false, paint, outs, () => false)).toBe(true);
    expect(job.i).toBe(3);
    expect(drawSome(job, 9, false, paint, outs, () => true)).toBe(true);
    const whole = newOuts();
    drawPieces(list, ids, 9, false, paint, null, whole);
    expect(outs[0].ids).toEqual(whole[0].ids);
    expect(Array.from(outs[0].pos.subarray(0, outs[0].nv * 3))).toEqual(Array.from(whole[0].pos.subarray(0, whole[0].nv * 3)));
  });
});
