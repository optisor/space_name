import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import {
  CABIN_HALF_WIDTH, DASH_IDS, SCREEN_IDS, clampLook, focusPose, fromCabin, lookDir, pickScreen, screenRects, toCabin, type ScreenRect,
} from '../../src/game/cockpitLayout';
import { Cockpit } from '../../src/game/cockpit';

const deg = Math.PI / 180;
const C = T.cockpit;
const sub = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => a.x * b.x + a.y * b.y + a.z * b.z;
const norm = (a: { x: number; y: number; z: number }) => {
  const l = Math.hypot(a.x, a.y, a.z);
  return { x: a.x / l, y: a.y / l, z: a.z / l };
};
const ORIGIN = { x: 0, y: 0, z: 0 };

describe('cockpit look', () => {
  it('leaves a look inside the limits alone', () => {
    expect(clampLook(0.5, -0.3)).toEqual({ yaw: 0.5, pitch: -0.3 });
  });

  it('stops the head at the tuning limits', () => {
    expect(clampLook(3, 0).yaw).toBeCloseTo(C.yaw * deg, 9);
    expect(clampLook(-2.5, 0).yaw).toBeCloseTo(-C.yaw * deg, 9);
    expect(clampLook(0, -2).pitch).toBeCloseTo(-C.pitchDown * deg, 9);
    expect(clampLook(0, 1.5).pitch).toBeCloseTo(C.pitchUp * deg, 9);
  });

  it('wraps a yaw that went round before clamping it', () => {
    expect(clampLook(2 * Math.PI + 0.2, 0).yaw).toBeCloseTo(0.2, 9);
    expect(clampLook(-2 * Math.PI - 0.2, 0).yaw).toBeCloseTo(-0.2, 9);
  });

  it('looks straight ahead when given no number', () => {
    expect(clampLook(NaN, Infinity)).toEqual({ yaw: 0, pitch: 0 });
  });
});

describe('cockpit screen layout', () => {
  const rects = screenRects();

  it('has the seven screens once each', () => {
    expect(rects.map((r) => r.id).sort()).toEqual([...SCREEN_IDS].sort());
    expect(SCREEN_IDS).toHaveLength(7);
  });

  it('keeps the canvas shape and stays inside the cabin', () => {
    const aspect = C.screenPx[0] / C.screenPx[1];
    for (const r of rects) {
      expect(r.w / r.h).toBeCloseTo(aspect, 6);
      expect(Math.abs(r.c.x) + Math.abs(r.r.x) * r.w / 2 + Math.abs(r.u.x) * r.h / 2).toBeLessThanOrEqual(CABIN_HALF_WIDTH + 1e-9);
    }
  });

  it('puts hold, stores, life and power on the dashboard left to right, evenly spread, and the others on the walls', () => {
    const at = Object.fromEntries(rects.map((r) => [r.id, r.c]));
    expect(DASH_IDS).toEqual(['hold', 'stores', 'life', 'power']);
    expect(at.hold.x).toBeLessThan(at.stores.x);
    expect(at.stores.x).toBeLessThan(at.life.x);
    expect(at.life.x).toBeLessThan(at.power.x);
    for (const id of DASH_IDS) expect(at[id].z).toBeLessThan(0); // ahead
    for (const id of DASH_IDS) expect(at[id].y).toBeLessThan(0); // below the eye
    // Evenly spread about straight ahead: equal turns between neighbours, mirrored.
    const turn = DASH_IDS.map((id) => Math.atan2(at[id].x, -at[id].z));
    for (let k = 1; k < turn.length; k++) expect(turn[k] - turn[k - 1]).toBeCloseTo(turn[1] - turn[0], 9);
    expect(turn[0]).toBeCloseTo(-turn[3], 9);
    // Neighbouring screens do not overlap.
    const byId = Object.fromEntries(rects.map((r) => [r.id, r]));
    for (let k = 1; k < DASH_IDS.length; k++) {
      const a = byId[DASH_IDS[k - 1]], b = byId[DASH_IDS[k]];
      expect(a.c.x + a.r.x * a.w / 2).toBeLessThan(b.c.x - b.r.x * b.w / 2);
    }
    expect(at.equip.x).toBeLessThan(-1); // left wall
    expect(at.planet.x).toBeGreaterThan(1); // right wall
  });

  it('turns every screen to face the seat, with orthonormal axes', () => {
    for (const r of rects) {
      expect(dot(r.n, sub(ORIGIN, r.c))).toBeGreaterThan(0);
      expect(dot(r.r, r.u)).toBeCloseTo(0, 9);
      expect(dot(r.r, r.n)).toBeCloseTo(0, 9);
      expect(dot(r.u, r.n)).toBeCloseTo(0, 9);
      expect(dot(r.u, r.u)).toBeCloseTo(1, 9);
      expect(r.u.y).toBeGreaterThan(0); // upright
    }
  });

  it('can be looked at from the seat within the look limits', () => {
    for (const r of rects) {
      const d = norm(r.c);
      const yaw = Math.atan2(-d.x, -d.z), pitch = Math.asin(d.y);
      expect(clampLook(yaw, pitch).yaw).toBeCloseTo(yaw, 9);
      expect(clampLook(yaw, pitch).pitch).toBeCloseTo(pitch, 9);
    }
  });
});

describe('cockpit picking', () => {
  const rects = screenRects();

  it('finds the screen the seat looks at', () => {
    for (const r of rects) expect(pickScreen(rects, ORIGIN, norm(r.c))).toBe(r.id);
  });

  it('picks each dashboard screen anywhere on its face, not its neighbour', () => {
    for (const id of DASH_IDS) {
      const r = rects.find((s) => s.id === id)!;
      for (const [kx, ky] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) {
        const p = { x: r.c.x + r.r.x * r.w * kx + r.u.x * r.h * ky, y: r.c.y + r.r.y * r.w * kx + r.u.y * r.h * ky, z: r.c.z + r.r.z * r.w * kx + r.u.z * r.h * ky };
        expect(pickScreen(rects, ORIGIN, norm(p))).toBe(id);
      }
    }
  });

  it('finds nothing out of the window or behind', () => {
    expect(pickScreen(rects, ORIGIN, { x: 0, y: 0.2, z: -1 })).toBeNull();
    expect(pickScreen(rects, ORIGIN, { x: 0, y: 0, z: 1 })).toBeNull();
  });

  it('misses a screen just past its edge', () => {
    const r = rects.find((s) => s.id === 'life')!;
    const edge = { x: r.c.x + r.r.x * (r.w / 2 + 0.01), y: r.c.y + r.r.y * (r.w / 2 + 0.01), z: r.c.z + r.r.z * (r.w / 2 + 0.01) };
    const inside = { x: r.c.x + r.r.x * (r.w / 2 - 0.01), y: r.c.y + r.r.y * (r.w / 2 - 0.01), z: r.c.z + r.r.z * (r.w / 2 - 0.01) };
    expect(pickScreen([r], ORIGIN, norm(edge))).toBeNull();
    expect(pickScreen([r], ORIGIN, norm(inside))).toBe('life');
  });

  it('takes the nearest of two screens in line, and ignores the back of a screen', () => {
    const facing = (id: ScreenRect['id'], z: number): ScreenRect => ({
      id, c: { x: 0, y: 0, z }, r: { x: 1, y: 0, z: 0 }, u: { x: 0, y: 1, z: 0 }, n: { x: 0, y: 0, z: 1 }, w: 1, h: 0.6, rx: 0, ry: 0,
    });
    const near = facing('hold', -1), far = facing('power', -2);
    expect(pickScreen([far, near], ORIGIN, { x: 0, y: 0, z: -1 })).toBe('hold');
    expect(pickScreen([far, near], { x: 0, y: 0, z: -3 }, { x: 0, y: 0, z: 1 })).toBeNull();
  });

  it('turns world rays into the cabin and back', () => {
    const at = { x: 10, y: 5, z: -3 }, yaw = 0.7;
    const p = { x: 0.3, y: -0.2, z: -0.9 };
    const w = fromCabin(p, at, yaw);
    const back = toCabin(w, at, yaw);
    expect(back.x).toBeCloseTo(p.x, 9);
    expect(back.y).toBeCloseTo(p.y, 9);
    expect(back.z).toBeCloseTo(p.z, 9);
    // Straight ahead in the cabin is the camera's forward at that yaw.
    const ahead = sub(fromCabin({ x: 0, y: 0, z: -1 }, at, yaw), at);
    const f = lookDir(yaw, 0);
    expect(ahead.x).toBeCloseTo(f.x, 9);
    expect(ahead.z).toBeCloseTo(f.z, 9);
  });
});

describe('cockpit focus', () => {
  it('sets the eye in front of each screen looking at its centre', () => {
    const at = { x: 4, y: 2, z: 7 }, yaw = -1.1;
    for (const r of screenRects()) {
      const pose = focusPose(r, at, yaw);
      const c = fromCabin(r.c, at, yaw);
      const toC = norm(sub(c, pose.eye));
      const d = lookDir(pose.yaw, pose.pitch);
      expect(dot(toC, d)).toBeCloseTo(1, 9);
      const gap = Math.hypot(...Object.values(sub(c, pose.eye)));
      expect(gap).toBeGreaterThan(0.3);
      expect(gap).toBeLessThan(0.9);
      // The eye stays inside the cabin.
      expect(Math.abs(toCabin(pose.eye, at, yaw).x)).toBeLessThan(CABIN_HALF_WIDTH);
    }
  });
});

describe('cockpit without a page', () => {
  it('builds, picks in world space and disposes in node', () => {
    const added: unknown[] = [];
    const k = new Cockpit((o) => added.push(o), (o) => added.splice(added.indexOf(o), 1));
    expect(added.length).toBeGreaterThan(0);
    k.place({ x: 100, y: 20, z: -50 }, Math.PI / 2);
    k.show(true);
    expect(k.seatEye()).toEqual({ x: 100, y: 20, z: -50 });
    const life = screenRects().find((r) => r.id === 'life')!;
    const dir = sub(fromCabin(life.c, { x: 100, y: 20, z: -50 }, Math.PI / 2), { x: 100, y: 20, z: -50 });
    expect(k.pick({ x: 100, y: 20, z: -50 }, norm(dir))).toBe('life');
    k.show(false);
    expect(k.pick({ x: 100, y: 20, z: -50 }, norm(dir))).toBeNull();
    k.draw('life', [{ text: 'LIFE SUPPORT' }, { text: 'x', bar: 0.5, warn: true }]);
    k.dispose();
    expect(added.length).toBe(0);
  });
});
