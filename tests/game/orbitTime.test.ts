import { describe, expect, it } from 'vitest';
import { GameSession } from '../../src/game/session';

/** A session with only what the clock in orbit touches. */
function up(o: { mode?: string; leg?: string; planet?: boolean; caughtUp?: boolean; over?: boolean } = {}) {
  const g: any = Object.create(GameSession.prototype);
  Object.assign(g, {
    voyage: { mode: o.mode ?? 'orbit' }, ship: { leg: { kind: o.leg ?? 'away' } }, planet: o.planet === false ? null : {}, site: o.planet === false ? null : { at: 40 },
    caughtUp: o.caughtUp ?? true, time: 100, skyClock: 700, crew: { over: o.over ?? false }, ended: null,
  });
  Object.defineProperty(g, 'over', { value: o.over ?? false });
  return g;
}

describe('time goes on while she circles', () => {
  it('the clock and the sky of the world below go on together', () => {
    const g = up();
    for (let i = 0; i < 300; i++) g.passInOrbit(10);
    expect(g.time).toBeCloseTo(3100, 6);
    expect(g.skyClock - g.time).toBeCloseTo(600, 6);
  });

  it('the base below is left alone from the moment she took you up, and is run through it later', () => {
    const g = up();
    g.passInOrbit(10);
    g.passInOrbit(10);
    expect(g.caughtUp).toBe(false);
    expect(g.site.at).toBe(100);
  });

  it('a base that had not yet caught up keeps the moment it stopped at', () => {
    const g = up({ caughtUp: false });
    g.passInOrbit(10);
    expect(g.site.at).toBe(40);
  });

  it('with no world open, the clock alone', () => {
    const g = up({ planet: false });
    g.passInOrbit(10);
    expect([g.time, g.skyClock]).toEqual([110, 700]);
  });

  it('not on the ground, not under way (her own clock leads), not at the station, not when it is over', () => {
    for (const g of [up({ leg: 'ground' }), up({ mode: 'fly' }), up({ mode: 'dock' }), up({ over: true })]) {
      g.passInOrbit(10);
      expect(g.time).toBe(100);
    }
  });
});
