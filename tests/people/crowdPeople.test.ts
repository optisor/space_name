import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { SPOTS } from '../../src/data/people';
import { Crowd, type Person } from '../../src/game/crowd';
import { frameAt, type Frame } from '../../src/game/stationPlan';
import { boneShare } from '../../src/people/bones';
import type { Person3D } from '../../src/people/person3d';
import { CrowdPeople } from '../../src/people/crowdPeople';
import { Kit } from '../../src/people/kit';
import { plan } from '../game/crowdWorld';
import { parts } from './kitParts';

/** A kit with both bodies measured. */
function warmKit(): Kit {
  const k = new Kit(parts());
  while (k.warm());
  return k;
}
const KIT = warmKit();
/** The people in the station at noon, standing about. */
function crowd(): Person[] {
  const c = new Crowd(plan, 11);
  c.settle(12);
  return c.people.filter((p) => p.out);
}
/** The lowest point of somebody's hips and thighs as drawn, above the floor at their place. */
function seatOf(who: Person3D, f: Frame): number {
  who.root.updateMatrixWorld(true);
  const m = who.root.getObjectByName('person') as THREE.SkinnedMesh, v = new THREE.Vector3();
  m.skeleton.update();
  const share = boneShare(m.geometry, m.skeleton.bones.map((b) => b.name), /^(Body|Hips|UpperLeg[LR])$/);
  let low = Infinity;
  for (let i = 0; i < m.geometry.attributes.position.count; i++) {
    if (share[i] < 0.5) continue;
    m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld);
    low = Math.min(low, (v.x - f.x) * -Math.sin(f.a) + (v.y - f.y) * Math.cos(f.a));
  }
  return low;
}
const drawnIn = (c: CrowdPeople) => c.root.children.filter((o) => o !== c.root.children[0] && o.visible);
const ahead = (p: Person, by = 30) => ({ x: p.x, z: p.z - by });
const LOOK = { x: 0, z: 1 };

describe('the crowd, real', () => {
  it('draws someone 30 m ahead, and not someone behind', () => {
    const [p] = crowd(), c = new CrowdPeople(KIT, new THREE.Texture());
    c.update([p], plan, ahead(p), LOOK, 0, 0.016);
    expect(c.drawn.people).toBe(1);
    expect(drawnIn(c)).toHaveLength(1);
    expect(c.personOf(p.n)!.root.parent).toBe(c.root);
    c.update([p], plan, ahead(p), { x: 0, z: -1 }, 0, 0.016);
    expect(c.drawn.people).toBe(0);
    expect(drawnIn(c)).toHaveLength(0);
  });

  it('draws nobody whose body has not been made yet', () => {
    const k = new Kit(parts()), [p] = crowd(), c = new CrowdPeople(k, new THREE.Texture());
    c.update([p], plan, ahead(p), LOOK, 0, 0.016);
    expect(c.drawn.people).toBe(0);
    while (k.warm());
    c.update([p], plan, ahead(p), LOOK, 0, 0.016);
    expect(c.drawn.people).toBe(1);
  });

  it('keeps somebody who leaves view hidden, shows the same one again, and lets them go after a while', () => {
    const [p] = crowd(), c = new CrowdPeople(KIT, new THREE.Texture());
    c.update([p], plan, ahead(p), LOOK, 0, 0.016);
    const first = c.personOf(p.n)!, gone = vi.spyOn(first, 'dispose');
    c.update([p], plan, ahead(p), { x: 0, z: -1 }, 0, 0.5);
    expect(first.root.visible).toBe(false);
    c.update([p], plan, ahead(p), LOOK, 0, 0.016);
    expect(c.personOf(p.n)).toBe(first);
    expect(first.root.visible).toBe(true);
    for (let i = 0; i < 30; i++) c.update([p], plan, ahead(p), { x: 0, z: -1 }, 0, 0.5);
    expect(gone).toHaveBeenCalled();
    expect(c.personOf(p.n)).toBeUndefined();
    expect(first.root.parent).toBeNull();
    // Back in view: a new one is made.
    c.update([p], plan, ahead(p), LOOK, 0, 0.016);
    expect(c.personOf(p.n)).toBeDefined();
    expect(c.personOf(p.n)).not.toBe(first);
  });

  it('keeps at most 8 of each body out of view', () => {
    const people = crowd(), c = new CrowdPeople(KIT, new THREE.Texture());
    c.all = true;
    for (let i = 0; i < 40; i++) c.update(people, plan, people[0], LOOK, 0, 0.016);
    expect(c.drawn.people).toBe(people.length);
    c.all = false;
    // Everyone behind you.
    c.update(people, plan, { x: people[0].x, z: 1e4 }, LOOK, 0, 0.016);
    for (const body of ['man', 'woman'] as const) {
      const theirs = people.filter((p) => p.looks.body === body);
      expect(theirs.filter((p) => c.personOf(p.n)).length).toBe(Math.min(8, theirs.length));
    }
    expect(people.length).toBeGreaterThan(16);
  });

  it('lifts somebody on a 0.79 m stool so their seat is at 0.79', () => {
    const [p] = crowd(), c = new CrowdPeople(KIT, new THREE.Texture()), stool = SPOTS.find((s) => s.seat === 0.79)!;
    p.spot = stool;
    p.sat = 1;
    p.speed = 0;
    c.update([p], plan, ahead(p), LOOK, 0, 0.016);
    const who = c.personOf(p.n)!, f = frameAt(plan, p), r = who.root.position;
    // Along the floor's up (the station is a ring).
    const lifted = (r.x - f.x) * -Math.sin(f.a) + (r.y - f.y) * Math.cos(f.a);
    expect(lifted + who.seat).toBeCloseTo(0.79, 6);
  });

  it('lands a sitting person\'s hips and thighs on the spot\'s seat, within 2 cm', () => {
    const c = new CrowdPeople(KIT, new THREE.Texture()), people = crowd();
    for (const body of ['man', 'woman'] as const) for (const seat of [0.47, 0.79]) {
      const p = people.find((x) => x.looks.body === body)!;
      p.spot = SPOTS.find((s) => s.seat === seat)!;
      p.sat = 1;
      p.speed = 0;
      c.update([p], plan, ahead(p), LOOK, 0, 0.016);
      expect(seatOf(c.personOf(p.n)!, frameAt(plan, p))).toBeGreaterThan(seat - 0.02);
      expect(seatOf(c.personOf(p.n)!, frameAt(plan, p))).toBeLessThan(seat + 0.02);
    }
  });

  it('puts a sitting person\'s hips where the spot is, not their feet', () => {
    // A sitting motion that puts the hips 0.3 m behind the feet (the body faces +z in its own scene).
    const P = parts(), sit = new THREE.AnimationClip('Sitting_Idle_Loop', 1, [new THREE.VectorKeyframeTrack('Body.position', [0, 1], [0, 0.5, -0.3, 0, 0.5, -0.3])]);
    const k = new Kit({ ...P, clips: [...P.clips.filter((c) => !c.name.endsWith('Sitting_Idle_Loop')), sit, new THREE.AnimationClip(`w:${sit.name}`, sit.duration, sit.tracks)] });
    while (k.warm());
    const [p] = crowd(), c = new CrowdPeople(k, new THREE.Texture());
    p.spot = SPOTS.find((s) => s.seat === 0.79)!;
    p.sat = 1;
    p.speed = 0;
    c.update([p], plan, ahead(p), LOOK, 0, 0.016);
    const who = c.personOf(p.n)!;
    expect(who.back).toBeGreaterThan(0.2);
    who.root.updateMatrixWorld(true);
    const hips = who.root.getObjectByName('Body')!.getWorldPosition(new THREE.Vector3()), f = frameAt(plan, p);
    // Along the floor (its x, round the ring, and z, across it) at the spot's place; only lifted off it.
    expect((hips.x - f.x) * Math.cos(f.a) + (hips.y - f.y) * Math.sin(f.a)).toBeCloseTo(0, 2);
    expect(hips.z).toBeCloseTo(p.z, 2);
  });

  it('moves those past 20 m every third frame only, by the time since they last were', () => {
    const [p] = crowd(), c = new CrowdPeople(KIT, new THREE.Texture());
    c.update([p], plan, ahead(p), LOOK, 0, 0.016);
    const who = c.personOf(p.n)!, pose = vi.spyOn(who, 'pose');
    for (let i = 0; i < 9; i++) c.update([p], plan, ahead(p), LOOK, 0, 0.01);
    expect(pose).toHaveBeenCalledTimes(3);
    for (const call of pose.mock.calls.slice(1)) expect(call[2]).toBeCloseTo(0.03, 6);
    pose.mockClear();
    // Near: every frame.
    for (let i = 0; i < 9; i++) c.update([p], plan, ahead(p, 10), LOOK, 0, 0.01);
    expect(pose).toHaveBeenCalledTimes(9);
  });
});
