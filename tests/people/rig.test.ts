import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Look } from '../../src/game/equipment';
import { applyPose, buildFigure, disposeFigure, type Figure } from '../../src/game/figure';
import { DEAD, newJoints, poseJoints, type PoseInput } from '../../src/game/figurePose';
import { ModelMaterials } from '../../src/game/itemModels';
import { boneShare } from '../../src/people/bones';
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
/** The box round the astronaut's skin on a bone (more than half its weight there), as it stands now, in the world. */
const skinOn = (f: Figure, name: string) => {
  let cover: THREE.SkinnedMesh | undefined;
  f.root.traverse((o) => o instanceof THREE.SkinnedMesh && (cover = o));
  const share = boneShare(cover!.geometry, cover!.skeleton.bones.map((b) => b.name), new RegExp(`^${name}$`)), box = new THREE.Box3(), v = new THREE.Vector3();
  for (let i = 0; i < share.length; i++) if (share[i] > 0.5) box.expandByPoint(cover!.getVertexPosition(i, v).applyMatrix4(cover!.matrixWorld));
  return box;
};
/** The meshes under the figure's piece worn in a slot that are drawn (they and all above them visible). */
const drawnOf = (f: Figure, slot: string) => {
  const out: THREE.Mesh[] = [];
  f.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    let worn = false, seen = true;
    for (let x: THREE.Object3D | null = o; x; x = x.parent) {
      seen &&= x.visible;
      worn ||= x.name === `worn:${slot}`;
    }
    if (worn && seen) out.push(o);
  });
  return out;
};

describe('the astronaut\'s real body', () => {
  it('stays drawn by its own meshes without the kit', () => {
    const f = buildFigure(WORN, new ModelMaterials(), null);
    expect(f.rig).toBeUndefined();
    for (const o of [f.hips, f.torso, f.head, f.arms.right.up.pivot, f.legs.left.low.end]) for (const c of o.children) if (c instanceof THREE.Mesh) expect(c.visible).toBe(true);
    let skinned = 0;
    f.root.traverse((o) => o instanceof THREE.SkinnedMesh && skinned++);
    expect(skinned).toBe(0);
  });

  it('is the pack\'s astronaut, one skinned mesh, with the figure\'s own meshes hidden as drivers', () => {
    const f = buildFigure({ suit: 'suit1' }, new ModelMaterials(), KIT), shown: THREE.Mesh[] = [];
    f.root.traverse((o) => o instanceof THREE.Mesh && o.visible && shown.push(o));
    const skinned = shown.filter((o) => o instanceof THREE.SkinnedMesh) as THREE.SkinnedMesh[];
    expect(skinned).toHaveLength(1);
    expect(skinned[0].material).toBe(KIT.material);
    // The drivers' own limbs are hidden; what is left of the figure's meshes are the belt, moved onto the pelvis, and
    // the suit's bands and chest pieces, moved onto the spine.
    for (const o of [f.hips, f.torso, f.head, f.arms.right.up.pivot, f.legs.left.low.end]) for (const c of o.children) if (c instanceof THREE.Mesh) expect(c.visible).toBe(false);
    const rest = shown.filter((o) => !(o instanceof THREE.SkinnedMesh)), onSpine = rest.filter((o) => /^(Torso|Chest)$/.test(o.parent!.name));
    expect(onSpine.length).toBeGreaterThanOrEqual(4);
    for (const o of rest) if (!onSpine.includes(o)) expect(o.parent!.parent).toBe(bone(f, 'Body'));
  });

  it('puts the slim suit\'s bands round the suit and its chest piece on the front, not inside it', () => {
    const f = posed(buildFigure({ suit: 'suit1' }, new ModelMaterials(), KIT));
    let cover: THREE.SkinnedMesh | undefined;
    f.root.traverse((o) => o instanceof THREE.SkinnedMesh && (cover = o));
    const onSpine: THREE.Mesh[] = [];
    f.root.traverse((o) => o instanceof THREE.Mesh && !(o instanceof THREE.SkinnedMesh) && /^(Torso|Chest)$/.test(o.parent!.name) && onSpine.push(o));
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
    const tip = () => world(bone(f, 'LowerArmR')).sub(world(bone(f, 'UpperArmR')));
    const down = tip(), j = newJoints();
    j.armR.up = Math.PI / 2;
    posed(f, j);
    const raised = tip();
    expect(Math.abs(deg(down, raised) - 90)).toBeLessThan(2);
    expect(raised.z).toBeLessThan(-0.95 * raised.length()); // forward, to −z
    // The forearm follows its own driver on top of the upper arm's turn.
    j.armR.fore = Math.PI / 2;
    posed(f, j);
    const fore = world(bone(f, 'WristR')).sub(world(bone(f, 'LowerArmR')));
    expect(Math.abs(deg(raised, fore) - 90)).toBeLessThan(2);
  });

  it('shares the torso\'s turn along the spine: half low, all of it high', () => {
    const f = posed(buildFigure({}, new ModelMaterials(), KIT)), j = newJoints();
    const turn = (name: string) => bone(f, name).getWorldQuaternion(new THREE.Quaternion());
    const rest2 = turn('Torso'), rest3 = turn('Chest');
    j.torso = 0.4;
    posed(f, j);
    expect(turn('Torso').angleTo(rest2)).toBeCloseTo(0.2, 3);
    expect(turn('Chest').angleTo(rest3)).toBeCloseTo(0.4, 3);
  });

  it('keeps the feet within 5 cm of the driver legs\' ends walking, running and jetting', () => {
    const f = buildFigure({ suit: 'suit1' }, new ModelMaterials(), KIT);
    const poses = [0, 0.2, 0.45, 0.7, 0.9].flatMap((phase) => [1.4, 4].map((speed) => ({ ...STAND, phase, speed })));
    for (const p of [...poses, { ...STAND, onGround: false, jetting: true }, { ...STAND, onGround: false }]) {
      posed(f, poseJoints(p));
      for (const side of ['right', 'left'] as const) {
        const end = world(f.legs[side].low.end), foot = world(bone(f, `Foot${side === 'right' ? 'R' : 'L'}`));
        expect(foot.distanceTo(end)).toBeLessThan(0.05);
      }
    }
  });

  it('points each slot within 3 cm of its drawn item, with the kit and without', () => {
    const m = new ModelMaterials();
    for (const f of [buildFigure(WORN, m, KIT), buildFigure(WORN, m, null)]) {
      for (const p of [STAND, { ...STAND, right: true, left: true, speed: 1.4, phase: 0.3 }, { ...STAND, right: true, firing: true }]) {
        posed(f, poseJoints(p));
        for (const slot of ['helmet', 'right', 'left', 'boots', 'breath', 'jet', 'backpack'] as const) {
          const box = new THREE.Box3(), items: THREE.Object3D[] = [];
          f.root.traverse((o) => o.name === `worn:${slot}` && items.push(o) && box.expandByObject(o));
          expect(items.length, slot).toBeGreaterThan(0);
          const a = f.anchors[slot], point = a.obj.localToWorld(a.at.clone()), name = `${slot}${f.rig ? ' (kit)' : ''}`;
          // With the kit the helmet and boots drawn are the Astronaut's own: its head, and its right foot.
          if (f.rig && slot === 'helmet') expect(skinOn(f, 'Head').getCenter(new THREE.Vector3()).distanceTo(point), name).toBeLessThan(0.03);
          else if (f.rig && slot === 'boots') expect(skinOn(f, 'FootR').distanceToPoint(point), name).toBeLessThan(0.03);
          else
          // The helmet and what the hands hold, at the item's own place; the boots and packs, at what is drawn.
          if (slot === 'helmet' || slot === 'right' || slot === 'left') expect(world(items[0]).distanceTo(point), name).toBeLessThan(0.03);
          else expect(box.distanceToPoint(point), name).toBeLessThan(0.03);
        }
      }
    }
  });

  it('draws the game\'s helmet and boots only without the kit: the Astronaut wears its own', () => {
    const m = new ModelMaterials();
    for (const slot of ['helmet', 'boots']) {
      expect(drawnOf(buildFigure(WORN, m, KIT), slot), `${slot} (kit)`).toHaveLength(0);
      expect(drawnOf(buildFigure(WORN, m, null), slot).length, slot).toBeGreaterThan(0);
    }
    // The other pieces stay drawn on the real body.
    for (const slot of ['right', 'breath', 'jet', 'backpack']) expect(drawnOf(buildFigure(WORN, m, KIT), slot).length, slot).toBeGreaterThan(0);
  });

  it('keeps the spine on the pelvis lying dead (the lie is not shared out along it)', () => {
    const f = posed(buildFigure({}, new ModelMaterials(), KIT));
    const turn = (name: string) => bone(f, name).getWorldQuaternion(new THREE.Quaternion());
    const toPelvis = (name: string) => turn('Body').invert().multiply(turn(name));
    const rest2 = toPelvis('Torso'), rest3 = toPelvis('Chest'), pelvis = turn('Body');
    posed(f, DEAD);
    expect(turn('Body').angleTo(pelvis)).toBeCloseTo(Math.PI / 2, 2);
    expect(THREE.MathUtils.radToDeg(toPelvis('Torso').angleTo(rest2))).toBeLessThan(2);
    expect(THREE.MathUtils.radToDeg(toPelvis('Chest').angleTo(rest3))).toBeLessThan(2);
  });

  it('frees the real body\'s skeleton and own geometry with the figure, not the kit\'s shared material', () => {
    const f = buildFigure(WORN, new ModelMaterials(), KIT), geos = new Set<THREE.BufferGeometry>(), skeletons = new Set<THREE.Skeleton>();
    f.root.traverse((o) => {
      if (!(o instanceof THREE.SkinnedMesh)) return;
      geos.add(o.geometry);
      skeletons.add(o.skeleton);
    });
    expect(skeletons.size).toBeGreaterThan(0);
    const freed = new Set<unknown>();
    for (const g of geos) g.addEventListener('dispose', () => freed.add(g));
    for (const sk of skeletons) vi.spyOn(sk, 'dispose').mockImplementation(() => void freed.add(sk));
    let sharedFreed = false;
    KIT.material.addEventListener('dispose', () => (sharedFreed = true));
    disposeFigure(f);
    for (const x of [...geos, ...skeletons]) expect(freed.has(x)).toBe(true);
    expect(sharedFreed).toBe(false); // the kit's material stays for the next figure
    let left = 0;
    f.root.traverse((o) => o instanceof THREE.SkinnedMesh && left++);
    expect(left).toBe(0);
  });

  it('leaves geometry shared by the kit (a person\'s glasses) when the figure is freed', () => {
    const glassy = Object.create(KIT) as Kit;
    glassy.astronaut = () => KIT.person({ body: 'man', cloth: 0x335577, trim: 0x223344, skin: 0xd9a27e, hair: 0x2b1d14, style: 'bald', tall: 1, glasses: true }, 1);
    const f = buildFigure(WORN, new ModelMaterials(), glassy), glasses = f.root.getObjectByName('glasses') as THREE.Mesh;
    expect(glasses).toBeDefined();
    const helmet: THREE.Mesh[] = [];
    f.root.getObjectByName('worn:helmet')!.traverse((o) => o instanceof THREE.Mesh && helmet.push(o));
    const gone = new Set<THREE.BufferGeometry>();
    for (const g of [glasses.geometry, ...helmet.map((h) => h.geometry)]) g.addEventListener('dispose', () => gone.add(g));
    disposeFigure(f);
    expect(gone.has(glasses.geometry)).toBe(false); // the next person with that head wears them too
    for (const h of helmet) expect(gone.has(h.geometry)).toBe(true); // the figure's own pieces are freed
  });

  it('hangs held items on the hands and the helmet\'s slot on the head, keeping the muzzle and the packs', () => {
    const f = posed(buildFigure(WORN, new ModelMaterials(), KIT), poseJoints({ ...STAND, right: true, left: true }));
    const parentBone = (o: THREE.Object3D) => {
      let x: THREE.Object3D | null = o;
      while (x && !(x instanceof THREE.Bone)) x = x.parent;
      return x?.name;
    };
    expect(f.muzzle).not.toBeNull();
    expect(parentBone(f.muzzle!)).toBe('WristR');
    expect(f.anchors.helmet.obj.parent).toBe(bone(f, 'Head'));
    expect(f.anchors.boots.obj.parent).toBe(bone(f, 'FootR'));
    // At the hand, not at the driver's.
    const hand = world(bone(f, 'WristR')), laser = f.muzzle!.parent!;
    let item: THREE.Object3D = laser;
    while (item.parent !== bone(f, 'WristR')) item = item.parent!;
    expect(world(item).distanceTo(hand)).toBeLessThan(0.1);
    // The breathing pack and the jetpack (with its flames) on the upper back, the backpack on the pelvis; all drawn.
    expect(f.flames).toHaveLength(2);
    for (const fl of f.flames) expect(parentBone(fl)).toBe('Chest');
    for (const [slot, name] of [['breath', 'Chest'], ['jet', 'Chest'], ['backpack', 'Body']]) {
      const o = f.root.getObjectByName(`worn:${slot}`)!;
      expect(parentBone(o), slot).toBe(name);
      const drawn: THREE.Mesh[] = [];
      o.traverse((c) => c instanceof THREE.Mesh && c.visible && drawn.push(c));
      expect(drawn.length, slot).toBeGreaterThan(0);
    }
  });

  it('fits the belt round the hips on the pelvis, so it walks with them', () => {
    const f = buildFigure(WORN, new ModelMaterials(), KIT), belt = f.anchors.belt1.obj;
    let cover: THREE.SkinnedMesh | undefined;
    f.root.traverse((o) => o instanceof THREE.SkinnedMesh && (cover = o));
    expect(belt.parent).toBe(bone(f, 'Body'));
    // Round the coverall: its ring clear of the cloth at its height, out to the sides and front and back.
    posed(f);
    const ring = belt.children.find((c) => c instanceof THREE.Mesh && c.geometry instanceof THREE.TorusGeometry)!;
    const b = new THREE.Box3().setFromObject(ring), hips = f.rig!.torsoAt(cover!, world(belt).y, /^(Body|Hips|Abdomen|Torso|Chest|UpperLeg[LR])$/)!;
    expect(b.min.x).toBeLessThan(hips.min.x);
    expect(b.max.x).toBeGreaterThan(hips.max.x);
    expect(b.min.z).toBeLessThan(hips.min.z);
    expect(b.max.z).toBeGreaterThan(hips.max.z);
    expect(b.max.x - hips.max.x).toBeLessThan(0.04); // not hanging wide
    // Walking and running, the belt's centre stays within 3 cm of the pelvis bone.
    for (const phase of [0, 0.2, 0.45, 0.7, 0.9]) for (const speed of [1.4, 4]) {
      posed(f, poseJoints({ ...STAND, phase, speed }));
      expect(world(belt).distanceTo(world(bone(f, 'Body')))).toBeLessThan(0.03);
    }
  });

  it('keeps the packs\' slots on the packs when the body bends', () => {
    const f = posed(buildFigure(WORN, new ModelMaterials(), KIT)), SLOTS = ['breath', 'jet', 'backpack'] as const;
    // Where each slot points in its pack's own space: it must stay there (within 1 cm) as the pack moves with its bone.
    const inPack = (slot: (typeof SLOTS)[number]) => {
      const a = f.anchors[slot];
      return f.root.getObjectByName(`worn:${slot}`)!.worldToLocal(a.obj.localToWorld(a.at.clone()));
    };
    const rest = SLOTS.map(inPack);
    for (const bend of [0.5, -0.3]) {
      const j = newJoints();
      j.torso = bend;
      j.lie = bend > 0 ? 0 : Math.PI / 2;
      posed(f, j);
      SLOTS.forEach((slot, i) => {
        const box = new THREE.Box3().setFromObject(f.root.getObjectByName(`worn:${slot}`)!), a = f.anchors[slot];
        expect(box.distanceToPoint(a.obj.localToWorld(a.at.clone())), `${slot} ${bend}`).toBeLessThan(0.03);
        expect(inPack(slot).distanceTo(rest[i]), `${slot} ${bend}`).toBeLessThan(0.01);
      });
    }
  });

  it('is culled by a sphere round the whole body, however it stands or lies', () => {
    const f = buildFigure(WORN, new ModelMaterials(), KIT), parts: THREE.SkinnedMesh[] = [];
    f.root.traverse((o) => o instanceof THREE.SkinnedMesh && parts.push(o));
    expect(parts).toHaveLength(1); // the suit, one mesh
    for (const j of [newJoints(), poseJoints({ ...STAND, right: true, firing: true }), poseJoints({ ...STAND, onGround: false, jetting: true }), DEAD]) {
      posed(f, j);
      for (const m of parts) {
        expect(m.frustumCulled).toBe(true);
        const s = m.boundingSphere!.clone().applyMatrix4(m.matrixWorld);
        for (const name of ['Head', 'WristR', 'WristL', 'FootL', 'FootR']) expect(s.containsPoint(world(bone(f, name))), name).toBe(true);
      }
    }
  });

  it('lies the real body down with the figure', () => {
    const f = posed(buildFigure(WORN, new ModelMaterials(), KIT), DEAD);
    for (const name of ['Body', 'Head', 'WristR', 'FootL']) expect(world(bone(f, name)).y, name).toBeLessThan(0.6);
  });

  it('reads the kit when built: none until it is set, the real body after', () => {
    expect(buildFigure({}, new ModelMaterials()).rig).toBeUndefined();
    setKit(KIT);
    expect(buildFigure({}, new ModelMaterials()).rig).toBeDefined();
  });
});
