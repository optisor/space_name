import { describe, expect, it, vi } from 'vitest';
import { PlanetScene } from '../../src/scene/planetScene';
import { GameSession } from '../../src/game/session';

const STOP = new Error('stop after drops');

/** A scene without a renderer: only what step() touches before the drops, with the timed steps spied on. */
function bare() {
  const s: any = Object.create(PlanetScene.prototype);
  s.planet = { heights: {} };
  s.camera = { position: {} };
  s.charges = [{ fuse: 3 }];
  for (const k of ['updateAim', 'stepHand', 'stepBeam', 'stepBorer', 'stepDrive', 'updateCrack']) s[k] = () => {};
  s.stepBlast = vi.fn();
  s.stepDrops = vi.fn();
  s.updateDropAim = () => { throw STOP; };
  s.stepCharges = vi.fn((dt: number) => { s.charges[0].fuse -= dt; });
  const run = (dt: number) => { try { s.step(dt); } catch (e) { if (e !== STOP) throw e; } };
  return { s, run };
}

describe('the scene hold (back and landing design, 1: no time passes behind the pause menu)', () => {
  it('does not burn a charge fuse, play the blast or move drops while held, and resumes after', () => {
    const { s, run } = bare();
    s.setHeld(true);
    run(0.5);
    expect(s.charges[0].fuse).toBe(3);
    expect(s.stepBlast).toHaveBeenLastCalledWith(0);
    expect(s.stepDrops).toHaveBeenLastCalledWith(0);
    s.setHeld(false);
    run(0.5);
    expect(s.charges[0].fuse).toBe(2.5);
    expect(s.stepBlast).toHaveBeenLastCalledWith(0.5);
    expect(s.stepDrops).toHaveBeenLastCalledWith(0.5);
  });
});

describe('the session hold', () => {
  it('forwards the hold to the scene, and a release too', () => {
    const g: any = Object.create(GameSession.prototype);
    g.menuHeld = false;
    g.scene = { setHeld: vi.fn(), stopTools: vi.fn() };
    g.putBackMove = () => {};
    g.breathing = { stop: () => {} };
    g.saveNow = () => {};
    g.input = { lock: () => {} };
    g.hold(true);
    expect(g.scene.setHeld).toHaveBeenLastCalledWith(true);
    g.hold(false);
    expect(g.scene.setHeld).toHaveBeenLastCalledWith(false);
  });
});
