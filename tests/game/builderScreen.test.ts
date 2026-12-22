import { describe, expect, it } from 'vitest';
import { BuilderUnit } from '../../src/game/builderUnit';
import { builderScreenState, statusText, structureKey, takeAllText } from '../../src/game/builderScreen';
import { Cargo } from '../../src/game/cargo';
import { baseScreen } from '../../src/game/screens';
import { itemKg, type ItemKind } from '../../src/game/mass';
import { BRICK, GLASS, REGOLITH, SAND, SANDSTONE } from '../../src/geology/materials';

const block = (material: number): ItemKind => ({ kind: 'block', material });
function cargo(m: number, n: number): Cargo {
  const c = new Cargo(Infinity);
  for (let i = 0; i < n; i++) c.add(block(m), itemKg(block(m)));
  return c;
}

describe('the builder screen state', () => {
  it('shows each card with its inputs held and how many it could make', () => {
    const u = new BuilderUnit(0, 0, 0, 0);
    const s = builderScreenState(u, [cargo(REGOLITH, 5), cargo(SAND, 2)], [{ text: 'BASE' }]);
    expect(s.cards.map((c) => c.recipe)).toEqual(['brick', 'glass', 'cutStone']);
    expect(s.cards[0]).toMatchObject({ output: BRICK, count: 2, seconds: 8, canMake: 3 });
    expect(s.cards[1].output).toBe(GLASS);
    expect(s.cards[1].inputs).toEqual([{ material: SAND, have: 2 }, { material: REGOLITH, have: 5 }, { material: SANDSTONE, have: 0 }]);
    expect(s.cards[2].canMake).toBe(0);
    expect(s.network).toEqual([{ text: 'BASE' }]);
    expect(statusText(s)).toBe('Idle');
  });

  it('shows the job, the queue, the tray and when it waits for blocks, without block names', () => {
    const u = new BuilderUnit(0, 0, 0, 0);
    u.enqueue('brick', 3);
    const src = [cargo(REGOLITH, 2)];
    u.step(2, src);
    u.tray.glass = 4;
    let s = builderScreenState(u, src, []);
    expect(s.job).toEqual({ recipe: 'brick', share: 0.25 });
    expect(s.queue).toEqual(['brick', 'brick']);
    expect(s.tray).toEqual({ brick: 0, glass: 4, cutStone: 0 });
    expect(statusText(s)).toBe('25% · 2 waiting');
    u.step(6, src);
    s = builderScreenState(u, src, []);
    expect(s.waiting).toBe(true);
    expect(statusText(s)).toBe('Waiting for blocks · 2 queued');
  });

  it('keeps the redraw key while only the job progress changes', () => {
    const u = new BuilderUnit(0, 0, 0, 0);
    u.enqueue('brick', 3);
    const src = [cargo(REGOLITH, 6)];
    u.step(1, src);
    const a = builderScreenState(u, src, []);
    u.step(1, src);
    const b = builderScreenState(u, src, []);
    expect(b.job!.share).toBeGreaterThan(a.job!.share);
    expect(structureKey(b)).toBe(structureKey(a));
    u.step(6, src);
    expect(structureKey(builderScreenState(u, src, []))).not.toBe(structureKey(a));
  });

  it('keeps the redraw key while only the stores change: the network lines update in place', () => {
    const u = new BuilderUnit(0, 0, 0, 0), src = [cargo(REGOLITH, 2)];
    const net = (water: number, oxygen: number) =>
      baseScreen({ solarKW: 3.2, usedKW: 1.1, sun: 0.4, waterKg: water, waterMaxKg: 2000, oxygenKg: oxygen, oxygenMaxKg: 200, machines: [] });
    const a = builderScreenState(u, src, net(10.25, 3.5));
    const b = builderScreenState(u, src, net(11.75, 4.125));
    expect(b.network).not.toEqual(a.network);
    expect(structureKey(b)).toBe(structureKey(a));
  });

  it("says the arm is fetching blocks rather than waiting while it brings what the queue lacks", () => {
    const u = new BuilderUnit(0, 0, 0, 0);
    u.enqueue('brick', 2);
    expect(statusText(builderScreenState(u, [], []))).toBe('Waiting for blocks · 2 queued');
    const s = builderScreenState(u, [], [], true);
    expect(s.fetching).toBe(true);
    expect(statusText(s)).toBe('Arm fetching blocks · 2 queued');
  });

  it('offers Take all for what the arm brought once no job is queued, and counts it in what it says', () => {
    const u = new BuilderUnit(0, 0, 0, 0);
    u.input.put.add(block(REGOLITH), itemKg(block(REGOLITH)));
    u.input.put.add(block(SAND), itemKg(block(SAND)));
    expect(builderScreenState(u, [u.input.put], []).takeable).toBe(2);
    u.enqueue('brick', 1);
    expect(builderScreenState(u, [u.input.put], []).takeable).toBe(0);
    u.tray.glass = 1;
    expect(builderScreenState(u, [u.input.put], []).takeable).toBe(1);
    expect(takeAllText(3, 0)).toEqual({ text: 'Took 3 blocks', warn: false });
    expect(takeAllText(2, 1)).toEqual({ text: 'Took 2 blocks; no room for the rest', warn: true });
    expect(takeAllText(0, 1)).toEqual({ text: 'No belt or mule near with room for the blocks', warn: true });
    expect(takeAllText(0, 0)).toBeNull();
  });
});

describe('the builder screen and belts (conveyor belts, 10)', () => {
  it("shows each card's Tray / Belt switch, Tray unless set", () => {
    const u = new BuilderUnit(0, 0, 0, 0);
    expect(builderScreenState(u, [], []).cards.map((c) => c.out)).toEqual(['tray', 'tray', 'tray']);
    expect(builderScreenState(u, [], [], false, { glass: 'belt' }).cards.map((c) => c.out)).toEqual(['tray', 'belt', 'tray']);
  });

  it("marks each queued job's way out, follows a flip, and changes the redraw key with it", () => {
    const u = new BuilderUnit(0, 0, 0, 0);
    u.enqueue('brick', 2);
    u.enqueue('glass', 1, 'belt');
    const a = builderScreenState(u, [], []);
    expect(a.queue).toEqual(['brick', 'brick', 'glass']);
    expect(a.outs).toEqual(['tray', 'tray', 'belt']);
    u.flip(0);
    const b = builderScreenState(u, [], []);
    expect(b.outs).toEqual(['belt', 'tray', 'belt']);
    expect(structureKey(b)).not.toBe(structureKey(a));
  });

  it('marks a Belt job under way and counts the blocks waiting for the belt in the status line', () => {
    const u = new BuilderUnit(0, 0, 0, 0), src = [cargo(REGOLITH, 4)];
    u.enqueue('brick', 2, 'belt');
    u.step(0, src);
    u.step(1, src);
    let s = builderScreenState(u, src, []);
    expect(s.jobToBelt).toBe(true);
    expect(s.toBelt).toBe(0);
    u.step(7, src);
    s = builderScreenState(u, src, []);
    expect(s.toBelt).toBe(1);
    expect(statusText(s)).toMatch(/ · 1 to belt$/);
    u.step(8, src);
    s = builderScreenState(u, src, []);
    expect([s.job, s.toBelt, statusText(s)]).toEqual([null, 2, 'Idle · 2 to belt']);
  });
});
