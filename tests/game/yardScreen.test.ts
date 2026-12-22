import { describe, expect, it } from 'vitest';
import { Base } from '../../src/game/base';
import { pieceScreenState, pieceStructureKey } from '../../src/game/pieceScreen';
import { pieceStatus, type StatusWorld } from '../../src/game/pieceStatus';
import { NO_OUT, askYard, yardView } from '../../src/game/yardScreen';

const w: StatusWorld = { sun: 1, holdIce: 0, nameOf: (i) => (i.kind === 'block' ? `Rock ${i.material}` : 'Ore'), armDoing: () => 'idle', lift: () => ({ y: 0, target: null, stops: [] }) };
const name = (i: { kind: string; material?: number }) => (i.kind === 'block' ? `Rock ${i.material}` : 'Ore');
function yard() {
  const b = new Base(), m = b.add({ kind: 'yardarm', x: 0.5, y: 0, z: 0.5, yaw: 0, legs: [0, 0, 0, 0] }), y = b.yards.get(m.id)!;
  const l = y.looks[0];
  l.blocks = 12;
  l.own = 3;
  l.top = 2;
  l.counts.set(3, 12);
  l.loose.set(3, 12);
  return { b, m, y };
}

describe("the storage yard's computer", () => {
  it('shows each place from above, what is held, and whether a belt leaves the tray', () => {
    const { y } = yard(), v = yardView(y, false, name, () => 0x123456);
    expect(v.places).toHaveLength(7);
    expect(v.places[0]).toMatchObject({ colour: 0x123456, name: 'Rock 3', text: '2 m' });
    expect(v.places[1]).toMatchObject({ colour: null, name: 'Empty' });
    expect(v.things).toMatchObject([{ key: 'b3', count: 12, ready: 12 }]);
    expect(v.out).toBe(false);
    expect(v.sending).toBeNull();
  });

  it('sends only with a belt out, one request at a time', () => {
    const { b, m, y } = yard(), item = { kind: 'block', material: 3 } as const;
    expect(askYard(b, m.id, false, item, 9)).toBe(NO_OUT);
    expect(askYard(b, m.id, true, item, 9)).toBeNull();
    expect(y.request).toEqual({ item, left: 9 });
    expect(askYard(b, m.id, true, item, 1)).toMatch(/Still sending/);
    y.cancel();
    expect(askYard(b, m.id, true, { kind: 'block', material: 9 }, 1)).toMatch(/None/);
  });

  it('says on its post what it holds and that it has no power, and has a switch and the yard part on its full screen', () => {
    const { b, m, y } = yard(), st = pieceStatus(b, m.id, w)!;
    expect(st.name).toBe('Storage yard 1');
    expect(st.world.map((l) => l.text)).toContain('Blocks 12 / 1890');
    expect(st.world[1].warn).toBe(true);
    expect(st.world.length).toBeLessThanOrEqual(4);
    const s = pieceScreenState(m.id, st, b.settingsOf(m.id)!, null, yardView(y, true, name, () => 0));
    expect(s.rows.map((r) => r.label)).toEqual(['Mode', 'Priority']);
    expect(pieceStructureKey(s)).toContain('|y');
    b.setSetting(m.id, 'mode', 'off');
    expect(pieceStatus(b, m.id, w)!.world[1]).toEqual({ text: 'Switched off' });
  });
});
