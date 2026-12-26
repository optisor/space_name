import { describe, expect, it } from 'vitest';
import { Cargo } from '../../src/game/cargo';
import { CargoDesk, type CargoWorld, type DeskStore } from '../../src/game/cargoDesk';
import { CARGO_H, CARGO_W, cargoHits } from '../../src/game/cargoScreen';
import { isLoad } from '../../src/game/equipment';
import { HoldSend } from '../../src/game/holdSend';
import type { OrderItem } from '../../src/game/orders';

const ore = (slot: number): OrderItem => ({ kind: 'ore', slot });
function desk(o: { mule?: boolean; bag?: boolean; ways?: string[]; noHeap?: boolean } = {}) {
  const heap = new Cargo(Infinity);
  const c = { hold: new Cargo(40_000), backpack: new Cargo(60), mule: new Cargo(10_000) }, sending = new HoldSend(), opened = { stores: 0 };
  const w: CargoWorld = {
    hold: () => c.hold, bag: () => (o.bag === false ? null : c.backpack), mule: () => (o.mule === false ? null : c.mule),
    nameOf: (i) => (i.kind === 'ore' ? `Ore ${i.slot}` : 'Block'),
    fit: (from: DeskStore, k, to) => {
      const s = c[from].stacks[k], per = s.kg / s.count, n = Math.min(s.count, Math.floor(c[to].free() / per));
      return n > 0 ? { ok: true, n, count: s.count, per } : { ok: false, why: `${to} full` };
    },
    move: (from, k, to, n) => c[from].moveSome(k, n, c[to]) === n,
    throwOut: (from, k) => (o.noHeap ? { ok: false, why: 'No room for a heap here' } : (c[from].moveSome(k, Infinity, heap), { ok: true })),
    unload: (from) => c[from].moveInto(c.hold, false, isLoad),
    sending: () => sending, outClaw: () => null, ways: () => o.ways ?? [], canGoOut: () => true,
    stores: () => opened.stores++, changed: () => {},
  };
  const toss = (id: string) => {
    const h = hits().find((x) => x.id === id)!;
    d.toss(h.r[0] + h.r[2] / 2, h.r[1] + h.r[3] / 2);
    d.step(0, d.state());
    return d.ui.note;
  };
  const d = new CargoDesk(w), hits = () => cargoHits(d.state(), d.ui);
  const press = (id: string, all = false) => {
    const h = hits().find((x) => x.id === id)!;
    d.press(h.r[0] + h.r[2] / 2, h.r[1] + h.r[3] / 2, all);
    d.step(0, d.state());
    return d.ui.note;
  };
  return { c, d, press, toss, heap, hits, sending, opened };
}
const put = (c: Cargo, slot: number, kg: number, n: number) => {
  for (let i = 0; i < n; i++) c.add(ore(slot) as { kind: 'ore'; slot: number }, kg);
};

describe('the cargo screen', () => {
  it('takes one out to you, and all of it to you then the mule', () => {
    const { c, press } = desk();
    put(c.hold, 1, 20, 10);
    expect(press('hold:ore:1')).toBe('Ore 1: 1 to you');
    expect(press('hold:ore:1', true)).toBe('Ore 1: 2 to you, 7 to the mule');
    expect([c.hold.kg(), c.backpack.kg(), c.mule.kg()]).toEqual([0, 60, 140]);
  });

  it('sends what is too heavy for you to the mule, and says so when it is not near', () => {
    const a = desk();
    put(a.c.hold, 1, 700, 2);
    expect(a.press('hold:ore:1')).toBe('Ore 1: 1 to the mule');
    const b = desk({ mule: false });
    put(b.c.hold, 1, 700, 2);
    expect(b.press('hold:ore:1')).toBe('backpack full, and the mule is not near');
    expect(b.c.hold.kg()).toBe(1400);
    expect(b.d.ui.bad).toBe(true);
  });

  it('throws all of a thing out on a right click, from any box, and nothing when there is no room for it', () => {
    const { c, toss, heap, d } = desk();
    put(c.hold, 1, 700, 3);
    put(c.hold, 2, 20, 1);
    put(c.mule, 3, 500, 2);
    expect(toss('hold:ore:1')).toBe('Ore 1 × 3 thrown out onto the heap');
    toss('mule:ore:3');
    expect([c.hold.kg(), c.mule.kg(), heap.kg()]).toEqual([20, 0, 3100]);
    const b = desk({ noHeap: true });
    put(b.c.hold, 1, 700, 3);
    expect(b.toss('hold:ore:1')).toBe('No room for a heap here');
    expect([b.d.ui.bad, b.c.hold.kg()]).toEqual([true, 2100]);
    // Beside the pictures nothing happens.
    d.toss(2, 2);
    expect(c.hold.kg()).toBe(20);
  });

  it('puts things in, one at a time or with the buttons, keeping back what is marked', () => {
    const { c, press } = desk();
    put(c.mule, 1, 500, 3);
    put(c.backpack, 2, 10, 2);
    c.backpack.setKeep(0, true);
    expect(press('mule:ore:1')).toBe('Ore 1 × 1 into the hold');
    expect(press('allmule')).toBe('2 things moved into the hold');
    expect(press('allyou')).toBe('Nothing to move');
    expect([c.hold.kg(), c.backpack.kg()]).toEqual([1500, 20]);
  });

  it('sends out from its own page, and only where a belt leads away', () => {
    const none = desk();
    put(none.c.hold, 1, 20, 2);
    none.press('send');
    expect(none.press('hold:ore:1')).toBe('No belt leads away from here');
    const { c, press, sending, hits, opened } = desk({ ways: ['Unit 1'] });
    put(c.hold, 1, 20, 5);
    press('send');
    press('hold:ore:1');
    expect(press('hold:ore:1', true)).toBe('Ore 1 × 4 to go out');
    expect(sending.left(ore(1))).toBe(5);
    press('out:ore:1');
    expect(sending.left(ore(1))).toBe(4);
    press('cancel');
    expect([sending.lines.length, c.hold.kg()]).toEqual([0, 100]);
    press('back');
    press('stores');
    expect(opened.stores).toBe(1);
    expect(hits().some((h) => h.id === 'mule:ore:1')).toBe(false);
  });

  it('scrolls a full box, and keeps everything on the screen and apart', () => {
    const { c, d, hits } = desk();
    for (let i = 1; i <= 27; i++) put(c.hold, i, 10, 1);
    expect(hits().filter((h) => h.id.startsWith('hold:')).length).toBe(20);
    d.wheel(100, 200, 1);
    d.wheel(100, 200, 1);
    d.wheel(100, 200, 1);
    const l = hits();
    expect(l.filter((h) => h.id.startsWith('hold:')).map((h) => h.id).at(-1)).toBe('hold:ore:27');
    for (const { r: [x, y, w, h] } of l) expect(x >= 0 && y >= 0 && x + w <= CARGO_W && y + h <= CARGO_H).toBe(true);
    l.forEach((a, i) => l.slice(i + 1).forEach((b) => expect(a.r[0] + a.r[2] <= b.r[0] || b.r[0] + b.r[2] <= a.r[0] || a.r[1] + a.r[3] <= b.r[1] || b.r[1] + b.r[3] <= a.r[1]).toBe(true)));
  });
});
