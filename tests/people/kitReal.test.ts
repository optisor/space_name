/** The kit on the real people.glb, loaded as the game loads it (GLTFLoader with meshopt), with no WebGL. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { NAMED } from '../../src/data/people';
import { boneShare } from '../../src/people/bones';
import { Kit } from '../../src/people/kit';
import { colours } from '../../src/people/parts';
import type { Person3D } from '../../src/people/person3d';
import { LOOKS } from './kitParts';

let kit: Kit;
beforeAll(async () => {
  const buf = readFileSync(fileURLToPath(new URL('../../public/people/people.glb', import.meta.url)));
  const L = new GLTFLoader();
  L.setMeshoptDecoder(MeshoptDecoder);
  const g = await L.parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
  kit = new Kit({ scene: g.scene, clips: g.animations });
}, 30_000);

const mesh = (p: Person3D): THREE.SkinnedMesh => {
  let m: THREE.SkinnedMesh | undefined;
  p.root.traverse((o) => o instanceof THREE.SkinnedMesh && (m = o));
  return m!;
};
/** The lowest and highest skinned vertex, and the eyes' middle, as the person stands now (world). */
function extent(p: Person3D): { low: number; high: number; eyes: THREE.Vector3 } {
  p.root.updateMatrixWorld(true);
  const m = mesh(p), v = new THREE.Vector3(), eye = m.geometry.attributes.part, eyes = new THREE.Vector3();
  m.skeleton.update();
  let low = Infinity, high = -Infinity, n = 0;
  for (let i = 0; i < m.geometry.attributes.position.count; i++) {
    m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld);
    low = Math.min(low, v.y);
    high = Math.max(high, v.y);
    if (eye.getX(i)) eyes.add(v), n++;
  }
  return { low, high, eyes: eyes.divideScalar(Math.max(n, 1)) };
}

describe('the kit on people.glb', () => {
  it('stands a man, a woman and the astronaut on the floor at their own heights, facing −z', () => {
    const people: [Person3D, number, number, boolean][] = [[kit.person(LOOKS, 1), 1.6, 1.95, true], [kit.person({ ...LOOKS, body: 'woman' }, 1), 1.5, 1.85, true], [kit.astronaut(1), 1.6, 2.05, false]];
    for (const [p, short, tall, eyes] of people) {
      p.hold('Idle', 0.5);
      const e = extent(p), head = p.root.getObjectByName('Head')!.getWorldPosition(new THREE.Vector3());
      expect(e.low).toBeGreaterThan(-0.01);
      expect(e.low).toBeLessThan(0.03);
      expect(e.high).toBeGreaterThan(short);
      expect(e.high).toBeLessThan(tall);
      // The eyes in front of the head's joint: the face to −z.
      if (eyes) expect(e.eyes.z).toBeLessThan(head.z - 0.03);
    }
  });

  it('builds every named person from their parts', () => {
    for (const [i, w] of NAMED.entries()) {
      const p = kit.person(w.looks, i), parts = kit.partsOf(w.looks, i);
      for (const k of ['head', 'top', 'legs', 'feet'] as const) if (w.looks.parts?.[k] && !(k === 'top' && w.looks.coat)) expect(parts[k].name).toBe(w.looks.parts[k]);
      expect(mesh(p).geometry.attributes.position.count).toBeGreaterThan(1000);
      p.dispose();
    }
  });

  it('stands the women in their own rest, their hips higher than the men\'s', () => {
    const m = kit.person(LOOKS, 1), w = kit.person({ ...LOOKS, body: 'woman' }, 1);
    const y = (p: Person3D) => (p.root.updateMatrixWorld(true), p.root.getObjectByName('Body')!.getWorldPosition(new THREE.Vector3()).y);
    expect(y(w) - y(m)).toBeGreaterThan(0.08);
  });

  it('keeps the measured seat under the hips and thighs through the sitting motion, within 2 cm', () => {
    for (const body of ['man', 'woman'] as const) {
      const p = kit.person({ ...LOOKS, body }, 2), m = mesh(p), v = new THREE.Vector3();
      const share = boneShare(m.geometry, m.skeleton.bones.map((b) => b.name), /^(Body|Hips|UpperLeg[LR])$/);
      for (const t of [0, 0.7, 1.6]) {
        p.hold('Sitting_Idle_Loop', t);
        m.skeleton.update();
        let low = Infinity;
        for (let i = 0; i < m.geometry.attributes.position.count; i++) if (share[i] >= 0.5) low = Math.min(low, m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).y);
        expect(Math.abs(low - p.seat)).toBeLessThan(0.02);
      }
    }
  });

  it('measures a seat at chair height, behind the feet, and the walks\' own speeds', () => {
    for (const body of ['man', 'woman'] as const) {
      const p = kit.person({ ...LOOKS, body }, 2);
      expect(p.seat).toBeGreaterThan(0.38);
      expect(p.seat).toBeLessThan(0.6);
      expect(p.back).toBeGreaterThan(0.02);
      expect(kit.walkSpeeds[body]).toBeGreaterThan(0.6);
      expect(kit.walkSpeeds[body]).toBeLessThan(2);
    }
  });

  it("keeps every top's gloves in their own colours: only the cloth takes the person's colour, a cuff at most on the fingers", () => {
    const tops = {
      man: ['Adventurer', 'Beach Character', 'Business Man', 'Casual Character', 'Farmer', 'Hoodie Character', 'Punk', 'Worker'],
      woman: ['Adventurer', 'Animated Woman', 'Animated Woman 2', 'Punk', 'Sci Fi Character', 'Soldier', 'Suit', 'Worker'],
    } as const;
    const cloth = 0xff00ff, c = new THREE.Color(cloth), col = new THREE.Color();
    for (const body of ['man', 'woman'] as const) for (const name of tops[body]) {
      const top = `${body[0]}:${name}:Body`, p = kit.person({ ...LOOKS, body, cloth, parts: { top } }, 1), m = mesh(p), C = m.geometry.attributes.color;
      const hands = boneShare(m.geometry, m.skeleton.bones.map((b) => b.name), /^(Thumb|Index|Middle|Ring|Pinky)/);
      let onHands = 0, all = 0;
      for (let i = 0; i < C.count; i++) if (col.fromBufferAttribute(C, i).equals(c)) (all++, hands[i] >= 0.5 && onHands++);
      // The Hoodie's sleeve reaches over the knuckles (18); the Farmer's gloves were 924.
      expect({ top, gloved: onHands >= 30 }).toEqual({ top, gloved: false });
      expect(all, top).toBeGreaterThan(50);
      p.dispose();
    }
  });

  it("colours the Farmer's shirt and keeps his gloves' brown and his straps' blue", () => {
    const looks = { ...LOOKS, cloth: 0xff00ff, parts: { top: 'm:Farmer:Body' } }, prims = kit.partsOf(looks, 1).top.prims, map = colours(looks, 'top', prims);
    const of = (material: string) => prims.filter((q) => q.material === material).map((q) => map.get(q.material));
    expect(of('Brown')).toEqual([0xff00ff]);
    expect(of('LightBlue')).toEqual([0x2d383f]);
    const gloves = prims.filter((q) => q.material !== 'Brown' && q.material.startsWith('Brown'));
    expect(gloves.map((q) => map.get(q.material))).toEqual([0x6a5a39]);
  });

  it('gives Oskar and every bald man a bald head, no hat: with a moustache for a beard; Tomas keeps his hard hat', () => {
    const named = (id: string) => NAMED.find((n) => n.id === id)!.looks, mats = (p: { prims: readonly { material: string }[] }) => p.prims.map((q) => q.material);
    const oskar = kit.partsOf(named('oskar'), 1).head;
    expect(oskar.name).not.toBe('m:Worker:Head');
    expect(mats(oskar)).toContain('Moustache');
    expect(mats(oskar)).not.toContain('Hair');
    expect(kit.partsOf(named('tomas'), 1).head.name).toBe('m:Worker:Head');
    for (let seed = 0; seed < 40; seed++) {
      const bearded = mats(kit.partsOf({ ...LOOKS, style: 'bald', beard: 2 }, seed).head), plain = mats(kit.partsOf({ ...LOOKS, style: 'bald' }, seed).head);
      for (const m of [bearded, plain]) for (const hat of ['Worker_Yellow', 'Beige', 'Hair']) expect(m).not.toContain(hat);
      expect(bearded).toContain('Moustache');
      expect(plain).not.toContain('Moustache');
    }
    const p = kit.person(named('oskar'), 1);
    expect(mesh(p).geometry.attributes.position.count).toBeGreaterThan(1000);
    p.dispose();
  });
});
