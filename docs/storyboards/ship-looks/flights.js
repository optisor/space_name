// How each ship flies, for the storyboard: a small model with one habit a ship.
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const G = 2;
/** push m/s² · up, down: s for the engine to come and go · rate: rad/s of lean · ease: s to get there · keeps: goes on leaning · rights · most: rad of lean · sway: how the load swings · legs: m/s it lands at · alone: lean when no key is held */
export const LANDERS = {
  basic: { ship: 'basicA', name: 'Pioneer', push: 5, up: 0.2, down: 0.2, rate: 0.7, ease: 0.12, most: 0.9, legs: 3 },
  needle: { ship: 'basicB', name: 'Needle', push: 6.4, up: 0.9, down: 1.6, rate: 0.8, ease: 0.1, most: 0.9, legs: 2.4 },
  brick: { ship: 'basicC', name: 'Bulldog', push: 9.5, up: 0.03, down: 0.03, rate: 0.38, ease: 0.3, most: 0.7, legs: 6 },
  scout: { ship: 'scout', name: 'Scout', push: 7.5, up: 0.1, down: 0.1, rate: 1.7, ease: 0.45, keeps: true, most: 1.1, legs: 2.6 },
  crew: { ship: 'crew', name: 'Crew ship', push: 4.6, up: 0.4, down: 0.4, rate: 0.5, ease: 0.25, rights: 1.8, most: 0.3, legs: 3.2 },
  hauler: { ship: 'hauler', name: 'Hauler', push: 5, up: 0.5, down: 0.3, rate: 0.42, ease: 0.3, sway: 1, most: 0.6, legs: 3.4 },
};
/** push: km/s² shown · turn: rad/s · ease: s to begin and stop turning · back: share of the push it has backwards · heats · tail: how far the train swings · home: gets lighter as shuttles leave */
export const MOTHERS = {
  mother: { ship: 'motherA', name: 'Mothership', push: 3, turn: 0.3, ease: 0.7, back: 0.25 },
  clipper: { ship: 'motherB', name: 'Clipper', push: 7.5, turn: 0.42, ease: 0.35, back: 0.15, heats: true },
  ox: { ship: 'motherC', name: 'Ox', push: 2.4, turn: 0.2, ease: 0.5, back: 1 },
  freighter: { ship: 'freighter', name: 'Freighter', push: 2, turn: 0.3, ease: 1.1, back: 0.25, tail: true },
  carrier: { ship: 'carrier', name: 'Carrier', push: 2.8, turn: 0.26, ease: 0.5, back: 0.3, side: true },
};
export const SPEC = { ...LANDERS, ...MOTHERS };
export const isBig = (id) => id in MOTHERS;
export const fresh = (id, i = 0) => isBig(id)
  ? { t: i * 1.7, far: 80 - i * 5, v: 12, yaw: 0.25, spin: 0, push: 0, back: 0, heat: 0.2, fuel: 0.85, tail: 0, tailV: 0, slide: 0, x: 0, closing: 10, brake: 40, over: 0 }
  : { t: i * 1.7, h: 100 - i * 8, down: 3, x: i % 2 ? 22 : -20, vx: i % 2 ? -1.5 : 1.5, tilt: 0, spin: 0, push: 0.3, fuel: 0.9 - i * 0.04, load: 0, loadV: 0, over: 0, end: '' };

/** One step of a lander. u: { engine 0..1, lean −1..1 }. x to the right, tilt leans it right. */
export function fly(id, s, u, dt) {
  const p = LANDERS[id]; s.t += dt;
  const w = s.fuel > 0 ? u.engine : 0; s.push += clamp(w - s.push, -dt / p.down, dt / p.up);
  if (p.keeps) s.spin = clamp(s.spin + (u.lean * p.rate * dt) / p.ease, -p.rate, p.rate);
  else { const want = u.lean || !p.rights ? u.lean * p.rate : clamp(-s.tilt * p.rights, -p.rate, p.rate); s.spin += (want - s.spin) * Math.min(1, dt / p.ease); }
  let tug = 0;
  if (p.sway) { const ax = Math.sin(s.tilt) * p.push * s.push; s.loadV += (-ax * 0.55 - 2.6 * s.load - 0.22 * s.loadV) * dt; s.load += s.loadV * dt; tug = -s.load * 3.2; s.tilt += s.load * 0.12 * dt; }
  s.tilt = clamp(s.tilt + s.spin * dt, -p.most, p.most); if (Math.abs(s.tilt) >= p.most) s.spin = 0;
  s.vx += (Math.sin(s.tilt) * p.push * s.push + tug) * dt; s.down += (G - Math.cos(s.tilt) * p.push * s.push) * dt; s.x += s.vx * dt; s.h -= s.down * dt; s.fuel = Math.max(0, s.fuel - s.push * dt * 0.008);
}
/** What a careful hand does to bring it down on the mark. */
export function hand(id, s) {
  const p = LANDERS[id], reach = p.most * 0.8, ax = clamp(-s.x * 0.05 - s.vx * 0.42, -1.4, 1.4), lean = clamp(ax / G, -Math.min(0.3, reach), Math.min(0.3, reach));
  const want = clamp(s.h * 0.075 + 0.8, 0.8, 6), ahead = s.down + (G - p.push * s.push) * (p.down + p.up) * 0.3, hover = G / p.push;
  const engine = p.up < 0.1 ? (s.jab = s.jab ? ahead > want - 0.5 : ahead > want + 0.5) ? 1 : 0 : clamp(hover + (ahead - want) * 0.45, 0, 1);
  const go = clamp((lean - s.tilt) * 2.2 - (p.keeps ? s.spin * 1.7 : 0), -1, 1); return { engine, lean: Math.abs(go) < 0.02 ? 0 : go };
}
/** One step of a mothership. u: { engine, back, turn −1..1 }. yaw 0 looks at the planet. */
export function sail(id, s, u, dt) {
  const p = MOTHERS[id]; s.t += dt; const hot = p.heats && (s.stuck = s.stuck ? s.heat > 0.45 : s.heat >= 1);
  s.push += clamp((hot ? 0 : u.engine) - s.push, -dt * 2, dt * 2); s.back += clamp(u.back - s.back, -dt * 2, dt * 2);
  s.heat = clamp(s.heat + (p.heats ? s.push * 0.13 - 0.075 : s.push * 0.05 - (s.heat - 0.2) * 0.08) * dt, 0, 1);
  s.spin += (u.turn * p.turn - s.spin) * Math.min(1, dt / p.ease);
  if (p.tail) { s.tailV += (-s.spin * 2.2 - s.tail * 3.2 - s.tailV * 0.55) * dt; s.tail += s.tailV * dt; s.yaw += -s.tailV * 0.55 * dt; }
  s.yaw += s.spin * dt; if (p.side) s.slide += (u.turn * 0.6 - s.slide) * Math.min(1, dt * 1.2);
  s.v = clamp(s.v + (s.push - s.back * p.back) * p.push * dt, 0, 60); s.closing = s.v * Math.cos(s.yaw); s.far = Math.max(0, s.far - s.closing * dt * 0.1); s.brake = s.far * 10 / Math.max(1, s.closing) - s.v / (p.push * Math.max(p.back, 0.6)); s.fuel = Math.max(0, s.fuel - (s.push + s.back * 0.5) * dt * 0.006);
}
export function helm(id, s) {
  const want = Math.sin(s.t * 0.23) * 0.22, p = MOTHERS[id], cyc = (s.t * 0.09) % 1;
  return { engine: cyc < 0.42 && s.v < 34 ? 1 : 0, back: cyc > 0.6 && s.v > 9 ? 1 : 0, turn: clamp((want - s.yaw) * 2.4 - s.spin * 2.4 * p.ease * 2, -1, 1) };
}
