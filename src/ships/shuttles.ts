import type { ShipId } from '../data/ships';
import { Kit, plates, std, V, type LegShape, type Look, type Paints } from './kit';

/** Every look a shuttle can have, with what her legs are like. Ahead is −z; the hatch and the ladder are on +z. */
export interface HullModel {
  look: Look;
  legs: LegShape;
  build(k: Kit, P: Paints): void;
}
const HALF = Math.PI;

export const SHUTTLES: Record<ShipId, HullModel> = {
  /** A real expedition lander: a faceted cabin on a stage in gold foil, tanks round it. */
  basic: {
    look: 'expedition', legs: 'truss',
    build(k, P) {
      const oct = [0, Math.PI / 8, 0] as const;
      k.cyl(1.55, 1.55, 0.95, P.foil, [0, 1.65, 0], oct, 8);
      for (const y of [2.15, 1.15]) k.cyl(1.62, 1.62, 0.08, P.second, [0, y, 0], oct, 8);
      k.round(4, () => k.ball(0.4, P.steel, [0, 1.65, 1.5], [1, 1.1, 0.7]));
      k.cyl(1, 1.25, 1.25, P.hull, [0, 2.8, 0], oct, 8);
      k.cyl(0.55, 1, 0.45, P.hull, [0, 3.65, 0], oct, 8);
      k.cyl(0.42, 0.46, 0.25, P.steel, [0, 3.95, 0]);
      k.ring(0.42, 0.04, P.accent, [0, 4.08, 0]);
      // The hatch, and before it the windows the pilot looks out of.
      k.box(1, 1.05, 0.5, P.hull, [0, 2.75, 1], null, 0.12);
      k.box(0.62, 0.78, 0.08, P.second, [0, 2.65, 1.26], null, 0.08);
      k.ring(0.12, 0.022, P.steel, [0, 2.65, 1.32], [0, 0, 0], 20);
      const panes = () => k.both(() => k.slab([[0, 0], [0.42, 0.06], [0.3, 0.42], [0.02, 0.36]], 0.05, P.glass, [0.6, 3.05, 0.93], [-0.18, 0.62, 0]));
      panes();
      k.at([0, 0, 0], [0, HALF, 0], () => {
        panes();
        k.box(0.86, 0.62, 0.1, P.steel, [0, 2.98, 1.03], [-0.19, 0, 0], 0.06);
        k.box(0.74, 0.5, 0.1, P.glass, [0, 2.98, 1.06], [-0.19, 0, 0], 0.06);
      });
      k.both(() => {
        k.box(0.5, 0.7, 0.6, P.second, [1.15, 2.7, -0.3], null, 0.08);
        k.quad(P, [1.35, 3.25, 0], [0, Math.PI / 2, 0]);
        k.rod(V(1.05, 3.1, 0), V(1.35, 3.25, 0), 0.04, P.steel);
        k.cyl(0.09, 0.09, 0.12, P.lamp, [0.42, 2.12, 1.52], [Math.PI / 2, 0, 0], 16);
        k.box(0.16, 0.5, 0.02, P.accent, [0.42, 2.75, 1.26], null, 0.01);
      });
      k.dish(0.5, P, [-0.75, 4.05, -0.5], [-0.6, 0, 0.5]);
      k.rod(V(0.5, 3.7, -0.4), V(0.5, 4.8, -0.4), 0.018, P.steel);
      k.bell(0.62, 0.48, P, [0, 1.18, 0]);
      k.ladder(P, 1.75, 0.35, 1.58, 2.1);
    },
  },

  /** A dart standing on its tail: a glass nose, two big engines on stub wings. */
  scout: {
    look: 'expedition', legs: 'truss',
    build(k, P) {
      const red = std(0xc8281e, 0.2, 0.42);
      k.turn([[0.5, 0.95], [0.72, 1.3], [0.78, 2], [0.7, 2.9]], P.hull);
      k.turn([[0.7, 2.9], [0.6, 3.5], [0.42, 4.1]], red);
      k.turn([[0.42, 4.1], [0.2, 4.6], [0.05, 4.9]], P.second);
      k.rod(V(0, 4.85, 0), V(0, 5.3, 0), 0.02, P.steel);
      k.at([0, 0, 0], [0, HALF, 0], () => {
        k.ball(0.55, P.glass, [0, 3.25, 0.32], [0.82, 1.35, 0.85]);
        k.at([0, 3.25, 0.32], null, () => k.ring(0.75, 0.03, P.steel, [0, 0, 0.1], [0, 0, 0], 40), [0.62, 1.02, 1]);
        k.box(0.05, 1.3, 0.05, P.steel, [0, 3.35, 0.78], [-0.22, 0, 0], 0.02);
      });
      k.both(() => {
        k.slab([[0.5, 1.35], [1.45, 1.05], [1.45, 1.9], [0.5, 2.75]], 0.12, P.hull);
        k.slab([[1, 1.35], [1.2, 1.28], [1.2, 2.12], [1, 2.3]], 0.16, red, [0, 0, 0], null, 0.005);
        k.at([1.5, 0, 0], null, () => {
          k.turn([[0.3, 1], [0.42, 1.2], [0.45, 1.9], [0.36, 2.55], [0.12, 2.9], [0.01, 2.95]], P.second);
          k.ring(0.45, 0.03, red, [0, 1.85, 0]);
          k.ring(0.43, 0.02, P.steel, [0, 1.3, 0]);
          k.bell(0.4, 0.5, P, [0, 1.05, 0]);
          k.slab([[0.35, 1.5], [0.66, 1.45], [0.66, 1.75], [0.35, 2.25]], 0.06, red);
        });
      });
      k.slab([[0.6, 1.2], [1.35, 0.8], [1.35, 1.35], [0.6, 2.8]], 0.08, red, [0, 0, 0], [0, Math.PI / 2, 0]);
      k.bell(0.42, 0.45, P, [0, 0.98, 0]);
      k.box(0.52, 0.8, 0.06, P.second, [0, 2.1, 0.77], null, 0.08);
      k.box(0.4, 0.66, 0.06, P.dark, [0, 2.1, 0.8], null, 0.06);
      k.ladder(P, 0.98, 0.35, 0.8, 1.7);
    },
  },

  /** A smooth pearl drop with a dark glass band. */
  needle: {
    look: 'pearl', legs: 'blade',
    build(k, P) {
      k.turn([[0.01, 0.85], [0.9, 0.95], [1.5, 1.4], [1.62, 1.9]], P.second, undefined, null, 56);
      k.turn([[1.62, 1.9], [1.6, 2.25], [1.42, 2.7]], P.hull, undefined, null, 56);
      k.turn([[1.42, 2.7], [1.39, 2.75], [1.2, 3.2], [1.16, 3.24]], P.glass, undefined, null, 56);
      k.turn([[1.17, 3.24], [0.8, 3.75], [0.35, 4.05], [0.01, 4.12]], P.hull, undefined, null, 56);
      k.ring(1.63, 0.03, P.lamp, [0, 1.9, 0], undefined, 72);
      k.ring(1.42, 0.015, P.lamp, [0, 2.7, 0], undefined, 72);
      for (const a of [1, 2, 3]) k.at([0, 0, 0], [0, (a * Math.PI) / 2, 0], () => k.slab([[1.1, 1.3], [1.95, 1.5], [1.85, 2.2], [1.3, 3], [1.05, 3]], 0.1, P.hull, [0, 0, 0], [0, -Math.PI / 2, 0]));
      k.box(0.8, 1.15, 0.1, P.steel, [0, 2.2, 1.56], [-0.1, 0, 0], 0.2);
      k.box(0.7, 1.05, 0.1, P.second, [0, 2.2, 1.59], [-0.1, 0, 0], 0.2);
      k.turn([[0.4, 1], [0.62, 0.55], [0.58, 0.55], [0.3, 0.95]], P.dark);
      k.ring(0.6, 0.035, P.engine, [0, 0.56, 0]);
      k.disc(0.45, P.engine, [0, 0.75, 0], [Math.PI / 2, 0, 0]);
      k.ladder(P, 1.78, 0.35, 1.62, 1.6);
    },
  },

  /** A broad capsule with a belt of windows, a docking collar and four pods of engines. */
  crew: {
    look: 'expedition', legs: 'truss',
    build(k, P) {
      const blue = std(0x2f6fb8, 0.15, 0.42);
      k.turn([[0.01, 1.15], [1.6, 1.2], [2.3, 1.6], [2.42, 2]], P.dark, undefined, null, 48);
      k.turn([[2.42, 2], [2.4, 2.5], [2.2, 3.1]], P.hull, undefined, null, 48);
      k.turn([[2.2, 3.1], [2.18, 3.15], [1.98, 3.7], [1.96, 3.74]], blue, undefined, null, 48);
      k.turn([[1.96, 3.74], [1.55, 4.55], [1, 5.05]], P.hull, undefined, null, 48);
      k.cyl(0.85, 1, 0.35, P.steel, [0, 5.2, 0]);
      k.ring(0.85, 0.07, P.accent, [0, 5.38, 0]);
      k.cyl(0.7, 0.7, 0.05, P.dark, [0, 5.38, 0]);
      k.round(12, (i) => {
        if (!i) return;
        k.box(0.62, 0.42, 0.1, P.glass, [0, 3.42, 2.1], [-0.34, 0, 0], 0.14);
        k.box(0.72, 0.52, 0.06, P.steel, [0, 3.42, 2.07], [-0.34, 0, 0], 0.16);
        k.box(0.3, 0.05, 0.02, P.lamp, [0, 3.3, 2.2], [-0.34, 0, 0], 0.01);
      });
      k.box(1.15, 1.5, 0.5, P.hull, [0, 2.6, 2.2], [-0.06, 0, 0], 0.18);
      k.box(0.8, 1.15, 0.1, blue, [0, 2.55, 2.46], [-0.06, 0, 0], 0.14);
      k.ball(0.15, P.glass, [0, 2.85, 2.5]);
      k.round(4, () => {
        k.box(0.9, 1.5, 0.75, P.hull, [0, 2.25, 2.35], [0.1, 0, 0], 0.22);
        k.box(0.5, 0.12, 0.08, P.accent, [0, 2.75, 2.75], [0.1, 0, 0], 0.03);
        k.both(() => k.bell(0.24, 0.35, P, [0.22, 1.5, 2.38], [0.12, 0, 0]));
      }, Math.PI / 4);
      k.dish(0.42, P, [1, 5, -0.7], [-0.5, 0, -0.6]);
      k.ladder(P, 2.72, 0.35, 2.5, 1.85, 0.3);
    },
  },

  /** A worked mining machine: armour, a cage of pipes, heavy legs. */
  bulldog: {
    look: 'machine', legs: 'heavy',
    build(k, P) {
      k.box(2.7, 0.9, 2.7, P.second, [0, 1.65, 0], null, 0.25);
      k.box(2.8, 0.18, 2.8, P.hazard, [0, 2.12, 0], null, 0.08);
      k.box(1.9, 1.35, 1.8, P.hull, [0, 2.85, 0], null, 0.28);
      k.box(1.5, 0.35, 1.4, P.second, [0, 3.65, 0], null, 0.12);
      // The windscreen behind its bars is ahead, the hatch behind.
      k.at([0, 0, 0], [0, HALF, 0], () => {
        k.box(1.35, 0.5, 0.2, P.glass, [0, 3.15, 0.88], [-0.12, 0, 0], 0.06);
        for (const x of [-0.45, 0, 0.45]) k.box(0.06, 0.62, 0.1, P.dark, [x, 3.15, 1], [-0.12, 0, 0], 0.02);
      });
      k.box(0.8, 1, 0.1, P.dark, [0, 2.78, 0.92], null, 0.05);
      k.box(0.6, 0.12, 0.08, P.hazard, [0, 3.36, 0.94], null, 0.02);
      k.both(() => {
        k.cyl(0.36, 0.36, 1.5, P.foil, [1.25, 2.75, -0.2]);
        for (const y of [3.2, 2.3]) k.ring(0.37, 0.04, P.accent, [1.25, y, -0.2]);
        k.rod(V(0.95, 2.2, 1.35), V(0.95, 3.85, 0.85), 0.05, P.steel);
        k.rod(V(0.95, 3.85, 0.85), V(0.95, 3.85, -0.85), 0.05, P.steel);
        k.rod(V(0.95, 3.85, -0.85), V(0.95, 2.2, -1.35), 0.05, P.steel);
        for (const s of [1, -1]) {
          k.box(0.34, 0.26, 0.2, P.dark, [0.6, 3.95, s * 0.8]);
          k.box(0.26, 0.18, 0.05, P.lamp, [0.6, 3.95, s * 0.91], null, 0.02);
        }
        k.cyl(0.09, 0.11, 0.8, P.dark, [0.55, 4, 0], null, 14);
      });
      for (const s of [1, -1]) k.rod(V(-0.95, 3.85, s * 0.85), V(0.95, 3.85, s * 0.85), 0.05, P.steel);
      k.bell(0.6, 0.65, P, [0, 1.15, 0]);
      k.round(4, () => k.box(0.55, 0.7, 0.55, P.hull, [0, 1.7, 1.85], null, 0.1), Math.PI / 4);
      k.ladder(P, 1.72, 0.35, 1.45, 2.1);
    },
  },

  /** A flying crane: a glass cab at the front of a frame, four containers, an engine at each corner. */
  hauler: {
    look: 'expedition', legs: 'heavy',
    build(k, P) {
      const yellow = std(0xffffff, 0.2, 0.62, { map: plates(6, 5, '#d39a2c', 0.4) }), box = ['#b5442c', '#2f6f8a'].map((c) => std(0xffffff, 0.12, 0.62, { map: plates(10, 1, c, 0.3) }));
      k.at([0, 0, 0], null, () => {
        for (const y of [2.05, 5]) for (const s of [-1, 1]) {
          k.box(0.28, 0.28, 6.2, yellow, [s * 1.35, y, 0], null, 0.04);
          k.box(6.2, 0.28, 0.28, yellow, [0, y, s * 1.35], null, 0.04);
          k.box(0.2, 0.2, 6.2, P.second, [s * 2.9, y, 0], null, 0.03);
          k.box(6.2, 0.2, 0.2, P.second, [0, y, s * 2.9], null, 0.03);
        }
        for (const x of [-1, 1]) for (const z of [-1, 1]) {
          k.box(0.2, 3, 0.2, P.second, [x * 2.95, 3.5, z * 2.95], null, 0.03);
          k.box(2.3, 2.45, 2.3, box[x * z > 0 ? 0 : 1], [x * 1.62, 3.52, z * 1.62], null, 0.06);
          for (const y of [2.6, 4.45]) k.box(2.4, 0.12, 2.4, P.dark, [x * 1.62, y, z * 1.62], null, 0.03);
          k.at([x * 3.25, 0, z * 3.25], null, () => {
            k.turn([[0.45, 1.3], [0.62, 1.5], [0.62, 2.6], [0.4, 3], [0.01, 3.05]], P.hull, undefined, null, 28);
            k.ring(0.63, 0.05, P.accent, [0, 2.2, 0], undefined, 28);
            k.bell(0.58, 0.55, P, [0, 1.35, 0]);
          });
        }
        k.cyl(0.55, 0.55, 3.4, P.foil, [0, 3.6, 0]);
        k.at([0, 5.95, -1.5], [0, HALF, 0], () => {
          k.box(2, 1.45, 2, P.hull, [0, 0, -0.1], null, 0.25);
          k.box(1.75, 0.95, 0.5, P.glass, [0, 0.12, 0.82], [-0.25, 0, 0], 0.12);
          k.box(1.5, 0.5, 0.5, P.glass, [0, -0.5, 0.78], [0.5, 0, 0], 0.1);
          for (const x of [-0.45, 0.45]) k.box(0.07, 1.05, 0.06, P.steel, [x, 0.12, 1.08], [-0.25, 0, 0], 0.02);
          k.both(() => {
            k.box(0.1, 0.7, 1, P.glass, [1, 0.1, 0.1], null, 0.04);
            k.box(0.45, 0.28, 0.25, P.dark, [0.6, 0.88, 0.7]);
            k.box(0.36, 0.2, 0.05, P.lamp, [0.6, 0.88, 0.84], null, 0.02);
          });
          // The hatch is at the back of the cab, over the ladder.
          k.box(0.9, 1.15, 0.1, P.second, [0, -0.05, -1.12], null, 0.08);
          k.cyl(0.1, 0.12, 0.2, P.accent, [0, 0.85, -0.5]);
          k.rod(V(-0.7, 0.6, -0.7), V(-0.7, 2, -0.7), 0.02, P.steel);
        });
        for (const s of [1, -1]) k.box(6.3, 0.16, 0.3, P.hazard, [0, 5, s * 3.05], null, 0.03);
      }, [0.78, 0.95, 0.78]);
      k.ladder(P, 2.72, 0.35, 2.5, 4.85, 0.3);
    },
  },
};
