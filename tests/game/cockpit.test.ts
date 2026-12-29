import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { restingCabin } from '../../src/dash/cabin';
import { fillDown } from '../../src/dash/fill';
import { Relief } from '../../src/dash/relief';
import { restingDown } from '../../src/dash/seen';
import { SHIP_IDS, SHIPS } from '../../src/data/ships';
import { TUNING as T } from '../../src/data/tuning';
import { Cockpit } from '../../src/game/cockpit';
import { SCREEN_IDS, THING_R, clampLook, focusPose, fromCabin, lookDir, pickThing, thingAt, toCabin } from '../../src/game/cockpitLayout';
import type { Flying } from '../../src/game/flying';

const deg = Math.PI / 180;
const C = T.cockpit;
type V = { x: number; y: number; z: number };
const sub = (a: V, b: V) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const norm = (a: V) => {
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

describe.each(SHIP_IDS)('the things in the cabin of %s', (ship) => {
  it('stand apart, and each is met by a look at it that the head can make', () => {
    for (const id of SCREEN_IDS) {
      const c = thingAt(ship, id), d = norm(c), yaw = Math.atan2(-d.x, -d.z), pitch = Math.asin(d.y), held = clampLook(yaw, pitch);
      expect(held.yaw).toBeCloseTo(yaw, 6);
      expect(held.pitch).toBeCloseTo(pitch, 6);
      expect(pickThing(ship, ORIGIN, lookDir(yaw, pitch))).toBe(id);
      for (const o of SCREEN_IDS) if (o !== id) expect(Math.hypot(...Object.values(sub(c, thingAt(ship, o))))).toBeGreaterThan(THING_R * 2);
      // None stands in the window.
      expect(Math.abs(yaw)).toBeGreaterThan(50 * deg);
    }
    expect(pickThing(ship, ORIGIN, { x: 0, y: 0, z: -1 })).toBeNull();
  });

  it('are looked at from close by, in a ship that stands anywhere and turned', () => {
    const at = { x: 100, y: 20, z: -50 }, yaw = 0.7;
    for (const id of SCREEN_IDS) {
      const p = focusPose(ship, id, at, yaw), eye = toCabin(p.eye, at, yaw), d = lookDir(p.yaw - yaw, p.pitch), to = sub(thingAt(ship, id), eye);
      expect(Math.hypot(to.x, to.y, to.z)).toBeLessThan(0.75);
      expect(norm(to).x * d.x + norm(to).y * d.y + norm(to).z * d.z).toBeGreaterThan(0.93);
      expect(Math.hypot(eye.x, eye.z)).toBeLessThan(0.75);
    }
  });
});

describe('the cockpit without a page', () => {
  it('builds for every ship, shows, picks in world space and is freed', () => {
    const k = new Cockpit('basic'), at = { x: 100, y: 20, z: -50 }, down = restingDown(new Relief()), cabin = restingCabin();
    cabin.hold = [{ colour: 0xff0000, share: 0.5 }];
    cabin.stores = [0x00ff00];
    cabin.tools = ['laser1', null];
    for (const id of SHIP_IDS) {
      expect(k.setShip(id)).toBe(id !== 'basic');
      expect(k.setShip(id)).toBe(false);
      k.place(at, Math.PI / 2);
      k.show('in');
      expect(k.seatEye()).toEqual(at);
      const dir = norm(sub(fromCabin(thingAt(id, 'life'), at, Math.PI / 2), at));
      expect(k.pick(at, dir)).toBe('life');
      k.draw('life', [{ text: 'LIFE SUPPORT' }, { text: 'x', bar: 0.5, warn: true }]);
      k.update(down, cabin, 'life', 1, 0.016);
      k.show('out');
      expect(k.pick(at, dir)).toBeNull();
      k.update({ ...down, flying: true, h: 40, down: 3 }, cabin, null, 0, 0.016);
      k.show(null);
    }
    k.dispose();
  });
});

describe('what the instruments are told', () => {
  const flying = (over: object, mode = 'up') => ({
    mode, pose: { x: 5, y: 60, z: 7, yaw: 0.5 }, state: { spec: SHIPS.bulldog, fuel: 0.8 },
    flight: { spinR: 0, spinF: 0.2, throttle: 0.6, load: { r: 0, f: 0 } },
    view: { height: 60, climb: -3, side: 2, ahead: 2, right: 0, tilt: 6, tiltF: 6, tiltR: 0, slope: 4, fuel: 0.2, leave: 0.3, throttle: 0.6, legs: 2, verdict: 'safe', places: [], dead: false, ...over },
  }) as unknown as Flying;
  const seen = () => restingDown(new Relief());

  it('is the flight as it is, graded by what her own legs take', () => {
    const s = fillDown(seen(), flying({ climb: -T.landing.maxDown * 1.8 }), 0, 1, 30_000);
    expect(s).toMatchObject({ flying: true, h: 60, ahead: 2, right: 0, push: 0.6, fuel: 0.2, yaw: 0.5, seats: 1 });
    expect(s.grade.down).toBe(0);
    expect(s.grade.fuel).toBe(1);
    expect(s.load.share).toBeCloseTo(0.5, 6);
    expect(s.tiltF).toBeCloseTo(6 * deg, 9);
    expect(fillDown(seen(), flying({ climb: -T.landing.hardDown * 2.1 }), 0, 1, 0).grade.down).toBe(2);
  });
  it('turns with a view that looks from the side', () => {
    // Looking to the left of her way, she goes to the right.
    const s = fillDown(seen(), flying({}), Math.PI / 2, 1, 0);
    expect(s.ahead).toBeCloseTo(0, 6);
    expect(s.right).toBeCloseTo(2, 6);
    expect(s.tiltR).toBeCloseTo(6 * deg, 9);
    expect(s.yaw).toBeCloseTo(0.5 + Math.PI / 2, 9);
  });
  it('rests on the ground', () => {
    const s = fillDown(seen(), flying({ climb: 0 }, 'ground'), 0, 1, 0);
    expect(s).toMatchObject({ flying: false, h: 0, down: 0, side: 0, push: 0, fuel: 0.8 });
  });
  it('never flips the way the numbers turn with the camera', () => {
    const v = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.4), d = lookDir(0.4, 0);
    expect(v.x).toBeCloseTo(d.x, 9);
  });
});
