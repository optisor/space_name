import { describe, expect, it } from 'vitest';
import { RING, ROOMS } from '../../src/data/station';
import { HALL } from '../../src/game/bayPlan';
import { makePlace, PLACE_IDS } from '../../src/game/look/make';
import { ROOM_LOOKS } from '../../src/game/look/roomLooks';
import { LAMPS, type Made } from '../../src/game/look/rooms';
import { drawSurface, PICTURE } from '../../src/game/look/surfaces';

const all = new Map<string, Made>(PLACE_IDS.map((id) => [id, makePlace(id)]));

describe('the looks of the station', () => {
  it('makes every place once, with whole numbers for every point', () => {
    expect(new Set(PLACE_IDS).size).toBe(PLACE_IDS.length);
    for (const [id, m] of all) {
      expect(m.parts.length, id).toBeGreaterThan(5);
      for (const p of m.parts) {
        const n = p.pos.length / 3;
        expect(p.pos.every(Number.isFinite), `${id} ${p.mat}`).toBe(true);
        expect(p.uv.every(Number.isFinite), `${id} ${p.mat} uv`).toBe(true);
        expect([p.nor.length / 4, p.uv.length / 2, p.col.length / 4]).toEqual([n, n, n]);
        expect(p.idx.reduce((a, b) => Math.max(a, b), 0)).toBeLessThan(n);
      }
    }
  });
  it('keeps to a size the picture can be drawn at', () => {
    const tris = (m: Made) => m.parts.reduce((a, p) => a + p.idx.length / 3, 0);
    if (process.env.SIZES) for (const [id, m] of all) console.log(id, Math.round(tris(m) / 1000), 'k', m.parts.length, 'parts', m.lamps.length, 'lamps');
    for (const [id, m] of all) expect(tris(m), id).toBeLessThan(260_000);
  });
  it('gives every room its own look, lamps by day and neon by night', () => {
    for (const r of ROOMS) {
      const m = all.get(r.id)!;
      expect(m.lamps.length, r.id).toBeLessThanOrEqual(LAMPS);
      expect(m.lamps.some((l) => l.p > 0), r.id).toBe(true);
      expect(m.lamps.some((l) => l.np > 0 && ROOM_LOOKS[r.id].neon.includes(l.neon)), r.id).toBe(true);
      expect(m.parts.some((p) => p.mat === 'neon'), r.id).toBe(true);
      expect(m.parts.filter((p) => p.floor), r.id).toHaveLength(1);
    }
  });
  it('stays inside its walls', () => {
    for (const r of ROOMS) for (const p of all.get(r.id)!.parts) {
      // A leaf may reach into the wall, never through it.
      const a = r.s / RING.r, over = p.mat === 'leaf' ? 0.15 : 0;
      for (let i = 0; i < p.pos.length; i += 3) {
        const x = p.pos[i] - RING.r * Math.sin(a), y = p.pos[i + 1] - RING.r * (1 - Math.cos(a)), u = x * Math.cos(a) + y * Math.sin(a), h = y * Math.cos(a) - x * Math.sin(a), v = r.side === 'near' ? HALL.z1 - p.pos[i + 2] : p.pos[i + 2] - (HALL.z1 + RING.wall * 2 + RING.wide);
        if (Math.abs(u) > r.w / 2 + 0.25 + over || h < -0.12 || h > r.h + 0.12 || v < -0.25 - over || v > r.d + 0.3 + over) throw new Error(`${r.id} ${p.mat}: ${u.toFixed(2)}, ${h.toFixed(2)}, ${v.toFixed(2)}`);
      }
    }
  });
  it('draws a surface that is neither black nor blown out', () => {
    const p = drawSurface('wood');
    expect(p.length).toBe(PICTURE * PICTURE * 4);
    let light = 0;
    for (let i = 3; i < p.length; i += 4) light += ((p[i] / 255) ** 2 * 1.5) / (PICTURE * PICTURE);
    expect(light).toBeGreaterThan(0.5);
    expect(light).toBeLessThan(1.2);
  });
});
