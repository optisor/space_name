import { TUNING as T } from '../../src/data/tuning';
import { accel, BURN, coast } from '../../src/space/orbit';
import { orbitR, posAt, velAt, type Body, type P3 } from '../../src/space/system';

const V = T.voyage, v3 = (): P3 => ({ x: 0, y: 0, z: 0 });
const len = (a: P3) => Math.hypot(a.x, a.y, a.z);
export interface Trip { min: number; burnt: number; ok: boolean; why: string }

/**
 * Flies as a careful person would: push towards the target, drift, turn round and brake; and round a world that is in
 * the way. `cruise` km/s is how fast it lets her get.
 */
export function trip(bodies: readonly Body[], from: Body, to: Body, cargo: number, t0: number, cruise: number, tank: number = V.fuel): Trip {
  const p = posAt(from, t0, v3()), v = velAt(from, t0, v3()), a = v3(), b = v3(), push = v3(), g = v3(), dt = 0.5;
  // Leaving from the side that looks at the target.
  posAt(to, t0, a);
  const out0 = from.R ? orbitR(from) : from.cap * 0.2, dx = a.x - p.x, dz = a.z - p.z, dl = Math.hypot(dx, dz);
  p.x += (dx / dl) * out0;
  p.z += (dz / dl) * out0;
  if (from.mu) {
    const s = Math.sqrt(from.mu / out0);
    v.x += (-dz / dl) * s;
    v.z += (dx / dl) * s;
  }
  let t = t0, fuel = tank;
  const done = (ok: boolean, why: string): Trip => ({ min: (t - t0) / 60, burnt: tank - fuel, ok, why });
  for (let i = 0; i < 7200; i++) {
    posAt(to, t, a);
    velAt(to, t, b);
    const rx = v.x - b.x, ry = v.y - b.y, rz = v.z - b.z;
    let ux = a.x - p.x, uy = a.y - p.y, uz = a.z - p.z;
    const d = Math.hypot(ux, uy, uz);
    if (d < to.cap && Math.hypot(rx, ry, rz) < to.capV) return done(true, 'there');
    // A world on the straight line: aim past it.
    for (const k of bodies) {
      if (k === to || !k.R) continue;
      posAt(k, t, g);
      const kx = g.x - p.x, ky = g.y - p.y, kz = g.z - p.z, along = (kx * ux + ky * uy + kz * uz) / d;
      if (Math.hypot(kx, ky, kz) < k.R) return done(false, `hit ${k.id}`);
      if (along < 0 || along > d) continue;
      const cx = (ux / d) * along - kx, cy = (uy / d) * along - ky, cz = (uz / d) * along - kz, miss = Math.hypot(cx, cy, cz) || 1, clear = k.R * 1.7 + 6;
      if (miss < clear) {
        const s = clear / miss;
        ux = kx + cx * s;
        uy = ky + cy * s;
        uz = kz + cz * s;
      }
    }
    const l = Math.hypot(ux, uy, uz), A = accel(V.dry + cargo + fuel), room = Math.max(0, d - to.cap * 0.75), want = Math.min(cruise, Math.sqrt(2 * A * 0.8 * room) + to.capV * 0.6);
    push.x = (ux / l) * want - rx;
    push.y = (uy / l) * want - ry;
    push.z = (uz / l) * want - rz;
    const m = len(push);
    if (m > 0.03 && fuel > 0) {
      const s = A / m;
      push.x *= s;
      push.y *= s;
      push.z *= s;
      fuel = Math.max(0, fuel - BURN * dt);
      coast(bodies, p, v, t, dt, push);
    } else coast(bodies, p, v, t, dt);
    t += dt;
  }
  return done(false, 'never');
}
