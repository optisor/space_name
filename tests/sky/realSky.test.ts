import { describe, expect, it } from 'vitest';
import { newSkyNow, skyAt } from '../../src/sky/sky';
import { parentAngle, realSky, shiftForParent } from '../../src/sky/realSky';
import { makeSystem } from '../../src/sky/system';
import { bodyOf, makeBodies, posAt, SUN } from '../../src/space/system';

const moon = (offset = 0) => realSky('moon-1001', 1001, 'moon', 0, offset);
const ids = ['moon-1001', 'storm-1002', 'asteroid-1003', 'giant-1004', 'ice-1005', 'giant-7', 'storm-8'];
const sky = (id: string, offset = 0) => realSky(id, Number(id.split('-')[1]), id.split('-')[0] as 'moon', 0, offset);

describe('the sky over a world one can fly from', () => {
  it('has one sun and the six other worlds, and keeps the day, the hour and the latitude it had', () => {
    for (const id of ids) {
      const s = sky(id), was = makeSystem(Number(id.split('-')[1]), id.split('-')[0] as 'moon', 0);
      expect(s.suns.length).toBe(1);
      expect(s.bodies.length).toBe(6);
      expect([s.dayLength, s.landHour, s.latitude, s.sunDec]).toEqual([was.dayLength, was.landHour, was.latitude, was.sunDec]);
    }
  });
  it('shows each as far from the sun, and as large, as it is from there in space', () => {
    const B = makeBodies(), t = 5000, offset = 1234;
    for (const id of ids) {
      const s = sky(id, offset), now = skyAt(s, t + offset, newSkyNow(s)), me = posAt(bodyOf(B, id)!, t, { x: 0, y: 0, z: 0 });
      s.place!.others.forEach((o, i) => {
        const p = posAt(bodyOf(B, o.id)!, t, { x: 0, y: 0, z: 0 }), x = p.x - me.x, y = p.y - me.y, z = p.z - me.z, d = Math.hypot(x, y, z);
        expect(now.bodies[i].radius).toBeCloseTo(Math.asin(o.R / d), 9);
        const real = Math.acos((x * SUN.x + y * SUN.y + z * SUN.z) / d), a = now.suns[0].dir, b = now.bodies[i].dir;
        // Within the sun's own wandering up and down through the year.
        expect(Math.abs(Math.acos(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) - real)).toBeLessThan(0.25);
      });
    }
  });
  it('keeps the giant still over the calm moon', () => {
    const s = moon(), i = s.place!.others.findIndex((o) => o.id === 'giant-1004'), a = skyAt(s, 0, newSkyNow(s)).bodies[i].dir.slice(), b = skyAt(s, s.dayLength * 7.4, newSkyNow(s)).bodies[i].dir;
    expect(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]).toBeGreaterThan(0.98);
  });
  it('sets the clock on so the giant hangs over the base, whatever the clock was', () => {
    for (let o = -20000; o < 20000; o += 900) {
      const by = shiftForParent(moon(o));
      expect(by).toBeGreaterThanOrEqual(0);
      expect(by).toBeLessThan(moon().dayLength);
      expect(Math.abs(parentAngle(moon(o + by))!)).toBeLessThan(1.01);
    }
    expect(shiftForParent(sky('storm-1002'))).toBe(0);
  });
  it('leaves the made up sky to a planet that is not in the system', () => {
    expect(realSky('rock-1', 1, 'moon', 0, 0).place).toBeUndefined();
  });
});
