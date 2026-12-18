import { describe, expect, it } from 'vitest';
import { LiftCage } from '../../src/game/lift';
import { LIFT_HERE_NOW, NOT_ENOUGH_POWER, NO_POWER, NO_STOP, liftPanelState, sendTo, liftSource, liftStructureKey, stopName } from '../../src/game/liftPanel';

describe('the lift panel', () => {
  const stops = [-15, -7, 0];

  it('names the top stop Surface and the others by whole metres below it', () => {
    expect(stopName(0, 0)).toBe('Surface');
    expect(stopName(-7, 0)).toBe('−7 m');
    expect(stopName(-15, 0)).toBe('−15 m');
    expect(stopName(3, 12)).toBe('−9 m');
  });

  it('lists the stops top first, marks the one the cage is at and the one it is going to', () => {
    const s = liftPanelState(stops, { y: -7, target: null }, true);
    expect(s.stops.map((t) => t.name)).toEqual(['Surface', '−7 m', '−15 m']);
    expect(s.stops.map((t) => t.here)).toEqual([false, true, false]);
    expect(s.stops.every((t) => !t.going)).toBe(true);
    expect(s.power).toBeNull();
    const moving = liftPanelState(stops, { y: -3.2, target: 0 }, true);
    expect(moving.stops.map((t) => t.going)).toEqual([true, false, false]);
    expect(moving.stops.map((t) => t.here)).toEqual([false, false, false]);
    expect(liftPanelState(stops, { y: -7, target: null }, false).power).toBe(NO_POWER);
    expect(liftPanelState(stops, { y: -7, target: null }, false, NOT_ENOUGH_POWER).power).toBe('Not enough power');
  });

  it('keeps its structure while only the marks change', () => {
    expect(liftStructureKey(liftPanelState(stops, { y: -7, target: null }, true)))
      .toBe(liftStructureKey(liftPanelState(stops, { y: 0, target: -15 }, false)));
    expect(liftStructureKey(liftPanelState([-15, 0], { y: 0, target: null }, true)))
      .not.toBe(liftStructureKey(liftPanelState(stops, { y: 0, target: null }, true)));
  });

  it('a click sets the cage going to that stop; refused without power or when not riding', () => {
    const cage = new LiftCage(-15);
    let powered = true, riding = true;
    const src = liftSource({ ride: () => (riding ? { stops, cage, powered } : null) });
    expect(src.view()?.stops[2].here).toBe(true);
    expect(src.choose(0)).toBeNull();
    expect(cage.target).toBe(0);
    expect(src.view()?.stops[0].going).toBe(true);
    cage.target = null;
    powered = false;
    expect(src.choose(-7)).toBe(NO_POWER);
    expect(cage.target).toBeNull();
    // A cage that lost its power on the way gives up its stop at a click: it no longer holds its rider in.
    cage.target = 0;
    expect(src.choose(0)).toBe(NO_POWER);
    expect(cage.target).toBeNull();
    riding = false;
    expect(src.view()).toBeNull();
    expect(src.choose(-7)).not.toBeNull();
    expect(cage.target).toBeNull();
    // A height that is no stop is refused.
    riding = powered = true;
    expect(src.choose(-3)).not.toBeNull();
    expect(cage.target).toBeNull();
  });
});

describe('sending a cage from outside (equipment screens)', () => {
  const stops = [-15, -7, 0];

  it('sends it to a stop, or says why not', () => {
    const cage = new LiftCage(-15);
    expect(sendTo({ stops, cage, powered: true }, 0)).toBeNull();
    expect(cage.target).toBe(0);
    const c2 = new LiftCage(-15);
    c2.target = -7;
    expect(sendTo({ stops, cage: c2, powered: false }, 0)).toBe(NO_POWER);
    expect(c2.target).toBe(-7);
    expect(sendTo({ stops, cage: c2, powered: false, why: NOT_ENOUGH_POWER }, 0)).toBe(NOT_ENOUGH_POWER);
    expect(sendTo({ stops, cage: new LiftCage(-15), powered: true }, -3)).toBe(NO_STOP);
    const c3 = new LiftCage(-7);
    expect(sendTo({ stops, cage: c3, powered: true }, -7)).toBe(LIFT_HERE_NOW);
    expect(c3.target).toBeNull();
    expect(LIFT_HERE_NOW).toBe('The lift is here');
  });
});
