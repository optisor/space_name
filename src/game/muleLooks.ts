import * as THREE from 'three';
import { Kit, paintsOf, V, type Paints } from '../ships/kit';

/** The mules there are: each its own model, all alike in what they can do and where they fit. */
export const MULE_KINDS = ['machine', 'expedition', 'pearl'] as const;
export type MuleKind = (typeof MULE_KINDS)[number];

/** What of a mule does not move: her hull, bed and head. Forward is −z; the bed's floor is at 0.65 m and its middle at z 0.2, as the load needs it. */
export interface MuleDress { still: THREE.Group; paints: Paints }

type P3 = readonly [number, number, number];
const TRACK = 0.53;
/** Nothing stands higher: a mule goes under low roofs. */
export const DRESS_TOP = 1.37;

/** A plate with warning stripes as wide as they are high on any plate. */
function striped(k: Kit, w: number, h: number, d: number, P: Paints, p: P3, r: P3 | null): void {
  const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv;
  for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w * 2.6, u.getY(i) * h * 2.6);
  k.put(g, P.hazard, p, r);
}

/** Drawn with the head at +z, and turned at the end. */
const DRESS: Readonly<Record<MuleKind, (k: Kit, P: Paints) => void>> = {
  /** A worn yellow machine: armour, a roll cage, two big lamps, hydraulics. */
  machine(k, P) {
    k.box(0.68, 0.32, 1.85, P.second, [0, 0.42, 0], null, 0.05);
    k.box(1.34, 0.07, 1.5, P.second, [0, 0.615, -0.2], null, 0.015);
    striped(k, 1.34, 0.32, 0.08, P, [0, 0.78, -0.94], null);
    k.box(1.34, 0.4, 0.08, P.hull, [0, 0.81, 0.54], null, 0.02);
    k.box(1.0, 0.4, 0.38, P.hull, [0, 0.76, 0.76], null, 0.06);
    k.box(0.72, 0.13, 0.04, P.glass, [0, 0.83, 0.945], null, 0.02);
    for (const x of [-0.24, 0, 0.24]) k.box(0.035, 0.16, 0.05, P.dark, [x, 0.83, 0.955], null, 0.01);
    striped(k, 0.68, 0.14, 0.07, P, [0, 0.52, 0.97], null);
    k.rod(V(-0.5, 1.22, 0.46), V(0.5, 1.22, 0.46), 0.035, P.steel);
    k.cyl(0.045, 0.055, 0.4, P.dark, [-0.42, 1.1, 0.68], null, 14);
    for (const x of [-1, 1]) {
      k.box(0.38, 0.06, 1.95, P.hull, [x * TRACK, 0.52, 0], null, 0.02);
      striped(k, 0.38, 0.2, 0.05, P, [x * TRACK, 0.44, -1.03], [0.2, 0, 0]);
      k.box(0.07, 0.32, 1.5, P.hull, [x * 0.665, 0.8, -0.2], null, 0.015);
      for (const z of [-0.75, -0.38, -0.02, 0.35]) k.box(0.1, 0.34, 0.06, P.second, [x * 0.675, 0.8, z], null, 0.012);
      k.rod(V(x * 0.6, 0.64, 0.6), V(x * 0.5, 1.22, 0.46), 0.035, P.steel);
      k.rod(V(x * 0.5, 1.22, 0.46), V(x * 0.655, 0.97, -0.35), 0.028, P.steel);
      k.box(0.24, 0.18, 0.12, P.dark, [x * 0.33, 1.27, 0.5], null, 0.03);
      k.box(0.18, 0.12, 0.03, P.lamp, [x * 0.33, 1.27, 0.565], null, 0.01);
    }
  },
  /** White plates, gold foil, a short mast with two eyes. */
  expedition(k, P) {
    k.box(0.68, 0.28, 1.75, P.foil, [0, 0.42, 0], null, 0.05);
    k.box(1.32, 0.06, 1.5, P.second, [0, 0.62, -0.2], null, 0.02);
    k.box(1.32, 0.3, 0.05, P.hull, [0, 0.79, -0.95], null, 0.02);
    k.box(1.32, 0.36, 0.06, P.hull, [0, 0.81, 0.55], null, 0.02);
    k.box(0.95, 0.3, 0.38, P.hull, [0, 0.76, 0.76], [0.12, 0, 0], 0.08);
    k.box(0.7, 0.1, 0.03, P.glass, [0, 0.8, 0.96], [0.12, 0, 0], 0.02);
    k.box(0.34, 0.02, 0.26, P.accent, [-0.08, 0.93, 0.73], [0.12, 0, 0], 0.008);
    k.rod(V(0.3, 0.88, 0.72), V(0.3, 1.24, 0.72), 0.03, P.steel);
    k.box(0.34, 0.15, 0.16, P.hull, [0.3, 1.28, 0.74], null, 0.04);
    for (const x of [0.2, 0.4]) {
      k.cyl(0.055, 0.055, 0.06, P.second, [x, 1.28, 0.84], [Math.PI / 2, 0, 0], 20);
      k.cyl(0.036, 0.036, 0.066, P.glass, [x, 1.28, 0.842], [Math.PI / 2, 0, 0], 20);
    }
    k.dish(0.15, P, [-0.34, 1.1, 0.7], [-0.5, 0, 0.3]);
    for (const x of [-1, 1]) {
      k.box(0.38, 0.05, 1.7, P.hull, [x * TRACK, 0.51, -0.05], null, 0.02);
      k.box(0.02, 0.06, 1.4, P.accent, [x * (TRACK + 0.19), 0.51, -0.05], null, 0.005);
      k.box(0.05, 0.3, 1.5, P.hull, [x * 0.65, 0.79, -0.2], null, 0.02);
      for (const z of [-0.9, -0.2, 0.5]) k.rod(V(x * 0.685, 0.62, z), V(x * 0.685, 1.02, z), 0.02, P.steel);
      k.rod(V(x * 0.685, 1.02, -0.9), V(x * 0.685, 1.02, 0.5), 0.02, P.steel);
      k.cyl(0.055, 0.055, 0.05, P.lamp, [x * 0.36, 0.68, 0.955], [Math.PI / 2, 0, 0], 20);
    }
  },
  /** A pearl shell with a face of light; the tracks run half hidden. */
  pearl(k, P) {
    const shell = ([[-1.04, 0.36], [-1.0, 0.6], [0.55, 0.62], [0.95, 0.52], [1.06, 0.34], [0.95, 0.34], [0.75, 0.47], [-0.8, 0.47], [-0.95, 0.34]] as const).map(([z, y]) => [-z, y] as const);
    k.box(0.68, 0.26, 1.8, P.second, [0, 0.44, 0], null, 0.1);
    k.box(1.34, 0.07, 1.5, P.second, [0, 0.615, -0.2], null, 0.03);
    k.box(1.34, 0.3, 0.07, P.hull, [0, 0.79, -0.95], [0.12, 0, 0], 0.034);
    k.ball(0.5, P.hull, [0, 0.74, 0.64], [1.32, 0.62, 0.64]);
    k.ball(0.44, P.glass, [0, 0.78, 0.76], [1.2, 0.42, 0.52]);
    k.box(0.34, 0.022, 0.03, P.lamp, [0, 0.8, 0.985], null, 0.01);
    k.rod(V(0.42, 0.95, 0.5), V(0.48, 1.25, 0.42), 0.012, P.steel);
    k.ball(0.028, P.lamp, [0.48, 1.26, 0.42], undefined, 12);
    for (const x of [-1, 1]) {
      k.slab(shell, 0.32, P.hull, [x * TRACK, 0, 0], [0, Math.PI / 2, 0], 0.025);
      k.box(0.012, 0.018, 1.5, P.lamp, [x * (TRACK + 0.188), 0.55, -0.2], null, 0.004);
      k.box(0.06, 0.3, 1.5, P.hull, [x * 0.66, 0.79, -0.2], [0, 0, x * -0.08], 0.03);
      k.box(0.02, 0.014, 1.4, P.lamp, [x * 0.67, 0.945, -0.2], null, 0.005);
      k.ball(0.035, P.lamp, [x * 0.24, 0.8, 0.965], undefined, 12);
    }
  },
};

export function dressMule(kind: MuleKind): MuleDress {
  const k = new Kit(), paints = paintsOf(kind), still = new THREE.Group(), turned: P3 = [0, Math.PI, 0];
  k.at([0, 0, 0], turned, () => DRESS[kind](k, paints));
  k.into(still);
  still.name = 'dress';
  return { still, paints };
}
