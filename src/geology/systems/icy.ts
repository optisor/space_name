import { fbm2, valueNoise3 } from '../../world/noise';
import { CRYO_ICE, ICE, ICE_CRUST, ICY_ROCK, METHANE_ICE, STAINED_ICE } from '../materials';
import { isRock, layerTop, putHalo, putOre, seedFrom } from './helpers';
import { traceOffset } from '../structure';
import type { Intrusion } from '../intrusions';
import { slotOf, veinColumn, veinCore, veinFloor, veinReach } from './veins';
import type { DepositDraft, SystemModule } from './types';

/*
 * The ice moon systems (real-geology.md 6.6): clean water ice and methane clathrate lie in their layers, salty
 * brine rose along faults and stained the ice, and cryovolcanic dikes of ammonia ice cut the crust. Every edge
 * comes from noise (the ore, the stain width, the dikes' own pinch and swell), so no band or halo is a slab.
 */

const indices = (stack: { material: number }[], m: number) => stack.flatMap((l, i) => (l.material === m ? [i] : []));

// ---------------------------------------------------------------- clean ice

export const cleanIce: SystemModule = {
  kind: 'cleanIce', name: 'Clean water ice',
  signs: 'Layers of nearly pure water ice, the frozen ocean of the moon, thickest where the crust was thickest.',
  pathfinders: 'oxygen isotopes, low salt, low dust',
  zones: [{ name: 'clean ice', meaning: 'Water ice good for melting: it thickens and thins on a hundred-metre scale, so follow the rich patches along the layer.' }],
  plan({ g, rand }) {
    if (g.params.composition !== 'icy') return [];
    // The shallowest ice crust always (preflight P38: it is the one a first survey reaches), then one more at random.
    const all = indices(g.stack, ICE_CRUST);
    if (!all.length) return [];
    const hosts = [all[0]];
    const rest = all.slice(1);
    if (rest.length) hosts.push(rest[Math.floor(rand() * rest.length)]);
    return hosts.map((host): DepositDraft => ({
      kind: 'cleanIce', x: 0, z: 0, reach: 0, host, y: 0, size: 0, seed: seedFrom(rand), ores: ['water'], data: [],
    }));
  },
  column(d, g, c, s) {
    if (c.bounds[d.host] >= layerTop(g, c, d.host)) return false;
    s[0] = fbm2(c.x / 120, c.z / 120, d.seed, 3);
    // The cell noise adds at most 5 grades.
    if ((s[0] - 0.5) * 60 + 5 < 1) return false;
  },
  cell(d, _g, c, y, out, s) {
    if (out.layer !== d.host || out.material !== ICE_CRUST || !isRock(out)) return;
    putOre(out, d, 0, (s[0] - 0.5) * 60 + (valueNoise3(c.x / 12, y / 6, c.z / 12, d.seed + 1) - 0.5) * 10, 1);
  },
};

// ---------------------------------------------------------------- methane clathrate

export const clathrate: SystemModule = {
  kind: 'clathrate', name: 'Methane clathrate',
  signs: 'Porous methane ice, with methane gas caged in its crystals: it burns when it melts.',
  pathfinders: 'methane, ethane, light hydrocarbons',
  zones: [{ name: 'methane clathrate', meaning: 'Methane caged in ice: the richest pockets are in the porous methane ice layers, in lumps a few tens of metres across.' }],
  plan({ g, rand }) {
    if (g.params.composition !== 'icy' || !indices(g.stack, METHANE_ICE).length) return [];
    return [{ kind: 'clathrate', x: 0, z: 0, reach: 0, host: -1, y: 0, size: 0, seed: seedFrom(rand), ores: ['methane'], data: [] }];
  },
  cell(d, _g, c, y, out) {
    if (out.material !== METHANE_ICE || !isRock(out)) return;
    putOre(out, d, 0, (valueNoise3(c.x / 20, y / 10, c.z / 20, d.seed) - 0.6) * 40, 1);
  },
};

// ---------------------------------------------------------------- brine bands

/** The widest the stain gets: 10 + 20 m. */
const STAIN_MAX = 30;
/** Salt grains grow inside this distance of the fault surface. */
const SALT_DIST = 3;

export const brineBands: SystemModule = {
  kind: 'brineBands', name: 'Brine bands',
  signs: 'Salty water from the buried ocean rose along faults and froze, staining the ice rust-brown and leaving sea salts on the fault.',
  pathfinders: 'sodium, chlorine, sulfate, magnesium',
  zones: [
    { name: 'salt vein', meaning: 'Sea salts frozen in the fault itself: follow the stained band to the fault surface.' },
    { name: 'stained ice', meaning: 'Rust-coloured ice from brine that seeped out of a fault: the salt lies on the fault, a few metres in.' },
  ],
  plan({ g, rand }) {
    if (g.params.composition !== 'icy') return [];
    return g.faults.map((f, i): DepositDraft => ({
      kind: 'brineBands', x: f.x, z: f.z, reach: veinReach(f, g, STAIN_MAX), host: i, y: f.refY, size: 0,
      seed: seedFrom(rand), ores: ['salts'], data: [0, 1],
    }));
  },
  column(d, g, c, s) {
    const k = slotOf(d, c);
    if (k < 0) return false;
    // The surface lies within STAIN_MAX of the column only over a band of heights (it dips): no deeper floor than that.
    const floor = veinFloor(g, c, k, g.faults[d.host], STAIN_MAX, 0);
    if (floor === false) return false;
    veinColumn(d, g, c, s);
    return floor;
  },
  cell(d, g, c, y, out, s) {
    const k = s[0];
    if (k < 0 || !isRock(out)) return;
    const m = out.material;
    if (m !== ICE_CRUST && m !== METHANE_ICE && m !== ICE) return;
    const dist = Math.abs(c.faults.s0[k] + y * c.faults.ds[k]);
    if (dist >= STAIN_MAX) return;
    const f = g.faults[d.host];
    if (1 - c.faults.uu[k] - ((y - f.refY) / f.halfHeight) ** 2 <= 0) return;
    const w = 10 + (STAIN_MAX - 10) * valueNoise3(s[2] / 80, y / 80, 0.4, d.seed);
    if (dist >= w) return;
    if (dist < SALT_DIST) {
      const n = valueNoise3(c.x / 10, y / 10, c.z / 10, d.seed + 1);
      if (n > 0.4) {
        putHalo(out, d, STAINED_ICE, 1);
        putOre(out, d, 0, 5 + 7 * n, 1);
        return;
      }
    }
    putHalo(out, d, STAINED_ICE, 2);
  },
  // The fault surface itself at the probe's height, not the segment's straight centre line (the stain lies within
  // 30 m of the surface, which can be hundreds of metres off that line).
  core: (d, g, x, y, z) => veinCore(g.faults[d.host], x, y, z),
};

// ---------------------------------------------------------------- cryovolcanic dikes

/**
 * The nearest point of an intrusion to (x, y, z), at height y for a dike or a sill: a dike's middle plane (along
 * strike clamped to its tips, across strike on its bent, dipping trace), a pluton's ellipsoid surface, a sill's
 * edge circle (or the point itself inside it).
 */
function nearestPoint(it: Intrusion, x: number, y: number, z: number): [number, number, number] {
  if (it.kind === 'dike') {
    const cs = Math.cos(it.strike), sn = Math.sin(it.strike);
    const u = Math.max(-it.half, Math.min(it.half, (x - it.x) * cs + (z - it.z) * sn));
    const v = traceOffset(it, u) + (it.top - Math.min(y, it.top)) / Math.tan(it.dip);
    return [it.x + cs * u - sn * v, Math.min(y, it.top), it.z + sn * u + cs * v];
  }
  if (it.kind === 'pluton') {
    const e = Math.hypot((x - it.x) / it.rx, (y - it.y) / it.ry, (z - it.z) / it.rz) || 1;
    return [it.x + (x - it.x) / e, it.y + (y - it.y) / e, it.z + (z - it.z) / e];
  }
  const r = Math.hypot(x - it.x, z - it.z), k = r > it.radius ? it.radius / r : 1;
  return [it.x + (x - it.x) * k, y, it.z + (z - it.z) * k];
}

const CRYO_HALO = 10, OPAL_REACH = 15;

export const cryoDikes: SystemModule = {
  kind: 'cryoDikes', name: 'Cryovolcanic dikes',
  signs: 'Cracks in the ice crust filled with ammonia-water slush that froze, with frost opal in the rock beside them and a stained rind in the ice.',
  pathfinders: 'ammonia, nitrogen, silica',
  zones: [
    { name: 'ammonia ice', meaning: 'Ammonia frozen in the dike itself: fuel and fertiliser, in lumps inside the ammonia-water ice.' },
    { name: 'frost opal', meaning: 'Gem-grade opal in the icy rock within 15 m of a dike: the dike is on one side.' },
    { name: 'stained rind', meaning: 'Stained ice within 10 m of a dike: the dike is close.' },
  ],
  plan({ g, rand }) {
    if (g.params.composition !== 'icy' || !g.intrusions.some((it) => it.suite === 'cryo')) return [];
    return [{ kind: 'cryoDikes', x: 0, z: 0, reach: 0, host: -1, y: 0, size: 0, seed: seedFrom(rand), ores: ['ammonia', 'frostopal'], data: [] }];
  },
  column(_d, g, c) {
    // Reject columns beyond every cryo intrusion: along strike plus the opal distance, or the pluton's lateral extent.
    for (let i = 0; i < g.intrusions.length; i++) {
      const it = g.intrusions[i];
      if (it.suite !== 'cryo') continue;
      if (it.kind === 'dike') {
        if (Math.abs(c.intr.u[i]) <= it.half + OPAL_REACH) return;
      } else if (it.kind === 'pluton') {
        const e = Math.max(1.4, 1 + OPAL_REACH / Math.min(it.rx, it.ry, it.rz));
        if (((c.x - it.x) / it.rx) ** 2 + ((c.z - it.z) / it.rz) ** 2 < e * e) return;
      } else return;
    }
    return false;
  },
  cell(d, g, c, y, out) {
    if (out.intrusion < 0 || !isRock(out)) return;
    const it = g.intrusions[out.intrusion];
    if (it?.suite !== 'cryo') return;
    const dist = out.intrusionDist, m = out.material;
    if (dist === 0) {
      if (it.kind !== 'dike' || m !== CRYO_ICE) return;
      const n = valueNoise3(c.x / 8, y / 8, c.z / 8, d.seed);
      if (n > 0.45) putOre(out, d, 0, 4 + 13 * (n - 0.45), 1);
    } else if (m === ICY_ROCK) {
      if (dist >= OPAL_REACH) return;
      const n2 = valueNoise3(c.x / 10, y / 10, c.z / 10, d.seed + 1);
      if (n2 > 0.7) putOre(out, d, 1, 5 + 25 * (n2 - 0.7), 2);
    } else if ((m === ICE_CRUST || m === METHANE_ICE) && dist < CRYO_HALO) {
      putHalo(out, d, STAINED_ICE, 3);
    }
  },
  // The nearest point of the nearest cryo intrusion, at the probe's height: a cell beside one dike is pointed at
  // that dike, not at the closest intrusion centre.
  core: (_d, g, x, y, z) => {
    let best: [number, number, number] | null = null, bd = Infinity;
    for (const it of g.intrusions) {
      if (it.suite !== 'cryo') continue;
      const p = nearestPoint(it, x, y, z);
      const dd = (x - p[0]) ** 2 + (y - p[1]) ** 2 + (z - p[2]) ** 2;
      if (dd < bd) [bd, best] = [dd, p];
    }
    return best;
  },
};

export const icySystems: SystemModule[] = [cleanIce, clathrate, brineBands, cryoDikes];
