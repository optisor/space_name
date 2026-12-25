/** Which recorded motion a person shows, and the fading from one to the next. Logic only: no three objects. */
import { doingOf, type Person } from '../game/crowd';

/** The clips in people.glb (each body's: the women's are stored as `w:<name>`). */
export const MOVES = ['Idle', 'Idle_Neutral', 'Idle_Talking_Loop', 'Walk_Loop', 'Run', 'Sitting_Idle_Loop', 'Sitting_Talking_Loop', 'Interact', 'PickUp_Table', 'Death', 'Wave'] as const;
export type Move = (typeof MOVES)[number];
/** The walk: UAL's `Walk_Loop` (straight legs, a heel strike), for men and women; the pack's own walk keeps its knees bent. */
export const WALK: Move = 'Walk_Loop';

/** m/s above which they are walking. */
const WALKING = 0.15;
/** How much the chest bends over a counter. */
const LEAN = 0.25;
/** s from one motion to the next. */
const FADE = 0.3;

/** The standing motion and the sitting one for a person now, how much they sit (0..1), how fast the walk plays, and how much the chest bends. */
export interface MoveChoice { stand: Move; sit: Move; sat: number; rate: number; lean: number }

/** A person's idle by their seed: the pack's `Idle` for some, `Idle_Neutral` for the others. */
export function idleOf(seed: number): Move {
  let h = Math.imul((seed | 0) ^ 0x51ed27, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) % 2 ? 'Idle_Neutral' : 'Idle';
}

/** `walkSpeed` is the walk clip's own speed, m/s; `seed` picks the idle. */
export function chooseMove(p: Pick<Person, 'speed' | 'sat' | 'talks' | 'there' | 'spot'>, walkSpeed: number, seed = 0): MoveChoice {
  const walking = p.speed > WALKING, doing = walking ? 'walk' : doingOf(p);
  const stand: Move = walking ? WALK : doing === 'work' ? 'Interact' : doing !== 'lean' && p.talks ? 'Idle_Talking_Loop' : idleOf(seed);
  return {
    stand,
    sit: p.talks ? 'Sitting_Talking_Loop' : 'Sitting_Idle_Loop',
    sat: p.sat,
    rate: walking ? p.speed / walkSpeed : 1,
    lean: doing === 'lean' ? LEAN : 0,
  };
}

/** Fades: per move a weight that follows its target at 1 / 0.3 s, summing to 1. A move faded out stays, at 0. */
export class Fades {
  readonly weights = new Map<Move, number>();

  step(dt: number, target: Map<Move, number>): void {
    // Nothing to fade from the first time: they are already at what they do.
    const most = this.weights.size ? dt / FADE : Infinity;
    for (const m of target.keys()) if (!this.weights.has(m)) this.weights.set(m, 0);
    let sum = 0;
    for (const [m, w] of this.weights) {
      const d = (target.get(m) ?? 0) - w;
      // Arrive exactly, without a crumb left over from adding up small steps.
      const next = Math.abs(d) <= most + 1e-9 ? w + d : w + Math.sign(d) * most;
      this.weights.set(m, next);
      sum += next;
    }
    if (sum > 0) for (const [m, w] of this.weights) this.weights.set(m, w / sum);
  }
}
