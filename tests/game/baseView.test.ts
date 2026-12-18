import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { MODULES, type ModuleKind } from '../../src/data/modules';
import { TUNING as T } from '../../src/data/tuning';
import { Base, type NewModule } from '../../src/game/base';
import { BaseView, MODULE_KEY } from '../../src/game/baseView';
import { CABLE_PIECES } from '../../src/game/solarRows';
import { ModelMaterials } from '../../src/game/itemModels';
import { towerScreen } from '../../src/game/moduleModels';

const mod = (kind: ModuleKind, x: number, z: number, yaw = 0, y = 0.2): NewModule => ({ kind, x, y, z, yaw, legs: [0.2, 0.3, 0.4, 0.5] });
function stage() {
  const added: { o: THREE.Object3D; key: string }[] = [];
  const add = (o: THREE.Object3D, key: string) => void added.push({ o, key });
  const detach = (o: THREE.Object3D) => {
    const i = added.findIndex((x) => x.o === o);
    if (i >= 0) added.splice(i, 1);
  };
  return { added, view: new BaseView(add, detach, new ModelMaterials()) };
}

const MOUNT = { x: 0.49, y: 1.55, z: -0.77, yaw: -Math.PI / 2 };

describe('the base view', () => {
  it("lays each row's cables in the wire lines and shows only the first panel's screen", () => {
    const { view } = stage();
    const base = new Base();
    const ids = [0, 4, 8].map((x) => base.add({ kind: 'solar', x, y: 0.2, z: 0, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2] }).id);
    view.sync(base, false);
    view.update(base, 0);
    expect(view.wireLines.geometry.drawRange.count).toBe(2 * CABLE_PIECES * 2);
    expect(view.wireLines.visible).toBe(true);
    expect(view.modelOf(ids[0])!.screenParts!.every((p) => p.visible)).toBe(true);
    expect(view.modelOf(ids[1])!.screenParts!.every((p) => !p.visible)).toBe(true);
    base.takeBack({ kind: 'module', module: base.get(ids[0])! });
    view.sync(base, false);
    view.update(base, 0);
    expect(view.wireLines.geometry.drawRange.count).toBe(CABLE_PIECES * 2);
    expect(view.modelOf(ids[1])!.screenParts!.every((p) => p.visible)).toBe(true);
  });

  it("puts a hatch-screen stand-in, the leak marker, the port's arm and the wire lines in the scene from the start, shown until warmed", () => {
    const { added, view } = stage();
    expect(added.map((a) => a.key)).toEqual([MODULE_KEY, MODULE_KEY, MODULE_KEY, MODULE_KEY]);
    expect(added.some((a) => a.o === view.wireLines)).toBe(true);
    expect(added.some((a) => a.o === view.portArm.root)).toBe(true);
    expect(added.every((a) => a.o.visible)).toBe(true);
    view.warmed();
    expect(added.every((a) => !a.o.visible)).toBe(true);
  });

  it('shows each machine on its legs, unfolds a new one over a second and frees one taken back', () => {
    const { added, view } = stage();
    const base = new Base();
    const g = base.add(mod('generator', 30, 30));
    view.sync(base, true);
    const m = view.modelOf(g.id)!;
    expect(m.root.position.toArray()).toEqual([30, 0.2, 30]);
    expect(m.legs.map((l) => l.scale.y)).toEqual([0.2, 0.3, 0.4, 0.5]);
    expect(m.body.scale.y).toBeCloseTo(0.02, 9);
    view.update(base, T.base.unfold / 2);
    expect(m.body.scale.y).toBeCloseTo(0.5, 9);
    view.update(base, T.base.unfold);
    expect(m.body.scale.y).toBe(1);
    base.remove(g.id);
    view.sync(base, false);
    expect(view.modelOf(g.id)).toBeUndefined();
    expect(added.some((x) => x.o === m.root)).toBe(false);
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
    expect(view.hasScreens()).toBe(true);
    expect(() => view.drawScreens([{ text: 'BASE' }])).not.toThrow();
    view.update(base, 0);
    expect(m.screens.map((s) => s.visible)).toEqual([false, false]);
    base.rooms = [{ key: `${h.id}:1`, sides: [{ id: h.id, side: 1 }], cells: new Set(), volume: 1, fill: 1 }];
    base.roomsRevision++;
    view.update(base, 0);
    expect(m.screens.map((s) => s.visible)).toEqual([false, true]);
    base.removeHatch(h.id);
    view.sync(base, false);
    expect(view.hatchModel(h.id)).toBeUndefined();
    expect(view.hasScreens()).toBe(false);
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
    const mat = (view.leak.root.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial, a = mat.opacity;
    view.leak.show({ x: 7, y: 1, z: -2 }, 0.25 / T.base.leak.hz);
    expect(mat.opacity).not.toBe(a);
    view.leak.show(null, 0);
    expect(view.leak.root.visible).toBe(false);
  });

  it('gives each water extractor an arm, in the scene with it, and frees it with the machine', () => {
    const { added, view } = stage();
    const base = new Base();
    const e = base.add(mod('extractor', 10, 0)), s = base.add(mod('solar', 30, 0));
    view.sync(base, false);
    const arm = view.armOf(e.id)!;
    expect(added.some((a) => a.o === arm.root && a.key === MODULE_KEY)).toBe(true);
    expect(view.armOf(s.id)).toBeUndefined();
    // Out of sight until the session first poses it, so it is never drawn unposed at the origin.
    expect(arm.root.visible).toBe(false);
    expect(view.unfolding(e.id)).toBe(false);
    base.remove(e.id);
    view.sync(base, false);
    expect(view.armOf(e.id)).toBeUndefined();
    expect(added.some((a) => a.o === arm.root)).toBe(false);
  });

  it("shows a reactor's light from its look: dark when new, hot over its working heat", () => {
    const { view } = stage();
    const base = new Base(), r = base.add({ kind: 'smr', x: 10, y: 0.2, z: 0, yaw: 0, legs: [0.2, 0.2, 0.2, 0.2] });
    view.sync(base, false);
    view.update(base, 0);
    const l = view.modelOf(r.id)!.reactorLight!;
    expect(base.reactorLook(r.id)).toBe('off');
    expect([l.run.visible, l.hot.visible, l.off.visible]).toEqual([false, false, true]);
    base.reactors.get(r.id)!.heat = T.reactor.workC + 40;
    expect(base.reactorLook(r.id)).toBe('hot');
    view.update(base, 0);
    expect([l.run.visible, l.hot.visible, l.off.visible]).toEqual([false, true, false]);
    expect(base.reactorLook(999)).toBe('off');
  });

  it('draws a storage unit with its arm and a light that is green with room and amber when full (a visibility swap)', () => {
    const { added, view } = stage();
    const base = new Base(), s = base.add(mod('storage', 10, 0));
    view.sync(base, true);
    const m = view.modelOf(s.id)!, arm = view.armOf(s.id)!;
    expect(added.some((a) => a.o === arm.root && a.key === MODULE_KEY)).toBe(true);
    expect(arm.root.visible).toBe(false);
    expect(view.unfolding(s.id)).toBe(true);
    expect(m.lights).toBeDefined();
    const { green, amber } = m.lights!;
    // Both lights ride in the body, so they unfold with it, on its −z face half-way up.
    expect(green.parent).toBe(m.body);
    expect(amber.parent).toBe(m.body);
    expect(green.position.z).toBeLessThan(-MODULES.storage.half.z);
    expect(green.position.y).toBeCloseTo(MODULES.storage.height / 2, 1);
    expect([green.visible, amber.visible]).toEqual([true, false]);
    const gm = green.material, am = amber.material;
    view.setStoreFull(s.id, true);
    expect([green.visible, amber.visible]).toEqual([false, true]);
    view.setStoreFull(s.id, false);
    expect([green.visible, amber.visible]).toEqual([true, false]);
    // No material swap: each mesh keeps its own.
    expect(green.material).toBe(gm);
    expect(amber.material).toBe(am);
    expect(() => view.setStoreFull(999, true)).not.toThrow();
    base.remove(s.id);
    view.sync(base, false);
    expect(view.armOf(s.id)).toBeUndefined();
    expect(added.some((a) => a.o === arm.root)).toBe(false);
  });

  it("says an extractor is unfolding until its unfold is done, so its arm waits and stays out of sight", () => {
    const { view } = stage();
    const base = new Base(), e = base.add(mod('extractor', 10, 0));
    view.sync(base, true);
    expect(view.unfolding(e.id)).toBe(true);
    view.update(base, T.base.unfold / 2);
    expect(view.unfolding(e.id)).toBe(true);
    view.update(base, T.base.unfold);
    expect(view.unfolding(e.id)).toBe(false);
    expect(view.unfolding(999)).toBe(false);
  });

  it('takes everything out on dispose', () => {
    const { added, view } = stage();
    const base = new Base();
    base.add(mod('solar', 10, 10));
    base.add(mod('extractor', 20, 10));
    base.addHatch({ x: 0, y: 0, z: 0, dir: 0, fromKit: true });
    view.sync(base, false);
    view.dispose();
    expect(added).toHaveLength(0);
  });
  it("draws a lift's rails up its run and its cage at its height, moves the cage, places call buttons and frees them", () => {
    const { added, view } = stage();
    const base = new Base();
    const l = base.addLift({ x: 4, z: -2, y0: -10, y1: 0, fromKit: true });
    const before = added.length;
    view.sync(base, false);
    expect(added.length).toBe(before + 3);
    const m = view.liftModel(l.id)!;
    const run = new THREE.Box3().setFromObject(m.run);
    expect(run.min.y).toBeCloseTo(-10, 3);
    expect(run.max.y).toBeCloseTo(3, 3);
    // The power tower stands on the top stop's floor over the run.
    expect(m.tower.position.toArray()).toEqual([4.5, 0, -1.5]);
    expect(new THREE.Box3().setFromObject(m.tower).min.y).toBeCloseTo(0, 6);
    expect(m.cage.position.toArray()).toEqual([4.5, -10, -1.5]);
    l.cage = -6.5;
    view.update(base, 0.016);
    expect(m.cage.position.y).toBe(-6.5);
    view.setLiftButtons(l.id, [{ y: -10, x: 5, z: -2, dx: 1, dz: 0 }, { y: 0, x: 4, z: -3, dx: 0, dz: -1 }], MOUNT);
    const buttons = view.liftModel(l.id)!.buttons!;
    expect(buttons.children).toHaveLength(2);
    expect(added.length).toBe(before + 4);
    // The same list builds nothing new; a changed one swaps the group.
    view.setLiftButtons(l.id, [{ y: -10, x: 5, z: -2, dx: 1, dz: 0 }, { y: 0, x: 4, z: -3, dx: 0, dz: -1 }], MOUNT);
    expect(view.liftModel(l.id)!.buttons).toBe(buttons);
    expect(buttons.children[0].position.x).toBeCloseTo(5, 1);
    expect(buttons.children[0].position.y).toBeCloseTo(-10 + T.lift.button, 6);
    view.setLiftButtons(l.id, [{ y: 0, x: 4, z: -3, dx: 0, dz: -1 }], MOUNT);
    expect(view.liftModel(l.id)!.buttons).not.toBe(buttons);
    // The tower's screen took the mount.
    const g = view.liftModel(l.id)!.tower.getObjectByName('screenMount')!;
    expect(g.position.toArray()).toEqual([0.49, 1.55, -0.77]);
    expect(g.rotation.y).toBeCloseTo(-Math.PI / 2, 9);
    expect(added.length).toBe(before + 4);
    base.removeLift(l.id);
    view.sync(base, false);
    expect(view.liftModel(l.id)).toBeUndefined();
    expect(added.length).toBe(before);
  });

  it("draws a big lift's run and cage over its 2 × 2, and puts its call buttons on the outer sides by the outer rails", () => {
    const { view } = stage();
    const base = new Base();
    const l = base.addLift({ x: 4, z: -2, y0: -10, y1: 0, fromKit: true, size: 2 });
    view.sync(base, false);
    const m = view.liftModel(l.id)!;
    expect(m.cage.position.toArray()).toEqual([5, -10, -1]);
    expect(m.tower.position.toArray()).toEqual([5, 0, -1]);
    const tower = new THREE.Box3().setFromObject(m.tower);
    expect(tower.min.x).toBeCloseTo(4, 1);
    expect(tower.max.y).toBeGreaterThanOrEqual(T.lift.tower.height);
    const run = new THREE.Box3().setFromObject(m.run), cage = new THREE.Box3().setFromObject(m.cage);
    expect(run.min.x).toBeCloseTo(4, 1);
    expect(run.max.x).toBeCloseTo(6, 1);
    expect(run.max.z).toBeCloseTo(0, 1);
    expect(cage.min.z).toBeCloseTo(-2, 2);
    expect(cage.max.x).toBeCloseTo(6, 2);
    // Off the +x side's low cell (6, -2) and the −z side's high cell (5, -3): on the 2 × 2's outer faces, toward the
    // outer corners.
    view.setLiftButtons(l.id, [{ y: -10, x: 6, z: -2, dx: 1, dz: 0 }, { y: 0, x: 5, z: -3, dx: 0, dz: -1 }], MOUNT);
    const [a, b] = view.liftModel(l.id)!.buttons!.children;
    expect(a.position.x).toBeCloseTo(6, 6);
    expect(a.position.z).toBeGreaterThan(-2);
    expect(a.position.z).toBeLessThan(-1.5);
    expect(b.position.z).toBeCloseTo(-2, 6);
    expect(b.position.x).toBeGreaterThan(5.5);
    expect(b.position.x).toBeLessThan(6);
  });

  describe('status screens (equipment screens)', () => {
    it("builds a battery with an unlit canvas screen like the hatch screens' and a pole with none", () => {
      const { view } = stage();
      const base = new Base(), bat = base.add(mod('battery', 10, 10)).id;
      const pole = base.addPole({ x: 3, y: 0, z: 3, bracket: false, fromKit: true }).id;
      view.sync(base, false);
      const mat = view.modelOf(bat)!.screen!.material as THREE.MeshBasicMaterial;
      expect(mat).toBeInstanceOf(THREE.MeshBasicMaterial);
      expect(mat.toneMapped).toBe(false);
      let screens = 0;
      view.poleModel(pole)!.root.traverse((c) => void (c.name === 'screen' && screens++));
      expect(screens).toBe(0);
    });

    it('paints a screen only when its key changed, and counts the paints', () => {
      const { view } = stage();
      const base = new Base(), bat = base.add(mod('battery', 10, 10)).id;
      view.sync(base, false);
      const lines = [{ text: 'BATTERY 1' }];
      expect(view.drawPieceScreen(bat, lines, 'a')).toBe(true);
      expect(view.drawPieceScreen(bat, lines, 'a')).toBe(false);
      expect(view.drawPieceScreen(bat, lines, 'b')).toBe(true);
      expect(view.screenPaints(bat)).toBe(2);
      expect(view.drawPieceScreen(999, lines, 'a')).toBe(false);
      expect(view.screenPaints(999)).toBe(0);
    });

    it('frees a screen when its piece is taken back, and on dispose', () => {
      const { view } = stage();
      const base = new Base(), bat = base.add(mod('battery', 10, 10)).id, gen = base.add(mod('generator', 20, 10)).id;
      view.sync(base, false);
      const a = view.modelOf(bat)!.screen!.material as THREE.Material, b = view.modelOf(gen)!.screen!.material as THREE.Material;
      const freeA = vi.spyOn(a, 'dispose'), freeB = vi.spyOn(b, 'dispose');
      base.remove(bat);
      view.sync(base, false);
      expect(freeA).toHaveBeenCalled();
      expect(freeB).not.toHaveBeenCalled();
      expect(view.drawPieceScreen(bat, [], 'a')).toBe(false);
      view.dispose();
      expect(freeB).toHaveBeenCalled();
    });

    it("puts a lift's screen on its tower, and frees it with the lift", () => {
      const { view } = stage();
      const base = new Base(), l = base.addLift({ x: 4, z: -2, y0: -10, y1: 0, fromKit: true });
      view.sync(base, false);
      const s = towerScreen(view.liftModel(l.id)!.tower)!;
      expect(s.material).toBeInstanceOf(THREE.MeshBasicMaterial);
      expect(view.drawPieceScreen(l.id, [{ text: 'LIFT 1' }], 'x')).toBe(true);
      const free = vi.spyOn(s.material as THREE.Material, 'dispose');
      base.removeLift(l.id);
      view.sync(base, false);
      expect(free).toHaveBeenCalled();
    });
  });
});
