import { describe, expect, it } from 'vitest';
import { BlockCargo } from '../../src/game/cargo';
import { formatMass, itemKg } from '../../src/game/mass';
import { NO_BELT, NOT_A_COUNT, Orders, WAIT_HOLD_FULL, WAIT_NO_BELT, type OrderItem } from '../../src/game/orders';
import { NO_UNIT, NOT_NOW, TAKEN_BACK, picKey, storesPanelState, storesSource, structureKey, type StoresUnit, type StoresWorld } from '../../src/game/storesPanel';
import { BASALT, BRICK, GLASS } from '../../src/geology/materials';

const block = (material: number): OrderItem => ({ kind: 'block', material });
const ore = (slot: number): OrderItem => ({ kind: 'ore', slot });
const NAMES: Record<number, string> = { [BRICK]: 'Brick', [GLASS]: 'Glass', [BASALT]: 'Basalt' };
const nameOf = (it: OrderItem) => (it.kind === 'block' ? `${NAMES[it.material]} block` : `Ore ${it.slot}`);

function store(...fill: [OrderItem, number, number?][]): BlockCargo {
  const c = new BlockCargo(40000);
  for (const [it, n, kg] of fill) for (let i = 0; i < n; i++) c.add(it, kg ?? itemKg(it));
  return c;
}

/** Three units as on the storyboard: two that can send, a third with no belt to the port. */
function world(o: { free?: number; room?: boolean; orders?: Orders | null; inClaw?: (unit: number, line: number) => number } = {}) {
  const units: StoresUnit[] = [
    { id: 4, name: 'Unit 1', store: store([block(BASALT), 2], [block(BRICK), 6]), canSend: true },
    { id: 7, name: 'Unit 2', store: store([block(GLASS), 4], [ore(1), 3, 50]), canSend: true },
    { id: 9, name: 'Unit 3', store: store([block(BASALT), 1]), canSend: false },
  ];
  let changes = 0;
  const orders = o.orders === undefined ? new Orders() : o.orders;
  const w: StoresWorld = {
    orders: () => orders,
    units: () => units,
    holdFreeKg: () => o.free ?? 40000,
    sendRoom: () => o.room ?? true,
    inClaw: o.inClaw ?? (() => 0),
    nameOf,
    commodities: () => ['iron'],
    changed: () => changes++,
  };
  return { units, orders: orders as Orders, w, src: storesSource(w), changes: () => changes };
}

describe('the stores panel state', () => {
  it('shows each unit as pictures with counts and fill, and greys a unit with no belt to the port', () => {
    const { src } = world();
    const s = src.view(null, null)!;
    expect(s.units.map((u) => u.name)).toEqual(['Unit 1', 'Unit 2', 'Unit 3']);
    expect(s.units.map((u) => u.greyed)).toEqual([false, false, true]);
    expect(s.units.map((u) => u.why)).toEqual([null, null, 'No belt to the port']);
    expect(s.units[0].pics.map((p) => [p.name, p.count])).toEqual([['Basalt block', 2], ['Brick block', 6]]);
    expect(s.units[1].pics[1]).toMatchObject({ item: ore(1), name: 'Ore 1', count: 3 });
    const kg = 2 * itemKg(block(BASALT)) + 6 * itemKg(block(BRICK));
    expect(s.units[0].fill).toBeCloseTo(kg / 40000, 9);
    expect(s.units[0].kgText).toContain(' / 40 t');
    expect(s.lines).toEqual([]);
    expect(s.holdText).toBe('hold: 40 t free');
    expect(s.fitsText).toBeNull();
    expect(s.note).toBeNull();
  });

  it('orders one on a click and five on a Shift-click, merged into one line, and marks the picture', () => {
    const { src, changes } = world();
    expect(src.add(4, block(BRICK), 1)).toEqual({ note: null, refused: false });
    expect(src.add(4, block(BRICK), 5)).toEqual({ note: null, refused: false });
    expect(changes()).toBe(2);
    const s = src.view(picKey(4, block(BRICK)), null)!;
    expect(s.lines).toHaveLength(1);
    expect(s.lines[0].text).toBe('Brick block ×6 · Unit 1');
    expect(s.lines[0].massText).toBe(formatMass(6 * itemKg(block(BRICK))));
    expect(s.lines[0].state).toBe('0 aboard · 0 on the belt');
    const pic = s.units[0].pics[1];
    expect(pic).toMatchObject({ ordered: 6, hot: true, bad: false });
    expect(s.units[0].pics[0].hot).toBe(false);
    expect(s.fitsText).toBe(`Fits: ${formatMass(6 * itemKg(block(BRICK)))} of 40 t free`);
  });

  it('takes one off on a right-click and cancels what is unsent on a right-click on the line', () => {
    const { src, orders } = world();
    src.add(4, block(BRICK), 3);
    expect(src.less(4, block(BRICK))).toBe(true);
    expect(orders.lines[0].n).toBe(2);
    orders.onSent(orders.lines[0].id);
    src.cancel(orders.lines[0].id);
    expect(orders.lines[0]).toMatchObject({ n: 1, sent: 1 });
    expect(src.less(4, block(BRICK))).toBe(false);
    expect(src.view(null, null)!.lines[0].state).toBe('0 aboard · 1 on the belt');
  });

  it('counts a line as it goes: on the belt, waiting for the hold, all aboard', () => {
    const { src, orders } = world({ room: false });
    src.add(7, block(GLASS), 3);
    const id = orders.lines[0].id;
    expect(src.view(null, null)!.lines[0]).toMatchObject({ state: WAIT_HOLD_FULL, cls: 'wait' });
    expect(WAIT_HOLD_FULL).toBe('waiting: hold full');
    orders.onSent(id);
    orders.onSent(id);
    orders.onArrived(id);
    // One still unsent and no room in the hold: it waits.
    expect(src.view(null, null)!.lines[0].state).toBe('waiting: hold full');
    orders.onSent(id);
    // Everything sent: it rides, whatever the hold's room.
    expect(src.view(null, null)!.lines[0]).toMatchObject({ state: '1 aboard · 2 on the belt', cls: '' });
    orders.onArrived(id);
    orders.onArrived(id);
    expect(src.view(null, null)!.lines[0]).toMatchObject({ state: 'all aboard', cls: 'done' });
  });

  it('with room in the hold, a line with items to send is on its way, not waiting', () => {
    const { src, orders } = world({ room: true });
    src.add(7, block(GLASS), 2);
    orders.onSent(orders.lines[0].id);
    expect(src.view(null, null)!.lines[0]).toMatchObject({ state: '0 aboard · 1 on the belt', cls: '' });
  });

  it('refuses a greyed unit, more than a unit holds, more than fits the hold, and a bad count; a refusal flashes its picture red', () => {
    const brickKg = itemKg(block(BRICK));
    const { src, changes } = world({ free: 2.5 * brickKg });
    const no = (note: string) => ({ note, refused: true });
    expect(src.add(9, block(BASALT), 1)).toEqual(no(NO_BELT));
    expect(src.add(4, block(BRICK), 2)).toEqual({ note: null, refused: false });
    expect(src.add(4, block(BRICK), 1)).toEqual(no(`Too heavy: ${formatMass(0.5 * brickKg)} free in the hold`));
    expect(src.add(4, block(BRICK), 0)).toEqual(no(NOT_A_COUNT));
    expect(src.add(99, block(BRICK), 1)).toEqual(no(NO_UNIT));
    expect(changes()).toBe(1);
    const key = picKey(9, block(BASALT));
    const s = src.view(key, { key, text: NO_BELT, red: true })!;
    expect(s.units[2].pics[0]).toMatchObject({ bad: true, hot: true });
    expect(s.note).toBe(NO_BELT);
    // Once the red has faded the text stays.
    const later = src.view(key, { key, text: NO_BELT, red: false })!;
    expect(later.units[2].pics[0].bad).toBe(false);
    expect(later.note).toBe(NO_BELT);
  });

  it('tops a line up to what a unit holds on a Shift-click, saying so without refusing; refuses when none more can be added', () => {
    const { src, orders, changes } = world();
    // Unit 1 holds 2 basalt: one, then five more.
    expect(src.add(4, block(BASALT), 1)).toEqual({ note: null, refused: false });
    expect(src.add(4, block(BASALT), 5)).toEqual({ note: 'Only 2 in Unit 1', refused: false });
    expect(orders.lines[0].n).toBe(2);
    expect(src.add(4, block(BASALT), 1)).toEqual({ note: 'Only 2 in Unit 1', refused: true });
    expect(orders.lines[0].n).toBe(2);
    expect(changes()).toBe(2);
  });

  it("counts an ordered item in the unit's claw as still held, so one more is not refused during a hand-out", () => {
    let claw = 0;
    const { src, orders, units } = world({ inClaw: (unit, line) => (unit === 4 && line === orders.lines[0]?.id ? claw : 0) });
    // Unit 1 holds 2 basalt; 1 ordered, and its arm takes it out of the store into its claw.
    expect(src.add(4, block(BASALT), 1)).toEqual({ note: null, refused: false });
    units[0].store.take(BASALT);
    claw = 1;
    expect(src.add(4, block(BASALT), 1)).toEqual({ note: null, refused: false });
    expect(orders.lines[0].n).toBe(2);
    expect(src.add(4, block(BASALT), 1)).toEqual({ note: 'Only 2 in Unit 1', refused: true });
  });

  it('says a line waits for a belt to the port, not for room in the hold, when its unit cannot send', () => {
    const { src, orders, units } = world({ room: false });
    src.add(4, block(BRICK), 2);
    expect(src.view(null, null)!.lines[0]).toMatchObject({ state: WAIT_HOLD_FULL, cls: 'wait' });
    // Its belt to the port taken away (or the port gone): the unit can no longer send.
    units[0].canSend = false;
    expect(src.view(null, null)!.lines[0]).toMatchObject({ state: WAIT_NO_BELT, cls: 'wait' });
    expect(WAIT_NO_BELT).toBe('waiting: no belt to the port');
    // With everything sent it rides, whatever the unit can do now.
    orders.onSent(orders.lines[0].id);
    orders.onSent(orders.lines[0].id);
    expect(src.view(null, null)!.lines[0].state).toBe('0 aboard · 2 on the belt');
  });

  it('names a taken-back unit "taken back" on its line', () => {
    const { src, orders, units } = world();
    src.add(7, block(GLASS), 2);
    orders.onSent(orders.lines[0].id);
    orders.dropUnit(7);
    units.splice(1, 1);
    const s = src.view(null, null)!;
    expect(s.units.map((u) => u.name)).toEqual(['Unit 1', 'Unit 3']);
    expect(s.lines[0].text).toBe(`Glass block ×1 · ${TAKEN_BACK}`);
    // A line naming a unit missing without being marked gone says the same.
    const s2 = storesPanelState({ units: [], orders, holdFreeKg: 0, sendRoom: () => true, nameOf });
    expect(s2.lines[0].text).toBe('Glass block ×1 · taken back');
  });

  it('clears done lines when the panel opens', () => {
    const { src, orders } = world();
    src.add(4, block(BRICK), 1);
    src.add(7, block(GLASS), 2);
    const brick = orders.lines[0].id;
    orders.onSent(brick);
    orders.onArrived(brick);
    expect(src.view(null, null)!.lines.map((l) => l.state)).toEqual(['all aboard', '0 aboard · 0 on the belt']);
    src.opened();
    expect(src.view(null, null)!.lines.map((l) => l.text)).toEqual(['Glass block ×2 · Unit 2']);
  });

  it('shows nothing and orders nothing with no visit', () => {
    const { src } = world({ orders: null });
    expect(src.view(null, null)).toBeNull();
    expect(src.add(4, block(BRICK), 1)).toEqual({ note: NOT_NOW, refused: true });
    expect(src.less(4, block(BRICK))).toBe(false);
    expect(() => src.opened()).not.toThrow();
  });

  it('keeps the structure key through live changes and changes it when lines, units or pictures change', () => {
    const { src, orders, units } = world({ room: true });
    src.add(4, block(BRICK), 3);
    const id = orders.lines[0].id;
    const before = src.view(null, null)!, k = structureKey(before);
    // An item sent and one arriving, a hot picture, a refusal's red, the hold's free room: live, not structure.
    orders.onSent(id);
    orders.onArrived(id);
    const key = picKey(4, block(BRICK));
    const live = src.view(key, { key, text: NO_BELT, red: true })!;
    expect(JSON.stringify(live)).not.toBe(JSON.stringify(before));
    expect(live.lines[0].state).toBe('1 aboard · 0 on the belt');
    expect(structureKey(live)).toBe(k);
    // A new line changes it.
    src.add(7, block(GLASS), 1);
    const added = structureKey(src.view(null, null)!);
    expect(added).not.toBe(k);
    // So does a unit's new picture, and a unit gone.
    units[0].store.add(block(GLASS), itemKg(block(GLASS)));
    const pic = structureKey(src.view(null, null)!);
    expect(pic).not.toBe(added);
    units.splice(2, 1);
    expect(structureKey(src.view(null, null)!)).not.toBe(pic);
  });
});
