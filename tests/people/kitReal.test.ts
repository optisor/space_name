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
});
