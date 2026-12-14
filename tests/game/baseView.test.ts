import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { ModuleKind } from '../../src/data/modules';
import { TUNING as T } from '../../src/data/tuning';
import { Base, snapTo, type NewModule } from '../../src/game/base';
import { BaseView, MODULE_KEY } from '../../src/game/baseView';
import { Cargo } from '../../src/game/cargo';
import { ModelMaterials } from '../../src/game/itemModels';

const mod = (kind: ModuleKind, x: number, z: number, yaw = 0, y = 0.2): NewModule => ({ kind, x, y, z, yaw, legs: [0.2, 0.3, 0.4, 0.5], paid: new Cargo(Infinity) });
function outpost() {
  const base = new Base();
  const h = base.add(mod('habitat', 20, 0));
  const s1 = snapTo(base, 'corridor', 20, 5.5)!;
  const c = base.add(mod('corridor', s1.x, s1.z, s1.yaw, s1.y));
  const s2 = snapTo(base, 'airlock', 20, 8.8)!;
  const a = base.add(mod('airlock', s2.x, s2.z, s2.yaw, s2.y));
  return { base, h, c, a };
}
function stage() {
  const added: { o: THREE.Object3D; key: string }[] = [];
  const add = (o: THREE.Object3D, key: string) => void added.push({ o, key });
  const detach = (o: THREE.Object3D) => {
    const i = added.findIndex((x) => x.o === o);
    if (i >= 0) added.splice(i, 1);
  };
  return { added, view: new BaseView(add, detach, new ModelMaterials()) };
}

describe('the base view', () => {
  it('puts its lamp (dark) and a wall-screen stand-in in the scene from the start', () => {
    const { added, view } = stage();
    expect(added.map((a) => a.key)).toEqual(['base-lamp', MODULE_KEY]);
    expect(view.lamp.intensity).toBe(0);
    const standIn = added[1].o;
    expect(standIn.visible).toBe(true);
    view.warmed();
    expect(standIn.visible).toBe(false);
  });

  it('shows each module where it stands, with its doors shut or open', () => {
    const { added, view } = stage();
    const { base, h, c, a } = outpost();
    view.sync(base, false);
    expect(added.filter((x) => x.key === MODULE_KEY)).toHaveLength(4); // the stand-in and three modules
    const hm = view.modelOf(h.id)!;
    expect(hm.root.position.toArray()).toEqual([20, 0.2, 0]);
    expect(hm.legs.map((l) => l.scale.y)).toEqual([0.2, 0.3, 0.4, 0.5]);
    expect(hm.body.scale.y).toBe(1);
    view.update(base, 0, null);
    expect(hm.doors.map((d) => d.visible)).toEqual([true, false]);
    expect(view.modelOf(c.id)!.doors.map((d) => d.visible)).toEqual([false, false]);
    expect(view.modelOf(a.id)!.doors.map((d) => d.visible)).toEqual([true, false]);
    base.cycle(a.id);
    view.update(base, 0, null);
    expect(view.modelOf(a.id)!.doors.map((d) => d.visible)).toEqual([true, true]);
    expect(view.hasScreens()).toBe(true);
    expect(() => view.drawScreens([{ text: 'BASE' }])).not.toThrow();
  });

  it('unfolds a new module over a second and frees one taken down', () => {
    const { added, view } = stage();
    const base = new Base();
    view.sync(base, true);
    const g = base.add(mod('generator', 30, 30));
    view.sync(base, true);
    const m = view.modelOf(g.id)!;
    expect(m.body.scale.y).toBeCloseTo(0.02, 9);
    view.update(base, T.base.unfold / 2, null);
    expect(m.body.scale.y).toBeCloseTo(0.5, 9);
    view.update(base, T.base.unfold, null);
    expect(m.body.scale.y).toBe(1);
    base.remove(g.id);
    view.sync(base, false);
    expect(view.modelOf(g.id)).toBeUndefined();
    expect(added.some((x) => x.o === m.root)).toBe(false);
    expect(view.hasScreens()).toBe(false);
  });

  it('lights the module you are in', () => {
    const { view } = stage();
    const { base, h } = outpost();
    view.sync(base, false);
    view.update(base, 0, h);
    expect(view.lamp.intensity).toBe(T.base.lamp.intensity);
    expect(view.lamp.position.y).toBeCloseTo(0.2 + T.base.lamp.up, 9);
    view.update(base, 0, null);
    expect(view.lamp.intensity).toBe(0);
  });

  it('takes everything out on dispose', () => {
    const { added, view } = stage();
    view.sync(outpost().base, false);
    view.dispose();
    expect(added).toHaveLength(0);
  });
});
