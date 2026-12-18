import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { loadEffect } from '../../src/game/load';
import { BASE_KIT, Player, type Kit, type MoveInput } from '../../src/game/player';

const O = T.onFoot;
type Solid = (x: number, y: number, z: number) => number;
/** Flat floor: solid below y = 0. */
const floor: Solid = (_x, y) => (y < 0 ? 1 : -1);
/** The floor plus a ledge of height h for x ≥ 2. */
const ledge = (h: number): Solid => (x, y) => (y < 0 || (x >= 2 && y < h) ? 1 : -1);
const idle: MoveInput = { forward: 0, strafe: 0, run: false, jump: false, yaw: 0 };
/** yaw −π/2 faces +x (forward is (−sin yaw, −cos yaw)). */
const east: MoveInput = { ...idle, forward: 1, yaw: -Math.PI / 2 };
const env = (gravity: number) => ({ gravity, wind: { x: 0, z: 0 }, roofed: false });
const run = (p: Player, s: Solid, seconds: number, input: MoveInput | ((t: number) => MoveInput), gravity = 1.6) => {
  let maxY = p.y;
  for (let t = 0; t < seconds; t += 1 / 60) {
    p.step(1 / 60, typeof input === 'function' ? input(t) : input, env(gravity), s);
    maxY = Math.max(maxY, p.y);
  }
  return maxY;
};

describe('player', () => {
  it('stands on flat ground', () => {
    const p = new Player(0.5, 0.5, 0.5);
    run(p, floor, 2, idle);
    expect(p.y).toBeCloseTo(0, 1);
    expect(p.onGround).toBe(true);
  });

  it('walks at walking speed and runs faster', () => {
    const p = new Player(0, 0, 0);
    run(p, floor, 1, east);
    const walked = p.x;
    run(p, floor, 1, { ...east, run: true });
    expect(walked).toBeGreaterThan(O.walk * 0.7);
    expect(p.x - walked).toBeGreaterThan(O.run * 0.85);
    expect(p.z).toBeCloseTo(0, 3);
  });

  it('climbs a 0.55 m ledge without jumping and is stopped by a 0.6 m one', () => {
    const a = new Player(0, 0, 0);
    run(a, ledge(0.55), 2, east);
    expect(a.x).toBeGreaterThan(3);
    expect(a.y).toBeCloseTo(0.55, 1);
    const b = new Player(0, 0, 0);
    run(b, ledge(0.6), 2, east);
    expect(b.x).toBeLessThan(2 - O.radius + 0.05);
    expect(b.y).toBeCloseTo(0, 1);
  });

  it('jumps as high as its take-off speed allows on each world', () => {
    for (const g of [0.6, 1.6, 3.8, 7]) {
      const p = new Player(0, 0, 0);
      run(p, floor, 0.2, idle, g);
      const top = run(p, floor, 30, (t) => ({ ...idle, jump: t < 0.05 }), g);
      expect(top).toBeGreaterThan((O.jumpSpeed ** 2 / (2 * g)) * 0.93);
      expect(top).toBeLessThan((O.jumpSpeed ** 2 / (2 * g)) * 1.07);
    }
  });

  it('cannot hop onto a 1 m block on the giant, but the jetpack lifts it', () => {
    const p = new Player(0, 0, 0);
    run(p, ledge(1), 2, (t) => ({ ...east, jump: t < 0.05 }), 7);
    expect(p.y).toBeCloseTo(0, 1);
    const q = new Player(0, 0, 0);
    run(q, ledge(1), 3, (t) => ({ ...east, jump: t < 0.9 }), 7);
    expect(q.y).toBeCloseTo(1, 1);
  });

  it('fires the jetpack for jetSeconds, then only after a full recharge on the ground', () => {
    const p = new Player(0, 0, 0);
    run(p, floor, 0.2, idle);
    run(p, floor, O.jetSeconds + 1, { ...idle, jump: true });
    expect(p.jet).toBeCloseTo(0, 5);
    expect(p.jetLocked).toBe(true);
    for (let i = 0; i < 6000 && !p.onGround; i++) p.step(1 / 60, idle, env(1.6), floor); // falls back and lands
    run(p, floor, O.jetRecharge / 2, idle);
    expect(p.jetLocked).toBe(true);
    run(p, floor, O.jetRecharge / 2 + 0.1, idle);
    expect(p.jet).toBeCloseTo(O.jetSeconds, 5);
    expect(p.jetLocked).toBe(false);
  });

  it('stops at a ceiling', () => {
    const roof: Solid = (_x, y) => (y < 0 || y >= 2.2 ? 1 : -1);
    const p = new Player(0, 0, 0);
    run(p, roof, 0.2, idle);
    const top = run(p, roof, 3, { ...idle, jump: true });
    expect(top + O.height).toBeLessThanOrEqual(2.2 + 0.02);
  });

  it('is stopped by a wall and slides along it', () => {
    const wall: Solid = (x, y) => (y < 0 || x >= 3 ? 1 : -1);
    const p = new Player(0, 0, 0);
    run(p, wall, 2, { ...idle, forward: 1, yaw: -Math.PI / 2 - 0.5 });
    expect(p.x).toBeLessThan(3 - O.radius + 0.01);
    expect(Math.abs(p.z)).toBeGreaterThan(1);
  });

  it('stays on the ground walking down a 32 degree slope', () => {
    const k = Math.tan((32 * Math.PI) / 180);
    const slope: Solid = (x, y) => (y < (x > 0 ? -k * x : 0) ? 1 : -1);
    const p = new Player(0, 0, 0);
    run(p, slope, 0.2, idle);
    let grounded = true;
    for (let t = 0; t < 3; t += 1 / 60) {
      p.step(1 / 60, east, env(1.6), slope);
      if (t > 1 && !p.onGround) grounded = false;
    }
    expect(grounded).toBe(true);
    expect(p.x).toBeGreaterThan(5);
    expect(p.y - -k * p.x).toBeLessThan(0.3);
  });

  it('still falls off a 2 m drop', () => {
    const drop: Solid = (x, y) => (y < (x > 2 ? -2 : 0) ? 1 : -1);
    const p = new Player(0, 0, 0);
    run(p, drop, 0.2, idle);
    let air = 0;
    for (let t = 0; t < 4; t += 1 / 60) {
      p.step(1 / 60, east, env(1.6), drop);
      if (!p.onGround) air++;
    }
    expect(air).toBeGreaterThan(3);
    expect(p.onGround).toBe(true);
    expect(p.y).toBeCloseTo(-2, 1);
  });

  it('jumps and flies from steep slopes on the giant, at any frame rate', () => {
    for (const deg of [30, 65]) {
      for (const dt of [1 / 60, 1 / 240]) {
        const k = Math.tan((deg * Math.PI) / 180);
        const slope: Solid = (x, y) => (y < k * x ? 1 : -1);
        const settle = () => {
          const p = new Player(5, 5 * k + 0.5, 0);
          for (let i = 0; i < 0.5 / dt; i++) p.step(dt, idle, env(7), slope);
          return p;
        };
        const rise = (p: Player, seconds: number, jump: (t: number) => boolean) => {
          const y0 = p.y;
          let top = y0;
          for (let t = 0; t < seconds; t += dt) {
            p.step(dt, { ...idle, jump: jump(t) }, env(7), slope);
            top = Math.max(top, p.y);
          }
          return top - y0;
        };
        expect(rise(settle(), 2, (t) => t < 0.05), `jump ${deg} ${dt}`).toBeGreaterThan(0.5);
        expect(rise(settle(), 3, () => true), `jet ${deg} ${dt}`).toBeGreaterThan(2);
      }
    }
  });

  it('treats unknown ground as solid, so it never falls through it', () => {
    const unknown: Solid = (x, y) => (x > 5 ? NaN : y < 0 ? 1 : -1);
    const p = new Player(0, 0, 0);
    run(p, unknown, 4, east);
    expect(p.x).toBeLessThan(5);
    expect(p.y).toBeGreaterThan(-0.05);
  });

  it('moves up out of rock it is stuck in, at most unstickMax', () => {
    const p = new Player(0, -1.2, 0);
    expect(p.unstick(floor)).toBe('moved');
    expect(p.y).toBeCloseTo(0, 1);
    const deep = new Player(0, -10, 0);
    expect(deep.unstick(floor)).toBe('stuck');
    expect(new Player(0, 0, 0).unstick(floor)).toBe('ok');
  });

  it('is not unstuck while standing still on a 30 degree slope', () => {
    const k = Math.tan(Math.PI / 6);
    const slope: Solid = (x, y) => (y < x * k ? 1 : -1);
    const p = new Player(5, 5 * k + 0.5, 0.5);
    run(p, slope, 2, idle);
    expect(p.onGround).toBe(true);
    const y = p.y;
    expect(p.unstick(slope)).toBe('ok');
    expect(p.y).toBe(y);
  });

  it('stands on a pit rim its ring rests on, or falls in, but never hangs in the air', () => {
    // Floor at y = 0 with a 1 m square hole 1 m deep at x, z in [0, 1].
    const pit: Solid = (x, y, z) => (x >= 0 && x <= 1 && z >= 0 && z <= 1 ? (y < -1 ? 1 : -1) : y < 0 ? 1 : -1);
    const p = new Player(0.3, 0, 0.5);
    run(p, pit, 2, idle);
    expect(p.onGround || p.y < -0.5).toBe(true);
    if (p.y > -0.5) {
      // Standing on the rim, a jump still takes off.
      const y = p.y;
      run(p, pit, 0.2, { ...idle, jump: true });
      expect(p.y).toBeGreaterThan(y + 0.1);
    }
  });

  it('says whether a block overlaps it', () => {
    const p = new Player(10.5, 5, 10.5);
    expect(p.overlaps({ x: 10, y: 5, z: 10 })).toBe(true);
    expect(p.overlaps({ x: 10, y: 6, z: 10 })).toBe(true);
    expect(p.overlaps({ x: 10, y: 7, z: 10 })).toBe(false);
    expect(p.overlaps({ x: 11, y: 5, z: 10 })).toBe(false);
    expect(p.overlaps({ x: 10, y: 4, z: 10 })).toBe(false);
  });

  it('is pushed by wind only under open sky, and only while walking or in the air', () => {
    const wind = (roofed: boolean) => ({ gravity: 3.8, wind: { x: 2.6, z: 0 }, roofed });
    const north: MoveInput = { ...idle, forward: 1 };
    const walk = new Player(0, 0, 0), roof = new Player(0, 0, 0), stand = new Player(0, 0, 0);
    // Land first: a new player starts in the air for a frame.
    for (const p of [walk, roof, stand]) {
      p.step(1 / 60, idle, env(3.8), floor);
      p.x = p.z = p.vx = p.vz = 0;
    }
    for (let t = 0; t < 3; t += 1 / 60) {
      walk.step(1 / 60, north, wind(false), floor);
      roof.step(1 / 60, north, wind(true), floor);
      stand.step(1 / 60, idle, wind(false), floor);
    }
    // Walking north under open sky drifts east; under a roof it does not.
    expect(walk.x).toBeGreaterThan(0.05);
    expect(roof.x).toBeCloseTo(0, 5);
    // Standing on the ground with no keys held, the feet hold against the wind.
    expect(stand.x).toBeCloseTo(0, 5);
    expect(stand.z).toBeCloseTo(0, 5);
  });
  it('is pushed by wind in the air', () => {
    const p = new Player(0, 5, 0);
    for (let t = 0; t < 0.5; t += 1 / 60) p.step(1 / 60, idle, { gravity: 3.8, wind: { x: 2.6, z: 0 }, roofed: false }, floor);
    expect(p.x).toBeGreaterThan(0.01);
  });
  it('stands still without bobbing, on flat ground, slopes and bumps, on every world', () => {
    const slope: Solid = (x, y) => (y < -Math.tan((30 * Math.PI) / 180) * x ? 1 : -1);
    // Smooth bumps, like the trilinear ground: no straight lines.
    const bumps: Solid = (x, y, z) => (y < 0.3 * Math.sin(x * 1.7) * Math.cos(z * 1.3) ? 1 : -1);
    for (const s of [floor, slope, bumps])
      for (const g of [0.6, 1.6, 7]) {
        const p = new Player(0.3, 1, 0.2);
        run(p, s, 2, idle, g); // land and settle
        const ys: number[] = [];
        for (let t = 0; t < 2; t += 1 / 60) {
          p.step(1 / 60, idle, env(g), s);
          ys.push(p.y);
          expect(p.onGround).toBe(true);
        }
        expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(0.002);
      }
  });
  it('still climbs on the jetpack at the suit limit on the heaviest world', () => {
    const N = 400, g = 7, load = loadEffect(N / g, g, N);
    const p = new Player(0, 0, 0);
    for (let t = 0; t < 0.2; t += 1 / 60) p.step(1 / 60, idle, env(g), floor, load);
    let top = 0;
    for (let t = 0; t < 2; t += 1 / 60) {
      p.step(1 / 60, { ...idle, jump: true }, env(g), floor, load);
      top = Math.max(top, p.y);
    }
    // Jump alone reaches (jumpSpeed × jump)² / 2g; the jetpack must carry it well above that and still rising.
    const jumpTop = (O.jumpSpeed * load.jump) ** 2 / (2 * g);
    expect(top).toBeGreaterThan(jumpTop * 2);
    expect(p.vy).toBeGreaterThan(0);
  });

  it('does not run over the limit', () => {
    const N = 400, g = 1.6, load = loadEffect((N / g) * 1.2, g, N);
    const go = (input: MoveInput) => {
      const p = new Player(0, 0, 0);
      for (let t = 0; t < 1; t += 1 / 60) p.step(1 / 60, input, env(g), floor, load);
      return p.x;
    };
    expect(go({ ...east, run: true })).toBeCloseTo(go(east), 5);
  });

  it('walks slower and jumps lower under a load, and cannot jump or use the jetpack over the limit', () => {
    const N = 400, g = 1.6, limit = N / g;
    const walked = (kg: number) => {
      const p = new Player(0, 0, 0);
      const load = loadEffect(kg, g, 400);
      for (let t = 0; t < 1; t += 1 / 60) p.step(1 / 60, east, env(g), floor, load);
      return p.x;
    };
    const free = walked(0), atLimit = walked(limit), over = walked(limit * 1.2);
    expect(walked(limit * 0.5)).toBeCloseTo(free, 5);
    expect(atLimit / free).toBeCloseTo(T.gear.loadAtLimit, 1);
    expect(over / free).toBeCloseTo(T.gear.overLimitWalk, 1);

    const jump = (kg: number) => {
      const p = new Player(0, 0, 0), load = loadEffect(kg, g, 400);
      for (let t = 0; t < 0.2; t += 1 / 60) p.step(1 / 60, idle, env(g), floor, load);
      let top = p.y;
      for (let t = 0; t < 5; t += 1 / 60) {
        p.step(1 / 60, { ...idle, jump: t < 3 }, env(g), floor, load); // held: a jump, then the jetpack
        top = Math.max(top, p.y);
      }
      return { top, jet: p.jet };
    };
    const light = jump(0), heavy = jump(limit), tooHeavy = jump(limit * 1.2);
    expect(heavy.top).toBeLessThan(light.top);
    expect(tooHeavy.top).toBeCloseTo(0, 2);
    expect(tooHeavy.jet).toBe(O.jetSeconds);
  });

  const kitOf = (o: Partial<Kit>): Kit => ({ ...BASE_KIT, ...o });
  const runKit = (p: Player, s: Solid, seconds: number, input: MoveInput | ((t: number) => MoveInput), kit: Kit, gravity = 1.6) => {
    let maxY = p.y;
    for (let t = 0; t < seconds; t += 1 / 60) {
      p.step(1 / 60, typeof input === 'function' ? input(t) : input, env(gravity), s, undefined, kit);
      maxY = Math.max(maxY, p.y);
    }
    return maxY;
  };

  it('climbs what the boots allow', () => {
    const a = new Player(0, 0, 0);
    runKit(a, ledge(0.8), 2, east, kitOf({ stepUp: 0.85 }));
    expect(a.x).toBeGreaterThan(3);
    expect(a.y).toBeCloseTo(0.8, 1);
    const b = new Player(0, 0, 0);
    runKit(b, ledge(0.8), 2, east, kitOf({ stepUp: 0.7 }));
    expect(b.x).toBeLessThan(2);
  });

  it('walks and runs faster in faster boots', () => {
    const p = new Player(0, 0, 0);
    runKit(p, floor, 1, east, kitOf({ speed: 1.2 }));
    expect(p.x).toBeGreaterThan(O.walk * 1.2 * 0.75);
    const q = new Player(0, 0, 0);
    runKit(q, floor, 1, east, kitOf({ speed: 1 }));
    expect(p.x).toBeGreaterThan(q.x * 1.15);
  });

  it("fires the jetpack for its own time with its own lift, and refills from empty in jetRecharge", () => {
    const kit = kitOf({ jetSeconds: 8, jetLift: 8 });
    const p = new Player(0, 0, 0);
    p.jet = 8;
    runKit(p, floor, 0.2, idle, kit);
    let fired = 0;
    for (let t = 0; t < 12; t += 1 / 60) {
      p.step(1 / 60, { ...idle, jump: true }, env(1.6), floor, undefined, kit);
      if (p.jetting) fired += 1 / 60;
    }
    expect(fired).toBeCloseTo(8, 0);
    expect(p.jetLocked).toBe(true);
    p.y = 0; // set down on the floor rather than wait for the long fall
    p.vy = 0;
    runKit(p, floor, O.jetRecharge + 0.2, idle, kit);
    expect(p.jet).toBeCloseTo(8, 6);
    expect(p.jetLocked).toBe(false);
  });

  it('has no thrust without a jetpack', () => {
    const p = new Player(0, 0, 0);
    runKit(p, floor, 0.2, idle, kitOf({ jetSeconds: 0 }));
    const top = runKit(p, floor, 5, { ...idle, jump: true }, kitOf({ jetSeconds: 0 }));
    expect(top).toBeLessThan((O.jumpSpeed ** 2 / (2 * 1.6)) * 1.07);
    expect(p.jet).toBe(0);
  });
  it('rides a moving platform with carry, feet staying on its floor up and down', () => {
    let top = 0;
    // A 1 m platform under x, z in 0..1 whose top is at `top`; nothing else.
    const plat: Solid = (x, y, z) => (x >= 0 && x <= 1 && z >= 0 && z <= 1 && y <= top && y >= top - 0.1 ? 1 : -1);
    const p = new Player(0.5, 0, 0.5);
    run(p, plat, 0.5, idle);
    expect(p.y).toBeCloseTo(0, 2);
    // Up 2 m at 2 m/s: the player moves first, then the floor.
    for (let i = 0; i < 60; i++) {
      p.carry(2 / 60);
      top += 2 / 60;
      p.step(1 / 60, idle, env(1.6), plat);
      expect(Math.abs(p.y - top)).toBeLessThan(0.02);
    }
    expect(p.onGround).toBe(true);
    // Down again: the floor first, then the player.
    for (let i = 0; i < 60; i++) {
      top -= 2 / 60;
      p.carry(-2 / 60);
      p.step(1 / 60, idle, env(1.6), plat);
      expect(Math.abs(p.y - top)).toBeLessThan(0.02);
    }
    expect(p.y).toBeCloseTo(0, 2);
    expect(p.onGround).toBe(true);
    expect(p.x).toBeCloseTo(0.5, 6);
  });
});

describe('pushed', () => {
  it('is shoved along the floor', () => {
    const p = new Player(0.5, 0, 0.5);
    run(p, floor, 0.5, idle);
    expect(p.room(floor, 0.3, 0)).toBe(true);
    expect(p.shove(floor, 0.3, 0)).toBe(true);
    expect(p.x).toBeCloseTo(0.8, 6);
  });

  it('is not shoved into a wall: room says so, and a shove goes only as far as it can', () => {
    const wall: Solid = (x, y) => (y < 0 || x >= 1.1 ? 1 : -1);
    const p = new Player(0.5, 0, 0.5);
    run(p, wall, 0.5, idle);
    expect(p.room(wall, 0.3, 0)).toBe(false);
    const x0 = p.x;
    expect(p.shove(wall, 0.3, 0)).toBe(false);
    expect(p.x).toBeGreaterThanOrEqual(x0);
    expect(p.x + O.radius).toBeLessThan(1.1);
  });

  it('steps up a low edge when shoved onto it', () => {
    const p = new Player(1.5, 0, 0.5);
    run(p, ledge(0.3), 0.5, idle);
    expect(p.shove(ledge(0.3), 0.3, 0)).toBe(true);
    expect(p.y).toBeCloseTo(0.3, 1);
  });

  it('says whether the body fits where it stands', () => {
    const p = new Player(0.5, 0, 0.5);
    run(p, floor, 0.5, idle);
    expect(p.fits(floor)).toBe(true);
    expect(p.fits((x, y) => (y < 0 || x < 0.6 ? 1 : -1))).toBe(false);
  });
});

describe('in a moving thing', () => {
  /** A box from x = 1 to 3, 1 m tall, that moved onto the body (the mule, say). */
  const box: Solid = (x, y) => (y < 0 || (x >= 1 && x <= 3 && y < 1) ? 1 : -1);
  const west: MoveInput = { ...idle, forward: 1, yaw: Math.PI / 2 };
  const steps = (p: Player, seconds: number, input: MoveInput) => {
    for (let t = 0; t < seconds; t += 1 / 60) p.stepLeaving(1 / 60, input, env(1.6), floor, box);
  };
  const inside = () => {
    const p = new Player(1.1, 0, 0.5);
    p.onGround = true;
    return p;
  };

  it('walks out of it', () => {
    const p = inside();
    expect(p.fits(box)).toBe(false);
    steps(p, 1, west);
    expect(p.fits(box)).toBe(true);
    expect(p.x).toBeLessThan(1 - O.radius);
  });

  it('does not walk deeper in, or through it', () => {
    const p = inside();
    steps(p, 3, east);
    expect(p.x).toBeLessThan(1.2);
    expect(p.fits(box)).toBe(false);
  });

  it('walks freely once out', () => {
    const p = new Player(0, 0, 0.5);
    p.onGround = true;
    steps(p, 0.5, idle);
    steps(p, 3, east);
    expect(p.x + O.radius).toBeLessThanOrEqual(1 + 1e-9);
  });
});

describe('on a belt', () => {
  const carried = (c: { x: number; z: number }) => ({ ...env(1.6), carry: c });

  it('is carried at belt speed while standing, and walks at walk plus belt speed', () => {
    const p = new Player(0.5, 0, 0.5);
    run(p, floor, 0.5, idle);
    for (let t = 0; t < 2; t += 1 / 60) p.step(1 / 60, idle, carried({ x: 1, z: 0 }), floor);
    expect(p.x).toBeCloseTo(2.5, 1);
    const q = new Player(0.5, 0, 0.5), r = new Player(0.5, 0, 0.5);
    for (let t = 0; t < 2; t += 1 / 60) {
      q.step(1 / 60, east, env(1.6), floor);
      r.step(1 / 60, east, carried({ x: 1, z: 0 }), floor);
    }
    expect(r.x - q.x).toBeCloseTo(2, 1);
  });

  it('is not carried in the air', () => {
    const p = new Player(0.5, 5, 0.5);
    p.step(1 / 60, idle, carried({ x: 1, z: 0 }), floor);
    expect(p.x).toBe(0.5);
  });
});
