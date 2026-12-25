import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Look } from '../../src/game/equipment';
import { applyPose, buildFigure, type Figure } from '../../src/game/figure';
import { DEAD, newJoints, poseJoints, type PoseInput } from '../../src/game/figurePose';
import { ModelMaterials } from '../../src/game/itemModels';
import { Kit } from '../../src/people/kit';
import { setKit } from '../../src/people/kitNow';
import { parts } from './kitParts';

const KIT = new Kit(parts());
const WORN: Look = { suit: 'suit1', helmet: 'helmet1', breath: 'breath1', jet: 'jet1', backpack: 'backpack1', boots: 'boots1', right: 'laser1', left: 'pack', belt1: 'charge' };
const STAND: PoseInput = { time: 0, phase: 0, speed: 0, onGround: true, jetting: false, firing: false, aim: 0, right: false, left: false, dead: false };

const world = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
const bone = (f: Figure, name: string) => f.rig!.bone(name)!;
const posed = (f: Figure, j = newJoints()) => {
  applyPose(f, j);
  f.root.updateMatrixWorld(true);
  return f;
};
const deg = (a: THREE.Vector3, b: THREE.Vector3) => THREE.MathUtils.radToDeg(a.angleTo(b));

describe('the astronaut\'s real body', () => {
  it('stays drawn by its own meshes without the kit', () => {
    const f = buildFigure(WORN, new ModelMaterials(), null);
    expect(f.rig).toBeUndefined();
    for (const o of [f.hips, f.torso, f.head, f.arms.right.up.pivot, f.legs.left.low.end]) for (const c of o.children) if (c instanceof THREE.Mesh) expect(c.visible).toBe(true);
    let skinned = 0;
    f.root.traverse((o) => o instanceof THREE.SkinnedMesh && skinned++);
    expect(skinned).toBe(0);
  });

  it('is the real man\'s body, average build, in a coverall, with the figure\'s own meshes hidden as drivers', () => {
    const f = buildFigure({ suit: 'suit1' }, new ModelMaterials(), KIT), shown: THREE.Mesh[] = [];
    f.root.traverse((o) => o instanceof THREE.Mesh && o.visible && shown.push(o));
    const skinned = shown.filter((o) => o instanceof THREE.SkinnedMesh) as THREE.SkinnedMesh[];
    expect(skinned.find((m) => m.name === 'SuperHero_Male')!.geometry).toBe(KIT.variant('man', 1).body);
    expect(skinned.some((m) => m.geometry === KIT.variant('man', 1).cover)).toBe(true);
    // The drivers' own limbs are hidden; what is left of the figure's meshes are the belt on the hips, and the suit's
    // bands and chest pieces, moved onto the spine.
    for (const o of [f.hips, f.torso, f.head, f.arms.right.up.pivot, f.legs.left.low.end]) for (const c of o.children) if (c instanceof THREE.Mesh) expect(c.visible).toBe(false);
    const rest = shown.filter((o) => !(o instanceof THREE.SkinnedMesh)), onSpine = rest.filter((o) => /^spine_0[23]$/.test(o.parent!.name));
    expect(onSpine.length).toBeGreaterThanOrEqual(4);
    for (const o of rest) if (!onSpine.includes(o)) expect(o.parent!.parent).toBe(f.hips);
  });

  it('puts the slim suit\'s bands round the coverall and its chest piece on the front, not inside it', () => {
    const f = posed(buildFigure({ suit: 'suit1' }, new ModelMaterials(), KIT));
    let cover: THREE.SkinnedMesh | undefined;
    f.root.traverse((o) => o instanceof THREE.SkinnedMesh && o.geometry === KIT.variant('man', 1).cover && (cover = o));
    const onSpine: THREE.Mesh[] = [];
    f.root.traverse((o) => o instanceof THREE.Mesh && !(o instanceof THREE.SkinnedMesh) && /^spine_0[23]$/.test(o.parent!.name) && onSpine.push(o));
    const bands = onSpine.filter((o) => o.geometry instanceof THREE.CylinderGeometry && (o.geometry as THREE.CylinderGeometry).parameters.height < 0.04);
    const chest = onSpine.find((o) => o.geometry instanceof THREE.BoxGeometry)!;
    expect(bands).toHaveLength(2);
    for (const o of [...bands, chest]) {
      const b = new THREE.Box3().setFromObject(o), torso = f.rig!.torsoAt(cover!, (b.min.y + b.max.y) / 2)!;
      expect(b.min.z).toBeLessThan(torso.min.z); // out in front of it
      if (o !== chest) {
        expect(b.max.x).toBeGreaterThan(torso.max.x);
        expect(b.max.z).toBeGreaterThan(torso.max.z);
      } else expect(b.max.z).toBeGreaterThan(torso.min.z); // its back face in the cloth, not floating off it
    }
  });

  it('raises the arm\'s bone as far as the driver arm is raised', () => {
    const f = posed(buildFigure({ suit: 'suit1' }, new ModelMaterials(), KIT));
    const tip = () => world(bone(f, 'lowerarm_r')).sub(world(bone(f, 'upperarm_r')));
    const down = tip(), j = newJoints();
    j.armR.up = Math.PI / 2;
    posed(f, j);
    const raised = tip();
    expect(Math.abs(deg(down, raised) - 90)).toBeLessThan(2);
    expect(raised.z).toBeLessThan(-0.95 * raised.length()); // forward, to −z
    // The forearm follows its own driver on top of the upper arm's turn.
    j.armR.fore = Math.PI / 2;
    posed(f, j);
    const fore = world(bone(f, 'hand_r')).sub(world(bone(f, 'lowerarm_r')));
    expect(Math.abs(deg(raised, fore) - 90)).toBeLessThan(2);
  });

  it('shares the torso\'s turn along the spine: half low, all of it high', () => {
    const f = posed(buildFigure({}, new ModelMaterials(), KIT)), j = newJoints();
    const turn = (name: string) => bone(f, name).getWorldQuaternion(new THREE.Quaternion());
    const rest2 = turn('spine_02'), rest3 = turn('spine_03');
    j.torso = 0.4;
    posed(f, j);
    expect(turn('spine_02').angleTo(rest2)).toBeCloseTo(0.2, 3);
    expect(turn('spine_03').angleTo(rest3)).toBeCloseTo(0.4, 3);
  });

  it('keeps the feet within 5 cm of the driver legs\' ends walking, running and jetting', () => {
    const f = buildFigure({ suit: 'suit1' }, new ModelMaterials(), KIT);
    const poses = [0, 0.2, 0.45, 0.7, 0.9].flatMap((phase) => [1.4, 4].map((speed) => ({ ...STAND, phase, speed })));
    for (const p of [...poses, { ...STAND, onGround: false, jetting: true }, { ...STAND, onGround: false }]) {
      posed(f, poseJoints(p));
      for (const side of ['right', 'left'] as const) {
        const end = world(f.legs[side].low.end), foot = world(bone(f, `foot_${side[0]}`));
        expect(foot.distanceTo(end)).toBeLessThan(0.05);
      }
    }
  });

  it('leaves the anchors where they were (the equipment screen\'s slots point at the same places)', () => {
    const m = new ModelMaterials(), real = buildFigure(WORN, m, KIT), plain = buildFigure(WORN, m, null);
    for (const p of [STAND, { ...STAND, right: true, speed: 1.4, phase: 0.3 }, { ...STAND, right: true, firing: true }]) {
      const j = poseJoints(p);
      posed(real, j);
      posed(plain, j);
      for (const slot of Object.keys(plain.anchors) as (keyof Figure['anchors'])[]) {
        const a = real.anchors[slot], b = plain.anchors[slot];
        expect(a.obj.localToWorld(a.at.clone()).distanceTo(b.obj.localToWorld(b.at.clone())), slot).toBeLessThan(0.03);
      }
    }
  });

  it('hangs held items on the hands and the helmet on the head, keeping the muzzle and the packs', () => {
    const f = posed(buildFigure(WORN, new ModelMaterials(), KIT), poseJoints({ ...STAND, right: true, left: true }));
    const parentBone = (o: THREE.Object3D) => {
      let x: THREE.Object3D | null = o;
      while (x && !(x instanceof THREE.Bone)) x = x.parent;
      return x?.name;
    };
    expect(f.muzzle).not.toBeNull();
    expect(parentBone(f.muzzle!)).toBe('hand_r');
    const helmet = bone(f, 'Head').children.find((c) => !(c instanceof THREE.Bone));
    expect(helmet).toBeDefined();
    // At the hand, not at the driver's.
    const hand = world(bone(f, 'hand_r')), laser = f.muzzle!.parent!;
    let item: THREE.Object3D = laser;
    while (item.parent !== bone(f, 'hand_r')) item = item.parent!;
    expect(world(item).distanceTo(hand)).toBeLessThan(0.1);
    // The packs and the belt stay on the drivers, and are drawn.
    expect(f.flames).toHaveLength(2);
    for (const fl of f.flames) {
      let x: THREE.Object3D | null = fl;
      while (x && x !== f.torso) x = x.parent;
      expect(x).toBe(f.torso);
    }
    const shownOnTorso: THREE.Mesh[] = [];
    f.torso.traverse((o) => o instanceof THREE.Mesh && o.visible && shownOnTorso.push(o));
    expect(shownOnTorso.length).toBeGreaterThan(0);
  });

  it('lies the real body down with the figure', () => {
    const f = posed(buildFigure(WORN, new ModelMaterials(), KIT), DEAD);
    for (const name of ['pelvis', 'Head', 'hand_r', 'foot_l']) expect(world(bone(f, name)).y, name).toBeLessThan(0.6);
  });

  it('reads the kit when built: none until it is set, the real body after', () => {
    expect(buildFigure({}, new ModelMaterials()).rig).toBeUndefined();
    setKit(KIT);
    expect(buildFigure({}, new ModelMaterials()).rig).toBeDefined();
  });
});
