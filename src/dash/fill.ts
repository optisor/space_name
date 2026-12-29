import type { FlightInput } from '../game/flight';
import { gradeOf, type Flying } from '../game/flying';
import { TUNING as T } from '../data/tuning';
import type { DownSeen, Grade } from './seen';

const L = T.landing, DEG = Math.PI / 180;
const G = { safe: 0, hard: 1, wreck: 2 } as const satisfies Record<string, Grade>;
export type Hands = Readonly<FlightInput>;

/**
 * What a shuttle's instruments show of her flight. `look`: how far the view is turned to the left of straight ahead, when
 * they are seen from outside; ahead and right are then the view's. `aboard`: how many sit in her; `cargoKg`: what she carries.
 */
export function fillDown(o: DownSeen, f: Flying, look: number, aboard: number, cargoKg: number): DownSeen {
  const v = f.view, p = f.flight, s = f.state.spec, up = f.mode === 'up', c = Math.cos(look), n = Math.sin(look), k = 1 / s.legs;
  const right = (r: number, a: number) => r * c + a * n, ahead = (r: number, a: number) => a * c - r * n;
  o.flying = up;
  o.h = up ? v.height : 0;
  o.down = up ? -v.climb : 0;
  o.side = up ? v.side : 0;
  o.right = up ? right(v.right, v.ahead) : 0;
  o.ahead = up ? ahead(v.right, v.ahead) : 0;
  o.tiltR = up ? right(v.tiltR, v.tiltF) * DEG : 0;
  o.tiltF = up ? ahead(v.tiltR, v.tiltF) * DEG : 0;
  o.tilt = up ? v.tilt : 0;
  o.spinR = up ? right(p.spinR, p.spinF) : 0;
  o.spinF = up ? ahead(p.spinR, p.spinF) : 0;
  o.push = up ? p.throttle : 0;
  o.after = s.habit.down;
  o.fuel = up ? v.fuel : f.state.fuel;
  o.leave = v.leave;
  o.slope = v.slope;
  o.legs = s.legs;
  o.dead = up && v.dead;
  o.grade.down = up ? G[gradeOf(Math.max(0, -v.climb) * k, L.maxDown, L.hardDown)] : 0;
  o.grade.side = up ? G[gradeOf(v.side * k, L.maxSide, L.hardSide)] : 0;
  o.grade.tilt = up ? G[gradeOf(v.tilt * k, L.maxTilt, L.hardTilt)] : 0;
  o.grade.slope = v.slope * k <= L.maxSlope ? 0 : 2;
  o.grade.fuel = o.fuel < v.leave * 0.5 ? 2 : o.fuel < v.leave ? 1 : 0;
  o.x = f.pose.x;
  o.z = f.pose.z;
  o.yaw = f.pose.yaw + look;
  o.load.r = right(p.load.r, p.load.f);
  o.load.f = ahead(p.load.r, p.load.f);
  o.load.share = s.holdKg > 0 ? Math.min(1, cargoKg / s.holdKg) : 0;
  o.aboard = aboard;
  o.seats = s.seats;
  o.places = v.places;
  o.look = look;
  return o;
}
