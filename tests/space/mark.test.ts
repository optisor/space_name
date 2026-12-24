// @vitest-environment jsdom
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { herFrame, NO_STEPS } from '../../src/data/prices';
import { Cockpit } from '../../src/space/cockpit';
import { cruiseOf, need, ON_COURSE } from '../../src/space/guide';
import { crossArm, Given, markArm, markReach, MATCHED_S, turnArrow } from '../../src/space/mark';
import type { Seen, SpaceView } from '../../src/space/spaceView';
import { bodyOf } from '../../src/space/system';
import { Voyage } from '../../src/space/voyage';

describe('the arms of the mark', () => {
  it('are 16 px for nothing and 60 px for 2 km/s or more, and grow all the way', () => {
    expect(markArm(0)).toBe(16);
    expect(markArm(2)).toBeCloseTo(60);
    expect(markArm(5)).toBeCloseTo(60);
    let last = markArm(0);
    for (let s = 0.01; s <= 2; s += 0.01) {
      expect(markArm(s)).toBeGreaterThan(last);
      last = markArm(s);
    }
  });
});

describe('the crosshair', () => {
  it('is its own size before a push, and as long as the mark once enough is given', () => {
    expect(crossArm(0, 0.5, 22)).toBe(22);
    expect(crossArm(0, 0, 22)).toBe(22);
    expect(crossArm(0.4, 0, 22)).toBeCloseTo(markArm(0.4));
  });

  it('is between them by the share given', () => {
    expect(crossArm(0.1, 0.3, 22)).toBeCloseTo(22 + (markArm(0.4) - 22) / 4);
  });
});

describe('the arms as they are drawn', () => {
  it('reach 22 px at least, so those outside the circle are seen, and are the mark\'s own above that', () => {
    expect(markReach(0)).toBe(22);
    expect(markReach(1)).toBe(markArm(1));
    for (const base of [16, 22]) expect(crossArm(0.001, 0, base)).toBeCloseTo(markReach(0.001));
  });
});

describe('the push given', () => {
  it('does not add up with her nose away from the mark', () => {
    const g = new Given();
    g.step(1, true, 0.01, false, false);
    expect(g.value).toBe(0);
    g.step(1, true, 0.01, false, true);
    expect(g.value).toBeCloseTo(0.01);
    // W still held: kept, however long she looks away.
    g.step(2, true, 0.01, false, false);
    expect(g.value).toBeCloseTo(0.01);
  });

  it('adds up while the engine burns, and is kept for a moment after', () => {
    const g = new Given();
    g.step(0.5, true, 0.01, false);
    g.step(0.5, true, 0.01, false);
    expect(g.value).toBeCloseTo(0.01);
    g.step(1, false, 0.01, false);
    expect(g.value).toBeCloseTo(0.01);
    g.step(0.1, true, 0.01, false);
    g.step(1, false, 0.01, false);
    expect(g.value).toBeCloseTo(0.011);
  });

  it('is gone 1.5 s after the engine stops', () => {
    const g = new Given();
    g.step(1, true, 0.01, false);
    g.step(1, false, 0.01, false);
    g.step(0.6, false, 0.01, false);
    expect(g.value).toBe(0);
  });

  it('is gone on course', () => {
    const g = new Given();
    g.step(1, true, 0.01, false);
    g.step(0.05, true, 0.01, true);
    expect(g.value).toBe(0);
  });
});

describe('the turn arrow', () => {
  const rad = THREE.MathUtils.degToRad;
  it('is full at a quarter turn and over, and nothing at 10 degrees', () => {
    expect(turnArrow(rad(90))).toBe(1);
    expect(turnArrow(rad(170))).toBe(1);
    expect(turnArrow(rad(10))).toBe(0);
    expect(turnArrow(0)).toBe(0);
    expect(turnArrow(rad(50))).toBeCloseTo(0.5);
  });
});

describe('the mark in the window', () => {
  const setup = () => {
    const y = new Voyage([], () => 0, 3000, herFrame(NO_STEPS()));
    y.setTarget(bodyOf(y.bodies, 'moon-1001')!);
    y.leave();
    const host = document.createElement('div'), c = new Cockpit(host), v = new THREE.Vector3();
    c.setBodies(y.bodies);
    // A window that looks where her nose points.
    const view = {
      width: 800, height: 600,
      see(x: number, yy: number, z: number, out: Seen) {
        v.set(x, yy, z).normalize().applyQuaternion(y.q.clone().invert());
        // As a real camera does, what is behind her comes out mirrored through the middle.
        const k = (v.z > 0 ? -500 : 500) / Math.max(0.05, Math.abs(v.z));
        out.x = 400 + v.x * k;
        // Ahead is over the screens: the camera's view is offset, as in the game.
        out.y = 300 - 600 * 0.13 - v.y * k;
        out.back = v.z > 0;
        return out;
      },
    } as unknown as SpaceView;
    const q = (sel: string) => host.querySelector<SVGElement>(sel)!;
    const shown = (sel: string) => q(sel).style.display !== 'none';
    const want = () => need(y, cruiseOf(y, 'fast'));
    /** Her nose `deg` off the push, turned about her up, or about her side. */
    const point = (deg: number, about: [number, number, number] = [0, 1, 0]) => {
      y.q.setFromUnitVectors(new THREE.Vector3(0, 0, -1), want().dir);
      y.q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...about), THREE.MathUtils.degToRad(deg)));
    };
    const update = (dt = 0.05) => c.update(dt, y, view, 0, false);
    const path = (sel: string) => q(`${sel} path`).getAttribute('d')!;
    return { y, c, view, q, shown, want, point, update, path };
  };
  const PLAIN = 'M-22 0h14M8 0h14M0 -16v9M0 7v9';

  it('shows the arrow and no mark with her nose away from the push', () => {
    const { shown, point, update, path } = setup();
    point(120);
    update();
    expect(shown('.sp-turn')).toBe(true);
    expect(shown('.sp-push')).toBe(false);
    expect(path('.sp-nose')).toBe(PLAIN);
  });

  it('points the arrow the way to turn, in front of her and behind', () => {
    const { q, point, update } = setup();
    const turn = () => Number(/rotate\((-?[\d.]+)\)/.exec(q('.sp-turn').getAttribute('transform')!)![1]);
    // Nose to the left of the push: turn right. And the other way.
    for (const deg of [40, 140]) {
      point(deg);
      update();
      expect(turn()).toBeCloseTo(0, 0);
      point(-deg);
      update();
      expect(Math.abs(turn())).toBeCloseTo(180, 0);
    }
  });

  it('points the arrow up or down, in front of her and behind, however little', () => {
    const { q, point, update } = setup();
    const turn = () => Number(/rotate\((-?[\d.]+)\)/.exec(q('.sp-turn').getAttribute('transform')!)![1]);
    // Nose under the push: up. And over it: down. At 175 it is behind, all but straight.
    for (const deg of [40, 140, 175]) {
      point(-deg, [1, 0, 0]);
      update();
      expect(turn()).toBeCloseTo(-90, 0);
      point(deg, [1, 0, 0]);
      update();
      expect(turn()).toBeCloseTo(90, 0);
    }
  });

  it('brings the crosshair to the mark just as the mark goes', () => {
    const { y, c, q, shown, point, update, path, want } = setup();
    point(0);
    const n = want();
    // All but on course, with a push given.
    y.v.addScaledVector(n.dir, n.size - ON_COURSE - 1e-6);
    (c as unknown as { given: Given }).given.value = 0.4;
    y.burning = true;
    update(0);
    expect(shown('.sp-push')).toBe(true);
    const arm = (sel: string) => Number(/H([\d.]+)M0/.exec(path(sel))![1]);
    expect(arm('.sp-nose')).toBeCloseTo(arm('.sp-push'), 1);
    expect(arm('.sp-nose')).toBeCloseTo(markArm(0.4), 0);
    expect(q('.sp-nose path').getAttribute('d')).toContain(`V${arm('.sp-push')}`);
  });

  it.each(['the tank is empty', 'the tug is coming'])('shows the plain crosshair alone when %s', (why) => {
    const { y, c, shown, point, update, path } = setup();
    if (why === 'the tank is empty') y.fuel = 0;
    else y.tug = 600;
    const drawn: string[] = [];
    const ctx: Record<string, unknown> = new Proxy({}, {
      get: (t: Record<string, unknown>, k: string) => (k in t ? t[k] : () => k === 'stroke' && drawn.push(ctx.strokeStyle as string)),
    });
    (c as unknown as { map: unknown }).map = ctx;
    for (const deg of [0, 120]) {
      point(deg);
      update();
      expect(shown('.sp-turn')).toBe(false);
      expect(shown('.sp-push')).toBe(false);
      expect(path('.sp-nose')).toBe(PLAIN);
    }
    expect(drawn).not.toContain('#7ff3ff');
  });

  it('shows no arrow within 10 degrees, and the crosshair grows while she burns', () => {
    const { y, shown, point, update, path, want } = setup();
    point(5);
    update();
    expect(shown('.sp-turn')).toBe(false);
    expect(shown('.sp-push')).toBe(true);
    expect(path('.sp-push')).toContain(`M12 0H${markReach(want().size - ON_COURSE).toFixed(1)}`);
    expect(path('.sp-nose')).toBe(PLAIN);
    y.burning = true;
    update(1);
    expect(path('.sp-nose')).not.toBe(PLAIN);
  });

  const spot = (el: Element) => /translate\((-?[\d.]+) (-?[\d.]+)\)/.exec(el.getAttribute('transform')!)!.slice(1).map(Number);

  it('floats the mark where the push points, not on the crosshair, also while the arrow shows', () => {
    const { q, shown, point, update, path, want, view } = setup();
    for (const deg of [5, 40]) {
      point(deg);
      update();
      const d = want().dir, s = view.see(d.x, d.y, d.z, { x: 0, y: 0, back: false });
      expect(shown('.sp-push')).toBe(true);
      expect(shown('.sp-turn')).toBe(deg > 10);
      expect(spot(q('.sp-push'))[0]).toBeCloseTo(s.x, 0);
      expect(spot(q('.sp-push'))[1]).toBeCloseTo(s.y, 0);
      // The crosshair stands in the middle; she is off to one side of the push.
      expect(Math.abs(spot(q('.sp-push'))[0] - spot(q('.sp-nose'))[0])).toBeGreaterThan(20);
      // A circle with arms outside it.
      expect(path('.sp-push')).toContain('A9 9');
    }
  });

  it('grows the crosshair only within 10 degrees', () => {
    const { y, point, update, path } = setup();
    y.burning = true;
    point(15);
    update(1);
    expect(path('.sp-nose')).toBe(PLAIN);
    point(5);
    update(1);
    expect(path('.sp-nose')).not.toBe(PLAIN);
  });

  it('turns the mark and the crosshair green on course for 2 s, then takes the mark away', () => {
    const { y, q, shown, want, point, update, path } = setup();
    const green = (sel: string) => q(sel).classList.contains('matched');
    point(5);
    y.burning = true;
    update(1);
    const at = spot(q('.sp-push')), arms = path('.sp-push');
    expect(green('.sp-push') || green('.sp-nose')).toBe(false);
    const n = want();
    y.v.addScaledVector(n.dir, n.size);
    update();
    y.burning = false;
    for (let t = 0; t < MATCHED_S - 0.2; t += 0.1) {
      update(0.1);
      expect(shown('.sp-push') && green('.sp-push') && green('.sp-nose')).toBe(true);
      expect(shown('.sp-turn')).toBe(false);
    }
    // Where and as it was, and the crosshair grown to it.
    expect(spot(q('.sp-push'))).toEqual(at);
    expect(path('.sp-push')).toBe(arms);
    expect(/H([\d.]+)M0/.exec(path('.sp-nose'))![1]).toBe(/H([\d.]+)M0/.exec(arms)![1]);
    update(0.3);
    expect(shown('.sp-push')).toBe(false);
    expect(green('.sp-nose')).toBe(false);
    expect(path('.sp-nose')).toBe(PLAIN);
  });

  it('starts from a plain crosshair when she turns onto the mark with W held', () => {
    const { y, point, update, path } = setup();
    y.burning = true;
    point(40);
    update(1);
    point(5);
    update(0);
    expect(path('.sp-nose')).toBe(PLAIN);
    update(1);
    expect(path('.sp-nose')).not.toBe(PLAIN);
  });

  it('does not flash again until the push has been back over twice the on-course size', () => {
    const { y, q, shown, want, point, update } = setup();
    const green = () => q('.sp-push').classList.contains('matched');
    point(5);
    const { dir, size } = want(), v = y.v.clone();
    /** Leaves her needing `left` km/s. */
    const need_ = (left: number) => {
      y.v.copy(v).addScaledVector(dir, size - left);
      update(0.1);
    };
    need_(size);
    need_(0);
    expect(green()).toBe(true);
    // Wavering over the edge: the one green runs out, and no other follows.
    need_(1.5 * ON_COURSE);
    expect(green()).toBe(true);
    for (let i = 0; i < MATCHED_S * 10; i++) need_(0);
    expect(shown('.sp-push')).toBe(false);
    need_(1.5 * ON_COURSE);
    expect(shown('.sp-push')).toBe(true);
    need_(0);
    expect(shown('.sp-push')).toBe(false);
    // Well off course again: armed.
    need_(3 * ON_COURSE);
    need_(0);
    expect(green()).toBe(true);
  });

  it.each(['another target', 'an empty tank'])('turns nothing green for %s', (why) => {
    const { y, q, shown, point, update } = setup();
    point(5);
    update();
    if (why === 'an empty tank') y.fuel = 0;
    else {
      y.setTarget(bodyOf(y.bodies, 'moon-1002') ?? y.bodies.find((b) => b !== y.target && b.R)!);
      const n = need(y, cruiseOf(y, 'fast'));
      y.v.addScaledVector(n.dir, n.size);
    }
    update();
    expect(shown('.sp-push')).toBe(false);
    expect(q('.sp-nose').classList.contains('matched')).toBe(false);
  });

  it('draws the push from her on the map, and nothing there on course', () => {
    const { y, c, want, update } = setup();
    const drawn: string[] = [];
    const ctx: Record<string, unknown> = new Proxy({}, {
      get: (t: Record<string, unknown>, k: string) => (k in t ? t[k] : () => k === 'stroke' && drawn.push(ctx.strokeStyle as string)),
    });
    (c as unknown as { map: unknown }).map = ctx;
    const arrows = () => {
      drawn.length = 0;
      update();
      return drawn.filter((s) => s === '#7ff3ff').length;
    };
    expect(arrows()).toBe(1);
    const n = want();
    y.v.addScaledVector(n.dir, n.size);
    expect(arrows()).toBe(0);
  });

  it('shows the plain crosshair alone on course', () => {
    const { y, shown, want, update, path } = setup();
    const n = want();
    y.v.addScaledVector(n.dir, n.size);
    update();
    expect(shown('.sp-turn')).toBe(false);
    expect(shown('.sp-push')).toBe(false);
    expect(path('.sp-nose')).toBe(PLAIN);
  });
});
