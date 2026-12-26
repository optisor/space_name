import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { it } from 'vitest';
import { Kit } from '../../src/people/kit';
it('parts', async () => {
  const buf = readFileSync('public/people/people.glb');
  const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder);
  const g = await L.parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
  const kit = new Kit({ scene: g.scene, clips: g.animations });
  const woman = { body: 'woman' as const, cloth: 0x8a4b32, trim: 0x474e5a, skin: 0xe2bf9a, hair: 0x8a3a1c, style: 'long' as const, tall: 1 };
  const p = kit.partsOf(woman, 2);
  for (const k of ['head','top','legs','feet'] as const) console.log(k, p[k].name, p[k].prims.map(x => `${x.material}:${x.triangles}`).join(' '));
  // per legs part: lowest y of geometry in body space at rest
  const arm = g.scene.getObjectByName('CharacterArmature')!; g.scene.updateMatrixWorld(true);
  const A = arm.matrixWorld;
  g.scene.traverse((o) => { const n = o.userData.name; if (typeof n === 'string' && /:(Legs|Feet)$/.test(n)) { const box = new THREE.Box3(); o.traverse((m) => { if (m instanceof THREE.Mesh) { const P = m.geometry.attributes.position; for (let i=0;i<P.count;i++) box.expandByPoint(new THREE.Vector3().fromBufferAttribute(P,i).applyMatrix4(A)); } }); console.log(n, box.min.y.toFixed(3), box.max.y.toFixed(3)); } });
});
