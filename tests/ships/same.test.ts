import { describe, expect, it } from 'vitest';
import { NO_PARTS, SHIPS, shipSpec } from '../../src/data/ships';
import { Flight, type FlightInput, type FlightWorld } from '../../src/game/flight';
import { Voyage, type Hands } from '../../src/space/voyage';

const W: FlightWorld = { gravity: 1.62, air: true, wind: { x: 0.4, z: -0.2 }, solid: (_x, y) => -y, ground: () => 0 };

/** A minute of the same keys, up and about, and where it leaves her. */
export function flown(steering: number, cargo: number): number[] {
  const f = new Flight(shipSpec('basic', { ...NO_PARTS(), steering }));
  for (let i = 0; i < 1500; i++) {
    const s = i / 60, k: FlightInput = { engine: s < 6 || (s * 1.3) % 2 < 0.8, forward: Math.sign(Math.sin(s * 1.1)) * Number(s % 3 < 1), right: Math.sign(Math.cos(s * 0.7)) * Number(s % 4 < 1), left: s % 5 < 0.5 ? 1 : 0 };
    f.step(1 / 60, k, W, cargo);
  }
  return [f.x, f.y, f.z, f.vx, f.vy, f.vz, f.yaw, f.tiltF, f.tiltR, f.throttle, f.fuel];
}
export function sailed(): number[] {
  const v = new Voyage([], () => 120);
  v.leave();
  for (let i = 0; i < 3000; i++) {
    const s = i / 60, k: Hands = { engine: s > 3 && s < 14, pitch: s < 2 ? 1 : 0, yaw: s > 20 && s < 26 ? -1 : 0, roll: s > 15 && s < 17 ? 1 : 0, side: s > 30 && s < 34 ? 1 : 0, up: s > 32 && s < 33 ? -1 : 0, back: s > 36 && s < 44 };
    v.step(1 / 60, k);
  }
  return [...v.p.toArray(), ...v.v.toArray(), ...v.q.toArray(), v.fuel, v.time];
}

describe('the two ships you know fly to the last digit as before the others came (ship looks design)', () => {
  it('the Pioneer', () => {
    expect(SHIPS.basic.price).toBe(2000);
    expect([flown(0, 0), flown(1, 20_000)]).toMatchInlineSnapshot(`
      [
        [
          93.36388553691985,
          267.2183837582538,
          -325.1216095174888,
          -0.9627179565137574,
          10.472553472415829,
          -16.859639353002535,
          2.1755025810836153,
          0.5635138701340806,
          -0.12480245233591053,
          1,
          0.8561080726257128,
        ],
        [
          18.09229225151793,
          150.07606369585008,
          -10.998131823020113,
          1.301684401660348,
          2.6593156348933467,
          -0.6794434839976995,
          2.1449999999999974,
          0.6125847835897028,
          -0.34347125512682053,
          1,
          0.8561080726256792,
        ],
      ]
    `);
  });
  it('the Mothership', () => {
    expect(sailed()).toMatchInlineSnapshot(`
      [
        164.17180775925277,
        2.6914300982392545,
        20.692618207169957,
        -0.02753065549950664,
        0.060877803952048844,
        0.43923304696061083,
        -0.061784054937073764,
        0.24259199812796858,
        -0.5389271403683331,
        0.8042943431196216,
        691.4576284432085,
        49.999999999998444,
      ]
    `);
  });
});
