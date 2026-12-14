import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MODULES, type ModuleKind } from '../../src/data/modules';
import { TUNING as T } from '../../src/data/tuning';
import { Base, snapTo, type NewModule } from '../../src/game/base';
import { hullIn } from '../../src/game/baseShape';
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
    expect(added.map((a) => a.key)).toEqual(['base-lamp', MODULE_KEY, MODULE_KEY]);
    expect(view.lamp.intensity).toBe(0);
    const standIn = added[1].o;
    expect(standIn.visible).toBe(true);
    view.warmed();
    expect(standIn.visible).toBe(false);
    expect(view.leak.root.visible).toBe(false);
  });

  it('shows each module where it stands, with its doors shut or open', () => {
    const { added, view } = stage();
    const { base, h, c, a } = outpost();
    view.sync(base, false);
    expect(added.filter((x) => x.key === MODULE_KEY)).toHaveLength(5); // the stand-in, the leak marker and three modules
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

  it('hangs the lamp under the ceiling of a low room', () => {
    const { view } = stage();
    const { base, c } = outpost();
    view.sync(base, false);
    view.update(base, 0, c);
    const L = T.base.lamp, roof = MODULES.corridor.height - T.base.wall;
    expect(view.lamp.position.y).toBeCloseTo(c.y + Math.min(L.up, roof - L.ceiling), 9);
    expect(view.lamp.position.y - c.y).toBeLessThan(roof);
  });

  it('closes every room all round: from inside, each look meets a wall, floor, roof or shut door of the base', () => {
    const { added, view } = stage();
    const { base, a } = outpost();
    base.cycle(a.id);
    base.step(T.base.cycle + 0.01, 0, () => 0);
    expect(base.lock(a.id)).toBe('in');
    view.sync(base, false);
    view.update(base, 0, null);
    const shown = (o: THREE.Object3D): boolean => o.visible && (!o.parent || shown(o.parent));
    const meshes: THREE.Mesh[] = [];
    for (const { o } of added) {
      o.updateMatrixWorld(true);
      o.traverse((c) => {
        if (c instanceof THREE.Mesh && shown(c)) meshes.push(c);
      });
    }
    // Directions spread over the sphere.
    const dirs: THREE.Vector3[] = [];
    for (let i = 0, n = 240; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), t = i * Math.PI * (3 - Math.sqrt(5));
      dirs.push(new THREE.Vector3(r * Math.cos(t), y, r * Math.sin(t)));
    }
    const ray = new THREE.Raycaster(), p = new THREE.Vector3(), q = new THREE.Vector3(), leaks: string[] = [];
    for (const m of base.modules) {
      const d = MODULES[m.kind], root = view.modelOf(m.id)!.root;
      const ex = d.half.x - T.base.wall - T.onFoot.radius, ez = d.half.z - T.base.wall - T.onFoot.radius;
      for (const lx of [-ex, 0, ex]) for (const lz of [-ez, 0, ez]) for (const h of [0.3, 1.0, T.onFoot.eye]) {
        if (m.kind === 'habitat' && Math.hypot(lx, lz) > d.half.x - T.base.wall - T.onFoot.radius) continue;
        const from = root.localToWorld(p.set(lx, h, lz)).clone();
        for (const dir of dirs) {
          ray.set(from, dir);
          const hit = ray.intersectObjects(meshes, false)[0];
          // The hit, a hair back toward the eye, must be within some module's hull or floor slab (the habitat's taken
          // 5 cm wider, for its doorways' posts): a look that leaves the base meets nothing, or another module's outside.
          const ok = !!hit && base.modules.some((n) => {
            view.modelOf(n.id)!.root.worldToLocal(q.copy(hit.point).addScaledVector(dir, -0.03));
            const k = n.kind === 'habitat' ? MODULES.habitat.half.x / (MODULES.habitat.half.x + 0.05) : 1;
            return hullIn(n.kind, q.x * k, Math.max(q.y, q.y >= -T.base.slab ? 0 : q.y), q.z * k);
          });
          if (!ok) leaks.push(`${hit ? `hits ${hit.point.toArray().map((v) => v.toFixed(2))}` : 'meets nothing'} from ${m.kind} (${lx.toFixed(2)}, ${h}, ${lz.toFixed(2)}) toward (${dir.x.toFixed(2)}, ${dir.y.toFixed(2)}, ${dir.z.toFixed(2)})`);
        }
      }
    }
    expect(leaks.slice(0, 8)).toEqual([]);
  });

  it('shows each hatch where it stands and its screen on the faces of closed rooms', () => {
    const { added, view } = stage();
    const base = new Base();
    const h = base.addHatch({ x: 4, y: 2, z: -3, dir: 1, fromKit: true });
    view.sync(base, false);
    const m = view.hatchModel(h.id)!;
    expect(added.some((a) => a.o === m.root && a.key === MODULE_KEY)).toBe(true);
    expect(m.root.position.toArray()).toEqual([4.5, 2, -2.5]);
    expect(m.root.rotation.y).toBeCloseTo(Math.PI / 2, 9);
    view.update(base, 0, null);
    expect(m.screens.map((s) => s.visible)).toEqual([false, false]);
    base.rooms = [{ key: `${h.id}:1`, sides: [{ id: h.id, side: 1 }], cells: new Set(), volume: 1, fill: 1 }];
    base.roomsRevision++;
    view.update(base, 0, null);
    expect(m.screens.map((s) => s.visible)).toEqual([false, true]);
    base.removeHatch(h.id);
    view.sync(base, false);
    expect(view.hatchModel(h.id)).toBeUndefined();
    expect(added.some((a) => a.o === m.root)).toBe(false);
  });

  it('marks a leak cell with a pulsing outline', () => {
    const { view } = stage();
    view.warmed();
    view.leak.show({ x: 7, y: 1, z: -2 }, 0);
    expect(view.leak.root.visible).toBe(true);
    expect(view.leak.root.position.toArray()).toEqual([7, 1, -2]);
    const box = new THREE.Box3().setFromObject(view.leak.root);
    expect(box.min.x).toBeCloseTo(7 - T.base.leak.bar / 2, 6);
    expect(box.max.y).toBeCloseTo(2 + T.base.leak.bar / 2, 6);
    const lo = (view.leak.root.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
    const a = lo.opacity;
    view.leak.show({ x: 7, y: 1, z: -2 }, 0.25 / T.base.leak.hz);
    expect(lo.opacity).not.toBe(a);
    view.leak.show(null, 0);
    expect(view.leak.root.visible).toBe(false);
  });

  it('takes everything out on dispose', () => {
    const { added, view } = stage();
    view.sync(outpost().base, false);
    view.dispose();
    expect(added).toHaveLength(0);
  });
});
