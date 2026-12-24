import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MODULES, MODULE_KINDS } from '../../src/data/modules';
import { ModelMaterials } from '../../src/game/itemModels';
import { TUNING as T } from '../../src/data/tuning';
import { RADIATORS } from '../../src/game/reactor';
import { isSource } from '../../src/game/base';
import { machineMount } from '../../src/game/screenMounts';
import { setReactorLight, buildLiftCage, buildLiftRun, buildLiftTower, buildModule, ghostMaterial, paintGhost, setLegs, placeTowerScreen, setScreenShown, setUnfold, towerScreen } from '../../src/game/moduleModels';
import { isYard } from '../../src/game/yard';
import { screenMount } from '../../src/game/screenMounts';

describe('machine models', () => {
  it("builds every machine within its size (a source's mast aside), on four legs, in the shared materials", () => {
    const mats = new ModelMaterials();
    // A storage yard reaches over its whole pad: yardModel.test.ts.
    for (const k of MODULE_KINDS.filter((k) => !isYard(k))) {
      const m = buildModule(k, mats), d = MODULES[k];
      expect(m.legs).toHaveLength(4);
      const box = new THREE.Box3();
      for (const c of m.body.children) if (c.name !== 'mast') box.expandByObject(c);
      expect(!!m.body.getObjectByName('mast')).toBe(isSource(k));
      expect(box.max.y).toBeLessThanOrEqual(d.height + 0.15);
      expect(box.min.y).toBeGreaterThanOrEqual(-0.05);
      expect(Math.max(box.max.x, -box.min.x)).toBeLessThanOrEqual(d.half.x + 0.15);
      expect(Math.max(box.max.z, -box.min.z)).toBeLessThanOrEqual(d.half.z + 0.15);
      m.root.traverse((c) => {
        if (c instanceof THREE.Mesh) expect(c.material).toBeInstanceOf(THREE.MeshStandardMaterial);
      });
    }
  });

  it('draws the reactors: radiator fins inside their bank, a screen at the mount, a light that shows one look', () => {
    const mats = new ModelMaterials();
    for (const k of ['smr', 'bigreactor'] as const) {
      const m = buildModule(k, mats), r = RADIATORS[k], fins = m.body.getObjectByName('radiators')!;
      const box = new THREE.Box3().setFromObject(fins);
      expect(box.min.x).toBeGreaterThanOrEqual(r.x0 - 0.01);
      expect(box.max.x).toBeLessThanOrEqual(r.x1 + 0.01);
      expect(box.max.y).toBeCloseTo(r.top, 1);
      expect(m.screen!.position.z).toBeCloseTo(machineMount(k).z, 6);
      expect(m.body.getObjectByName('radiationSign')!.children).toHaveLength(5);
      setReactorLight(m.reactorLight!, 'hot');
      expect([m.reactorLight!.run.visible, m.reactorLight!.hot.visible, m.reactorLight!.off.visible]).toEqual([false, true, false]);
    }
    expect(buildModule('enricher', mats).reactorLight).toBeUndefined();
    expect(buildModule('venttap', mats).reactorLight).toBeUndefined();
  });

  it("keeps the vent tap's condenser fins clear of its screen on −x", () => {
    const m = buildModule('venttap', new ModelMaterials()), [sw] = T.base.hatch.screenSize, mount = machineMount('venttap');
    const fins = m.body.children.filter((c) => c instanceof THREE.Mesh && c.geometry instanceof THREE.BoxGeometry
      && c.geometry.parameters.width === 0.05 && c.geometry.parameters.depth === 0.3);
    expect(fins).toHaveLength(12);
    for (const f of fins) {
      const box = new THREE.Box3().setFromObject(f);
      // No fin reaches the screen's plane where the screen is; none points straight at it.
      expect(box.min.x > mount.x || Math.min(Math.abs(box.min.z), Math.abs(box.max.z)) > sw / 2).toBe(true);
      expect(Math.abs(f.position.z)).toBeGreaterThan(0.1);
    }
  });

  it('sets the legs and unfolds the body', () => {
    const m = buildModule('generator', new ModelMaterials());
    setLegs(m, [0.3, 0.6, 0.9, 1.2]);
    expect(m.legs.map((l) => l.scale.y)).toEqual([0.3, 0.6, 0.9, 1.2]);
    setUnfold(m, 0);
    expect(m.body.scale.y).toBeCloseTo(0.02, 9);
    setUnfold(m, 0.5);
    expect(m.body.scale.y).toBe(0.5);
    setUnfold(m, 2);
    expect(m.body.scale.y).toBe(1);
  });

  it('paints a ghost in one see-through material that casts no shadow', () => {
    const m = buildModule('generator', new ModelMaterials()), g = ghostMaterial();
    expect(g.transparent).toBe(true);
    expect(g.depthWrite).toBe(false);
    paintGhost(m, g);
    m.root.traverse((c) => {
      if (c instanceof THREE.Mesh) {
        expect(c.material).toBe(g);
        expect(c.castShadow).toBe(false);
      }
    });
  });
});

describe('lift models', () => {
  const meshes = (o: THREE.Object3D): THREE.Mesh[] => {
    const out: THREE.Mesh[] = [];
    o.traverse((c) => void (c instanceof THREE.Mesh && out.push(c)));
    return out;
  };
  const size = (m: THREE.Mesh) => new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());

  it("builds a big lift's run as 4 rails at its 2 × 2's outer corners, as thin as the small one's", () => {
    const mats = new ModelMaterials();
    const small = meshes(buildLiftRun(mats, 5)), big = meshes(buildLiftRun(mats, 5, 2));
    expect(big).toHaveLength(4);
    for (const r of big) {
      expect(Math.abs(r.position.x)).toBeCloseTo(1 - T.lift.post / 2, 9);
      expect(Math.abs(r.position.z)).toBeCloseTo(1 - T.lift.post / 2, 9);
      expect(size(r).x).toBeCloseTo(size(small[0]).x, 6);
      expect(size(r).y).toBeCloseTo(5, 5);
    }
    expect(new Set(big.map((r) => `${Math.sign(r.position.x)},${Math.sign(r.position.z)}`)).size).toBe(4);
    // The same materials as the small one: nothing new.
    expect(big[0].material).toBe(small[0].material);
  });

  it("builds a big lift's cage with a 2 × 2 floor and its 4 posts at the outer corners", () => {
    const mats = new ModelMaterials();
    const cage = buildLiftCage(mats, 2), small = buildLiftCage(mats);
    const box = new THREE.Box3().setFromObject(cage);
    expect(box.min.x).toBeCloseTo(-1, 6);
    expect(box.max.z).toBeCloseTo(1, 6);
    const floor = meshes(cage).find((m) => Math.abs(m.position.y - T.lift.deck + T.lift.floor / 2) < 1e-9)!;
    // Its top stands deck over the cage's height, never level with the ground at the bottom stop (which flickered).
    expect(T.lift.deck).toBeGreaterThan(0);
    expect(floor.position.y + size(floor).y / 2).toBeCloseTo(T.lift.deck, 6);
    expect(size(floor).x).toBeCloseTo(2, 5);
    expect(size(floor).z).toBeCloseTo(2, 5);
    const posts = meshes(cage).filter((m) => Math.abs(size(m).y - T.lift.cageHeight) < 1e-5);
    expect(posts).toHaveLength(4);
    for (const p of posts) expect(Math.abs(p.position.x)).toBeCloseTo(1 - T.lift.post / 2, 9);
    expect(new Set(meshes(cage).map((m) => m.material))).toEqual(new Set(meshes(small).map((m) => m.material)));
  });
  describe("the lift's power tower", () => {
    const TW = T.lift.tower;
    for (const n of [1, 2]) {
      it(`stands over a ${n} × ${n} run: legs at the outer corners, its top at height, open below clear`, () => {
        const mats = new ModelMaterials(), tower = buildLiftTower(mats, n), run = meshes(buildLiftRun(mats, 1, n));
        const all = meshes(tower), o = n / 2 - T.lift.post / 2;
        const legs = all.filter((m) => Math.abs(size(m).y - TW.height) < 1e-5);
        expect(legs).toHaveLength(4);
        for (const l of legs) {
          expect(Math.abs(l.position.x)).toBeCloseTo(o, 9);
          expect(Math.abs(l.position.z)).toBeCloseTo(o, 9);
          expect(new THREE.Box3().setFromObject(l).min.y).toBeCloseTo(0, 6);
          // The same steel as the rails, a little thicker.
          expect(l.material).toBe(run[0].material);
          expect(size(l).x).toBeGreaterThan(size(run[0]).x);
          // Thinner than the cage's posts, which pass over them at the top stop.
          expect(size(l).x).toBeLessThan(T.lift.post);
        }
        expect(new Set(legs.map((l) => `${Math.sign(l.position.x)},${Math.sign(l.position.z)}`)).size).toBe(4);
        // Its frame tops out at height (the sheave wheel may sit a little over it), and stays in its footprint.
        const box = new THREE.Box3().setFromObject(tower);
        expect(box.min.y).toBeCloseTo(0, 6);
        expect(box.max.y).toBeGreaterThanOrEqual(TW.height - 1e-6);
        expect(box.max.y).toBeLessThanOrEqual(TW.height + 0.6);
        // (the socket box and its mark stand at most 2 cm proud of the +x/+z corner)
        expect(box.max.x).toBeLessThanOrEqual(n / 2 + 0.02);
        expect(box.min.x).toBeGreaterThanOrEqual(-n / 2 - 1e-6);
        // (its status screen stands half a centimetre proud of the −z face, as the call buttons do)
        expect(box.min.z).toBeGreaterThanOrEqual(-n / 2 - 0.006);
        // Nothing but the legs reaches below the ring at clear: the sides stay open over the top stop.
        for (const m of all) {
          if (legs.includes(m)) continue;
          expect(new THREE.Box3().setFromObject(m).min.y).toBeGreaterThanOrEqual(TW.clear - T.lift.post - 1e-6);
        }
        // A ring at clear and one at height: beams across the whole side at each.
        for (const y of [TW.clear, TW.height]) {
          const ring = all.filter((m) => !legs.includes(m) && Math.abs(new THREE.Box3().setFromObject(m).max.y - y) < T.lift.post + 1e-6
            && Math.max(size(m).x, size(m).z) >= n - 2 * T.lift.post - 1e-6 && size(m).y < 0.2);
          expect(ring.length).toBeGreaterThanOrEqual(4);
        }
        // A sheave wheel on its side on top, and a lit mark at the socket on the +x/+z leg.
        expect(all.some((m) => m.geometry instanceof THREE.CylinderGeometry && m.position.y > TW.height - 0.1)).toBe(true);
        const glow = all.filter((m) => (m.material as THREE.MeshStandardMaterial).emissiveIntensity > 0
          && (m.material as THREE.MeshStandardMaterial).emissive.getHex() !== 0);
        expect(glow.length).toBeGreaterThanOrEqual(1);
        for (const g of glow) {
          expect(g.position.y).toBeCloseTo(TW.socket, 0);
          expect(g.position.x).toBeGreaterThan(0);
          expect(g.position.z).toBeGreaterThan(0);
        }
      });
    }

    it('uses only the run\'s and the cage\'s materials', () => {
      const mats = new ModelMaterials();
      const known = new Set([...meshes(buildLiftRun(mats, 1)), ...meshes(buildLiftCage(mats))].map((m) => m.material));
      for (const m of meshes(buildLiftTower(mats, 2))) expect(known.has(m.material)).toBe(true);
      for (const m of meshes(buildLiftTower(mats))) expect(known.has(m.material)).toBe(true);
    });
  });
});

describe('status screens on the models (equipment screens)', () => {
  const KINDS = ['battery', 'solar', 'extractor', 'generator', 'storage'] as const;
  const normal = (m: THREE.Mesh): THREE.Vector3 => new THREE.Vector3(0, 0, 1).applyQuaternion(m.getWorldQuaternion(new THREE.Quaternion()));

  it("keeps the solar array's screen, its plate and its post as parts that hide together", () => {
    const m = buildModule('solar', new ModelMaterials());
    expect(m.screenParts).toHaveLength(3);
    expect(m.screenParts).toContain(m.screen);
    setScreenShown(m, false);
    expect(m.screenParts!.every((p) => !p.visible)).toBe(true);
    setScreenShown(m, true);
    expect(m.screenParts!.every((p) => p.visible)).toBe(true);
    expect(buildModule('battery', new ModelMaterials()).screenParts).toBeUndefined();
  });

  it('puts a screen at its mount on every screen kind, in the body, drawn dark when no screen material is given', () => {
    const mats = new ModelMaterials();
    for (const k of KINDS) {
      const m = buildModule(k, mats), s = m.screen!, at = screenMount(k);
      expect(s).toBeDefined();
      expect(s.parent).toBe(m.body);
      expect(s.position.x).toBeCloseTo(at.x, 9);
      expect(s.position.y).toBeCloseTo(at.y, 9);
      expect(s.position.z).toBeCloseTo(at.z, 9);
      expect(s.rotation.y).toBeCloseTo(at.yaw, 9);
      expect(s.material).toBeInstanceOf(THREE.MeshStandardMaterial);
      const [w, h] = T.base.hatch.screenSize, size = new THREE.Box3().setFromObject(s).getSize(new THREE.Vector3());
      expect(Math.max(size.x, size.z)).toBeCloseTo(w, 6);
      expect(size.y).toBeCloseTo(h, 6);
    }
    expect(buildModule('generator', mats).screen).toBeDefined();
  });

  it("faces the battery's and the extractor's screens away from their mast or pipe (both on +x)", () => {
    const mats = new ModelMaterials();
    for (const k of ['battery', 'extractor'] as const) expect(normal(buildModule(k, mats).screen!).x).toBeLessThan(-0.99);
  });

  it('stands the solar array\'s screen on a post under its panel', () => {
    const m = buildModule('solar', new ModelMaterials());
    const post = m.body.children.find((c) => c instanceof THREE.Mesh && Math.abs(c.position.z + 1.0) < 1e-9 && Math.abs(c.position.y - 0.5) < 1e-9);
    expect(post).toBeDefined();
    expect(new THREE.Box3().setFromObject(post!).getSize(new THREE.Vector3()).toArray().map((n) => +n.toFixed(3))).toEqual([0.06, 1, 0.06]);
  });

  it('draws the plane with the screen material given', () => {
    const scr = new THREE.MeshBasicMaterial();
    expect(buildModule('battery', new ModelMaterials(), scr).screen!.material).toBe(scr);
    const tower = buildLiftTower(new ModelMaterials(), 1, scr);
    expect(towerScreen(tower)!.material).toBe(scr);
  });

  it("puts a lift's screen on its tower's −z face over the ring of beams", () => {
    const s = towerScreen(buildLiftTower(new ModelMaterials(), 2))!;
    expect(s.name).toBe('screen');
    const at = (t: THREE.Group) => { t.updateMatrixWorld(true); return towerScreen(t)!.getWorldPosition(new THREE.Vector3()); };
    const big = buildLiftTower(new ModelMaterials(), 2);
    expect(at(big).toArray().map((n) => +n.toFixed(3))).toEqual([0, 2.75, -1.005]);
    expect(normal(s).z).toBeLessThan(-0.99);
    expect(at(buildLiftTower(new ModelMaterials())).z).toBeCloseTo(-0.505, 9);
  });

  it("moves a tower's screen with its plate to a mount", () => {
    const t = buildLiftTower(new ModelMaterials(), 1), m = { x: 0.49, y: 1.55, z: -0.77, yaw: -Math.PI / 2 };
    placeTowerScreen(t, m);
    t.updateMatrixWorld(true);
    const p = towerScreen(t)!.getWorldPosition(new THREE.Vector3());
    expect([p.x, p.y, p.z].map((n) => +n.toFixed(3))).toEqual([0.49, 1.55, -0.77]);
  });
});
