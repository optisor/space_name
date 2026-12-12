import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { BlockDamage, chargeDamage, crackStage, health, tierDamage } from '../../src/voxel/damage';

describe('block health and tool damage', () => {
  it('gives each hardness its health: break time at its own tier times that tier\'s damage', () => {
    const hp = [1, 2, 3, 4, 5].map((h) => health(h, false));
    [30, 114.2857, 306.1224, 728.8630, 1665.9725].forEach((v, i) => expect(hp[i]).toBeCloseTo(v, 3));
    expect(health(0, false)).toBe(0);
    expect(health(3, true)).toBeCloseTo(health(3, false) * T.blockDig.fracturedSpeedup, 12);
  });

  it('deals 100 / 0.7^(tier − 1) points per second', () => {
    [100, 142.857, 204.082, 291.545, 416.493].forEach((v, t) => expect(tierDamage(t + 1)).toBeCloseTo(v, 3));
  });

  it('keeps the old break times when the tier is at least the hardness', () => {
    for (let h = 1; h <= 5; h++)
      for (let t = h; t <= 5; t++) expect(health(h, false) / tierDamage(t)).toBeCloseTo(T.blockDig.breakTime[h] * 0.7 ** (t - h), 12);
    expect([1, 2, 3, 4, 5].map((h) => +(health(h, false) / tierDamage(h)).toFixed(12))).toEqual([0.3, 0.8, 1.5, 2.5, 4]);
  });

  it('lets a low tier break anything, only slower', () => {
    expect(health(5, false) / tierDamage(1)).toBeCloseTo(16.66, 1);
    expect(health(2, false) / tierDamage(1)).toBeCloseTo(1.143, 3);
  });

  it('gives a charge the unfractured health of its own tier', () => {
    expect(chargeDamage(1)).toBe(30);
    expect(chargeDamage(4)).toBeCloseTo(health(4, false), 12);
    expect(Math.ceil(health(2, false) / chargeDamage(1))).toBe(4);
    expect(Math.ceil(health(5, false) / chargeDamage(1))).toBe(56);
  });

  it('shows crack stage ceil(5 × damage / health), none when undamaged', () => {
    expect(crackStage(0, 100)).toBe(0);
    expect(crackStage(1, 100)).toBe(1);
    expect(crackStage(20, 100)).toBe(1);
    expect(crackStage(20.1, 100)).toBe(2);
    expect(crackStage(50, 100)).toBe(3);
    expect(crackStage(99, 100)).toBe(5);
    expect(crackStage(200, 100)).toBe(5);
    expect(crackStage(10, 0)).toBe(0);
  });
});

describe('block damage store', () => {
  const a = { x: 1, y: -2, z: 3 }, b = { x: 40, y: 7, z: -9 };

  it('adds damage per block, capped, and clears it', () => {
    const d = new BlockDamage();
    expect(d.get(a)).toBe(0);
    expect(d.add(a, 10)).toBe(10);
    expect(d.add(a, 5.5)).toBe(15.5);
    expect(d.add(b, 100, 30)).toBe(30);
    expect(d.get(a)).toBe(15.5);
    expect(d.size).toBe(2);
    expect(d.clear(a)).toBe(true);
    expect(d.clear(a)).toBe(false);
    expect(d.get(a)).toBe(0);
    expect(d.size).toBe(1);
  });

  it('counts its changes, so the viewer knows when to save', () => {
    const d = new BlockDamage(), r0 = d.revision;
    d.add(a, 1);
    expect(d.revision).toBe(r0 + 1);
    d.add(a, 0);
    d.clear(b);
    expect(d.revision).toBe(r0 + 1);
    d.clear(a);
    expect(d.revision).toBe(r0 + 2);
  });

  it('round-trips through its saved form with the generator version inside', () => {
    const d = new BlockDamage();
    d.add(a, 12.25);
    d.add(b, 300);
    const back = BlockDamage.decode(d.encode(7), 7);
    expect(back.get(a)).toBe(12.25);
    expect(back.get(b)).toBe(300);
    expect(back.size).toBe(2);
  });

  it('saves damage to the hundredth of a point', () => {
    const d = new BlockDamage();
    d.add(a, 46.650000000000006);
    d.add(b, 1 / 3);
    const text = new TextDecoder().decode(d.encode(7));
    expect(text).toContain('46.65]');
    expect(text).toContain('0.33]');
    expect(BlockDamage.decode(d.encode(7), 7).get(b)).toBe(0.33);
  });

  it('drops damage saved under another generator version, and refuses corrupt bytes', () => {
    const d = new BlockDamage();
    d.add(a, 12);
    expect(BlockDamage.decode(d.encode(6), 7).size).toBe(0);
    expect(() => BlockDamage.decode(new Uint8Array([1, 2, 3]), 7)).toThrow();
    const bad = new TextEncoder().encode(JSON.stringify({ v: 1, version: 7, blocks: [[1, 2, 3, -5]] }));
    expect(() => BlockDamage.decode(bad, 7)).toThrow();
  });
});
