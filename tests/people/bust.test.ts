import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { NAMED } from '../../src/data/people';
import { faceSeed, personBust } from '../../src/people/bust';
import { Kit } from '../../src/people/kit';
import { LOOKS, parts } from './kitParts';

/** The synthetic kit, its man with two eyes on the Head bone (in front of the head box, at 1.66 m). */
function withEyes(): Kit {
  const P = parts(), body = P.man.getObjectByProperty('type', 'SkinnedMesh') as THREE.SkinnedMesh, bones = body.skeleton.bones;
  const head = bones.findIndex((b) => b.name === 'Head'), geo = new THREE.BufferGeometry();
  const one = (x: number) => new THREE.SphereGeometry(0.012, 8, 6).translate(x, 1.66, 0.105);
  const l = one(-0.032), r = one(0.032), pos = [...l.attributes.position.array, ...r.attributes.position.array], n = pos.length / 3;
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(n * 4).map((_, i) => (i % 4 ? 0 : head)), 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 ? 0 : 1)), 4));
  const eyes = new THREE.SkinnedMesh(geo, new THREE.MeshStandardMaterial());
  eyes.name = 'Eyes';
  body.parent!.add(eyes);
  P.man.updateMatrixWorld(true);
  eyes.bind(new THREE.Skeleton(bones));
  return new Kit(P);
}
const height = (g: THREE.BufferGeometry, left: boolean): number => {
  const p = g.attributes.position;
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < p.count; i++) if (p.getX(i) < 0 === left) [lo, hi] = [Math.min(lo, p.getY(i)), Math.max(hi, p.getY(i))];
  return hi - lo;
};

describe('a real face for talking', () => {
  it('holds the person\'s skinned body and a camera with their head in the middle third', () => {
    for (const kit of [new Kit(parts()), withEyes()]) for (const side of [1, -1] as const) {
      const b = personBust(kit, LOOKS, 5, side);
      let skinned = 0;
      b.group.traverse((o) => o instanceof THREE.SkinnedMesh && skinned++);
      expect(skinned).toBeGreaterThanOrEqual(2);
      const head = b.group.getObjectByName('Head')!;
      b.group.updateMatrixWorld(true);
      const at = head.getWorldPosition(new THREE.Vector3()).project(b.camera);
      expect(Math.abs(at.x)).toBeLessThan(1 / 3);
      expect(Math.abs(at.y)).toBeLessThan(1 / 3);
      expect(at.z).toBeLessThan(1);
      // In front of them, a little from the side.
      expect(b.camera.position.z).toBeLessThan(head.getWorldPosition(new THREE.Vector3()).z);
      expect(Math.sign(b.camera.position.x)).toBe(side);
      b.dispose();
    }
  });

  it('shuts the eyes to a tenth of their height under lids of skin for the blink, and opens them again', () => {
    const b = personBust(withEyes(), LOOKS, 5), eyes = b.group.getObjectByName('Eyes') as THREE.SkinnedMesh, open = eyes.geometry;
    const lids: THREE.Mesh[] = [];
    b.group.traverse((o) => o.name === 'lid' && lids.push(o as THREE.Mesh));
    expect(lids).toHaveLength(2);
    for (const l of lids) expect(l.parent!.name).toBe('Head');
    expect((lids[0].material as THREE.MeshStandardMaterial).color.getHex()).toBe(new THREE.Color(LOOKS.skin).multiplyScalar(0.8).getHex());
    b.show('blink');
    expect(lids.every((l) => l.visible)).toBe(true);
    for (const left of [true, false]) expect(height(eyes.geometry, left)).toBeCloseTo(height(open, left) * 0.1, 6);
    b.show('rest');
    expect(lids.some((l) => l.visible)).toBe(false);
    expect(eyes.geometry).toBe(open);
    b.show('blink');
    b.dispose();
    expect(eyes.geometry).toBe(open);
    expect(lids.every((l) => !l.parent)).toBe(true);
  });

  it('lifts the face, not the body, and every mood by as much', () => {
    const kit = withEyes(), plain = kit.person(LOOKS, 5);
    plain.hold('Idle_Loop', 0.6);
    const b = personBust(kit, LOOKS, 5), nose = (o: THREE.Object3D) => o.getObjectByName('nose')!.getWorldPosition(new THREE.Vector3());
    const lifted = nose(b.group), still = nose(plain.root);
    // The synthetic head looks straight ahead: lifted to look a little down, as the drawn faces do, at most.
    expect(lifted.y).toBeLessThanOrEqual(still.y + 1e-9);
    b.show('blink');
    expect(nose(b.group).distanceTo(lifted)).toBeLessThan(1e-9);
    // Bowed, it is lifted back.
    plain.nod(-0.3);
    expect(nose(plain.root).y).toBeLessThan(still.y - 0.01);
    plain.dispose();
    b.dispose();
  });

  it('builds the named from their place in the crowd, anybody else from their id', () => {
    NAMED.forEach((w, i) => expect(faceSeed(w.id)).toBe(i));
    expect(faceSeed('hand-7')).toBe(faceSeed('hand-7'));
    expect(faceSeed('hand-7')).not.toBe(faceSeed('hand-8'));
    expect(faceSeed('hand-7')).toBeGreaterThanOrEqual(NAMED.length);
  });
});
