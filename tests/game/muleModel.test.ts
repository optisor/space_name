import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { TUNING as T } from '../../src/data/tuning';
import { ARM_FOLD, armReach } from '../../src/game/muleClimb';
import { MULE_KINDS } from '../../src/data/mules';
import { DRESS_TOP, dressMule } from '../../src/game/muleLooks';
import { beltAt, buildMule, loadBoxes } from '../../src/game/muleModel';

describe('mule model load', () => {
  it('shows no shapes when empty and all when full', () => {
    expect(loadBoxes([], 10000, 12).count).toBe(0);
    expect(loadBoxes([10000], 10000, 12)).toMatchObject({ count: 12, last: 1 });
  });

  it('scales the shapes to the tonnage, the last one partly', () => {
    const b = loadBoxes([2700], 10000, 12); // 3.24 shapes
    expect(b.count).toBe(4);
    expect(b.last).toBeCloseTo(0.35, 5); // the 0.24 left over, drawn no smaller than 0.35
    const c = loadBoxes([5400], 10000, 12); // 6.48
    expect(c.count).toBe(7);
    expect(c.last).toBeCloseTo(0.48, 5);
    expect(loadBoxes([100], 10000, 12).count).toBe(1);
  });

  it('colours the shapes by stack in proportion to mass', () => {
    const b = loadBoxes([7500, 2500], 10000, 12);
    expect(b.stack.filter((s) => s === 0)).toHaveLength(9);
    expect(b.stack.filter((s) => s === 1)).toHaveLength(3);
    expect(b.stack).toEqual([...b.stack].sort());
  });

  it('builds and shows a load', () => {
    const m = buildMule();
    m.setLoad([0xff0000, 0x00ff00], [2700, 1500], 10000);
    const shown = m.root.children.filter((c) => c.visible && (c as { geometry?: { type: string } }).geometry?.type === 'BoxGeometry');
    expect(shown.length).toBeGreaterThan(5);
  });

  it('has a bed for a body', () => {
    const m = buildMule();
    expect(m.bed.parent).toBe(m.root);
    expect(m.bed.position.y).toBeGreaterThan(0.5);
  });

  it('has two jet flames under the body, scaled to nothing until it jumps, never hidden (mule jets design, 7)', () => {
    const m = buildMule();
    const flames = m.root.children.filter((c) => c.name === 'jet');
    expect(flames).toHaveLength(2);
    for (const f of flames) {
      expect(f.visible).toBe(true);
      expect(f.scale.y).toBeLessThan(0.01);
      expect(f.position.y).toBeLessThan(0.5);
    }
    expect(flames[0].position.z).toBeLessThan(0);
    expect(flames[1].position.z).toBeGreaterThan(0);
    m.setJets(1);
    for (const f of flames) expect(f.scale.y).toBeCloseTo(1, 9);
    m.setJets(0.5);
    for (const f of flames) expect(f.scale.y).toBeCloseTo(0.5, 9);
    m.setJets(0);
    for (const f of flames) expect(f.scale.y).toBeLessThan(0.01);
  });

  it('has two front flipper arms on the front axle, folded forward, that swing up onto a step', () => {
    const G = T.gear;
    const m = buildMule();
    const arms = m.root.children.filter((c) => c.name === 'arm');
    expect(arms).toHaveLength(2);
    for (const a of arms) {
      expect(a.position.y).toBeCloseTo(G.muleArmPivot, 9);
      expect(Math.abs(a.position.x)).toBeGreaterThan(G.muleWidth / 2);
      expect(a.position.z).toBeLessThan(0);
      expect(a.rotation.x).toBeCloseTo(ARM_FOLD, 9);
    }
    m.setArms(armReach(1));
    m.root.updateMatrixWorld(true);
    const tip = arms[0].localToWorld(new THREE.Vector3(0, 0, -G.muleArmLength));
    expect(tip.y).toBeCloseTo(1, 6);
    expect(tip.z).toBeLessThan(arms[0].position.z);
  });

  it('finds points round a belt: along the top forward, round the front, back along the bottom, up round the rear', () => {
    const p = { y: 0, z: 0, tilt: 0 }, straight = 1.6, r = 0.2, round = 2 * (straight + Math.PI * r);
    expect(beltAt(0, straight, r, p)).toEqual({ y: r, z: straight / 2, tilt: 0 });
    beltAt(0.5, straight, r, p);
    expect([p.y, p.z]).toEqual([r, straight / 2 - 0.5]);
    beltAt(straight + (Math.PI * r) / 2, straight, r, p);
    expect(p.y).toBeCloseTo(0, 12);
    expect(p.z).toBeCloseTo(-straight / 2 - r, 12);
    beltAt(straight + Math.PI * r + 0.5, straight, r, p);
    expect(p.y).toBeCloseTo(-r, 12);
    expect(p.z).toBeCloseTo(-straight / 2 + 0.5, 12);
    expect(p.tilt).toBeCloseTo(Math.PI, 12);
    // A whole round, either way, comes back to the same point.
    for (const u of [round, -round, 3 * round]) {
      beltAt(u, straight, r, p);
      expect(p.y).toBeCloseTo(r, 9);
      expect(p.z).toBeCloseTo(straight / 2, 9);
    }
  });

  it("runs the tread links round each track by the distance it ran and turns that side's wheels, opposite ways when it pivots", () => {
    const m = buildMule();
    const treads = m.root.children.filter((c) => c.name === 'tread') as THREE.Mesh[];
    expect(treads).toHaveLength(2);
    const [left, right] = treads[0].position.x < 0 ? treads : [treads[1], treads[0]];
    /** The middle of a track's first link, in the track's frame. */
    const first = (t: THREE.Mesh) => {
      const p = t.geometry.getAttribute('position');
      let y = 0, z = 0;
      for (let i = 0; i < 24; i++) {
        y += p.getY(i) / 24;
        z += p.getZ(i) / 24;
      }
      return { y, z };
    };
    const l0 = first(left), r0 = first(right);
    m.setTracks(0.1, -0.1);
    const l1 = first(left), r1 = first(right);
    // Forward: the first link, on the top at the back, has run 0.1 m forward (−z). Back: it has gone down round the rear.
    expect(l1.z).toBeCloseTo(l0.z - 0.1, 6);
    expect(l1.y).toBeCloseTo(l0.y, 6);
    expect(r1.z).toBeGreaterThan(r0.z);
    expect(r1.y).toBeLessThan(r0.y);
    const wheels = m.root.children.filter((c) => c.name === 'wheel') as THREE.Mesh<THREE.CylinderGeometry>[];
    expect(wheels).toHaveLength(8);
    for (const w of wheels) {
      const run = w.position.x < 0 ? 0.1 : -0.1;
      expect(w.rotation.x).toBeCloseTo(-run / w.geometry.parameters.radiusTop, 9);
    }
    // The arms' links run with their side.
    const arms = m.root.children.filter((c) => c.name === 'arm');
    const armTreads = arms.map((a) => a.children.find((c) => c.name === 'armTread') as THREE.Mesh);
    expect(armTreads.every((t) => t !== undefined)).toBe(true);
    m.setTracks(0, 0);
    expect(first(left).z).toBeCloseTo(l0.z, 9);
  });

  it("runs each arm's links and turns its tip wheel with its side, the belt round the tip wheel, and uploads nothing unchanged", () => {
    const m = buildMule();
    const arms = m.root.children.filter((c) => c.name === 'arm');
    const [left, right] = arms[0].position.x < 0 ? arms : [arms[1], arms[0]];
    const tread = (a: THREE.Object3D) => a.children.find((c) => c.name === 'armTread') as THREE.Mesh;
    const tip = (a: THREE.Object3D) => a.children.find((c) => (c as THREE.Mesh).geometry instanceof THREE.CylinderGeometry) as THREE.Mesh;
    /** The middle of an arm's first link, in the arm's frame. */
    const first = (a: THREE.Object3D) => {
      const t = tread(a), p = t.geometry.getAttribute('position');
      let y = 0, z = 0;
      for (let i = 0; i < 24; i++) {
        y += p.getY(i) / 24;
        z += p.getZ(i) / 24;
      }
      return { y: y + t.position.y, z: z + t.position.z };
    };
    // At rest the first link lies on the belt's top: its height is the belt's radius about the arm's axis.
    const l0 = first(left), r0 = first(right), radius = l0.y;
    m.setTracks(0.1, -0.1);
    const l1 = first(left), r1 = first(right);
    expect(l1.z).toBeCloseTo(l0.z - 0.1, 6);
    expect(l1.y).toBeCloseTo(l0.y, 6);
    expect(r1.z).toBeGreaterThan(r0.z);
    expect(r1.y).toBeLessThan(r0.y);
    // The tip wheel turns as far as the links round it: at the belt's radius.
    expect(tip(left).rotation.x).toBeCloseTo(-0.1 / radius, 6);
    expect(tip(right).rotation.x).toBeCloseTo(0.1 / radius, 6);
    // The belt's front end is round the tip wheel: the farthest forward a link goes is the belt's radius past its axle.
    let front = Infinity;
    for (let u = 0; u < 3; u += 0.005) {
      m.setTracks(u, u);
      front = Math.min(front, first(left).z);
    }
    expect(front).toBeCloseTo(tip(left).position.z - radius, 2);
    // The same run again changes nothing to upload.
    const pos = tread(left).geometry.getAttribute('position') as THREE.BufferAttribute, v = pos.version;
    m.setTracks(3, 3);
    const v1 = pos.version;
    expect(v1).toBeGreaterThan(v);
    m.setTracks(3, 3);
    expect(pos.version).toBe(v1);
  });

  it('runs the bottom of each track on the ground, not under it', () => {
    const m = buildMule();
    for (const t of m.root.children.filter((c) => c.name === 'tread') as THREE.Mesh[]) {
      const p = t.geometry.getAttribute('position');
      let low = Infinity;
      for (let i = 0; i < p.count; i++) low = Math.min(low, p.getY(i) + t.position.y);
      expect(low).toBeGreaterThanOrEqual(-1e-6);
      expect(low).toBeLessThan(2e-3);
    }
  });

  it.each(MULE_KINDS)('%s: every material is in the scene from the start, and few', (kind) => {
    const m = buildMule(kind), mats = new Set<THREE.Material>();
    m.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && o.visible) mats.add(mesh.material as THREE.Material);
    });
    expect(mats.size).toBeLessThanOrEqual(12);
    const all = mats.size;
    m.setJets(1);
    m.setArms(armReach(1));
    m.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && o.visible) mats.add(mesh.material as THREE.Material);
    });
    expect(mats.size).toBe(all);
  });

  it.each(MULE_KINDS)('%s: her body fits where the mule goes, and leaves the bed open', (kind) => {
    const { still } = dressMule(kind), b = new THREE.Box3().setFromObject(still), G = T.gear;
    expect(b.max.y).toBeLessThanOrEqual(DRESS_TOP);
    expect(b.min.y).toBeGreaterThan(0.2);
    expect(b.max.x).toBeLessThan(G.muleWidth / 2 + 0.04);
    expect(b.min.x).toBeGreaterThan(-G.muleWidth / 2 - 0.04);
    expect(b.min.z).toBeGreaterThan(-G.muleLength / 2 - 0.12);
    expect(b.max.z).toBeLessThan(G.muleLength / 2 + 0.12);
    // Straight down into the bed: its floor is met first, where the load stands.
    still.updateMatrixWorld(true);
    for (const x of [-0.45, 0, 0.45]) for (const z of [-0.2, 0.2, 0.6]) {
      const hit = new THREE.Raycaster(new THREE.Vector3(x, 3, z), new THREE.Vector3(0, -1, 0)).intersectObject(still, true)[0];
      expect(hit.point.y).toBeCloseTo(0.65, 2);
    }
  });
});
