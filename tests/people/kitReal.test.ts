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

const mesh = (p: Person3D): THREE.SkinnedMesh => p.root.getObjectByName('person') as THREE.SkinnedMesh;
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

  it("stands the feet where the pack's own file stands them in Idle, Interact and Wave, each at its shin's end, within 3 cm", () => {
    // The pack's Worker files, at t = 0 of these clips (all three the same): each foot in the armature's frame (z up), m.
    // These clips leave the feet out and rely on the file's own pose; at the bind pose they were 18 cm off.
    const PACK = { man: { FootL: [0.121, 0.115, 0.023], FootR: [-0.069, -0.246, 0.023] }, woman: { FootL: [0.097, 0.115, 0.023], FootR: [-0.045, -0.246, 0.023] } };
    for (const body of ['man', 'woman'] as const) for (const move of ['Idle', 'Interact', 'Wave'] as const) {
      const p = kit.person({ ...LOOKS, body }, 1);
      p.hold(move, 0);
      const arm = p.root.getObjectByName('CharacterArmature')!, inv = arm.matrixWorld.clone().invert(), k = new THREE.Vector3().setFromMatrixScale(arm.matrixWorld).x;
      const at = (n: string) => p.root.getObjectByName(n)!.getWorldPosition(new THREE.Vector3());
      for (const [foot, end] of [['FootL', 'LowerLegL_end'], ['FootR', 'LowerLegR_end']] as const) {
        const there = at(foot).applyMatrix4(inv).multiplyScalar(k);
        expect({ body, move, foot, off: there.distanceTo(new THREE.Vector3(...PACK[body][foot])) < 0.03 }).toEqual({ body, move, foot, off: true });
        expect({ body, move, foot, fromShin: at(foot).distanceTo(at(end)) < 0.03 }).toEqual({ body, move, foot, fromShin: true });
      }
      p.dispose();
    }
  });

  it('keeps each foot at its shin\'s end in the file\'s own clips, played without the person\'s foot pin, within 3 cm', () => {
    // A bare mixer on the person's skeleton, so only the file's keys place the feet: the hold tracks for the bones the
    // pack's idle leaves out, and keys fine enough for a walk (thinned to 1 cm they came 10 cm off).
    for (const body of ['man', 'woman'] as const) for (const move of ['Idle', 'Interact', 'Walk_Loop', 'Run'] as const) {
      const p = kit.person({ ...LOOKS, body }, 1), skeleton = p.root.children[0], clip = skeleton.animations.find((c) => c.name === move)!;
      const mixer = new THREE.AnimationMixer(skeleton), action = mixer.clipAction(clip).play(), at = (n: string) => p.root.getObjectByName(n)!.getWorldPosition(new THREE.Vector3());
      let worst = 0;
      for (let i = 0; i < 12; i++) {
        action.time = (i / 12) * clip.duration;
        mixer.update(0);
        p.root.updateMatrixWorld(true);
        for (const [foot, end] of [['FootL', 'LowerLegL_end'], ['FootR', 'LowerLegR_end']]) worst = Math.max(worst, at(foot).distanceTo(at(end)));
      }
      expect({ body, move, worst: +worst.toFixed(3), on: worst < 0.03 }).toMatchObject({ body, move, on: true });
      mixer.stopAllAction();
      p.dispose();
    }
  });

  it('keeps each foot at its shin\'s end all through the fade from Idle into the walk and back', () => {
    // Without the feet put back on the shins the fade parted them by 8 cm: a foot's place mixes in a straight line.
    const still = { stand: 'Idle', sit: 'Sitting_Idle_Loop', sat: 0, rate: 1, lean: 0 } as const, walk = { ...still, stand: 'Walk_Loop' } as const;
    for (const body of ['man', 'woman'] as const) {
      const p = kit.person({ ...LOOKS, body }, 1), at = (n: string) => p.root.getObjectByName(n)!.getWorldPosition(new THREE.Vector3());
      let worst = 0;
      const check = () => {
        p.root.updateMatrixWorld(true);
        for (const [foot, end] of [['FootL', 'LowerLegL_end'], ['FootR', 'LowerLegR_end']]) worst = Math.max(worst, at(foot).distanceTo(at(end)));
      };
      p.pose(still, 0, 0.016);
      for (let i = 0; i < 8; i++) (p.pose(walk, 0, 0.05), check());
      for (let i = 0; i < 8; i++) (p.pose(still, 0, 0.05), check());
      expect({ body, apart: worst < 0.03 }).toEqual({ body, apart: true });
      p.dispose();
    }
  });

  it('walks in the UAL Walk_Loop at the measured speed, the planted foot sliding less than 4 cm a step', () => {
    for (const body of ['man', 'woman'] as const) {
      const p = kit.person({ ...LOOKS, body }, 1), clip = p.root.children[0].animations.find((c) => c.name === 'Walk_Loop')!;
      expect(clip).toBeTruthy();
      const speed = kit.walkSpeeds[body], N = 120, dt = clip.duration / N;
      const feet = ['FootL', 'FootR'].map((n) => p.root.getObjectByName(n)!);
      // Each foot in the body's frame (facing −z) over one loop.
      const s = Array.from({ length: N + 1 }, (_, i) => {
        p.hold('Walk_Loop', Math.min(i * dt, clip.duration - 1e-4));
        return feet.map((f) => f.getWorldPosition(new THREE.Vector3()));
      });
      for (let f = 0; f < 2; f++) {
        // Planted: the lower foot, going back under the body. The body goes ahead (−z) at the speed, so in the world
        // the planted foot moves by its own step back less the body's step ahead. The clip's hips speed up and slow
        // down within a step (0.9 to 1.2 m/s), which a steady crowd speed cannot follow: about 3 cm.
        let drift = 0, worst = 0, steps = 0, on = false;
        for (let i = 0; i < N; i++) {
          const a = s[i][f], b = s[i + 1][f], planted = a.y <= s[i][1 - f].y && b.y <= s[i + 1][1 - f].y && b.z > a.z;
          if (planted) drift += b.z - a.z - speed * dt;
          if (planted && !on) steps++;
          if (!planted) drift = 0;
          on = planted;
          worst = Math.max(worst, Math.abs(drift));
        }
        expect(steps).toBeGreaterThan(0);
        expect(worst, `${body} foot ${f} slides`).toBeLessThan(0.04);
      }
      p.dispose();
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

  it('keeps the legs of everybody in an apron behind its skirt all through the walk', () => {
    const aproned = NAMED.filter((n) => n.looks.apron !== undefined).map((n) => ({ id: n.id, looks: n.looks, seed: 1 }));
    expect(aproned.map((n) => n.id)).toContain('bea');
    // And anybody's trousers, by seed.
    for (let seed = 0; seed < 8; seed++) for (const body of ['man', 'woman'] as const) aproned.push({ id: `${body} ${seed}`, looks: { ...LOOKS, body, apron: 0xf0ead8 }, seed });
    for (const w of aproned) {
      const p = kit.person(w.looks, w.seed), m = mesh(p), body = p.root.children[0], v = new THREE.Vector3();
      const skirt = (() => {
        const list: THREE.Mesh[] = [];
        p.root.traverse((o) => o instanceof THREE.Mesh && o.name === 'apron' && list.push(o));
        p.root.updateMatrixWorld(true);
        return list.sort((a, b) => new THREE.Box3().setFromObject(a).min.y - new THREE.Box3().setFromObject(b).min.y)[0];
      })();
      const legs = boneShare(m.geometry, m.skeleton.bones.map((b) => b.name), /^(UpperLeg|LowerLeg)[LR]$/);
      const ray = new THREE.Raycaster(), back = new THREE.Vector3(0, 0, -1), ahead = new THREE.Vector3(0, 0, 1), inv = new THREE.Matrix4();
      let poking = 0, covered = 0;
      for (let t = 0; t < 1; t += 1 / 12) {
        p.hold('Walk_Loop', t * body.animations.find((c) => c.name === 'Walk_Loop')!.duration);
        inv.copy(body.matrixWorld).invert();
        // The skirt as it hangs now, in the body's own frame (facing +z), as triangles to cast at.
        const G = skirt.geometry, n = G.attributes.position.count, at = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) skirt.getVertexPosition(i, v).applyMatrix4(skirt.matrixWorld).applyMatrix4(inv).toArray(at, i * 3);
        const shape = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(at, 3));
        if (G.index) shape.setIndex(G.index);
        const target = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
        // A leg's vertex with the whole skirt behind it (towards −z: its front face and its back) is through its front.
        for (let i = 0; i < m.geometry.attributes.position.count; i++) {
          if (legs[i] < 0.5) continue;
          ray.set(m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).applyMatrix4(inv).clone(), back);
          if (ray.intersectObject(target).length >= 2) poking++;
          // And the skirt is there: in front of the thighs.
          ray.set(ray.ray.origin, ahead);
          if (ray.intersectObject(target).length) covered++;
        }
      }
      expect({ id: w.id, poking }).toEqual({ id: w.id, poking: 0 });
      expect(covered / 12).toBeGreaterThan(100);
      p.dispose();
    }
  });
});
