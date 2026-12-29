import { LINES, type KeyRow, type LineId } from '../data/lessons';
import type { FacePictures } from './faces';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, to: HTMLElement, text = ''): HTMLElementTagNameMap[K] => {
  const e = to.ownerDocument.createElement(tag);
  e.className = cls;
  e.textContent = text;
  to.appendChild(e);
  return e;
};

/** s the window stays after the voice; and, with no voice, s a line is there to be read. */
const AFTER = 2, read = (text: string) => 1.5 + text.length * 0.055;

/**
 * Over the simulator's picture (simulator design): the word SIMULATOR, the goal in a line, and below it the instructor's
 * window with their face, their words and their voice; red for a moment at a crash.
 */
export class InstructorView {
  readonly root: HTMLElement;
  /** The window and the voice; and the voice alone. */
  advice = true;
  voice = true;
  private readonly goalAt: HTMLElement;
  private readonly box: HTMLElement;
  private readonly face: HTMLImageElement;
  private readonly words: HTMLElement;
  private readonly red: HTMLElement;
  private readonly card: HTMLElement;
  /** The glass of an old screen, over the picture and under the instruments; and the picture it is over. */
  private readonly glass: HTMLElement;
  private pictured: HTMLElement | null = null;
  private faces: FacePictures | null = null;
  private sound: HTMLAudioElement | null = null;
  private waiting: LineId | null = null;
  private talking = false;
  private left = 0;
  private time = 0;
  private held = false;

  /** `sounds`: where the lines' mp3 files are. */
  constructor(parent: HTMLElement, private readonly sounds: string, private readonly play = (src: string) => new Audio(src)) {
    const r = (this.root = el('div', 'sim-over', parent));
    r.hidden = true;
    this.red = el('div', 'sim-red', r);
    const col = el('div', 'sim-col', r), top = el('div', 'sim-top', col);
    el('b', '', top, 'SIMULATOR');
    this.goalAt = el('span', 'sim-goal', top);
    this.box = el('div', 'sim-box', col);
    this.box.hidden = true;
    this.face = el('img', '', this.box);
    this.face.alt = '';
    const say = el('div', '', this.box);
    el('b', '', say, 'Instructor');
    this.words = el('p', '', say);
    this.card = el('div', 'sim-keys', r);
    this.card.hidden = true;
    this.glass = parent.ownerDocument.createElement('div');
    el('i', '', this.glass);
  }

  show(on: boolean, faces: FacePictures | null = this.faces): void {
    this.root.hidden = !on;
    this.faces = faces;
    this.face.hidden = !faces;
    if (on) return;
    this.hush();
    this.keys(null);
    this.screen(null);
  }

  /** Makes a picture that of an old screen, until another or null is given. */
  screen(canvas: HTMLElement | null): void {
    if (this.pictured === canvas) return;
    this.pictured?.classList.remove('sim-old');
    this.glass.remove();
    this.pictured = canvas;
    if (!canvas) return;
    canvas.classList.add('sim-old');
    this.glass.className = canvas.classList.contains('orbit') ? 'sim-glass orbit' : 'sim-glass';
    canvas.after(this.glass);
  }

  /** The keys, a row for each that belong together; null takes them away. */
  keys(rows: readonly KeyRow[] | null): void {
    this.card.hidden = !rows;
    this.card.replaceChildren();
    if (!rows) return;
    el('h3', '', this.card, 'Controls');
    for (const r of rows) {
      const row = el('div', 'sim-key', this.card), caps = el('span', '', row);
      r.caps.forEach((c, i) => (el('kbd', '', caps, c).dataset.code = r.codes[i]));
      el('span', '', row, r.what);
    }
    el('p', '', this.card, "Try them: the ship won't move yet · Enter: skip");
  }
  /** The row spoken of now. */
  keyRow(n: number): void {
    this.card.querySelectorAll('.sim-key').forEach((r, i) => r.classList.toggle('now', i === n));
  }
  /** A key of the card went down, or up; false: it is not on it. */
  key(code: string, down: boolean): boolean {
    const k = [...this.card.querySelectorAll<HTMLElement>('kbd')].find((e) => e.dataset.code === code);
    if (!k) return false;
    k.classList.toggle('down', down);
    if (down) k.classList.add('tried');
    return true;
  }
  /** A line is being said. */
  get speaks(): boolean {
    return this.talking;
  }

  goal(text: string): void {
    if (this.goalAt.textContent !== text) this.goalAt.textContent = text;
  }

  /** Says a line; one that is not urgent waits for the one before it, and only the newest waits. */
  say(line: LineId, urgent = false): void {
    if (!this.advice) return;
    if (!urgent && this.talking) return void (this.waiting = line);
    this.waiting = null;
    this.quiet();
    const text = LINES[line];
    this.words.textContent = text;
    this.box.hidden = false;
    this.talking = true;
    this.left = read(text);
    if (!this.voice) return;
    const a = (this.sound = this.play(`${this.sounds}${line}.mp3`));
    // While it plays its end tells when the line is over; without it the time to read does.
    a.onplaying = () => this.sound === a && (this.left = Infinity);
    a.onended = () => this.sound === a && (this.left = 0);
    a.onerror = () => this.sound === a && (this.left = Math.min(this.left, read(text)));
    void a.play().catch(() => a.onerror?.(new Event('error')));
  }

  /** Stands still while the game is paused. */
  hold(on: boolean): void {
    if (this.held === on) return;
    this.held = on;
    if (on) this.sound?.pause();
    else if (this.talking) void this.sound?.play().catch(() => undefined);
  }

  /** Nothing more is said, and the window goes. */
  hush(): void {
    this.waiting = null;
    this.quiet();
    this.box.hidden = true;
  }
  private quiet(): void {
    const a = this.sound;
    this.sound = null;
    a?.pause();
    this.talking = false;
  }

  flash(): void {
    this.red.classList.remove('on');
    // Read, so that it starts again.
    void this.red.offsetWidth;
    this.red.classList.add('on');
  }

  update(dt: number): void {
    if (this.held || this.box.hidden) return;
    this.time += dt;
    this.left -= dt;
    if (this.talking && this.left <= 0) {
      this.quiet();
      this.left = AFTER;
      if (this.waiting) this.say(this.waiting);
    } else if (!this.talking && this.left <= 0) this.box.hidden = true;
    const f = this.faces;
    if (!f) return;
    const src = this.talking && Math.sin(this.time * 19) + Math.sin(this.time * 7.3) > 0 ? f.say : this.time % 3.7 < 0.13 ? f.blink : f.rest;
    if (this.face.getAttribute('src') !== src) this.face.setAttribute('src', src);
  }
}
