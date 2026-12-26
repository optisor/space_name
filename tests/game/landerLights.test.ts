import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ITEMS } from '../../src/data/items';
import { keyAction } from '../../src/data/keys';
import { SHIPS, type ShipId } from '../../src/data/ships';
import { LanderLights, LightSwitch } from '../../src/game/landerLights';

describe('a light that goes on by itself', () => {
  it('on in the dark, off by day, without flicker between', () => {
    const s = new LightSwitch();
    const at = (d: number) => (s.look(d), s.on);
    expect([at(1), at(0.06), at(0.04), at(0.06), at(0.09), at(0.06)]).toEqual([false, false, true, true, false, false]);
  });

  it('its key turns it off for the night, and the next night it goes on by itself again', () => {
    const s = new LightSwitch();
    s.look(0);
    expect(s.press()).toBe(false);
    for (let i = 0; i < 5; i++) s.look(0);
    expect(s.on).toBe(false);
    s.look(1);
    s.look(0);
    expect(s.on).toBe(true);
  });

  it('its key turns it on by day, and off again', () => {
    const s = new LightSwitch();
    s.look(1);
    expect(s.press()).toBe(true);
    s.look(1);
    expect(s.on).toBe(true);
    expect(s.press()).toBe(false);
  });

  it('L is its key, and every helmet has a lamp, a better one farther', () => {
    expect(keyAction('KeyL')).toBe('lights');
    const m = (['helmet1', 'helmet2', 'helmet3'] as const).map((id) => ITEMS[id].stats.lampRange!);
    expect(m[0]).toBeGreaterThan(0);
    expect(m[1]).toBeGreaterThan(m[0]);
    expect(m[2]).toBeGreaterThan(m[1]);
  });
});

describe('the lights of the lander', () => {
  it('stay two spotlights in the scene, on or off, seen or not', () => {
    const s = new THREE.Scene(), l = new LanderLights((o) => void s.add(o)), ship = new THREE.Object3D();
    const lights = () => { let n = 0; s.traverseVisible((o) => { if (o instanceof THREE.Light) n++; }); return n; };
    for (const id of Object.keys(SHIPS) as ShipId[]) for (const on of [true, false]) for (const seen of [true, false]) {
      l.setShip(id);
      l.place(ship, { on, seen, up: true });
      expect(lights()).toBe(2);
      expect(l.down.intensity > 0 && l.ahead.intensity > 0).toBe(on);
      expect(l.lamps.visible).toBe(seen);
    }
  });

  it('light down and ahead (-z) of the ship, and lean and turn with it', () => {
    const l = new LanderLights(() => {}), ship = new THREE.Object3D();
    l.setShip('basic');
    ship.position.set(10, 50, 20);
    l.place(ship, { on: true, seen: true, up: true });
    expect(l.down.target.position.y).toBeLessThan(l.down.position.y - 5);
    expect(l.ahead.target.position.z).toBeLessThan(l.ahead.position.z - 5);
    ship.rotation.y = Math.PI;
    l.place(ship, { on: true, seen: true, up: false });
    expect(l.ahead.target.position.z).toBeGreaterThan(l.ahead.position.z + 5);
  });
});
