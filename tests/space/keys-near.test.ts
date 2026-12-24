import { expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { bodyOf } from '../../src/space/system';
import { Voyage } from '../../src/space/voyage';
import { KeyPilot } from './keyPilot';

it.each(['giant-1004', 'ice-1005', 'asteroid-1003', 'moon-1001'])('%s is flown to with the keys, empty, and home again with a full hold, on one tank', (id) => {
  let cargo = 0;
  const y = new Voyage([], () => cargo, 3000);
  for (const to of [id, 'station']) {
    y.setTarget(bodyOf(y.bodies, to)!);
    y.leave();
    const k = new KeyPilot(T.voyage.cruise[to === 'giant-1004' ? 1 : 0]), t0 = y.time, tank = y.fuel;
    let hit = '';
    while (y.mode !== 'dock' && y.mode !== 'orbit' && !hit && y.time - t0 < 1500) {
      const e = y.step(0.05, k.look(y));
      if (e?.kind === 'hit') hit = e.at.id;
    }
    expect([hit, y.at.id]).toEqual(['', to]);
    const min = (y.time - t0) / 60;
    console.log(`${to} ${cargo} t: ${min.toFixed(1)} min, ${Math.round(tank - (y.at.R ? y.fuel : 0))} t`);
    expect(min).toBeLessThan(15);
    cargo = T.voyage.hold / 1000;
  }
});
