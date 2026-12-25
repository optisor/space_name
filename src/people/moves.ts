/** Which recorded motion a person shows, and the fading from one to the next. Logic only: no three objects. */
import { doingOf, type Person } from '../game/crowd';

/** The clips in moves.glb. */
export const MOVES = ['Idle_Loop', 'Idle_Talking_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sitting_Idle_Loop', 'Sitting_Talking_Loop', 'Interact', 'PickUp_Table', 'Death01'] as const;
export type Move = (typeof MOVES)[number];

/** m/s above which they are walking. */
const WALKING = 0.15;
/** How much the chest bends over a counter. */
const LEAN = 0.25;
/** s from one motion to the next. */
const FADE = 0.3;

/** The standing motion and the sitting one for a person now, how much they sit (0..1), how fast the walk plays, and how much the chest bends. */
export interface MoveChoice { stand: Move; sit: Move; sat: number; rate: number; lean: number }

/** `walkSpeed` is the walk clip's own speed, m/s. */
export function chooseMove(p: Pick<Person, 'speed' | 'sat' | 'talks' | 'there' | 'spot'>, walkSpeed: number): MoveChoice {
  const walking = p.speed > WALKING, doing = walking ? 'walk' : doingOf(p);
  const stand: Move = walking ? 'Walk_Loop' : doing === 'work' ? 'Interact' : doing !== 'lean' && p.talks ? 'Idle_Talking_Loop' : 'Idle_Loop';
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
