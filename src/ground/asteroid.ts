import { timeText } from '../game/contracts';
import { Act, type ActHud, type P3, type Prop } from './act';

export const ROCK = { deep: 10, reach: 2.6, set: 6, fuse: 240, short: 150 } as const;

/** Breaking the asteroid: down to its heart, the charges set there, and away before they go off. */
export class AsteroidAct extends Act {
  private said = Infinity;
  private get heart(): P3 {
    return this.spot(0, 0, -ROCK.deep);
  }
  private get left(): number | null {
    const b = this.j.facts.boom;
    return b === undefined ? null : b - this.h.time();
  }
  private get free(): boolean {
    const c = this.heart, q = this.h.player;
    // Its near side is dug out: from it towards you there is no rock for the reach of an arm.
    const d = Math.max(0.1, Math.hypot(q.x - c.x, q.y + 1 - c.y, q.z - c.z)), k = Math.min(1, 1.35 / d);
    return this.far(c) <= ROCK.reach && this.h.solid(c.x + (q.x - c.x) * k, c.y + (q.y + 1 - c.y) * k, c.z + (q.z - c.z) * k) <= 0;
  }
  props(): Prop[] {
    const c = this.heart, set = this.left !== null;
    return [{ id: 'beacon', look: 'beacon', ...this.spot(0, 0), hide: set }, { id: 'heart', look: 'heart', ...c, on: set, n: set ? Math.max(0, Math.ceil(this.left!)) : 0 }];
  }
  override step(dt: number): void {
    const left = this.left;
    if (left === null) {
      if (!this.hold('set', dt, ROCK.set, this.h.walking() && this.free)) return;
      const fuse = this.j.twist ? ROCK.short : ROCK.fuse;
      this.j.facts.boom = this.h.time() + fuse;
      this.h.say(`${this.j.twist ? 'The fuse is shorter than they said. ' : ''}The charges are set: ${timeText(fuse)}. Up, into the shuttle and away!`, true);
      return this.h.save();
    }
    for (const at of [120, 60, 30, 10]) if (left <= at && this.said > at) {
      this.said = at;
      if (at < 120 || left > 100) this.h.say(`It breaks apart in ${Math.max(0, Math.round(left))} s`, true);
    }
    if (left > 0) return;
    this.h.end(this.j, true, 0.6);
    this.h.blownUp();
  }
  override docked(): void {
    if (this.left === null || this.j.end) return;
    this.h.end(this.j, true, 1);
  }
  override prompt(): string | null {
    if (this.left !== null || this.far(this.heart) > ROCK.reach + 0.6) return null;
    if (!this.free) return 'Its heart is behind this rock: dig it free';
    return this.holding ? `Setting the charges: ${Math.round(this.share * 100)}%` : 'Hold E: set the charges';
  }
  line(): { text: string; at: P3 | null } {
    if (this.left !== null) return { text: `get away: ${timeText(Math.max(0, this.left))}`, at: this.h.shuttle() };
    const deep = this.h.player.y - this.heart.y;
    return this.flat(this.at) > 12 ? { text: 'go to the mark', at: this.spot(0, 0) } : { text: `its heart is ${Math.max(0, Math.round(deep))} m under you: dig`, at: this.heart };
  }
  override hud(): ActHud | null {
    const left = this.left;
    if (left === null) return super.hud();
    return { title: 'The charges', bars: [{ name: 'Until it breaks', share: left / ROCK.fuse, tone: left < 60 ? 'bad' : 'plain', text: `${Math.max(0, Math.ceil(left))} s` }], lines: [], sheet: null };
  }
}
