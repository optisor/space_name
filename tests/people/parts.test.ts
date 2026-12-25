import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { type Looks } from '../../src/data/people';
import { baldHeads, choose, colours, gloves, GLOVES, merge, partFrom, partSet, type Part, type PartPrim } from '../../src/people/parts';

/** A primitive of `triangles` triangles in the pack's colour, with its own vertices, bound to one joint. */
function prim(material: string, colour: number, triangles = 2, joint = 1): PartPrim {
  const n = triangles * 3, g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => i + joint), 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(Uint8Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : joint)), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(Uint8Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 255)), 4, true));
  g.setIndex([...Array(n).keys()]);
  return { material, colour, triangles, geometry: g };
}
const part = (name: string, ...prims: PartPrim[]): Part => partFrom(name, prims)!;

const head = (name: string, ...materials: string[]) => part(`${name}:Head`, ...['Skin', ...materials].map((m) => prim(m, 0x808080)));
const HEADS = [
  head('m:Worker', 'Worker_Yellow', 'Eyebrows', 'Eye', 'Moustache'),
  head('m:Farmer', 'Beige', 'Red', 'Eye'),
  head('m:Smooth', 'Eyebrows', 'Eye'),
  head('m:Casual', 'Hair', 'Eye'),
  head('m:Punk', 'Red_Dark', 'Red', 'Eye'),
  head('w:Worker', 'Worker_Yellow', 'DarkBrown', 'Brown'),
  head('w:Suit', 'Hair_Blond', 'Brown'),
  head('w:Red', 'Red', 'Brown'),
];
const rest = ['m', 'w'].flatMap((b) => ['A', 'B', 'C', 'D', 'E'].flatMap((c) => (['Body', 'Legs', 'Feet'] as const).map((k) => part(`${b}:${c}:${k}`, prim('Black', 0x111111)))));
const SET = partSet([...HEADS, ...rest, part('a:Astronaut:Head', prim('SciFi_Light', 0xffffff)), part('a:Astronaut:Body', prim('SciFi_Main', 0xffffff))]);

const L: Looks = { body: 'man', cloth: 0x8a4b32, trim: 0x2d333c, skin: 0xd9a27e, hair: 0xa04a24, style: 'short', tall: 1 };
const SEEDS = Array.from({ length: 60 }, (_, i) => i * 7 + 3);
const headsFor = (looks: Partial<Looks>) => [...new Set(SEEDS.map((s) => choose(SET, { ...L, ...looks }, s).head.name))].sort();

describe('partFrom and partSet', () => {
  it('reads body and kind from the mesh name, Body being the top', () => {
    expect(part('w:Animated Woman 2:Body', prim('Skin', 0))).toMatchObject({ body: 'woman', kind: 'top' });
    expect(part('a:Astronaut:Feet', prim('Skin', 0))).toMatchObject({ body: 'man', kind: 'feet' });
    expect(partFrom('CharacterArmature', [])).toBeNull();
  });

  it("leaves the astronaut out of the people's parts", () => {
    expect(Object.values(SET).flatMap((k) => Object.values(k).flat()).filter((p) => p.name.startsWith('a:'))).toEqual([]);
    expect(SET.man.head).toHaveLength(5);
    expect(SET.woman.top).toHaveLength(5);
  });
});

describe('choose', () => {
  it('meets the hair style where a head fits', () => {
    expect(headsFor({ style: 'bald' })).toEqual(['m:Smooth:Head']);
    expect(headsFor({ style: 'cap' })).toEqual(['m:Farmer:Head', 'm:Worker:Head']);
    for (const style of ['short', 'long', 'bun', 'curly'] as const) expect(headsFor({ style })).toEqual(['m:Casual:Head', 'm:Punk:Head']);
    expect(headsFor({ body: 'woman', style: 'long' })).toEqual(['w:Red:Head', 'w:Suit:Head']);
    expect(headsFor({ body: 'woman', style: 'cap' })).toEqual(['w:Worker:Head']);
  });

  it('counts a beard only among the heads of the style', () => {
    expect(headsFor({ style: 'long', beard: 1 })).toEqual(['m:Casual:Head', 'm:Punk:Head']);
    expect(headsFor({ style: 'cap', beard: 1 })).toEqual(['m:Worker:Head']);
  });

  it('never takes a hat for bald, bearded or not: a bald head, with a moustache for a beard and without one for none', () => {
    expect(headsFor({ style: 'bald', beard: 2 })).toEqual(['m:Smooth:Head']);
    const heads = [...HEADS, head('m:Business Man', 'Hair', 'Eyebrows', 'Eye')], set = partSet([...heads, ...baldHeads(heads), ...rest]), of = (looks: Partial<Looks>) => [...new Set(SEEDS.map((s) => choose(set, { ...L, ...looks }, s).head.name))].sort();
    expect(of({ style: 'bald', beard: 2 })).toEqual(['m:Bald Beard:Head']);
    expect(of({ style: 'bald', beard: 1 })).toEqual(['m:Bald Beard:Head']);
    expect(of({ style: 'bald' })).toEqual(['m:Bald:Head', 'm:Smooth:Head']);
    expect(of({ style: 'cap', beard: 1 })).toEqual(['m:Worker:Head']);
  });

  it('takes any head of the body when none fits', () => {
    expect(headsFor({ body: 'woman', style: 'bald' })).toEqual(['w:Red:Head', 'w:Suit:Head', 'w:Worker:Head']);
  });

  it('takes the parts chosen by name, and the seed where a name is not there', () => {
    const got = choose(SET, { ...L, style: 'bald', parts: { head: 'm:Casual:Head', top: 'm:C:Body', legs: 'm:Gone:Legs' } }, 5);
    expect(got.head.name).toBe('m:Casual:Head');
    expect(got.top.name).toBe('m:C:Body');
    expect(got.legs.name).toBe(choose(SET, L, 5).legs.name);
  });

  it('is the same for the same seed, and picks top, legs and feet each on its own', () => {
    const names = (s: number) => Object.values(choose(SET, L, s)).map((p) => p.name).join();
    expect(names(9)).toBe(names(9));
    expect(new Set(SEEDS.map(names)).size).toBeGreaterThan(45);
    for (const kind of ['top', 'legs', 'feet'] as const) expect(new Set(SEEDS.map((s) => choose(SET, L, s)[kind].name)).size).toBe(5);
    expect(SEEDS.some((s) => choose(SET, L, s).top.name[2] !== choose(SET, L, s).legs.name[2])).toBe(true);
    expect(SEEDS.some((s) => choose(SET, L, s).legs.name[2] !== choose(SET, L, s).feet.name[2])).toBe(true);
  });
});

describe('colours', () => {
  const m = (material: string, triangles: number, colour = 0x123456) => ({ material, colour, triangles });
  const dim = (hex: number, k: number) => new THREE.Color(hex).multiplyScalar(k).getHex();
  const of = (kind: 'head' | 'top' | 'legs' | 'feet', stats: ReturnType<typeof m>[], looks = L) => Object.fromEntries(colours(looks, kind, stats));

  it('colours skin and hair by name, and leaves the eyes', () => {
    const names = ['Skin', 'Skin_Darker', 'Hair', 'Hair_Blond', 'Moustache', 'Eyebrows', 'Eye', 'Earrings'];
    expect(of('head', names.map((n) => m(n, 9)))).toEqual({
      Skin: L.skin, Skin_Darker: dim(L.skin, 0.88), Hair: L.hair, Hair_Blond: L.hair, Moustache: L.hair,
      Eyebrows: dim(L.hair, 0.8), Eye: 0x123456, Earrings: 0x123456,
    });
  });

  it("colours the women's hair under other names, and keeps their eyes and a man's red", () => {
    const stats = [m('DarkBrown', 9), m('Red', 9), m('Brown', 2), m('Pink', 5)];
    expect(of('head', stats, { ...L, body: 'woman' })).toEqual({ DarkBrown: L.hair, Red: L.hair, Brown: 0x123456, Pink: 0x123456 });
    expect(of('head', stats).Red).toBe(0x123456);
  });

  it("gives the top's largest non-skin material the cloth, over all its primitives", () => {
    const got = of('top', [m('Skin', 900), m('White', 50), m('Suit', 30), m('Suit', 30), m('Tie', 4)]);
    expect(got).toEqual({ Skin: L.skin, White: 0x123456, Suit: L.cloth, Tie: 0x123456 });
  });

  it("gives the trousers' largest non-skin material the trim", () => {
    expect(of('legs', [m('Skin', 900), m('LightBlue', 80), m('Brown', 20)])).toEqual({ Skin: L.skin, LightBlue: L.trim, Brown: 0x123456 });
  });

  it('keeps the colour of shoes and heads', () => {
    expect(of('feet', [m('Black', 90)])).toEqual({ Black: 0x123456 });
    expect(of('head', [m('Worker_Yellow', 900)])).toEqual({ Worker_Yellow: 0x123456 });
  });
});

describe('merge', () => {
  const parts = [
    part('m:A:Head', prim('Skin', 0, 4, 3), prim('Eye', 0x010101, 1, 3)),
    part('m:A:Body', prim('Suit', 0, 2, 2), prim('Skin', 0, 3, 2)),
    part('w:A:Head', prim('Brown', 0x020202, 1, 4)),
  ];
  const maps = [new Map([['Skin', 0xff0000], ['Eye', 0x010101]]), new Map([['Suit', 0x00ff00], ['Skin', 0xff0000]]), new Map([['Brown', 0x020202]])];
  const { geometry: g, ranges } = merge(parts, maps);
  const all = parts.flatMap((p, i) => p.prims.map((q) => ({ ...q, hex: maps[i].get(q.material)! })));

  it('has every vertex, one group, the joints and the weights', () => {
    expect(g.getAttribute('position').count).toBe(33);
    expect(g.getIndex()!.count).toBe(33);
    expect(g.groups).toEqual([{ start: 0, count: 33, materialIndex: 0 }]);
    expect(g.getAttribute('normal')).toBeUndefined();
    expect(g.getAttribute('skinIndex').getX(0)).toBe(3);
    expect(g.getAttribute('skinIndex').getX(15)).toBe(2);
    expect(g.getAttribute('skinWeight').getX(32)).toBe(1);
    expect(g.getAttribute('position').getX(15)).toBe(2);
  });

  it('colours each vertex as the map says, and lists the ranges of each material', () => {
    const c = g.getAttribute('color');
    let v = 0;
    for (const q of all) for (let i = 0; i < q.triangles * 3; i++, v++) {
      const want = new THREE.Color(q.hex);
      expect([c.getX(v), c.getY(v), c.getZ(v)].map((x) => x.toFixed(5))).toEqual([want.r, want.g, want.b].map((x) => x.toFixed(5)));
    }
    expect(ranges.Skin).toEqual([{ start: 0, count: 12 }, { start: 21, count: 9 }]);
    expect(ranges.Eye).toEqual([{ start: 12, count: 3 }]);
  });

  it("marks the eyes' vertices, a woman's too", () => {
    expect([...g.getAttribute('part').array]).toEqual(Array.from({ length: 33 }, (_, i) => ((i >= 12 && i < 15) || i >= 30 ? 1 : 0)));
  });

  it("does not mark a woman's brows of the same brown as her eyes", () => {
    // As Animated Woman 2: two small eyes and two longer brows, all `Brown`, every triangle with its own vertices.
    const quad = (x: number, y: number, w: number, h: number): number[] => [x, y, 0, x + w, y, 0, x, y + h, 0, x + w, y, 0, x + w, y + h, 0, x, y + h, 0];
    const at = [...quad(-0.06, 0, 0.02, 0.02), ...quad(-0.07, 0.03, 0.05, 0.01), ...quad(0.04, 0, 0.02, 0.02), ...quad(0.02, 0.03, 0.05, 0.01)];
    const brown = prim('Brown', 0x020202, 8);
    brown.geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    const g = merge([part('w:B:Head', brown)], [new Map()]).geometry;
    expect([...g.getAttribute('part').array]).toEqual(Array.from({ length: 24 }, (_, i) => (Math.floor(i / 6) % 2 ? 0 : 1)));
  });

  it('takes only the vertices a primitive uses of a buffer it shares', () => {
    const shared = prim('Skin', 0, 2);
    shared.geometry.setIndex([3, 4, 5]);
    const out = merge([part('m:B:Feet', shared)], [new Map([['Skin', 0]])]).geometry;
    expect(out.getAttribute('position').count).toBe(3);
    expect(out.getAttribute('position').getX(0)).toBe(10);
    expect([...out.getIndex()!.array]).toEqual([0, 1, 2]);
  });
});

describe('gloves', () => {
  /** One primitive of a material: `on[j]` triangles on joint j, in that order. */
  const spread = (material: string, on: number[]): PartPrim => {
    const joints = on.flatMap((n, j) => Array(n * 3).fill(j)), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: joints.length * 3 }, (_, i) => i), 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(Uint8Array.from(joints.flatMap((j) => [j, 0, 0, 0])), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from(joints.flatMap(() => [1, 0, 0, 0])), 4));
    g.setIndex([...joints.keys()]);
    return { material, colour: 0x6a5a39, triangles: joints.length / 3, geometry: g };
  };
  const BONES = ['Chest', 'WristL', 'Index1L', 'Pinky2R'];

  it("splits a top's material that covers the fingers into the cloth and the gloves, the gloves in the pack's colour", () => {
    const top = gloves(part('m:Farmer:Body', spread('Brown', [40, 10, 60, 60]), spread('LightBlue', [30, 0, 0, 0]), prim('Skin', 0, 30, 1)), BONES);
    expect(top.prims.map((q) => [q.material, q.triangles])).toEqual([['Brown', 40], ['Brown' + GLOVES, 130], ['LightBlue', 30], ['Skin', 30]]);
    const map = colours(L, 'top', top.prims);
    expect(map.get('Brown')).toBe(L.cloth);
    expect(map.get('Brown' + GLOVES)).toBe(0x6a5a39);
    expect(map.get('LightBlue')).toBe(0x6a5a39);
  });

  it('leaves a cuff over the wrist and knuckles with its sleeve, and every part but a top as it is', () => {
    const top = part('m:Hoodie:Body', spread('Purple', [200, 40, 16, 0]));
    expect(gloves(top, BONES)).toEqual(top);
    const legs = part('m:Farmer:Legs', spread('Brown', [10, 0, 200, 0]));
    expect(gloves(legs, BONES)).toBe(legs);
    const suit = part('a:Astronaut:Body', spread('SciFi_Main', [40, 10, 200, 0]));
    expect(gloves(suit, BONES)).toBe(suit);
  });
});

describe('baldHeads', () => {
  const business = part('m:Business Man:Head', prim('Skin', 1, 40), prim('Hair', 2, 90), prim('Eyebrows', 3, 2), prim('Eye', 4, 2));
  const worker = part('m:Worker:Head', prim('Worker_Yellow', 5, 30), prim('Skin', 1, 30), prim('Eyebrows', 3, 16), prim('Eye', 4, 2), prim('Moustache', 6, 12));

  it("makes a man's bald head of the Business Man's whole skull without his hair, and one with the Worker's moustache, not his cropped hair", () => {
    const [bald, beard] = baldHeads([business, worker]);
    expect(bald).toMatchObject({ name: 'm:Bald:Head', body: 'man', kind: 'head' });
    expect(bald.prims).toEqual([business.prims[0], business.prims[2], business.prims[3]]);
    expect(beard.name).toBe('m:Bald Beard:Head');
    expect(beard.prims).toEqual([business.prims[0], business.prims[2], business.prims[3], worker.prims[4]]);
  });

  it('makes none without the heads it is made of', () => {
    expect(baldHeads([worker])).toEqual([]);
    expect(baldHeads([business]).map((p) => p.name)).toEqual(['m:Bald:Head']);
  });
});
