import type { CommodityId } from '../../data/resources';
import { fbm2, valueNoise2, valueNoise3 } from '../../world/noise';
import { COVER } from '../codes';
import {
  ALTERED, BASALT, BIF, BRECCIA, DOLERITE, GABBRO, GRANITE, INTRUSION, LATERITE, LEUCOGRANITE, LIMESTONE,
  GRAVEL, PERIDOTITE, POTASH, SALT, SANDSTONE, SHALE, SILTSTONE,
} from '../materials';
import { layerAt } from '../stack';
import { domeLevel, restoredY } from '../structure';
import { isRock, layerTop, putHalo, putOre, seedFrom } from './helpers';
import type { SystemModule } from './types';

/*
 * The layered systems (real-geology.md 6.3): each hangs on a layer or on the surface and covers the whole planet
 * (reach 0). Their column steps reject the columns they cannot touch, so cells pay only where a system can write.
 * Every boundary is noise-shaped: no flat bases, vertical walls or straight edges.
 */

const indices = (stack: { material: number }[], ...m: number[]) => stack.flatMap((l, i) => (m.includes(l.material) ? [i] : []));

export const kreep: SystemModule = {
  kind: 'kreep', name: 'KREEP layer',
  signs: 'A basalt or breccia layer rich in potassium, rare earths and phosphorus: the last melt of an early magma ocean.',
  pathfinders: 'potassium, thorium, phosphorus',
  zones: [{ name: 'KREEP-rich layer', meaning: 'Rare earths follow this layer: stay in it and look where it is thickest.' }],
  plan({ g, rand }) {
    const p = g.params;
    if (p.composition !== 'rocky' || p.water !== 'none' || p.age < 3) return [];
    const hosts = indices(g.stack, BASALT).length ? indices(g.stack, BASALT) : indices(g.stack, BRECCIA);
    if (!hosts.length) return [];
    // The oldest candidate: KREEP is the magma ocean's last residue, under the later layers, and erosion has
    // stripped the young layers from most of a moon's surface.
    return [{ kind: 'kreep', x: 0, z: 0, reach: 0, host: hosts[hosts.length - 1], y: 0, size: 0, seed: seedFrom(rand), ores: ['ree'], data: [] }];
  },
  column(d, _g, c, s) {
    s[0] = fbm2(c.x / 120, c.z / 120, d.seed, 3);
    // The cell noise adds at most 6 grades.
    if ((s[0] - 0.55) * 60 + 6 < 1) return false;
  },
  cell(d, _g, c, y, out, s) {
    if (out.layer !== d.host || !isRock(out)) return;
    putOre(out, d, 0, (s[0] - 0.55) * 60 + (valueNoise3(c.x / 12, y / 6, c.z / 12, d.seed + 11) - 0.5) * 12, 1);
  },
};

export const bif: SystemModule = {
  kind: 'bif', name: 'Banded iron formation',
  signs: 'Banded red and grey chert and iron oxide, laid down in an early ocean without oxygen.',
  pathfinders: 'iron, silica; enriched ore near faults and fold hinges',
  zones: [
    { name: 'raw iron formation', meaning: 'Low-grade iron through the whole layer. The rich ore is near faults and fold hinges within 200 m of the surface.' },
    { name: 'enriched iron ore', meaning: 'Weathering and fluids removed the silica here, leaving rich iron ore.' },
  ],
  plan({ g, rand }) {
    const p = g.params;
    if (p.water !== 'ancient' || p.age < 2.5) return [];
    const low = indices(g.stack, SHALE, SILTSTONE).filter((i) => i >= Math.floor(g.stack.length / 2));
    if (!low.length) return [];
    return [{ kind: 'bif', x: 0, z: 0, reach: 0, host: low[low.length - 1], y: 0, size: 0, seed: seedFrom(rand), ores: ['iron'], data: [] }];
  },
  accept(d, g) {
    g.stack[d.host].material = BIF;
  },
  column(d, g, c, s) {
    // s[0]: how far into a fold hinge, 1 at |fold| = 6 × the dome level; s[1]: slow noise that wobbles the enriched zone's limits.
    const hinge = 6 * domeLevel(g.params);
    s[0] = hinge > 0 ? Math.abs(c.fold) / hinge : 0;
    s[1] = valueNoise2(c.x / 150, c.z / 150, d.seed + 7);
    if (c.bounds[d.host] >= layerTop(g, c, d.host)) return false;
  },
  cell(d, _g, c, y, out, s) {
    if (out.layer !== d.host || out.material !== BIF || !isRock(out)) return;
    const n = valueNoise3(c.x / 30, y / 8, c.z / 30, d.seed);
    // Rich within 200 m of the surface near faults (40 m) and hinges; the limits wobble inside those numbers.
    const near = out.faultDist < 40 * (0.6 + 0.4 * s[1]) || s[0] > 1 + 0.3 * n;
    if (out.depth < 200 * (0.75 + 0.25 * s[1]) && near) putOre(out, d, 0, 10 + 5 * n, 2);
    else putOre(out, d, 0, 3 + 2 * n, 1);
  },
};

export const evaporite: SystemModule = {
  kind: 'evaporite', name: 'Evaporite potash',
  signs: 'Salt left by an evaporating sea, with potash salts in the last, most bitter layers at the top.',
  pathfinders: 'potassium, magnesium, bromine',
  zones: [
    { name: 'potash salt', meaning: 'Potash lies in the top quarter of the salt layer: follow the layer top, and skip the patches where groundwater dissolved it.' },
    { name: 'ion salt crust', meaning: 'Perchlorate ion salt forms only in the top 20 m of salt on dry worlds: dig shallow, not deep.' },
  ],
  plan({ g, rand }) {
    if (!g.stack.some((l) => l.material === SALT)) return [];
    const ores: CommodityId[] = g.params.water === 'ancient' ? ['potash', 'ionsalt'] : ['potash'];
    return [{ kind: 'evaporite', x: 0, z: 0, reach: 0, host: -1, y: 0, size: 0, seed: seedFrom(rand), ores, data: [] }];
  },
  column(d, _g, c, s) {
    // s[0] below 0.3: dissolved patch; s[1] wobbles the depth of the potash band's base.
    s[0] = valueNoise2(c.x / 200, c.z / 200, d.seed);
    s[1] = valueNoise2(c.x / 60, c.z / 60, d.seed + 1);
    if (s[0] >= 0.3) return;
    // Dissolved here: only the shallow ion salt is left.
    return d.ores.length > 1 ? 20 : false;
  },
  cell(d, g, c, y, out, s) {
    const li = out.layer;
    if (out.material !== SALT || li < 0 || g.stack[li].material !== SALT || !isRock(out)) return;
    const top = layerTop(g, c, li), bottom = c.bounds[li];
    if (s[0] >= 0.3) {
      const v = valueNoise3(c.x / 20, y / 4, c.z / 20, d.seed + 3);
      // At most the top quarter; the base rolls with two noises so it is never a flat plane.
      if (out.yr > top - 0.25 * (0.5 + 0.3 * s[1] + 0.2 * v) * (top - bottom)) {
        putHalo(out, d, POTASH, 1);
        putOre(out, d, 0, 6 + 6 * v, 1);
      }
    }
    if (d.ores.length > 1 && out.depth < 20) {
      const v = valueNoise3(c.x / 25, y / 8, c.z / 25, d.seed + 5);
      if (v > 0.5) putOre(out, d, 1, 3 + 14 * (v - 0.5), 2);
    }
  },
};

export const redox: SystemModule = {
  kind: 'redox', name: 'Redox front uranium',
  signs: 'Groundwater carried uranium through sandstone and dropped it where the rock turned from oxidised to reduced.',
  pathfinders: 'uranium, vanadium, selenium, molybdenum',
  zones: [
    { name: 'roll front', meaning: 'Uranium lies along a winding front in the sandstone, thickest mid-layer: follow the red-to-grey colour change.' },
    { name: 'oxidised side', meaning: 'Hematite storm pearls grow on the oxidised side: the uranium front is close, on the grey side.' },
  ],
  plan({ g, rand }) {
    const p = g.params;
    if (p.water !== 'ancient' || p.composition !== 'rocky') return [];
    return indices(g.stack, SANDSTONE).slice(0, 2).map((host) => (
      { kind: 'redox' as const, x: 0, z: 0, reach: 0, host, y: 0, size: 0, seed: seedFrom(rand), ores: ['uranium', 'stormpearl'] as CommodityId[], data: [] }
    ));
  },
  column(d, g, c, s) {
    // Signed metres from the front, positive on the oxidised side.
    s[0] = (fbm2(c.x / 900, c.z / 900, d.seed, 3) - 0.5) * 900;
    if (!(s[0] > -12 && s[0] < 60) || c.bounds[d.host] >= layerTop(g, c, d.host)) return false;
  },
  cell(d, g, c, y, out, s) {
    if (out.layer !== d.host || out.material !== SANDSTONE || !isRock(out)) return;
    const top = layerTop(g, c, d.host), bottom = c.bounds[d.host];
    const half = (top - bottom) / 2;
    const h = Math.min(1, Math.abs(out.yr - (top + bottom) / 2) / half);
    const width = 12 * (1 - 0.6 * h);
    if (-width < s[0] && s[0] < 0.5 * width) putOre(out, d, 0, 5 + 9 * (1 - h) * (1 - Math.abs(s[0]) / width), 1);
    else if (s[0] > 12 && s[0] < 60) {
      const v = valueNoise3(c.x / 7, y / 5, c.z / 7, d.seed + 9);
      if (v > 0.72) putOre(out, d, 1, 4 + 40 * (v - 0.72), 2);
    }
  },
};

/**
 * Rocks deep weathering turns to laterite: bauxite forms from any aluminium-bearing rock (real-geology.md 6.3).
 * The alteration halo materials (the ALTERATION group: potassic, phyllic, propylitic, gossan, skarn) are not
 * parents, so halos stay visible at the surface (9.2). ALTERED (24) is not in that group: it is baked host rock
 * and the marble front (9.1), ordinary rock that weathers like any other, so it is a parent.
 */
const PARENTS: ReadonlySet<number> = new Set([BASALT, GRANITE, SHALE, SILTSTONE, SANDSTONE, LIMESTONE, GABBRO, PERIDOTITE, DOLERITE, INTRUSION, LEUCOGRANITE, ALTERED, BRECCIA]);

export const laterite: SystemModule = {
  kind: 'laterite', name: 'Laterite',
  signs: 'Rock rotted in place under an ancient hot, wet climate, leaving a brick-red crust of aluminium and iron oxides, hardened to iron ferricrete at the top.',
  pathfinders: 'aluminium, iron; nickel and cobalt over ultramafic rock',
  zones: [
    { name: 'bauxite laterite', meaning: 'Aluminium ore is richest in the middle of the red crust, under a patchy iron ferricrete top, on flat ground: it thins and vanishes on slopes.' },
    { name: 'nickel laterite', meaning: 'Nickel laterite forms only over peridotite: the richest nickel is at the base of the crust.' },
  ],
  plan({ g, rand }) {
    const p = g.params;
    if (p.water !== 'ancient' || p.composition !== 'rocky') return [];
    // Iron (the ferricrete top) last, so its palette slot is the deposit's last cost.
    const ores: CommodityId[] = g.intrusions.some((it) => it.kind === 'pluton' && it.suite === 'mafic') ? ['aluminium', 'nickel', 'iron'] : ['aluminium', 'iron'];
    return [{ kind: 'laterite', x: 0, z: 0, reach: 0, host: -1, y: 0, size: 0, seed: seedFrom(rand), ores, data: [] }];
  },
  column(d, _g, c, s) {
    if (c.slope >= 8) return false;
    const n = (fbm2(c.x / 600, c.z / 600, d.seed, 3) - 0.35) / 0.65;
    const t = n > 0 ? (6 + 30 * n) * (1 - c.slope / 8) : 0;
    s[0] = t > 2 ? t : 0;
    if (s[0] === 0) return false;
    if (s[0] > 4) c.regolith = Math.min(c.regolith, 1);
    return c.regolith + s[0];
  },
  cell(d, _g, c, y, out, s) {
    if (!PARENTS.has(out.material) || !isRock(out)) return;
    // The base is ragged: pinnacles of fresh rock poke up into the crust.
    const base = s[0] * (0.8 + 0.2 * valueNoise3(c.x / 15, y / 15, c.z / 15, d.seed + 2));
    if (out.depth >= c.regolith + base) return;
    const t = (out.depth - c.regolith) / base;
    if (out.material === PERIDOTITE && d.ores.includes('nickel')) {
      putHalo(out, d, LATERITE, 2);
      putOre(out, d, d.ores.indexOf('nickel'), 6 + 8 * t, 2);
    } else {
      putHalo(out, d, LATERITE, 1);
      // The top quarter is ferricrete: iron oxide hardened into a crust, in patches.
      if (t < 0.25 && valueNoise3(c.x / 25, y / 25, c.z / 25, d.seed + 4) > 0.35) putOre(out, d, d.ores.indexOf('iron'), 5 + 5 * (1 - 4 * t), 1);
      else putOre(out, d, 0, 4 + 8 * Math.sin(Math.PI * t), 1);
    }
  },
};

export const placer: SystemModule = {
  kind: 'placer', name: 'Placer',
  signs: 'Heavy grains washed out of older rock and dropped in the gravel of ancient river channels.',
  pathfinders: 'heavy minerals: magnetite, ilmenite, zircon, monazite',
  zones: [
    { name: 'bedrock gravel', meaning: 'The richest grains sit in the bottom gravel, on bedrock: dig to the channel floor.' },
    { name: 'channel gravel', meaning: 'Lean gravel: the rich layer is deeper, at the bottom of the channel.' },
  ],
  plan({ g, rand, placed }) {
    if (g.params.water !== 'ancient') return [];
    const has = (...k: string[]) => placed.some((p) => k.includes(p.kind));
    const ores: CommodityId[] = has('porphyry', 'orogenic', 'epithermal') ? ['gold'] : has('greisen') ? ['tin'] : ['titanium', 'ree'];
    return [{ kind: 'placer', x: 0, z: 0, reach: 0, host: -1, y: 0, size: 0, seed: seedFrom(rand), ores, data: [] }];
  },
  column(d, g, c, s) {
    if (!c.channel) return false;
    // A U-shaped channel: deepest (12 m under the regolith) on the channel's line, shallow at its banks, with a lumpy floor.
    const q = Math.abs(fbm2(c.x / 500, c.z / 500, g.seed + 501, 4) - 0.5) / 0.012;
    const deep = 12 * Math.sqrt(Math.max(0, 1 - q * q)) * (0.8 + 0.2 * valueNoise2(c.x / 40, c.z / 40, d.seed + 2));
    s[0] = c.regolith + deep;
    // The bottom third is the rich bedrock gravel (8 to 12 m where the channel is deepest).
    s[1] = c.regolith + deep * (2 / 3);
    return deep > 0 ? s[0] : false;
  },
  cell(d, _g, c, y, out, s) {
    if (!isRock(out) || out.depth >= s[0]) return;
    const bed = out.depth > s[1];
    // The channel is a fill: river gravel cut into the bedrock, holding the heavy grains.
    putHalo(out, d, GRAVEL, bed ? 1 : 2);
    const n = valueNoise3(c.x / 8, y / 8, c.z / 8, d.seed);
    const k = d.ores.length > 1 && valueNoise3(c.x / 30, y / 30, c.z / 30, d.seed + 1) > 0.7 ? 1 : 0;
    putOre(out, d, k, bed ? 8 + 7 * n : 2 + 4 * n, bed ? 1 : 2);
  },
};

export const regolith: SystemModule = {
  kind: 'regolith', name: 'Lunar regolith',
  signs: 'Soil gardened by meteorites for billions of years, holding solar-wind gas and grains of its bedrock.',
  pathfinders: 'helium-3, titanium (ilmenite), metal grains',
  zones: [
    { name: 'mature topsoil', meaning: 'Helium-3 is only in the top 4 m of old, undisturbed soil: skim wide, do not dig deep, and avoid fresh crater ejecta.' },
    { name: 'ilmenite soil', meaning: 'Titanium-rich soil lies over basalt bedrock: follow the dark mare plains.' },
    { name: 'metal-grain soil', meaning: 'Iron grains from meteorites are scattered through the soil away from basalt.' },
  ],
  plan({ g, rand }) {
    const p = g.params;
    if (p.composition !== 'rocky' || p.water !== 'none' || p.impacts < 0.5) return [];
    return [{ kind: 'regolith', x: 0, z: 0, reach: 0, host: -1, y: 0, size: 0, seed: seedFrom(rand), ores: ['iron', 'titanium', 'helium3'], data: [] }];
  },
  column(d, g, c, s) {
    if (c.regolith <= 0) return false;
    // s[0]: basalt bedrock under the soil; s[1]: maturity, low on fresh ejecta; s[2]: patchiness.
    const yr = restoredY(g.faults, c.faults, c.fold, c.surface - c.regolith - 2);
    const li = layerAt(c.bounds, g.stack.length, yr);
    s[0] = (li >= 0 ? g.stack[li].material : g.basement) === BASALT ? 1 : 0;
    s[1] = (0.5 + 0.5 * Math.min(1, g.params.age / 4) * g.params.impacts) * (1 - c.fresh);
    s[2] = fbm2(c.x / 300, c.z / 300, d.seed, 3);
    return c.regolith;
  },
  cell(d, _g, c, y, out, s) {
    if (out.cover !== COVER.regolith) return;
    if (out.depth < 4) {
      putOre(out, d, 2, (s[2] - 0.5) * 40 * s[1] * (s[0] ? 1 : 0.6), 1);
      return;
    }
    const v = valueNoise3(c.x / 40, y / 8, c.z / 40, d.seed + 3);
    if (s[0] && v > 0.45) putOre(out, d, 1, 4 + 20 * (v - 0.45), 2);
    else if (!s[0] && v > 0.6) putOre(out, d, 0, 2 + 20 * (v - 0.6), 3);
  },
};

export const strataSystems: SystemModule[] = [kreep, bif, evaporite, redox, laterite, placer, regolith];
