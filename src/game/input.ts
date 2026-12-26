import { keyAction, type Action } from '../data/keys';
import type { MoveInput } from './player';

/** Walking input from the held actions: forward and strafe of −1, 0 or 1 (a pair held together cancels), run and jump. */
export function moveInput(held: ReadonlySet<Action>, yaw: number, out?: MoveInput): MoveInput {
  const m = out ?? { forward: 0, strafe: 0, run: false, jump: false, yaw: 0 };
  m.forward = (held.has('forward') ? 1 : 0) - (held.has('back') ? 1 : 0);
  m.strafe = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
  m.run = held.has('run');
  m.jump = held.has('jump');
  m.yaw = yaw;
  return m;
}

/** Keys whose browser default (scrolling, focus moves, quick find) would get in the way of play. */
const BLOCK_DEFAULT = new Set<Action>(['jump', 'forward', 'back', 'left', 'right', 'equipment', 'debug']);

/**
 * Keys, mouse look and buttons for the game page (on-foot design, 4.3 and 4.4); every key comes from src/data/keys.ts.
 * Mouse look needs pointer lock; every click while unlocked asks for it again (a browser refuses it for a moment after
 * Esc), and while unlocked dragging with the left button looks around. Losing focus or hiding the page releases
 * everything and reports `paused`.
 */
export class Input {
  readonly held = new Set<Action>();
  /** The actions held, plus those pressed and let go since the last frame, so a quick tap still counts once. */
  private readonly frameKeys = new Set<Action>();
  /** The page lost focus or is hidden. */
  paused = false;
  /** Mouse movement in pixels while looking. */
  onLook: (dx: number, dy: number) => void = () => {};
  /** A key bound to an action went down (not repeats). */
  onPress: (a: Action) => void = () => {};
  /** The left button went down or up while the tool may be used. */
  onFire: (down: boolean) => void = () => {};
  /** The right button: place a block. */
  onPlace: () => void = () => {};
  /** The wheel: +1 or −1 through the materials to place. */
  onWheel: (step: number) => void = () => {};
  onPause: (paused: boolean) => void = () => {};
  /** While set, the mouse is free over the view and goes only here: moves, presses and the wheel's steps. */
  free: ((kind: 'move' | 'press' | 'wheel', e: MouseEvent) => void) | null = null;
  private dragging = false;
  /** The last lock request was refused and the mouse is not captured: the buttons work without the lock until it is. */
  private lockRefused = false;
  private unbind: (() => void) | null = null;

  constructor(private readonly el: HTMLElement) {
    this.bind();
  }

  /** The mouse is captured, or drag-looking; after a refused lock, also while unlocked (the buttons work without it). */
  looking(): boolean {
    return document.pointerLockElement === this.el || this.dragging || this.lockRefused;
  }

  /** Asks for the mouse again (Resume on the pause menu); a refusal lets dragging and the buttons work without it. */
  lock(): void {
    if (document.pointerLockElement !== this.el) this.requestLock();
  }

  /** The keys for this frame: those held, and those tapped since the last frame. */
  frameHeld(): ReadonlySet<Action> {
    return this.frameKeys;
  }

  /** Called after each frame: taps have counted once. */
  endFrame(): void {
    this.frameKeys.clear();
    for (const a of this.held) this.frameKeys.add(a);
  }

  dispose(): void {
    this.unbind?.();
    this.unbind = null;
    this.release();
    if (document.pointerLockElement === this.el) document.exitPointerLock();
  }

  /** Lets go of every key and button. */
  private release(): void {
    this.held.clear();
    this.frameKeys.clear();
    this.dragging = false;
    this.onFire(false);
  }

  private bind(): void {
    const el = this.el;
    const typing = (e: Event) => e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement;
    const locked = () => document.pointerLockElement === el;
    const down = (e: KeyboardEvent) => {
      if (typing(e)) return;
      const a = keyAction(e.code);
      if (!a) return;
      if (BLOCK_DEFAULT.has(a)) e.preventDefault();
      if (!e.repeat && !this.held.has(a)) {
        this.held.add(a);
        this.frameKeys.add(a);
        this.onPress(a);
      }
    };
    const up = (e: KeyboardEvent) => {
      const a = keyAction(e.code);
      if (a) this.held.delete(a);
    };
    const move = (e: MouseEvent) => {
      if (this.free) return this.free('move', e);
      if (locked() || this.dragging) this.onLook(e.movementX, e.movementY);
    };
    const press = (e: MouseEvent) => {
      el.focus();
      if (this.free) return this.free('press', e);
      if (!locked()) {
        // Every click while unlocked asks for the lock; until it comes, dragging looks around. After a refusal the
        // buttons act too, so play goes on without the lock.
        const refused = this.lockRefused;
        if (e.button === 0) this.dragging = true;
        this.requestLock();
        if (!refused) return;
      }
      if (e.button === 0) this.onFire(true);
      else if (e.button === 2) this.onPlace();
    };
    const mouseUp = (e: MouseEvent) => {
      if (e.button !== 0) return;
      this.dragging = false;
      this.onFire(false);
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (this.free) return this.free('wheel', e);
      if (e.deltaY) this.onWheel(e.deltaY > 0 ? 1 : -1);
    };
    const menu = (e: MouseEvent) => e.preventDefault();
    const pause = (on: boolean) => {
      if (on) this.release();
      if (this.paused === on) return;
      this.paused = on;
      this.onPause(on);
    };
    const blur = () => pause(true);
    const focus = () => pause(document.visibilityState === 'hidden');
    const visibility = () => pause(document.visibilityState === 'hidden' || !document.hasFocus());
    const lockChange = () => {
      if (locked()) {
        this.lockRefused = false;
        this.dragging = false;
      } else this.onFire(false);
    };
    const lockError = () => {
      this.lockRefused = true;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', mouseUp);
    window.addEventListener('blur', blur);
    window.addEventListener('focus', focus);
    document.addEventListener('visibilitychange', visibility);
    document.addEventListener('pointerlockchange', lockChange);
    document.addEventListener('pointerlockerror', lockError);
    el.addEventListener('mousedown', press);
    el.addEventListener('contextmenu', menu);
    el.addEventListener('wheel', wheel, { passive: false });
    this.unbind = () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', mouseUp);
      window.removeEventListener('blur', blur);
      window.removeEventListener('focus', focus);
      document.removeEventListener('visibilitychange', visibility);
      document.removeEventListener('pointerlockchange', lockChange);
      document.removeEventListener('pointerlockerror', lockError);
      el.removeEventListener('mousedown', press);
      el.removeEventListener('contextmenu', menu);
      el.removeEventListener('wheel', wheel);
    };
  }

  private requestLock(): void {
    try {
      const r = (this.el as HTMLElement & { requestPointerLock(): Promise<void> | void }).requestPointerLock();
      if (r instanceof Promise) r.catch(() => (this.lockRefused = true));
    } catch {
      this.lockRefused = true;
    }
  }
}
