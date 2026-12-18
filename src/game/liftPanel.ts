import { NOT_ENOUGH_POWER, NO_POWER } from './base';
import { el } from './dom';
import { nearestStop, type LiftCage } from './lift';

/**
 * The lift's panel (mines stage 4): standing in the cage, E opens a column of its stops, top first, named "Surface" for
 * the top and "−N m" for the others (whole metres below the top stop), the one the cage is at marked, the one it is
 * going to marked too, and "No power" while it has none. A click sends the cage there and closes the panel (without
 * power it is refused, and a cage stopped on the way gives up its stop); Esc closes it. The state is pure (`liftPanelState`), and so is what a click does (`liftSource`); the DOM is `LiftPanel`.
 */

/** The panel's and a call button's words for a lift with no power, or too little (Base.liftNoPower). */
export { NO_POWER, NOT_ENOUGH_POWER };
/** A click while not riding the lift. */
export const NOT_RIDING = 'Stand in the lift';
/** A click on a height that is no stop (the stops changed under the panel). */
export const NO_STOP = 'No stop there';

/** Sending a still cage to the stop it stands at. */
export const LIFT_HERE_NOW = 'The lift is here';

/** A stop's name: "Surface" for the top stop, else "−N m", its whole metres below the top. */
export function stopName(y: number, top: number): string {
  const d = Math.round(top - y);
  return d <= 0 ? 'Surface' : `−${d} m`;
}

export interface LiftStopView {
  /** The stop's floor height, m. */
  y: number;
  name: string;
  /** The cage is at this stop (the nearest to the cage while it is still). */
  here: boolean;
  /** The cage is going to this stop. */
  going: boolean;
}

export interface LiftPanelState {
  /** Top first. */
  stops: LiftStopView[];
  /** "No power" (or "Not enough power") while the lift has none, else null. */
  power: string | null;
}

/** What the panel shows: the stops (bottom to top, as liftStops gives them) top first, with the cage's marks. */
export function liftPanelState(stops: readonly number[], cage: { y: number; target: number | null }, powered: boolean, why = NO_POWER): LiftPanelState {
  const top = stops.length ? stops[stops.length - 1] : 0;
  const at = cage.target === null ? nearestStop(stops, cage.y) : NaN;
  const out: LiftStopView[] = [];
  for (let i = stops.length - 1; i >= 0; i--) {
    const y = stops[i];
    out.push({ y, name: stopName(y, top), here: y === at, going: cage.target !== null && Math.abs(cage.target - y) < 1e-6 });
  }
  return { stops: out, power: powered ? null : why };
}

/** The panel's buttons: rebuilt only when the stops change. */
export const liftStructureKey = (s: LiftPanelState): string => s.stops.map((t) => `${t.y}:${t.name}`).join('|');

/** The lift being ridden: its stops (bottom to top), its cage, its power and why it has none; null while not riding one. */
export interface LiftRide { stops: readonly number[]; cage: LiftCage; powered: boolean; why?: string }
export interface LiftWorld { ride(): LiftRide | null }

/** What the panel works on: what it shows (null closes it) and a click on a stop (null, or why not). */
export interface LiftSource {
  view(): LiftPanelState | null;
  choose(y: number): string | null;
}

export function liftSource(w: LiftWorld): LiftSource {
  return {
    view: () => {
      const r = w.ride();
      return r ? liftPanelState(r.stops, r.cage, r.powered, r.why) : null;
    },
    choose: (y) => {
      const r = w.ride();
      if (!r) return NOT_RIDING;
      if (!r.stops.some((s) => Math.abs(s - y) < 1e-6)) return NO_STOP;
      // Without power the cage is let go of where it stands: it no longer wants a stop, so it holds no one in.
      if (!r.powered) {
        r.cage.target = null;
        return r.why ?? NO_POWER;
      }
      r.cage.target = y;
      return null;
    },
  };
}

/**
 * Sends a cage to stop y from outside it (the lift's full screen): NO_STOP, or the reason without power (the target left
 * as it is), or LIFT_HERE_NOW when it already stands there; null when sent.
 */
export function sendTo(r: { stops: readonly number[]; cage: LiftCage; powered: boolean; why?: string }, y: number): string | null {
  if (!r.stops.some((s) => Math.abs(s - y) < 1e-6)) return NO_STOP;
  if (!r.powered) return r.why ?? NO_POWER;
  if (r.cage.target === null && Math.abs(r.cage.y - y) < 1e-6) return LIFT_HERE_NOW;
  r.cage.target = y;
  return null;
}

interface StopEls { button: HTMLButtonElement; y: number }

const setClass = (e: HTMLElement, c: string): void => {
  if (e.className !== c) e.className = c;
};
const setTextIf = (e: HTMLElement, t: string): void => {
  if (e.textContent !== t) e.textContent = t;
};

/**
 * The panel on the page, styled like the stores panel. Opening frees the mouse; Esc, a click on the view (which takes
 * the mouse back) or leaving the cage closes it. Its buttons are rebuilt only when the stops change; the marks and the
 * power line change in place. The session calls `refresh` at the HUD's rate while it is open.
 */
export class LiftPanel {
  onClose: () => void = () => {};
  /** A click's refusal, for the HUD. */
  onRefused: (why: string) => void = () => {};
  private readonly root: HTMLElement;
  private readonly list: HTMLElement;
  private readonly power: HTMLElement;
  private stops: StopEls[] = [];
  private key: string | null = null;
  private readonly unbind: () => void;

  constructor(parent: HTMLElement, private readonly source: LiftSource) {
    const r = (this.root = el('div', 'lift-panel', parent));
    r.hidden = true;
    el('div', 'sp-title', r, 'LIFT');
    this.list = el('div', 'lp-list', r);
    this.power = el('div', 'lp-power', r);
    el('p', 'sp-hint', r, 'Click a stop to go there. Esc closes.');
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && this.isOpen()) this.close();
    };
    const lock = () => {
      if (document.pointerLockElement && this.isOpen()) this.close();
    };
    window.addEventListener('keydown', key);
    document.addEventListener('pointerlockchange', lock);
    this.unbind = () => {
      window.removeEventListener('keydown', key);
      document.removeEventListener('pointerlockchange', lock);
    };
  }

  isOpen(): boolean {
    return !this.root.hidden;
  }

  open(): void {
    if (this.isOpen()) return;
    this.root.hidden = false;
    this.key = null;
    if (document.pointerLockElement) document.exitPointerLock();
    this.refresh();
  }

  close(): void {
    if (this.root.hidden) return;
    this.root.hidden = true;
    this.onClose();
  }

  /** Rebuilds the buttons when the stops changed, then sets the marks and the power line in place; closes when not riding. */
  refresh(): void {
    if (!this.isOpen()) return;
    const s = this.source.view();
    if (!s) {
      this.close();
      return;
    }
    const k = liftStructureKey(s);
    if (k !== this.key) {
      this.key = k;
      this.build(s);
    }
    s.stops.forEach((t, i) => {
      const e = this.stops[i];
      setClass(e.button, `lp-stop${t.here ? ' here' : ''}${t.going ? ' going' : ''}`);
    });
    setTextIf(this.power, s.power ?? '');
    this.power.hidden = !s.power;
  }

  dispose(): void {
    this.unbind();
    this.root.remove();
  }

  /** Browser checks: the buttons' names and marks and the power line, read back from the page. */
  debugDom(): { open: boolean; stops: { name: string; here: boolean; going: boolean }[]; power: string | null } {
    return {
      open: this.isOpen(),
      stops: this.stops.map((e) => ({ name: e.button.textContent ?? '', here: e.button.classList.contains('here'), going: e.button.classList.contains('going') })),
      power: this.power.hidden ? null : this.power.textContent,
    };
  }

  private build(s: LiftPanelState): void {
    this.list.textContent = '';
    this.stops = s.stops.map((t) => {
      const button = el('button', 'lp-stop', this.list, t.name);
      const y = t.y;
      button.onclick = () => {
        const why = this.source.choose(y);
        if (why) {
          this.onRefused(why);
          this.refresh();
        } else this.close();
      };
      return { button, y };
    });
  }
}
