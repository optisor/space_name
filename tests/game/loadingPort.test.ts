import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { TUNING as T } from '../../src/data/tuning';
import { GRANITE } from '../../src/geology/materials';
import { builderLooked } from '../../src/game/base';
import { builderSpot } from '../../src/game/builderUnit';
import { Cargo } from '../../src/game/cargo';
import { Equipment, fits } from '../../src/game/equipment';
import { groundLabel } from '../../src/game/equipmentScreen';
import { loadEnd, moveLoadAt, storeTabs, tabVerdict, type EquipContext } from '../../src/game/equipView';
import { Lander } from '../../src/game/lander';
import { buildLander } from '../../src/game/landerModel';
import { equipStores, whatE, type EState } from '../../src/game/loadingPort';
import type { ItemKind } from '../../src/game/mass';

const P = T.loadingPort;
const [W, H, D] = P.size;

describe('the loading port: where it stands', () => {
  const l = new Lander({ x: 100.4, y: 20, z: -50.6 });

  it('stands 2.8 m from the lander’s middle along +x, on the lander’s ground', () => {
    expect(P.offset).toBe(2.8);
    expect(l.port()).toEqual({ x: 103.2, y: 20, z: -50.6 });
  });

  it('is clear of the door, the ladder, the spawn point and the lander’s feet', () => {
    const s = l.spawnPoint();
    // The door and ladder are on the +z side, along x = 0; the spawn point is 3 m out on +z.
    expect(l.portCovers(s.x, s.z, 1)).toBe(false);
    expect(l.portCovers(l.at.x, l.at.z + 1.5, 1)).toBe(false);
    // The feet stand 2 m out on the diagonals, their pads 0.38 m round.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) expect(l.portCovers(l.at.x + sx * Math.SQRT1_2 * 2, l.at.z + sz * Math.SQRT1_2 * 2, 0.38)).toBe(false);
  });

  it('never overlaps the builder unit, wherever its search puts it, with a metre to walk between', () => {
    const [bw, , bd] = T.base.builder.size, r = T.base.builder.search, p = l.port();
    const tx = Math.round(l.at.x), tz = Math.round(l.at.z) + T.base.builder.fromLander;
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.hypot(dx, dz) > r + 1e-9) continue;
        // The builder faces the lander (yaw π): its width along x, its depth along z.
        const apart = Math.abs(tx + dx - p.x) - (bw + W) / 2 > 1 || Math.abs(tz + dz - p.z) - (bd + D) / 2 > 1;
        expect(apart).toBe(true);
      }
    const spot = builderSpot(() => 20, l.at)!;
    expect(l.portCovers(spot.x, spot.z, Math.max(bw, bd))).toBe(false);
  });

  it('keeps set-down piles off its footprint', () => {
    const p = l.port();
    expect(l.portCovers(p.x, p.z, 0)).toBe(true);
    expect(l.portCovers(p.x + W / 2 + 0.2, p.z, 0.3)).toBe(true);
    expect(l.portCovers(p.x + W / 2 + 0.4, p.z, 0.3)).toBe(false);
  });
});

describe('the loading port: looking at it', () => {
  const l = new Lander({ x: 0, y: 0, z: 0 });
  const p = l.port();

  it('is looked at within 2.5 m, from beside it or from the lander', () => {
    expect(P.reach).toBe(2.5);
    // 1.8 m out beyond its outer face, looking at it a little down.
    expect(l.portLooked({ x: p.x + W / 2 + 1.8, y: 1.65, z: 0 }, { x: -1, y: -0.3, z: 0 })).toBe(true);
    // From its side, looking across at it.
    expect(l.portLooked({ x: p.x, y: 1.65, z: 2 }, { x: 0, y: -0.4, z: -1 })).toBe(true);
  });

  it('is not looked at from too far, over its top, or looking elsewhere', () => {
    expect(l.portLooked({ x: p.x + W / 2 + 2.7, y: 1.65, z: 0 }, { x: -1, y: -0.25, z: 0 })).toBe(false);
    expect(l.portLooked({ x: p.x + 1.5, y: 1.65, z: 0 }, { x: -1, y: 0.1, z: 0 })).toBe(false);
    expect(l.portLooked({ x: p.x + 1.5, y: 1.65, z: 0 }, { x: 1, y: -0.3, z: 0 })).toBe(false);
    // At the door, looking at the lander.
    expect(l.portLooked(l.spawnPoint(), { x: 0, y: 0, z: -1 })).toBe(false);
    expect(l.portLooked({ x: p.x + 1, y: 1.65, z: 0 }, { x: 0, y: 0, z: 0 })).toBe(false);
  });

  it('closes beyond 4 m of its middle, along the ground', () => {
    expect(P.close).toBe(4);
    expect(l.nearPort({ x: p.x + 3.9, y: 0, z: 0 })).toBe(true);
    expect(l.nearPort({ x: p.x, y: 3, z: 3.9 })).toBe(true);
    expect(l.nearPort({ x: p.x + 2.9, y: 0, z: 2.9 })).toBe(false);
  });
});

describe('E at the port, the lander and the builder', () => {
  const S: EState = {
    builderOpen: false, portOpen: false, hatch: false, inRoom: false,
    canBoard: false, portLooked: false, builderLooked: false, nearBuilder: false, nearBody: false,
  };

  it('opens the hold at the port, even within boarding distance', () => {
    expect(whatE({ ...S, canBoard: true, portLooked: true })).toBe('port');
  });

  it('boards looking elsewhere, and works the builder looking at it', () => {
    expect(whatE({ ...S, canBoard: true })).toBe('board');
    expect(whatE({ ...S, canBoard: true, builderLooked: true, nearBuilder: true })).toBe('builder');
    expect(whatE({ ...S, nearBuilder: true })).toBe('builder');
    expect(whatE({ ...S, nearBody: true })).toBe('body');
    expect(whatE(S)).toBeNull();
  });

  it('closes an open port screen or builder screen first, and a room’s hatch comes before the port', () => {
    expect(whatE({ ...S, portOpen: true, canBoard: true, portLooked: true })).toBe('closePort');
    expect(whatE({ ...S, builderOpen: true, canBoard: true })).toBe('closeBuilder');
    expect(whatE({ ...S, hatch: true, inRoom: true, portLooked: true })).toBe('hatch');
    expect(whatE({ ...S, hatch: true, canBoard: true })).toBe('board');
  });

  it('with the real shapes: at the port E opens it, at the door it boards, at the builder it works the builder', () => {
    const l = new Lander({ x: 0, y: 0, z: 0 }), p = l.port();
    const u = builderSpot(() => 0, l.at)!;
    const at = (eye: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }) =>
      whatE({ ...S, canBoard: l.canBoard(eye), portLooked: l.portLooked(eye, dir), builderLooked: builderLooked(u, eye, dir), nearBuilder: Math.hypot(eye.x - u.x, eye.z - u.z) < 3 });
    expect(at({ x: p.x + 1.5, y: 1.65, z: 0 }, { x: -1, y: -0.35, z: 0 })).toBe('port');
    expect(at({ x: 0, y: 1.65, z: 3 }, { x: 0, y: 0, z: -1 })).toBe('board');
    expect(at({ x: u.x, y: 1.65, z: u.z - 2.2 }, { x: 0, y: -0.3, z: 1 })).toBe('builder');
  });
});

describe('the equipment screen at the port', () => {
  const granite: ItemKind = { kind: 'block', material: GRANITE };
  const copper: ItemKind = { kind: 'ore', slot: 2 };
  let n = 0;
  const id = () => ++n;
  /** Outside at the port: a hold of 4 granite blocks and 2 copper lumps, the backpack worn, the mule near. */
  const atPort = (mule: Cargo | null = new Cargo(10000)) => {
    const l = new Lander({ x: 0, y: 0, z: 0 }), me = Equipment.start(id);
    for (let i = 0; i < 4; i++) l.hold.add(granite, 2700);
    l.hold.add(copper, 12);
    l.hold.add(copper, 12);
    const c: EquipContext = {
      me, body: null, aboard: false, gravity: 1.6, charge: () => 1, commodities: ['iron', 'copper'], suitLimitKg: 187.5,
      stores: equipStores({ aboard: false, atPort: true, lander: l, bag: me.backpack(), mule }),
    };
    return { l, c, me };
  };
  const fromHold = (stack: number) => ({ kind: 'store', store: 'hold', stack }) as const;

  it('offers the hold, the backpack and the near mule, never the locker', () => {
    const { c } = atPort();
    expect(c.stores.locker).toBeUndefined();
    expect(storeTabs(c)).toEqual(['hold', 'backpack', 'mule']);
    expect(storeTabs(atPort(null).c)).toEqual(['hold', 'backpack']);
  });

  it('offers the hold only aboard or at the port', () => {
    const l = new Lander({ x: 0, y: 0, z: 0 }), bag = new Cargo(60);
    expect(Object.keys(equipStores({ aboard: true, atPort: false, lander: l, bag, mule: null }))).toEqual(['locker', 'hold', 'backpack']);
    expect(Object.keys(equipStores({ aboard: false, atPort: false, lander: l, bag, mule: null }))).toEqual(['backpack']);
    expect(Object.keys(equipStores({ aboard: false, atPort: true, lander: l, bag: null, mule: null }))).toEqual(['hold']);
  });

  it('moves stacks hold ↔ mule and hold ↔ backpack as aboard', () => {
    const { l, c, me } = atPort();
    expect(moveLoadAt(fromHold(0), 'mule', 3, c)).toEqual({ ok: true });
    expect(c.stores.mule!.stacks[0]).toMatchObject({ count: 3, kg: 8100 });
    expect(moveLoadAt({ kind: 'store', store: 'mule', stack: 0 }, 'hold', 1, c)).toEqual({ ok: true });
    expect(l.hold.stacks[0]).toMatchObject({ count: 2 });
    expect(moveLoadAt(fromHold(1), 'backpack', 2, c)).toEqual({ ok: true });
    const bag = me.backpack()!, i = bag.stacks.findIndex((s) => s.item.kind === 'ore');
    expect(bag.stacks[i]).toMatchObject({ count: 2, kg: 24 });
    expect(moveLoadAt({ kind: 'store', store: 'backpack', stack: i }, 'hold', 2, c)).toEqual({ ok: true });
    expect(l.hold.stacks.find((s) => s.item.kind === 'ore')).toMatchObject({ count: 2 });
  });

  it('refuses as aboard: a block into the backpack, a full hold, a tool into the hold', () => {
    const { l, c } = atPort();
    expect(tabVerdict(fromHold(0), 'backpack', c)).toEqual({ ok: false, text: 'Too heavy for the backpack: one block is 2.7 t' });
    expect(moveLoadAt(fromHold(0), 'backpack', 1, c).ok).toBe(false);
    expect(tabVerdict({ kind: 'slot', owner: 'me', slot: 'right' }, 'hold', c)).toEqual({ ok: false, text: 'Only blocks and ore go in the hold' });
    while (l.hold.add(granite, 2700));
    expect(loadEnd('hold', c)?.full).toMatch(/^Hold full \(/);
    const mule = c.stores.mule!;
    mule.add(granite, 2700);
    expect(moveLoadAt({ kind: 'store', store: 'mule', stack: 0 }, 'hold', 1, c)).toEqual({ ok: false, why: loadEnd('hold', c)!.full });
    expect(mule.count(GRANITE)).toBe(1);
  });

  it('sets down at your feet and keeps worn kit locked, as outside', () => {
    const { c } = atPort();
    expect(groundLabel(c.aboard)).toBe('Set down here');
    expect(fits({ id: 'suit3' }, 'suit', c.aboard)).toBe(false);
  });
});

describe('the loading port drawn', () => {
  it('is part of the lander model, 2.8 m out on +x, under the lander’s own materials', () => {
    const g = buildLander(), port = g.getObjectByName('loadingPort')!;
    expect(port).toBeDefined();
    expect(port.position.x).toBeCloseTo(P.offset);
    const mats = new Set<THREE.Material>(), portMats = new Set<THREE.Material>();
    g.traverse((o) => {
      if (o instanceof THREE.Mesh) mats.add(o.material as THREE.Material);
    });
    port.traverse((o) => {
      if (o instanceof THREE.Mesh) portMats.add(o.material as THREE.Material);
    });
    // The hull, the dark parts, the foil and the lit window: no material of its own.
    expect(mats.size).toBe(4);
    expect(portMats.size).toBe(2);
    // A short pipe reaches up to the descent stage (radius 1.5 m, from 1.2 m up).
    const box = new THREE.Box3().setFromObject(port);
    expect(box.min.x).toBeLessThan(1.6);
    expect(box.max.y).toBeGreaterThan(1.2);
  });
});
