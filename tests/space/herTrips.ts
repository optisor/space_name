import { expect, it } from 'vitest';
import { herFrame, NO_STEPS } from '../../src/data/prices';
import { HULLS, type HullId } from '../../src/data/ships';
import { Autopilot } from '../../src/space/guide';
import { bodyOf } from '../../src/space/system';
import { Voyage } from '../../src/space/voyage';

function trip(hull: HullId, mode: 'fast' | 'save', from: string, to: string, cargo: number): void {
  const y = new Voyage([], () => cargo, 3000, herFrame(NO_STEPS(), hull)), a = new Autopilot(mode);
  y.place(from);
  y.setTarget(bodyOf(y.bodies, to)!);
  const t0 = y.time, at = `${hull} ${mode} ${from} → ${to}, ${cargo} t`;
  y.leave();
  let hit = '';
  while (y.mode === 'fly' && !hit && y.time - t0 < 3000) {
    const e = y.step(0.1, a.look(y));
    if (e?.kind === 'hit') hit = e.at.id;
  }
  console.log(`${at}: ${((y.time - t0) / 60).toFixed(1)} min, ${y.fuel.toFixed(0)} t left`);
  expect([hit, y.mode, y.at.id], at).toEqual(['', 'arrive', to]);
}

/** Her autopilot takes her to every kind of world, fast and empty, and home, saving fuel and full. A file for each ship, to run side by side. */
export function fliesHer(hull: HullId): void {
  it.each(['moon-1001', 'storm-1002', 'asteroid-1003', 'giant-1004', 'ice-1005'])(`the autopilot flies the ${HULLS[hull].name} to %s and home`, (id) => {
    trip(hull, 'fast', 'station', id, 0);
    trip(hull, 'save', id, 'station', HULLS[hull].hold / 1000);
  }, 60_000);
}
