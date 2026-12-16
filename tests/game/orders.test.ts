import { describe, expect, it } from 'vitest';
import { BlockCargo } from '../../src/game/cargo';
import { formatMass, itemKg } from '../../src/game/mass';
import { NOT_A_COUNT, NO_BELT, Orders, heldIn, kgIn, orderItemKey, orderItemOf, type OrderCtx } from '../../src/game/orders';
import { BASALT, REGOLITH } from '../../src/geology/materials';

const basalt = { kind: 'block', material: BASALT } as const;
const KG = itemKg(basalt);
const ctx = (over: Partial<OrderCtx> = {}): OrderCtx => ({ held: 10, kg: KG, freeKg: KG * 100, canSend: true, unitName: 'Storage 1', ...over });

describe('Orders (logistics design, 5)', () => {
  it('adds one, then five more, to one line per unit and item; less takes one unsent away and drops an empty line', () => {
    const o = new Orders();
    expect(o.add(4, basalt, 1, ctx())).toBeNull();
    expect(o.add(4, basalt, 5, ctx())).toBeNull();
    expect(o.add(5, basalt, 1, ctx())).toBeNull();
    expect(o.lines.map((l) => [l.unit, l.n, l.sent, l.aboard])).toEqual([[4, 6, 0, 0], [5, 1, 0, 0]]);
    expect(o.less(4, basalt)).toBe(true);
    expect(o.find(4, basalt)!.n).toBe(5);
    expect(o.less(5, basalt)).toBe(true);
    expect(o.lines).toHaveLength(1);
    expect(o.less(5, basalt)).toBe(false);
  });

  it('refuses with no belt to the port, more than the unit holds (counting what is unsent) and more than the hold fits', () => {
    const o = new Orders();
    expect(o.add(4, basalt, 1, ctx({ canSend: false }))).toBe(NO_BELT);
    for (const d of [0, -1, 1.5, NaN]) expect(o.add(4, basalt, d, ctx())).toBe(NOT_A_COUNT);
    expect(NOT_A_COUNT).toBe('Not a count');
    expect(NO_BELT).toBe('No belt to the port');
    expect(o.add(4, basalt, 3, ctx({ held: 5 }))).toBeNull();
    expect(o.add(4, basalt, 3, ctx({ held: 5 }))).toBe('Only 5 in Storage 1');
    // Sent ones are out of the unit: they no longer count against what it holds.
    o.onSent(o.lines[0].id);
    expect(o.lines[0]).toMatchObject({ n: 5, sent: 1 });
    expect(o.add(4, basalt, 1, ctx({ held: 4 }))).toBe('Only 4 in Storage 1');
    o.less(4, basalt);
    expect(o.add(4, basalt, 1, ctx({ held: 4 }))).toBeNull();
    // Every line's mass not yet aboard counts: 5 ordered, room for 6.5.
    expect(o.add(4, basalt, 2, ctx({ freeKg: KG * 6.5 }))).toBe(`Too heavy: ${formatMass(KG * 1.5)} free in the hold`);
    expect(o.add(4, basalt, 1, ctx({ freeKg: KG * 6.5 }))).toBeNull();
    expect(o.lines[0].n).toBe(6);
  });

  it('tops a line up to what the unit holds when more is asked for, and refuses only when none more can be added', () => {
    const o = new Orders();
    // Holds 3: +1, then +5 (a Shift-click) adds the 2 left and says why no more.
    expect(o.add(4, basalt, 1, ctx({ held: 3, unitName: 'Unit 1' }))).toBeNull();
    const rev = o.revision;
    expect(o.add(4, basalt, 5, ctx({ held: 3, unitName: 'Unit 1' }))).toBe('Only 3 in Unit 1');
    expect(o.lines[0].n).toBe(3);
    expect(o.revision).toBeGreaterThan(rev);
    // Nothing more: refused, unchanged.
    const full = o.revision;
    expect(o.add(4, basalt, 1, ctx({ held: 3, unitName: 'Unit 1' }))).toBe('Only 3 in Unit 1');
    expect([o.lines[0].n, o.revision]).toEqual([3, full]);
    // The hold's room is checked against what is topped up: room for 1 more of the 2 left is refused whole.
    const p = new Orders();
    expect(p.add(4, basalt, 1, ctx({ held: 3, freeKg: KG * 2 }))).toBeNull();
    expect(p.add(4, basalt, 5, ctx({ held: 3, freeKg: KG * 2 }))).toBe(`Too heavy: ${formatMass(KG)} free in the hold`);
    expect(p.lines[0].n).toBe(1);
    expect(p.add(4, basalt, 5, ctx({ held: 3, freeKg: KG * 3 }))).toBe('Only 3 in Storage 1');
    expect(p.lines[0].n).toBe(3);
  });

  it('weighs what is ordered and not yet aboard', () => {
    const o = new Orders();
    o.add(4, basalt, 3, ctx());
    o.add(4, { kind: 'ore', slot: 2 }, 2, ctx({ kg: 300 }));
    expect(o.pendingKg()).toBeCloseTo(3 * KG + 600, 6);
    const id = o.lines[0].id;
    o.onSent(id);
    o.onArrived(id);
    expect(o.pendingKg()).toBeCloseTo(2 * KG + 600, 6);
    expect(o.pendingKg(() => 1)).toBe(4);
  });

  it('cancels what is unsent: a line with some sent stays until all of it is aboard, one with none goes', () => {
    const o = new Orders();
    o.add(4, basalt, 4, ctx());
    o.add(5, basalt, 2, ctx());
    const [a, b] = o.lines.map((l) => l.id);
    o.onSent(a);
    o.onSent(a);
    o.cancel(a);
    o.cancel(b);
    expect(o.lines.map((l) => [l.id, l.n, l.sent])).toEqual([[a, 2, 2]]);
    expect(o.next(4)).toBeNull();
    // One sent from the claw after the cancel is ordered after all.
    o.onSent(a);
    expect(o.get(a)!.n).toBe(3);
  });

  it('marks a cancelled line, and a loss off it is no longer ordered (it is not sent again); the mark is saved', () => {
    const o = new Orders();
    o.add(4, basalt, 4, ctx());
    const id = o.lines[0].id;
    o.onSent(id);
    o.onSent(id);
    o.cancel(id);
    expect(o.get(id)).toMatchObject({ n: 2, sent: 2, cancelled: true });
    o.onLost(id);
    expect(o.get(id)).toMatchObject({ n: 1, sent: 1, aboard: 0 });
    expect(o.next(4)).toBeNull();
    expect(o.pendingKg()).toBeCloseTo(KG, 6);
    const back = Orders.fromJSON(JSON.parse(JSON.stringify(o.toJSON())));
    expect(back.get(id)).toMatchObject({ n: 1, sent: 1, cancelled: true });
    back.onLost(id);
    expect(back.lines).toEqual([]);
    expect(() => Orders.fromJSON({ ...o.toJSON(), lines: [{ ...o.lines[0], cancelled: 1 }] })).toThrow('Orders are corrupt');
    // Ordered again, the line is no longer cancelled: a loss is sent again.
    const r = new Orders();
    r.add(4, basalt, 2, ctx());
    const rid = r.lines[0].id;
    r.onSent(rid);
    r.cancel(rid);
    expect(r.add(4, basalt, 1, ctx())).toBeNull();
    expect(r.get(rid)!.cancelled).toBeUndefined();
    r.onLost(rid);
    expect(r.get(rid)).toMatchObject({ n: 2, sent: 0 });
  });

  it('sends the line with the most unsent, counts arrivals and losses, and keeps done lines until clearDone', () => {
    const o = new Orders(), ore = { kind: 'ore', slot: 1 } as const;
    o.add(4, basalt, 1, ctx());
    o.add(4, ore, 2, ctx());
    const [a, b] = o.lines.map((l) => l.id);
    expect(o.next(4)!.id).toBe(b);
    expect(o.next(4, (l) => l.id !== b)!.id).toBe(a);
    expect(o.next(5)).toBeNull();
    o.onSent(b);
    expect(o.next(4)!.id).toBe(a);
    o.onLost(b);
    expect(o.get(b)!.sent).toBe(0);
    o.onLost(b);
    expect(o.get(b)!.sent).toBe(0);
    o.onSent(a);
    o.onArrived(a);
    o.onArrived(a);
    expect(o.get(a)).toMatchObject({ sent: 1, aboard: 1 });
    expect(o.open().map((l) => l.id)).toEqual([b]);
    const rev = o.revision;
    o.clearDone();
    expect(o.lines.map((l) => l.id)).toEqual([b]);
    expect(o.revision).toBeGreaterThan(rev);
  });

  it('cancels what a unit taken back had not sent, and finishes its line as riders arrive or are lost', () => {
    const o = new Orders();
    o.add(4, basalt, 3, ctx());
    o.add(5, basalt, 3, ctx());
    const id = o.lines[0].id;
    o.onSent(id);
    o.onSent(id);
    o.dropUnit(4);
    expect(o.lines.map((l) => [l.unit, l.n, l.sent, l.gone ?? false])).toEqual([[4, 2, 2, true], [5, 3, 0, false]]);
    expect(o.pendingKg()).toBeCloseTo(5 * KG, 6);
    // One lost: no unit can resend it, so it is no longer ordered and its room is free.
    o.onLost(id);
    expect(o.get(id)).toMatchObject({ n: 1, sent: 1, aboard: 0 });
    expect(o.next(4)).toBeNull();
    expect(o.pendingKg()).toBeCloseTo(4 * KG, 6);
    o.onArrived(id);
    expect(o.open().map((l) => l.unit)).toEqual([5]);
    expect(o.pendingKg()).toBeCloseTo(3 * KG, 6);
    o.clearDone();
    expect(o.get(id)).toBeNull();
    // A gone line with everything lost goes.
    o.onSent(o.lines[0].id);
    o.dropUnit(5);
    o.onLost(o.lines[0].id);
    expect(o.lines).toEqual([]);
  });

  it('saves and loads its lines, refusing a corrupt record', () => {
    const o = new Orders();
    o.add(4, basalt, 3, ctx());
    o.add(4, { kind: 'ore', slot: 2 }, 1, ctx({ kg: 250 }));
    o.onSent(o.lines[0].id);
    const j = JSON.parse(JSON.stringify(o.toJSON()));
    const back = Orders.fromJSON(j);
    expect(back.toJSON()).toEqual(o.toJSON());
    expect(back.add(4, basalt, 1, ctx())).toBeNull();
    expect(back.lines).toHaveLength(2);
    const bad = (f: (x: typeof j) => void) => {
      const c = structuredClone(j);
      f(c);
      return () => Orders.fromJSON(c);
    };
    expect(bad((c) => (c.lines[0].sent = 9))).toThrow('Orders are corrupt');
    expect(bad((c) => (c.lines[0].aboard = 2))).toThrow();
    expect(bad((c) => (c.lines[0].item = { kind: 'item', id: 'pack' }))).toThrow();
    expect(bad((c) => (c.lines[1].id = c.lines[0].id))).toThrow();
    expect(bad((c) => (c.lines[0].id = c.nextId))).toThrow();
  });

  it('names items as the stacks do, and reads their kg and count from a store', () => {
    const s = new BlockCargo(100000);
    s.add(basalt, KG);
    s.add(basalt, KG);
    s.add({ kind: 'ore', slot: 3 }, 200);
    s.add({ kind: 'ore', slot: 3 }, 400);
    expect([heldIn(s, basalt), heldIn(s, { kind: 'ore', slot: 3 }), heldIn(s, { kind: 'block', material: REGOLITH })]).toEqual([2, 2, 0]);
    expect([kgIn(s, basalt), kgIn(s, { kind: 'ore', slot: 3 }), kgIn(s, { kind: 'ore', slot: 9 })]).toEqual([KG, 300, 0]);
    expect([orderItemKey(basalt), orderItemKey({ kind: 'ore', slot: 3 })]).toEqual([`block:${BASALT}`, 'ore:3']);
    expect(orderItemOf(JSON.parse(JSON.stringify(s.stacks[1].item)))).toEqual({ kind: 'ore', slot: 3 });
    expect(orderItemOf({ kind: 'item', id: 'pack' })).toBeNull();
  });
});
