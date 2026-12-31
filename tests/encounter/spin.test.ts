import { describe, expect, it } from 'vitest';
import { spinTale } from '../../src/data/secrets/spins';
import { SPIN, SpinRun, type SpinKeys } from '../../src/encounter/spinRules';

const DT = 1 / 30, sign = (v: number, dead: number) => (v > dead ? 1 : v < -dead ? -1 : 0);
/** A steady hand: matches the spin, then the middle, then goes in. */
export function flySpin(r: SpinRun, limit = 400): void {
  for (let t = 0; t < limit && !r.done; t += DT) {
    const c = Math.cos(r.roll), s = Math.sin(r.roll);
    // What is wanted against what is, in the shuttle's own frame.
    const wx = -r.x * 0.25 - r.vx, wy = -r.y * 0.25 - r.vy, k: SpinKeys = {
      roll: sign(r.slip, 0.012), side: sign(wx * c + wy * s, 0.05), up: sign(-wx * s + wy * c, 0.05),
      along: sign(Math.min(r.off < 0.8 && Math.abs(r.slip) < 0.05 ? Math.max(0.9, Math.min(3, r.z * 0.08)) : r.z > 25 ? 2 : 0, 3) + r.vz, 0.08),
    };
    r.step(DT, k);
  }
}

describe('the spinning ship', () => {
  it('can be held by a steady hand, at every trust and with every tale', () => {
    for (let seed = 1; seed < 40; seed++) for (const trust of [0, 3, 5]) {
      const r = new SpinRun(seed * 977, trust, 1, spinTale(seed * 977, seed % 3 === 0));
      flySpin(r);
      expect(r.done, `seed ${seed} trust ${trust}`).toBe('won');
      expect(r.over).toBe(r.people);
    }
  });
  it('throws back one that comes in with the wrong spin, and breaks one that is fast', () => {
    const a = new SpinRun(5, 0, 1, spinTale(5, false));
    [a.x, a.y, a.z, a.vz] = [0, 0, 0.01, -1];
    expect(a.step(DT, { along: 0, side: 0, up: 0, roll: 0 })).toBe('bounce');
    expect(a.vz).toBeGreaterThan(0);
    for (let i = 0; i < SPIN.bumps; i++) {
      [a.x, a.y, a.z, a.vz] = [0, 0, 0.01, -5];
      expect(a.step(DT, { along: 0, side: 0, up: 0, roll: 0 })).toBe('broke');
    }
    expect(a.done).toBe('lost');
  });
  it('is lost when the air ends, and left when you go away', () => {
    const a = new SpinRun(5, 0, 1, spinTale(5, false)), none = { along: 0, side: 0, up: 0, roll: 0 };
    a.vz = 0;
    while (!a.done) a.step(0.1, none);
    expect(a.done).toBe('lost');
    const b = new SpinRun(5, 0, 1, spinTale(5, false));
    while (!b.done) b.step(0.1, { ...none, along: -1 });
    expect(b.done).toBe('left');
  });
});
