import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DRILLS, type Drill } from '../../src/data/drills';
import { HER_WARNS, type HerSeen, type LineId } from '../../src/data/lessons';
import { herFrame, NO_STEPS } from '../../src/data/prices';
import { HULL_IDS } from '../../src/data/ships';
import { Instructor, newHerSeen, placeHer, seeHer } from '../../src/game/instructor';
import { Autopilot } from '../../src/space/guide';
import { velAt } from '../../src/space/system';
import { NO_HANDS, Voyage, type Hands } from '../../src/space/voyage';

/** Which way the side jets must push against the slide. */
const slideHand = (y: Voyage, seen: HerSeen): number => (seen.slide < 0.001 ? 0 : y.v.clone().sub(velAt(y.target, y.time, new THREE.Vector3())).dot(new THREE.Vector3(1, 0, 0).applyQuaternion(y.q)) > 0 ? -1 : 1);

function fly(l: Drill, flies: boolean, most: number) {
  if (l.ship !== 'her') throw new Error('not a mothership');
  const leg = l.legs[0], y = new Voyage([], () => leg.from.cargo ?? 0, 0, herFrame(NO_STEPS(), l.craft)), seen = newHerSeen(), i = new Instructor(leg, HER_WARNS), said: LineId[] = [], save = new Autopilot('save');
  placeHer(y, leg.from);
  let s = 0, failed: LineId | null = null, wait = false;
  const hands = (): Hands => {
    const { goal, say } = i.now!;
    if (say === 'kOx') return { ...NO_HANDS, back: true };
    if (say === 'kOxIn') return NO_HANDS;
    if (goal.startsWith('Slide')) return { ...NO_HANDS, side: slideHand(y, seen) };
    if (goal.includes('with F')) {
      if (!y.flipping && seen.cross > 90) y.flip();
      return NO_HANDS;
    }
    const k = { ...save.look(y) };
    if (y.heat > 0.8) wait = true;
    if (y.heat < 0.3) wait = false;
    if (goal.startsWith('Put')) return { ...k, engine: false };
    if (goal.startsWith('Hold W') || goal.startsWith('Reach 400')) k.engine = seen.aim < 6;
    if (wait || Math.abs(y.tail) > 0.1) k.engine = false;
    return k;
  };
  for (; s < most && !i.passed && !i.failed && !failed; s += 0.1) {
    const e = y.step(0.1, flies ? hands() : NO_HANDS);
    if (e?.kind === 'hit') failed = 'fell';
    if (e?.kind === 'arrived') seen.at = e.at.id;
    i.see(0.1, seeHer(y, seen));
    said.push(...i.take().map((o) => o.line));
  }
  return { passed: i.passed, failed: failed ?? i.failed, part: i.part, s: Math.round(s), said };
}

describe('the motherships\' drills', () => {
  for (const id of HULL_IDS.filter((c) => c !== 'standard')) for (const l of DRILLS[id] as readonly Drill[]) {
    it(`${id} ${l.n}, ${l.name}: a careful pupil passes and hears each part; who does nothing does not`, () => {
      const r = fly(l, true, 1500);
      expect({ passed: r.passed, failed: r.failed }, JSON.stringify(r)).toEqual({ passed: true, failed: null });
      expect(r.said).toEqual(expect.arrayContaining(l.legs[0].parts.map((p) => p.say)));
      expect(fly(l, false, 120).passed).toBe(false);
    }, 60_000);
  }
});
