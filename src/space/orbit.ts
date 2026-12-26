import { TUNING as T } from '../data/tuning';
import { posAt, type Body, type P3 } from './system';

const V = T.voyage;

/** Every pull there is, at a place and time of the journey's clock, km/s². */
const at: P3 = { x: 0, y: 0, z: 0 }, a: P3 = { x: 0, y: 0, z: 0 };
export function pull(bodies: readonly Body[], p: P3, t: number, out: P3): P3 {
  let x = 0, y = 0, z = 0;
  for (const b of bodies) {
    if (!b.mu) continue;
    posAt(b, t, at);
    const dx = at.x - p.x, dy = at.y - p.y, dz = at.z - p.z, d = Math.max(b.R, Math.sqrt(dx * dx + dy * dy + dz * dz)), k = b.mu / (d * d * d);
    x += dx * k;
    y += dy * k;
    z += dz * k;
  }
  out.x = x;
  out.y = y;
  out.z = z;
  return out;
}

/** Moves a free thing on by `dt` s, with the engine's push (km/s²) if any. */
export function coast(bodies: readonly Body[], p: P3, v: P3, t: number, dt: number, push: P3 | null = null): void {
  const h = dt / 2, px = push ? push.x : 0, py = push ? push.y : 0, pz = push ? push.z : 0;
  pull(bodies, p, t, a);
  v.x += (a.x + px) * h;
  v.y += (a.y + py) * h;
  v.z += (a.z + pz) * h;
  p.x += v.x * dt;
  p.y += v.y * dt;
  p.z += v.z * dt;
  pull(bodies, p, t + dt, a);
  v.x += (a.x + px) * h;
  v.y += (a.y + py) * h;
  v.z += (a.z + pz) * h;
}

/** km/s² the engine gives at a weight of `m` t. */
export const accel = (m: number, push: number = V.push): number => push / m;
/** km/s the fuel is still good for. */
export const reach = (cargo: number, fuel: number, dry: number = V.dry): number => V.exhaust * Math.log((dry + cargo + fuel) / (dry + cargo));
/** t of fuel a second of the engine burns. */
export const burnOf = (push: number): number => push / V.exhaust;
export const BURN = burnOf(V.push);

/** The way ahead with the engine off: its points, the nearest it comes to the target, and what it ends on. */
export interface Ahead {
  /** x, y, z of each point. */
  pts: Float32Array;
  n: number;
  /** km to the target's middle at the nearest, s until then, and where she and the target are at that moment. */
  near: number;
  at: number;
  ship: P3;
  target: P3;
  hit: Body | null;
  /** s until it ends there. */
  hitIn: number;
}
const STEPS = 720, EVERY = 3;
export const newAhead = (): Ahead => ({ pts: new Float32Array((STEPS / EVERY + 2) * 3), n: 0, near: Infinity, at: 0, ship: { x: 0, y: 0, z: 0 }, target: { x: 0, y: 0, z: 0 }, hit: null, hitIn: Infinity });

const P: P3 = { x: 0, y: 0, z: 0 }, U: P3 = { x: 0, y: 0, z: 0 }, G: P3 = { x: 0, y: 0, z: 0 };
export function ahead(bodies: readonly Body[], p: P3, v: P3, t: number, to: Body, secs: number, out: Ahead): Ahead {
  Object.assign(P, p);
  Object.assign(U, v);
  out.n = 0;
  out.near = Infinity;
  out.hit = null;
  out.hitIn = Infinity;
  const dt = secs / STEPS, add = () => {
    out.pts[out.n * 3] = P.x;
    out.pts[out.n * 3 + 1] = P.y;
    out.pts[out.n * 3 + 2] = P.z;
    out.n++;
  };
  add();
  for (let i = 1; i <= STEPS; i++) {
    coast(bodies, P, U, t + (i - 1) * dt, dt);
    const now = t + i * dt;
    posAt(to, now, G);
    const d = Math.hypot(G.x - P.x, G.y - P.y, G.z - P.z);
    if (d < out.near) {
      out.near = d;
      out.at = i * dt;
      Object.assign(out.ship, P);
      Object.assign(out.target, G);
    }
    if (i % EVERY === 0) add();
    for (const b of bodies) {
      if (!b.R) continue;
      posAt(b, now, G);
      const x = G.x - P.x, y = G.y - P.y, z = G.z - P.z;
      if (x * x + y * y + z * z < b.R * b.R) {
        out.hit = b;
        out.hitIn = i * dt;
        return out;
      }
    }
  }
  return out;
}
