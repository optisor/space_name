import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { keyAction } from '../../src/data/keys';
import { TUNING as T } from '../../src/data/tuning';
import { FpArms } from '../../src/game/fpArms';
import { Helmet, type HelmetInput } from '../../src/game/helmet';
import { ModelMaterials } from '../../src/game/itemModels';
import { MAP, WIPE_SECONDS, WipeMap, Wiper, glassHalf, newWipePose, wipePose } from '../../src/game/visorWipe';

const W = T.helmet.wipe, HALF = glassHalf(65), F = T.figure;
const out: HelmetInput = { speed: 0, jetting: false, digging: false, load: 0, hurt: false, oxygen: 1, suffocating: 0, cold: 0, dust: 0, rain: 0, inside: false };
/** The mean share of old dust left, and of smear, within a box in screen heights from the middle. */
function mean(m: WipeMap, x0: number, x1: number, y0: number, y1: number): [number, number] {
  let a = 0, b = 0, n = 0;
  for (let j = 0; j < MAP.h; j++) for (let i = 0; i < MAP.w; i++) {
    const x = (i + 0.5) / MAP.h - MAP.wide / 2, y = (j + 0.5) / MAP.h - 0.5;
    if (x < x0 || x > x1 || y < y0 || y > y1) continue;
    a += m.data[(j * MAP.w + i) * 2] / 255;
    b += m.data[(j * MAP.w + i) * 2 + 1] / 255;
    n++;
  }
  return [a / n, b / n];
}
function wipe(w: Wiper, d: { dust: number; old: number }, dt = 1 / 60): number {
  let s = 0;
  for (; w.t !== null && s < 10; s += dt) w.step(dt, d, true, HALF);
  return s;
}

describe('the hand', () => {
  it('leaves from where it hangs, is on the glass in between, and comes back', () => {
    const p = newWipePose(), rest = new THREE.Vector3(-F.fpHand[0], F.fpHand[1], F.fpHand[2]);
    for (const t of [0, WIPE_SECONDS]) expect(wipePose(t, p).hand.distanceTo(rest)).toBeLessThan(1e-6);
    expect(wipePose(WIPE_SECONDS / 2, p).up).toBe(1);
    expect(p.hand.z).toBeCloseTo(-W.glass);
    const last = wipePose(0, p).hand.clone();
    for (let t = 0; t <= WIPE_SECONDS; t += 0.01) {
      wipePose(t, p);
      expect(p.hand.distanceTo(last)).toBeLessThan(0.03); // no jumps
      last.copy(p.hand);
    }
  });

  it('goes with the left arm only, and what it held is out of the way meanwhile', () => {
    const a = new FpArms(new ModelMaterials());
    a.setLook({ suit: 'suit1', right: 'laser1', left: 'pack' });
    const m = new THREE.Vector3(), before = new THREE.Vector3();
    a.muzzle(before);
    const kids = a.root.children[0].children, at = () => kids.map((k) => k.position.clone());
    const rest = at();
    a.wipe(WIPE_SECONDS / 2);
    a.muzzle(m);
    expect(m.distanceTo(before)).toBe(0);
    const up = at(), moved = up.map((p, i) => p.y - rest[i].y);
    expect(moved.filter((y) => y > 0.05).length).toBe(2); // the hand and the forearm
    expect(moved.filter((y) => y < -0.3).length).toBe(1); // the pack
    a.wipe(null);
    at().forEach((p, i) => expect(p.distanceTo(rest[i])).toBeLessThan(1e-6));
  });
});

describe('when', () => {
  it('has its own key', () => expect(keyAction('KeyZ')).toBe('wipe'));

  it('is as soon as the glass is dusty, not again at once, and never while the glass is not before you', () => {
    const w = new Wiper(), d = { dust: W.at - 0.01, old: 0 };
    expect(w.step(0.1, d, true, HALF)).toBe(false);
    d.dust = W.at;
    expect(w.step(0.1, d, false, HALF)).toBe(false);
    expect(w.step(0.1, d, true, HALF)).toBe(true);
    expect(wipe(w, d)).toBeCloseTo(WIPE_SECONDS, 1);
    d.dust = 1;
    expect(w.step(0.1, d, true, HALF)).toBe(false);
    expect(w.step(W.gap, d, true, HALF)).toBe(true);
  });

  it('is whenever you ask, but once at a time', () => {
    const w = new Wiper(), d = { dust: 0.1, old: 0 };
    expect(w.start(d)).toBe(true);
    expect(w.start(d)).toBe(false);
    wipe(w, d);
    expect(w.start(d)).toBe(true);
  });
});

describe('what it leaves', () => {
  it('is a mostly clear middle with smears, and the dust as it was at the sides', () => {
    const w = new Wiper(), d = { dust: 0.6, old: 0 };
    w.start(d);
    expect(d).toEqual({ dust: 0, old: 0.6 });
    wipe(w, d);
    const [left, smear] = mean(w.map, -0.5, 0.5, -0.2, 0.3);
    expect(left).toBeLessThan(0.45);
    expect(left).toBeGreaterThan(0.05);
    expect(smear).toBeGreaterThan(0.03);
    expect(mean(w.map, -1.2, -0.95, -0.5, 0.5)).toEqual([1, 0]);
    expect(mean(w.map, 0.95, 1.2, -0.5, 0.5)).toEqual([1, 0]);
  });

  it('is as good on a slow machine', () => {
    const [a, b] = [1 / 120, 1 / 12].map((dt) => {
      const w = new Wiper(), d = { dust: 0.6, old: 0 };
      w.start(d);
      wipe(w, d, dt);
      return mean(w.map, -0.5, 0.5, -0.2, 0.3)[0];
    });
    expect(Math.abs(a - b)).toBeLessThan(0.03);
  });

  it('gets new dust over it, and the next wipe takes both', () => {
    const m = new WipeMap();
    m.begin(0.5, 0);
    m.rub(0, WIPE_SECONDS, HALF);
    const [a] = mean(m, -0.3, 0.3, 0, 0.2);
    m.begin(0.5, 0.5); // as much again on top: halfway back to all of it
    expect(mean(m, -0.3, 0.3, 0, 0.2)[0]).toBeCloseTo((1 + a) / 2, 1);
    m.rub(0, WIPE_SECONDS, HALF);
    expect(mean(m, -0.3, 0.3, 0, 0.2)[0]).toBeLessThan(0.45);
  });

  it('washes off in the rain and is gone inside', () => {
    const h = new Helmet();
    h.old = 0.5;
    h.dust = 0.2;
    h.step(1, { ...out, rain: 1 });
    expect(h.old).toBeCloseTo(0.5 - T.helmet.dust.wash);
    expect(h.dust).toBeCloseTo(0.2 - T.helmet.dust.wash);
    h.step(T.helmet.dust.inside, { ...out, inside: true });
    expect([h.old, h.dust]).toEqual([0, 0]);
  });
});
