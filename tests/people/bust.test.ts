import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { NAMED, SKINS } from '../../src/data/people';
import { stageLights } from '../../src/game/itemIcons';
import { faceSeed, personBust, type Bust } from '../../src/people/bust';
import { Kit } from '../../src/people/kit';
import { LOOKS, parts } from './kitParts';

/**
 * The synthetic kit, its standing motion bowing the head by `bow` at the neck (about +x: the face, to +z, goes down).
 */
function withEyes(bow = 0): Kit {
  const P = parts();
  if (bow) {
    // Standing and talking alike.
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), bow).toArray();
    for (const c of P.clips) if (c.name === 'Idle' || c.name === 'Idle_Talking_Loop') c.tracks.push(new THREE.QuaternionKeyframeTrack('Neck.quaternion', [0, 1], [...q, ...q]));
  }
  return new Kit(P);
}
const meshOf = (o: THREE.Object3D) => o.getObjectByName('person') as THREE.SkinnedMesh;
const luminance = (c: THREE.Color): number => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

/**
 * The mean brightness (0..1, as on screen) of the skin of the head the camera sees: each triangle lit by the stage's
 * lamps and the bust's, as three lights a Lambert surface (flat shaded, no shadows, no tone mapping).
 */
function faceBrightness(b: Bust, skin: number): number {
  const m = meshOf(b.group), g = m.geometry, index = g.index!, colour = g.attributes.color, eye = g.attributes.part;
  b.group.updateMatrixWorld(true);
  m.skeleton.update();
  const lamps = [...stageLights(), ...b.group.children.filter((o): o is THREE.Light => o instanceof THREE.Light)];
  const want = new THREE.Color(skin), head = b.group.getObjectByName('Head')!.getWorldPosition(new THREE.Vector3());
  const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], n = new THREE.Vector3(), to = new THREE.Vector3();
  let sum = 0, area = 0;
  for (let t = 0; t < index.count; t += 3) {
    const v = [0, 1, 2].map((k) => index.getX(t + k));
    if (eye.getX(v[0]) || Math.abs(colour.getX(v[0]) - want.r) > 1e-4) continue;
    v.forEach((i, k) => m.getVertexPosition(i, p[k]).applyMatrix4(m.matrixWorld));
    if (p[0].y < head.y) continue;
    n.subVectors(p[1], p[0]).cross(to.subVectors(p[2], p[0]));
    const size = n.length() / 2;
    n.normalize();
    const seen = size * n.dot(to.subVectors(b.camera.position, p[0]).normalize());
    if (seen <= 0) continue;
    const light = new THREE.Color(0, 0, 0);
    for (const l of lamps) {
      const c = l.color.clone().multiplyScalar(l.intensity);
      if (l instanceof THREE.HemisphereLight) c.lerpColors(l.groundColor.clone().multiplyScalar(l.intensity), c, 0.5 * n.y + 0.5);
      else if (l instanceof THREE.DirectionalLight) c.multiplyScalar(Math.max(0, n.dot(l.position.clone().normalize())));
      light.add(c);
    }
    const out = light.multiply(want).multiplyScalar(1 / Math.PI).convertLinearToSRGB();
    sum += luminance(out) * seen;
    area += seen;
  }
  expect(area).toBeGreaterThan(0);
  return sum / area;
}

describe('a real face for talking', () => {
  it('holds the person\'s skinned body and a camera with their head in the middle third', () => {
    for (const kit of [new Kit(parts()), withEyes()]) for (const side of [1, -1] as const) {
      const b = personBust(kit, LOOKS, 5, side);
      let skinned = 0;
      b.group.traverse((o) => o instanceof THREE.SkinnedMesh && skinned++);
      expect(skinned).toBe(1);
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

  it('blinks by giving the eyes, and only them, the skin\'s colour, and opens them again', () => {
    for (const body of ['man', 'woman'] as const) {
      const b = personBust(withEyes(), { ...LOOKS, body }, 5), g = meshOf(b.group).geometry;
      const eye = g.attributes.part, colour = g.attributes.color, open = Array.from(colour.array);
      const skin = new THREE.Color(LOOKS.skin).toArray().map((v) => Math.fround(v));
      const eyes = Array.from({ length: eye.count }, (_, i) => i).filter((i) => eye.getX(i));
      expect(eyes.length).toBeGreaterThan(0);
      const at = (i: number) => [colour.getX(i), colour.getY(i), colour.getZ(i)];
      for (const i of eyes) expect(at(i)).not.toEqual(skin);
      const version = (colour as THREE.BufferAttribute).version;
      b.show('blink');
      for (const i of eyes) expect(at(i)).toEqual(skin);
      for (let i = 0; i < eye.count; i++) if (!eye.getX(i)) expect(at(i)).toEqual(open.slice(i * 3, i * 3 + 3));
      expect((colour as THREE.BufferAttribute).version).toBeGreaterThan(version);
      b.show('rest');
      expect(Array.from(colour.array)).toEqual(open);
      b.show('blink');
      b.show('say');
      expect(Array.from(colour.array)).toEqual(open);
      b.dispose();
    }
  });

  it('looks at the eyes', () => {
    const b = personBust(withEyes(), LOOKS, 5), m = meshOf(b.group), eye = m.geometry.attributes.part;
    b.group.updateMatrixWorld(true);
    m.skeleton.update();
    const box = new THREE.Box3(), v = new THREE.Vector3();
    for (let i = 0; i < eye.count; i++) if (eye.getX(i)) box.expandByPoint(m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld));
    const at = box.getCenter(v).project(b.camera);
    expect(Math.abs(at.x)).toBeLessThan(0.05);
    // The camera looks a little below them.
    expect(at.y).toBeGreaterThan(0);
    expect(at.y).toBeLessThan(0.25);
    b.dispose();
  });

  it('lights the darkest skin so that its face still reads', () => {
    const darkest = [...SKINS].sort((a, b) => luminance(new THREE.Color(a)) - luminance(new THREE.Color(b)))[0];
    for (const side of [1, -1] as const) for (const body of ['man', 'woman'] as const) {
      const b = personBust(withEyes(), { ...LOOKS, body, skin: darkest }, 5, side);
      expect(faceBrightness(b, darkest)).toBeGreaterThanOrEqual(0.25);
      b.dispose();
    }
    // The second light: 0.6, from the front (−z) and their left (−x).
    const b = personBust(withEyes(), LOOKS, 5), lamps = b.group.children.filter((o): o is THREE.DirectionalLight => o instanceof THREE.DirectionalLight);
    expect(lamps).toHaveLength(1);
    expect(lamps[0].intensity).toBe(0.6);
    expect(lamps[0].position.x).toBeLessThan(0);
    expect(lamps[0].position.z).toBeLessThan(0);
    b.dispose();
  });

  it('lifts a bowed face to look a little down, and every mood by as much', () => {
    const kit = withEyes(0.3), plain = kit.person(LOOKS, 5), b = personBust(kit, LOOKS, 5);
    plain.hold('Idle', 0.6);
    /** Where the face looks, up from level: the synthetic nose bone sits 0.1 ahead and 0.05 above the Head bone. */
    const pitch = (o: THREE.Object3D) => {
      const d = o.getObjectByName('nose')!.getWorldPosition(new THREE.Vector3()).sub(o.getObjectByName('Head')!.getWorldPosition(new THREE.Vector3()));
      return Math.atan2(d.y, Math.hypot(d.x, d.z)) - Math.atan2(0.05, 0.1);
    };
    expect(pitch(plain.root)).toBeCloseTo(-0.3, 3);
    expect(pitch(b.group)).toBeCloseTo(-0.04, 3);
    // Not the body: the neck's parent stands as it did.
    const chest = (o: THREE.Object3D) => o.getObjectByName('Chest')!.getWorldQuaternion(new THREE.Quaternion());
    expect(chest(b.group).angleTo(chest(plain.root))).toBeLessThan(1e-6);
    for (const mood of ['say', 'blink', 'rest'] as const) {
      b.show(mood);
      expect(pitch(b.group)).toBeCloseTo(-0.04, 3);
    }
    plain.dispose();
    b.dispose();
  });

  it('lifts no more than 0.35', () => {
    const b = personBust(withEyes(0.6), LOOKS, 5), d = b.group.getObjectByName('nose')!.getWorldPosition(new THREE.Vector3()).sub(b.group.getObjectByName('Head')!.getWorldPosition(new THREE.Vector3()));
    expect(Math.atan2(d.y, Math.hypot(d.x, d.z)) - Math.atan2(0.05, 0.1)).toBeCloseTo(-0.6 + 0.35, 3);
    b.dispose();
  });

  it('builds the named from their place in the crowd, anybody else from their id', () => {
    NAMED.forEach((w, i) => expect(faceSeed(w.id)).toBe(i));
    expect(faceSeed('hand-7')).toBe(faceSeed('hand-7'));
    expect(faceSeed('hand-7')).not.toBe(faceSeed('hand-8'));
    expect(faceSeed('hand-7')).toBeGreaterThanOrEqual(NAMED.length);
  });
});
