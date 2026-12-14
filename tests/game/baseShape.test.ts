import { describe, expect, it } from 'vitest';
import { BaseShape, NO_SHAPE, hullIn, roomIn, solidIn, type ShapeModule } from '../../src/game/baseShape';
import { Player, type MoveEnv, type MoveInput, type Solidity } from '../../src/game/player';

const FLAT: Solidity = (_x, y) => -y;
const at = (kind: ShapeModule['kind'], x: number, y: number, z: number, open: boolean[] = [], yaw = 0): ShapeModule => ({ kind, x, y, z, yaw, open });
const walk = (pl: Player, s: Solidity, yaw: number, seconds: number): void => {
  const input: MoveInput = { forward: 1, strafe: 0, run: false, jump: false, yaw };
  const env: MoveEnv = { gravity: 1.6, wind: { x: 0, z: 0 }, roofed: true };
  for (let i = 0; i < seconds * 60; i++) pl.step(1 / 60, input, env, s);
};

describe('module shapes in their own frame', () => {
  it('gives the habitat a floor, a wall, a dome and a room', () => {
    const shut = [false, false];
    expect(solidIn('habitat', shut, 0, -0.1, 0)).toBe(true);    // floor
    expect(solidIn('habitat', shut, 0, 1, 0)).toBe(false);      // room
    expect(solidIn('habitat', shut, 3.4, 0.5, 0)).toBe(true);   // wall
    expect(solidIn('habitat', shut, 3.6, 0.5, 0)).toBe(false);  // outside
    expect(solidIn('habitat', shut, 0, 3.0, 0)).toBe(false);    // under the dome
    expect(solidIn('habitat', shut, 0, 3.5, 0)).toBe(true);     // the dome's roof
    expect(roomIn('habitat', 0, 1, 0)).toBe(true);
    expect(roomIn('habitat', 3.4, 1, 0)).toBe(false);
  });

  it('opens a habitat door only where its port is joined', () => {
    expect(solidIn('habitat', [false, false], 0, 1, 3.4)).toBe(true);
    expect(solidIn('habitat', [false, true], 0, 1, 3.4)).toBe(false);
    expect(solidIn('habitat', [false, true], 0, 1, -3.4)).toBe(true);
    expect(solidIn('habitat', [false, true], 0.6, 1, 3.4)).toBe(true);  // beside the door
    expect(solidIn('habitat', [false, true], 0, 2.2, 3.4)).toBe(true);  // over it
    expect(roomIn('habitat', 0, 1, 3.4)).toBe(true);                    // the doorway counts as inside
  });

  it('gives tubes walls, a roof and end doors', () => {
    expect(solidIn('corridor', [true, false], 0, 1, 0)).toBe(false);
    expect(solidIn('corridor', [true, false], 1.0, 1, 0)).toBe(true);
    expect(solidIn('corridor', [true, false], 0, 2.1, 0)).toBe(true);
    expect(solidIn('corridor', [true, false], 0, -0.1, 0)).toBe(true);
    expect(solidIn('corridor', [true, false], 0, 1, -1.9)).toBe(false);
    expect(solidIn('corridor', [true, false], 0, 1, 1.9)).toBe(true);
    expect(solidIn('corridor', [true, false], 0.7, 1, -1.9)).toBe(true);
    // The airlock's door 0 is its inner end (−z), door 1 its outer end.
    expect(solidIn('airlock', [true, false], 0, 1, -1.2)).toBe(false);
    expect(solidIn('airlock', [true, false], 0, 1, 1.2)).toBe(true);
    expect(roomIn('corridor', 0, 1, 1.9)).toBe(true);
    expect(roomIn('airlock', 0, 1, 0)).toBe(true);
  });

  it('makes machines solid and leaves room under the solar panel', () => {
    expect(solidIn('generator', [], 0, 1, 0)).toBe(true);
    expect(solidIn('generator', [], 0, -0.1, 0)).toBe(false);   // on legs: open under it
    expect(solidIn('extractor', [], 1.2, 2.4, 1.2)).toBe(true);
    expect(solidIn('solar', [], 0, 1, 0)).toBe(true);           // the mast
    expect(solidIn('solar', [], 1, 1, 0)).toBe(false);          // under the panel
    expect(solidIn('solar', [], 1, 2.5, 0)).toBe(true);         // the panel
    expect(roomIn('generator', 0, 1, 0)).toBe(false);
  });

  it('tells the hull a module takes up', () => {
    expect(hullIn('habitat', 0, 3.0, 0)).toBe(true);
    expect(hullIn('habitat', 3.4, 3.4, 0)).toBe(false);   // outside the dome
    expect(hullIn('corridor', 1.0, 2.1, 1.9)).toBe(true);
    expect(hullIn('solar', 1, 1, 0)).toBe(false);
    expect(hullIn('generator', 0, -0.1, 0)).toBe(false);
  });
});

describe('the base shape in the world', () => {
  it('places and turns modules', () => {
    // Turned a quarter, the habitat's +z port faces +x.
    const s = new BaseShape([at('habitat', 10, 5, 20, [false, true], Math.PI / 2)]);
    expect(s.solid(13.4, 6, 20)).toBe(false);
    expect(s.solid(6.6, 6, 20)).toBe(true);
    expect(s.solid(10, 6, 23.4)).toBe(true);
    expect(s.solid(10, 6, 20)).toBe(false);
    expect(s.room(10, 6, 20)).toBe(0);
    expect(s.room(30, 6, 20)).toBe(-1);
    expect(s.count).toBe(1);
  });

  it('adds itself over the world', () => {
    const s = new BaseShape([at('generator', 0, 0.2, 0)]);
    const world: Solidity = () => -1;
    expect(s.over(world)(0, 1, 0)).toBe(1);
    expect(s.over(world)(5, 1, 0)).toBe(-1);
    expect(Number.isNaN(s.over(() => NaN)(5, 1, 0))).toBe(true);
    expect(NO_SHAPE.solid(0, 0, 0)).toBe(false);
    expect(NO_SHAPE.room(0, 0, 0)).toBe(-1);
  });

  it('lets a walker go down a corridor into the habitat and keeps them inside its wall', () => {
    const s = new BaseShape([at('habitat', 0, 0.4, 0, [false, true]), at('corridor', 0, 0.4, 5.5, [true, true])]);
    const solid = s.over(FLAT);
    const pl = new Player(0, 0.45, 6.5);
    walk(pl, solid, 0, 3); // toward −z
    expect(pl.z).toBeLessThan(-2.5);
    expect(pl.z).toBeGreaterThan(-3.3);
    expect(pl.y).toBeCloseTo(0.4, 2);
    expect(s.room(pl.x, pl.y + 1, pl.z)).toBe(0);
    const side = new Player(0, 0.45, 0);
    walk(side, solid, -Math.PI / 2, 2); // toward +x
    expect(side.x).toBeGreaterThan(2.5);
    expect(side.x).toBeLessThan(3.3);
  });

  it('stops a walker at a shut corridor end', () => {
    const solid = new BaseShape([at('corridor', 0, 0.4, 0, [false, false])]).over(FLAT);
    const pl = new Player(0, 0.45, 0);
    walk(pl, solid, Math.PI, 2); // toward +z
    expect(pl.z).toBeGreaterThan(1);
    expect(pl.z).toBeLessThan(1.5);
  });
});
