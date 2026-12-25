import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { SUIT_LOOKS } from '../../src/game/itemModels';
import { Kit } from '../../src/people/kit';
import type { Person3D } from '../../src/people/person3d';
import { LOOKS, parts } from './kitParts';

const KIT = new Kit(parts());
const skinned = (p: Person3D): THREE.SkinnedMesh[] => {
  const out: THREE.SkinnedMesh[] = [];
  p.root.traverse((o) => o instanceof THREE.SkinnedMesh && out.push(o));
  return out;
};
const plainMeshes = (p: Person3D): THREE.Mesh[] => {
  const out: THREE.Mesh[] = [];
  p.root.traverse((o) => o instanceof THREE.Mesh && !(o instanceof THREE.SkinnedMesh) && out.push(o));
  return out;
};
/** The colours in a geometry, as sRGB hex. */
const coloursOf = (g: THREE.BufferGeometry): Set<number> => {
  const c = g.attributes.color, out = new Set<number>(), x = new THREE.Color();
  for (let i = 0; i < c.count; i++) out.add(x.setRGB(c.getX(i), c.getY(i), c.getZ(i)).getHex());
  return out;
};
const at = (p: Person3D, name: string): THREE.Vector3 => {
  p.root.updateMatrixWorld(true);
  return p.root.getObjectByName(name)!.getWorldPosition(new THREE.Vector3());
};

describe('the low-poly people kit', () => {
  it('makes a person one skinned mesh, drawn with the one material everybody shares', () => {
    const a = KIT.person(LOOKS, 1), b = KIT.person({ ...LOOKS, body: 'woman', cloth: 0x8a4b32 }, 2);
    for (const p of [a, b]) {
      expect(skinned(p)).toHaveLength(1);
      expect(plainMeshes(p)).toHaveLength(0);
      expect(skinned(p)[0].material).toBe(KIT.material);
    }
    expect(KIT.material).toBeInstanceOf(THREE.MeshLambertMaterial);
    expect(KIT.material.vertexColors).toBe(true);
    expect(KIT.material.flatShading).toBe(true);
    // Their own copy of the colours, one each.
    expect(skinned(a)[0].geometry).not.toBe(skinned(b)[0].geometry);
  });

  it('colours the skin, the top and the trousers as they look; the shoes keep the pack\'s', () => {
    const looks = { ...LOOKS, skin: 0x5e3e2a, cloth: 0x3f6f9a, trim: 0x7a2a2a }, p = KIT.person(looks, 3), got = coloursOf(skinned(p)[0].geometry);
    for (const hex of [looks.skin, looks.cloth, looks.trim, 0x202020]) expect(got.has(hex), hex.toString(16)).toBe(true);
    expect(got.has(0xba9c79)).toBe(false); // the pack's own skin
  });

  it('takes the parts named for them', () => {
    const named = { head: 'm:Casual Character:Head', top: 'm:Business Man:Body', legs: 'm:Worker:Legs', feet: 'm:Worker:Feet' };
    const p = KIT.partsOf({ ...LOOKS, parts: named }, 9);
    expect(Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v.name]))).toEqual(named);
  });

  it('never leaves a gap between short trousers and low shoes: a pair that reaches them, unless both are named', () => {
    let shorts = 0;
    for (let seed = 0; seed < 200; seed++) {
      const p = KIT.partsOf({ ...LOOKS, body: 'woman' }, seed);
      if (p.legs.name === 'w:Punk:Legs') {
        shorts++;
        expect(p.feet.name, `seed ${seed}`).toBe('w:Punk:Feet');
      }
    }
    expect(shorts).toBeGreaterThan(10);
    // Named, they are worn as named.
    expect(KIT.partsOf({ ...LOOKS, body: 'woman', parts: { legs: 'w:Punk:Legs', feet: 'w:Worker:Feet' } }, 1).feet.name).toBe('w:Worker:Feet');
  });

  it('wears a coat as the Business Man\'s or the Suit\'s top, in their cloth', () => {
    expect(KIT.partsOf({ ...LOOKS, coat: true }, 4).top.name).toBe('m:Business Man:Body');
    expect(KIT.partsOf({ ...LOOKS, body: 'woman', coat: true }, 4).top.name).toBe('w:Suit:Body');
    const p = KIT.person({ ...LOOKS, coat: true, cloth: 0x2f3e5c }, 4);
    expect(coloursOf(skinned(p)[0].geometry).has(0x2f3e5c)).toBe(true);
  });

  it('scales the whole person by how tall they are', () => {
    const a = KIT.person(LOOKS, 1), b = KIT.person({ ...LOOKS, tall: 1.1 }, 1);
    expect(at(b, 'Head').y / at(a, 'Head').y).toBeCloseTo(1.1, 5);
    expect(b.seat / a.seat).toBeCloseTo(1.1, 5);
  });

  it('stands a woman in the women\'s rest and plays her the women\'s motions', () => {
    const m = KIT.person(LOOKS, 1), w = KIT.person({ ...LOOKS, body: 'woman' }, 1);
    // At rest: the women's hips are 8 cm higher in the synthetic pack.
    expect(at(w, 'Body').y - at(m, 'Body').y).toBeCloseTo(0.08, 5);
    const names = (p: Person3D) => (p.mixer.getRoot() as THREE.Object3D).animations.map((c) => c.name).sort();
    expect(names(w)).toEqual(names(m));
    expect(names(w)).toContain('Walk_Loop');
    expect(names(w).some((n) => n.startsWith('w:'))).toBe(false);
    // Her walk is her own: the synthetic women's feet slide at 0.5 m/s, the men's at 0.6.
    expect(KIT.walkSpeeds.man).toBeCloseTo(0.6, 2);
    expect(KIT.walkSpeeds.woman).toBeCloseTo(0.5, 2);
    // Played, her hips stay at her height.
    w.hold('Idle', 0.5);
    expect(at(w, 'Body').y).toBeCloseTo(1.03 + w.root.children[0].position.y, 5);
  });

  it('measures the seat and how far back it is on the sitting motion, and lifts the soles to the floor', () => {
    const p = KIT.person(LOOKS, 1);
    // The synthetic seat: the thighs' joint at 0.53, level, 7 cm deep under it; the soles 5 mm below the floor
    // standing (their bone at 0.09, the shoe 9.5 cm under it), so everybody is lifted 5 mm, the seat too.
    expect(p.root.children[0].position.y).toBeCloseTo(0.005, 5);
    expect(p.seat).toBeCloseTo(0.53 - 0.07 + 0.005, 5);
    expect(p.back).toBeCloseTo(0.15, 5);
    expect(KIT.person({ ...LOOKS, body: 'woman' }, 1).root.children[0].position.y).toBeCloseTo(0.005, 5);
  });

  it('hangs an apron\'s bib on the chest and skins its skirt to the hips, just in front of the clothes, in its colour', () => {
    const p = KIT.person({ ...LOOKS, apron: 0x474e5a, parts: { top: 'm:Worker:Body' } }, 1), bib = plainMeshes(p).filter((m) => m.name === 'apron');
    const skirt = skinned(p).filter((m) => m.name === 'apron');
    expect(bib.map((m) => m.parent!.name)).toEqual(['Chest']);
    expect(skirt).toHaveLength(1);
    // On the person's own skeleton.
    expect(skirt[0].skeleton).toBe(skinned(p)[0].skeleton);
    for (const m of [...bib, ...skirt]) {
      expect(m.material).toBe(KIT.material);
      expect([...coloursOf(m.geometry)]).toEqual([0x474e5a]);
    }
    // In front of the body (which faces −z in the game): its back face 1 cm off the shirt's front at 0.11 (the vest's
    // corners, wider than the bib, do not count); the skirt 2 cm off the clothes at rest, from the waist down 0.55.
    p.root.updateMatrixWorld(true);
    expect(new THREE.Box3().setFromObject(bib[0]).max.z).toBeCloseTo(-0.11 - 0.01, 3);
    const hang = new THREE.Box3(), v = new THREE.Vector3();
    for (let i = 0; i < skirt[0].geometry.attributes.position.count; i++) hang.expandByPoint(skirt[0].getVertexPosition(i, v).applyMatrix4(skirt[0].matrixWorld));
    expect(hang.max.z).toBeLessThan(-0.11 - 0.019);
    expect(hang.max.y - hang.min.y).toBeCloseTo(0.55, 3);
    expect(hang.max.x - hang.min.x).toBeCloseTo(0.36, 3);
    // Sitting, the skirt comes off; the bib stays.
    p.pose({ stand: 'Idle', sit: 'Sitting_Idle_Loop', sat: 1, rate: 1, lean: 0 }, 0, 0);
    expect(skirt[0].visible).toBe(false);
    expect(bib[0].visible).toBe(true);
    p.pose({ stand: 'Idle', sit: 'Sitting_Idle_Loop', sat: 0, rate: 1, lean: 0 }, 0, 0);
    expect(skirt[0].visible).toBe(true);
  });

  it("follows the thighs with the skirt's lower part, each side its own thigh, its top on the hips", () => {
    const p = KIT.person({ ...LOOKS, apron: 0x474e5a }, 1), skirt = skinned(p).find((m) => m.name === 'apron')!, g = skirt.geometry;
    const bones = skirt.skeleton.bones.map((b) => b.name), J = g.attributes.skinIndex, W = g.attributes.skinWeight, P = g.attributes.position;
    const share = (i: number, re: RegExp) => [0, 1, 2, 3].reduce((s, k) => s + (re.test(bones[J.getComponent(i, k)]) ? W.getComponent(i, k) : 0), 0);
    p.root.updateMatrixWorld(true);
    const at = Array.from({ length: P.count }, (_, i) => skirt.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(skirt.matrixWorld));
    const ys = at.map((v) => v.y), top = Math.max(...ys), low = Math.min(...ys);
    for (let i = 0; i < P.count; i++) {
      const total = [0, 1, 2, 3].reduce((s, k) => s + W.getComponent(i, k), 0);
      expect(total).toBeCloseTo(1, 5);
      if (at[i].y > top - 0.001) expect(share(i, /^Body$/)).toBeCloseTo(1, 5);
      if (at[i].y < low + 0.001) {
        expect(share(i, /^UpperLeg[LR]$/)).toBeCloseTo(1, 5);
        // The person's left (+x of the body, −x in the game, as it faces −z) on the left thigh, unless in the middle.
        if (at[i].x < -0.07) expect(share(i, /^UpperLegL$/)).toBeCloseTo(1, 5);
        if (at[i].x > 0.07) expect(share(i, /^UpperLegR$/)).toBeCloseTo(1, 5);
      }
    }
  });

  it('hangs glasses on the head, in front of the eyes, the same for everybody with that head', () => {
    const named = { parts: { head: 'm:Worker:Head' } };
    const a = KIT.person({ ...LOOKS, ...named, glasses: true }, 1), b = KIT.person({ ...LOOKS, ...named, glasses: true, cloth: 0x112233 }, 2);
    const ga = plainMeshes(a).find((m) => m.name === 'glasses')!, gb = plainMeshes(b).find((m) => m.name === 'glasses')!;
    expect(ga.parent!.name).toBe('Head');
    expect(ga.geometry).toBe(gb.geometry);
    a.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(ga), head = at(a, 'Head');
    // The synthetic eyes are 9 cm above the head bone and 10.5 cm in front (to −z in the game), 8 cm apart.
    expect((box.min.y + box.max.y) / 2 - head.y).toBeCloseTo(0.09, 2);
    expect(box.min.z - head.z).toBeLessThan(-0.105);
    expect(box.max.x - box.min.x).toBeGreaterThan(0.08);
  });

  it('makes the astronaut of the Astronaut\'s parts in the suit tier\'s colours', () => {
    const p = KIT.astronaut(1), S = SUIT_LOOKS[1], got = coloursOf(skinned(p)[0].geometry);
    expect(skinned(p)).toHaveLength(1);
    for (const hex of [S.suit, S.trim, new THREE.Color(S.suit).multiplyScalar(0.55).getHex(), 0x2a2e34, 0x383838]) expect(got.has(hex), hex.toString(16)).toBe(true);
    for (const hex of [0xa19893, 0x93542b, 0x3b4b49]) expect(got.has(hex), hex.toString(16)).toBe(false);
    expect(coloursOf(skinned(KIT.astronaut(2))[0].geometry).has(SUIT_LOOKS[2].suit)).toBe(true);
  });

  it('frees a person\'s own geometry (their colours, their apron) and skeleton, not the shared material or glasses', () => {
    const p = KIT.person({ ...LOOKS, apron: 0x474e5a, glasses: true }, 1), gone = new Set<unknown>();
    const mesh = skinned(p)[0], aprons = [...plainMeshes(p), ...skinned(p)].filter((m) => m.name === 'apron'), glasses = plainMeshes(p).find((m) => m.name === 'glasses')!;
    for (const g of [mesh.geometry, ...aprons.map((m) => m.geometry), glasses.geometry]) g.addEventListener('dispose', () => gone.add(g));
    KIT.material.addEventListener('dispose', () => gone.add(KIT.material));
    // A skeleton that has been drawn holds a bone texture, freed only by its dispose.
    mesh.skeleton.boneTexture = new THREE.DataTexture(new Float32Array(4), 1, 1);
    const bones = mesh.skeleton.boneTexture;
    bones.addEventListener('dispose', () => gone.add(bones));
    p.dispose();
    expect(gone.has(mesh.geometry)).toBe(true);
    for (const m of aprons) expect(gone.has(m.geometry)).toBe(true);
    expect(gone.has(bones)).toBe(true);
    expect(gone.has(glasses.geometry)).toBe(false);
    expect(gone.has(KIT.material)).toBe(false);
  });

  it('measures every pair of trousers and shoes in the idle moment, none while a person is made', () => {
    const k = new Kit(parts());
    while (k.warm());
    for (const body of ['man', 'woman'] as const) {
      const each = vi.spyOn((k as unknown as { bodies: Record<string, { each(): void }> }).bodies[body], 'each');
      for (let seed = 0; seed < 50; seed++) k.partsOf({ ...LOOKS, body }, seed);
      expect(each).not.toHaveBeenCalled();
    }
  });

  it('measures a body once, an idle moment at a time', () => {
    const k = new Kit(parts());
    expect(k.ready('man')).toBe(false);
    expect(k.warm()).toBe(true);
    expect(k.ready('man')).toBe(true);
    expect(k.ready('woman')).toBe(false);
    expect(k.warm()).toBe(true);
    expect(k.warm()).toBe(false);
    expect(k.ready('woman')).toBe(true);
  });
});
