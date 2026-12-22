import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { DecorField } from '../../src/decor/field';
import { KIND } from '../../src/decor/kinds';
import { BIG, type DecorWorld } from '../../src/decor/scatter';
import { KIND_AT, STRIDE, X, Z } from '../../src/decor/shape';
import { REGOLITH } from '../../src/geology/materials';
import { createDecorKit, type DecorMesh } from '../../src/render/decorView';
import { WORLD_LOOKS } from '../../src/render/presets';
import { createWorldUniforms } from '../../src/render/terrainMaterial';
import { PlanetScene } from '../../src/scene/planetScene';

// The scene's drawing of rolling pieces (procedural decor design, 4), run on a bare scene object: no renderer.

const world: DecorWorld = {
  seed: 11, typeId: 'storm', size: 4000, style: WORLD_LOOKS.storm.rocks, site: () => ({ material: REGOLITH, slope: 0, height: 0 }),
  height: () => 0, landforms: [], deposits: [], palette: [], pads: [],
};

function bare() {
  const decor = new DecorField(world), scene = new THREE.Scene(), kit = createDecorKit(world.seed, world.typeId, createWorldUniforms(WORLD_LOOKS.storm));
  decor.want(1010, 1010, 0);
  const s = Object.create(PlanetScene.prototype) as Record<string, unknown>;
  Object.assign(s, {
    decor, decorKit: kit, scene, chunks: [], near: [], moved: [], rolling: new Map(), anchor: [0, 0, 0], see: false,
    movedAt: new THREE.Vector3(), movedDirty: false, movedState: null, movedRevision: -1,
  });
  const call = (name: string, ...args: unknown[]) => (PlanetScene.prototype as unknown as Record<string, (...a: unknown[]) => unknown>)[name].apply(s, args);
  return { s, call, decor, scene, kit };
}

describe('drawing rolling decor (procedural decor design, 4)', () => {
  it('gives a rolling piece its own mesh that follows it, and frees it into the moved layer when it stops', () => {
    const { s, call, decor, scene, kit } = bare(), { data, ids } = decor.liveSquare(50, 50, BIG);
    let i = 0;
    while (data[i * STRIDE + KIND_AT] !== KIND.rock) i++;
    const id = ids[i], x = data[i * STRIDE + X], z = data[i * STRIDE + Z];
    decor.move(id, x + 0.3, z, [0, 0, 0, 1], true);
    expect(decor.isRolling(id)).toBe(true);
    call('rollDrawn', id, [0, 0, 0, 1]);
    const rolling = s.rolling as Map<number, THREE.Group>, g = rolling.get(id)!;
    expect(scene.children).toContain(g);
    expect(g.position.x).toBeCloseTo(x + 0.3, 4);
    decor.settle(id);
    expect(decor.isRolling(id)).toBe(false);
    call('rebuildMoved', decor, kit, new THREE.Vector3(x, 0, z));
    expect(rolling.has(id)).toBe(false);
    expect(scene.children).not.toContain(g);
    expect((s.moved as DecorMesh[]).some((d) => Array.from(d.ids).includes(id))).toBe(true);
  });

  it('keeps drawing a rock that stopped past the moved layer by its own mesh until the camera comes near, then hands it over', () => {
    const { s, call, decor, scene, kit } = bare(), { data, ids } = decor.liveSquare(50, 50, BIG);
    let i = 0;
    while (data[i * STRIDE + KIND_AT] !== KIND.rock) i++;
    const id = ids[i], x = data[i * STRIDE + X], z = data[i * STRIDE + Z];
    decor.move(id, x + 0.3, z, [0, 0, 0, 1], true);
    call('rollDrawn', id, [0, 0, 0, 1]);
    const rolling = s.rolling as Map<number, THREE.Group>, g = rolling.get(id)!;
    decor.settle(id);
    const far = T.decor.rings.mid + 50;
    call('rebuildMoved', decor, kit, new THREE.Vector3(x - far, 0, z));
    // Too far for the moved layer: still drawn, by its own mesh.
    expect(rolling.get(id)).toBe(g);
    expect(scene.children).toContain(g);
    expect((s.moved as DecorMesh[]).some((d) => Array.from(d.ids).includes(id))).toBe(false);
    call('rebuildMoved', decor, kit, new THREE.Vector3(x, 0, z));
    expect(rolling.has(id)).toBe(false);
    expect(scene.children).not.toContain(g);
    expect((s.moved as DecorMesh[]).some((d) => Array.from(d.ids).includes(id))).toBe(true);
  });

  it('keeps at most a roll cap of far rocks drawn by their own meshes', () => {
    const { s, call, decor, scene, kit } = bare(), { data, ids } = decor.liveSquare(50, 50, BIG);
    const rocks: number[] = [];
    for (let i = 0; i < ids.length && rocks.length < T.decor.roll.mesh + 3; i++) if (data[i * STRIDE + KIND_AT] === KIND.rock) rocks.push(i);
    expect(rocks.length).toBe(T.decor.roll.mesh + 3);
    for (const i of rocks) {
      decor.move(ids[i], data[i * STRIDE + X] + 0.3, data[i * STRIDE + Z], [0, 0, 0, 1], true);
      call('rollDrawn', ids[i], [0, 0, 0, 1]);
      decor.settle(ids[i]);
    }
    call('rebuildMoved', decor, kit, new THREE.Vector3(1010 - T.decor.rings.mid - 50, 0, 1010));
    const rolling = s.rolling as Map<number, THREE.Group>;
    expect(rolling.size).toBe(T.decor.roll.mesh);
    expect(scene.children.filter((c) => c instanceof THREE.Group).length).toBe(T.decor.roll.mesh);
  });
});
