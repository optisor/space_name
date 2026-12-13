import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { HelmetLamp } from '../../src/game/helmetLamp';

describe('helmet lamp', () => {
  it('stays one spotlight in the scene and only dims to nothing', () => {
    const s = new THREE.Scene();
    const l = new HelmetLamp((o) => void s.add(o));
    const lights = () => s.children.filter((c) => c instanceof THREE.Light).length;
    expect(lights()).toBe(1);
    const eye = { x: 1, y: 2, z: 3 }, dir = { x: 0, y: 0, z: -1 };
    l.place(eye, dir, true);
    expect(l.light.intensity).toBe(0); // basic helmet: no lamp
    l.setRange(30);
    l.place(eye, dir, true);
    expect(l.light.intensity).toBe(T.equip.lamp.intensity);
    expect(l.light.distance).toBe(30);
    expect(l.light.target.position.toArray()).toEqual([1, 2, 2]);
    l.place(eye, dir, false);
    expect(l.light.intensity).toBe(0);
    expect(lights()).toBe(1);
    expect(l.light.castShadow).toBe(false);
  });
});
