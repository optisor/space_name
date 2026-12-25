import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ARM_IDS, ARM_SPEEDS, NO_ARMS, whiteArm, type ArmSteps } from '../../src/data/prices';
import { TUNING as T } from '../../src/data/tuning';
import { armSample } from '../../src/game/armSamples';
import { coatArm } from '../../src/game/armModel';
import { BaseArms } from '../../src/game/arms';
import { Base } from '../../src/game/base';
import { ModelMaterials } from '../../src/game/itemModels';
import { ArmInput, MachineArm, type ArmPoint } from '../../src/game/machineArm';
import { SMALL_YARD, specOf, Yard, type Cell, type YardWorld } from '../../src/game/yard';
import { BASALT, REGOLITH } from '../../src/geology/materials';
import { Drops } from '../../src/voxel/drops';

const DT = 1 / 60, far = { x: 500, y: 500, z: 500 }, legs = [0.3, 0.3, 0.3, 0.3];
const bought = (next: number, speed: number): ArmSteps => ({ ...NO_ARMS(), storage: { next, speed } });

/** A storage unit at the origin at the end of a full belt; how many blocks it took in `s` seconds. */
function taken(steps: ArmSteps, s = 60): { n: number; folds: number; lost: number } {
  const base = new Base(), arms = new BaseArms([]), drops = new Drops((_x, y) => (y < 0 ? 1 : -1), 1.6);
  arms.bought = steps;
  drops.setLife(Infinity);
  const m = base.add({ kind: 'storage', x: 0, y: 0.3, z: 0, yaw: 0, legs }), store = base.stores.get(m.id)!;
  store.put.limitKg = Infinity;
  for (let i = 0; i < 8; i++) base.addBelt({ x: 11 - i, y: 0, z: 0, dir: 3, fromKit: true });
  let put = 0, folds = 0, was = '';
  for (let t = 0; t < s; t += DT) {
    arms.step(DT, base, drops, null, () => 0);
    drops.step(DT, far);
    if (!arms.net.taken(0)) {
      const d = drops.putHeld('block', BASALT, 0, 0, { x: 11.5, y: 0.6, z: 0.5 }, 99);
      if (arms.net.accept(d, 0, 99)) put++;
      else drops.take(d.id);
    }
    const a = arms.list[0];
    if (a.phase === 'fold' && was !== 'fold') folds++;
    was = a.phase;
  }
  const n = store.put.count(BASALT), claw = store.count() - n;
  return { n, folds, lost: put - n - claw - arms.net.riders().length };
}

describe('an arm that goes straight to the next thing', () => {
  it('takes from a full belt without going back first, and loses nothing', () => {
    const plain = taken(NO_ARMS()), next = taken(bought(1, 0));
    expect([plain.lost, next.lost]).toEqual([0, 0]);
    expect(plain.folds).toBeGreaterThan(10);
    expect(next.folds).toBeLessThanOrEqual(1);
    expect(next.n).toBeGreaterThan(plain.n * 1.35);
  });

  it('waits open where it let go, then folds', () => {
    const drops = new Drops((_x, y) => (y < 0 ? 1 : -1), 1.6);
    drops.setLife(Infinity);
    drops.put([{ kind: 'block', material: REGOLITH, slot: 0, tonnes: 0 }], [{ x: 3, y: 0.5, z: 0 }]);
    for (let i = 0; i < 120; i++) drops.step(DT, far);
    const site = { foot: { x: 0, y: 0, z: 0 }, into: { x: -1.5, y: 1.8, z: 0 }, restYaw: -Math.PI / 2, clear: 2.1 }, a = new MachineArm(7, 'extractor', site), input = new ArmInput(), ahead: ArmPoint = { x: 0, y: 0, z: 0, yaw: 0, r: 0, h: 0, grip: 0 };
    a.next = true;
    let done = -1, fold = -1, moved = 0;
    for (let t = 0; t < 8; t += DT) {
      a.ahead(DT, ahead);
      const was = a.phase;
      if (a.step(DT, drops, () => 0, input)) done = t;
      if (done >= 0 && fold < 0) {
        if (a.phase === 'fold') fold = t;
        else moved = Math.max(moved, Math.hypot(a.claw.x - site.into.x, a.claw.y - site.into.y, a.claw.z));
      }
      if (was === a.phase) expect(Math.hypot(ahead.x - a.claw.x, ahead.y - a.claw.y, ahead.z - a.claw.z)).toBeLessThan(1e-6);
    }
    expect(moved).toBeLessThan(1e-6);
    expect(fold - done).toBeCloseTo(T.base.arm.linger, 1);
    expect([a.phase, a.grip]).toEqual(['rest', 0]);
  });
});

describe('a faster arm', () => {
  it('takes more with each step, up to as much as the belt brings', () => {
    const n = ARM_SPEEDS.map((_, k) => taken(bought(1, k)));
    expect(n.map((x) => x.lost)).toEqual([0, 0, 0, 0]);
    for (let k = 1; k < n.length; k++) expect(n[k].n).toBeGreaterThan(n[k - 1].n);
    // What is left is the belt's own time to bring the next one up.
    expect(n[3].n).toBeGreaterThan(2 * taken(NO_ARMS()).n);
  });

  it('knows how far it gets in a frame, so it still stops for you and the mule', () => {
    const a = new MachineArm(7, 'storage', { foot: { x: 0, y: 0, z: 0 }, into: { x: -1.5, y: 1.8, z: 0 }, restYaw: 0, clear: 2.1 }), p: ArmPoint = { x: 0, y: 0, z: 0, yaw: 0, r: 0, h: 0, grip: 0 }, drops = new Drops(() => -1, 1.6), input = new ArmInput();
    a.speed = 3;
    input.put.add({ kind: 'block', material: BASALT }, 2900);
    a.handOut(drops, input, BASALT, { x: 3, y: 1, z: 0 }, null);
    for (let i = 0; i < 15; i++) {
      a.ahead(DT, p);
      a.step(DT, drops, () => -1, input);
      expect(Math.hypot(p.x - a.claw.x, p.y - a.claw.y, p.z - a.claw.z)).toBeLessThan(1e-9);
    }
  });

  it('only the type it was bought for', () => {
    expect(taken({ ...NO_ARMS(), builder: { next: 1, speed: 3 } }).n).toBe(taken(NO_ARMS()).n);
  });
});

/** An open pad for a yard. */
class Pad implements YardWorld {
  blocks = new Map<string, number>();
  wind = false;
  key = (x: number, y: number, z: number) => `${x},${y},${z}`;
  ready = () => true;
  material = (x: number, y: number, z: number) => this.blocks.get(this.key(x, y, z)) ?? 0;
  open = (x: number, y: number, z: number) => y >= 0 && !this.blocks.has(this.key(x, y, z));
  put(at: readonly Cell[], m: readonly number[]): boolean {
    at.forEach((c, i) => this.blocks.set(this.key(c.x, c.y, c.z), m[i]));
    return true;
  }
  take(at: readonly Cell[]): boolean {
    for (const c of at) this.blocks.delete(this.key(c.x, c.y, c.z));
    return true;
  }
  body = () => false;
  windy = () => this.wind;
  rim = () => 0;
}

describe("a yard's arm", () => {
  /** S to bring down `n` blocks of a tower asked for, taken off the tray one a second. */
  const bring = (next: boolean, speed: number, spec = SMALL_YARD, n = 45): number => {
    const w = new Pad(), y = new Yard(spec), b = spec.bays[5];
    [y.next, y.speed] = [next, speed];
    for (let h = 0; h < 6; h++) for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) w.blocks.set(w.key(b.x + x, h, b.z + z), 3);
    for (let t = 0; t < 20; t += 0.05) y.step(0.05, w, true, true);
    expect(y.ask({ kind: 'block', material: 3 }, n)).toBe(n);
    let out = 0, since = 0;
    for (let t = 0; t < 600; t += 0.05) {
      y.step(0.05, w, true, true);
      since += 0.05;
      expect(w.blocks.size + y.inHand().length + out).toBe(54);
      expect(y.tray.length).toBeLessThanOrEqual(9);
      if (since >= 1 && y.leaving()) (y.sent(), out++, (since = 0));
      if (out === n) return t;
    }
    throw new Error('never came');
  };

  it.each([['tower arm', SMALL_YARD], ['rail crane', specOf({ kind: 'railcrane' })]] as const)('fetches the next load while the last one leaves: %s', (_n, spec) => {
    const plain = bring(false, 1, spec), next = bring(true, 1, spec);
    expect(next).toBeLessThan(plain - 10);
    expect(bring(true, 3, spec)).toBeLessThan(next);
  });

  it('puts a few blocks away at once, then goes home and rests', () => {
    const run = (next: boolean): number => {
      const w = new Pad(), y = new Yard();
      y.next = next;
      for (let t = 0; t < 2; t += 0.05) y.step(0.05, w, true, true);
      for (let i = 0; i < 2; i++) y.give({ kind: 'block', material: 3 });
      let at = -1;
      for (let t = 0; t < 60; t += 0.05) {
        y.step(0.05, w, true, true);
        if (at < 0 && w.blocks.size === 2) at = t;
      }
      expect([y.doing, y.wants, y.a, y.r, y.h]).toEqual(['idle', false, SMALL_YARD.home.a, SMALL_YARD.home.r, T.yard.rest]);
      return at;
    };
    expect(run(true)).toBeLessThan(run(false) - 4);
  });

  it('still folds in a storm, and unfolds after it', () => {
    const w = new Pad(), y = new Yard();
    [y.next, y.speed] = [true, 3];
    for (let i = 0; i < 9; i++) y.give({ kind: 'block', material: 3 });
    for (let t = 0; t < 40 && w.blocks.size < 9; t += 0.05) y.step(0.05, w, true, true);
    w.wind = true;
    for (let t = 0; t < 40; t += 0.05) y.step(0.05, w, true, true);
    expect(y.doing).toBe('storm');
    w.wind = false;
    for (let t = 0; t < 40; t += 0.05) y.step(0.05, w, true, true);
    expect([y.doing, y.r]).toEqual(['idle', SMALL_YARD.home.r]);
  });
});

describe('the new arm', () => {
  it('is white with a light on every type once it has both, and orange again without', () => {
    expect([whiteArm({ next: 1, speed: 0 }), whiteArm({ next: 0, speed: 3 }), whiteArm({ next: 1, speed: 1 })]).toEqual([false, false, true]);
    const mats = new ModelMaterials();
    for (const id of ARM_IDS) {
      const o = armSample(id, mats), of = (coat: string) => {
        const out: THREE.Mesh[] = [];
        o.traverse((c) => c.userData.coat === coat && out.push(c as THREE.Mesh));
        return out;
      };
      const was = of('steel').map((m) => m.material);
      expect([was.length > 0, of('light').length > 0, of('light').some((m) => m.visible)], id).toEqual([true, true, false]);
      coatArm(o, mats, true);
      expect([of('light').every((m) => m.visible), of('steel').some((m, i) => m.material === was[i])], id).toEqual([true, false]);
      coatArm(o, mats, false);
      expect([of('light').some((m) => m.visible), of('steel').every((m, i) => m.material === was[i])], id).toEqual([false, true]);
    }
  });
});
