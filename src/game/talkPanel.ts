import type { FacePictures, Mood } from './faces';
import type { Talk } from './talk';

export interface Speaker { name: string; role: string; faces: FacePictures | null }
/** ms the lips move for each letter said, and one opening of the mouth. */
const LETTER = 34, MOUTH = 130;

/**
 * A conversation as you see it (station design, "Talking"): their face large, what they say, and up to four replies, by
 * the keys 1 to 4, by the arrows and Enter, or by a click. Esc goes at any time.
 */
export class TalkPanel {
  readonly root: HTMLElement;
  private readonly faces: Record<Mood, HTMLImageElement>;
  private timer = 0;
  private said = 0;
  private blinkAt = 0;
  private shown: Mood | null = null;
  private on = 0;
  private closed = false;

  /** `picked`: after every reply; `end`: it is over, by a reply or (`left`) by Esc. */
  constructor(parent: HTMLElement, who: Speaker, private readonly talk: Talk, private readonly h: { money(): string; picked(): void; end(left: boolean): void }) {
    const r = (this.root = document.createElement('div'));
    r.className = 'talk';
    r.setAttribute('role', 'dialog');
    r.innerHTML = '<div class="talk-face"><img alt=""><img alt=""><img alt=""></div><div class="talk-words"><b></b><small></small><em></em><p aria-live="polite"></p></div><div class="talk-replies"></div><i class="talk-help">1–4 or click: answer · Esc: go</i>';
    const [rest, say, blink] = r.querySelectorAll('img');
    this.faces = { rest, say, blink };
    for (const k of ['rest', 'say', 'blink'] as const) {
      if (who.faces?.[k]) this.faces[k].src = who.faces[k];
      else this.faces[k].remove();
    }
    r.querySelector('.talk-face')!.classList.toggle('none', !who.faces?.rest);
    r.querySelector('b')!.textContent = who.name;
    r.querySelector('small')!.textContent = who.role;
    parent.append(r);
    window.addEventListener('keydown', this.key, true);
    this.timer = window.setInterval(() => this.look(), 60);
    this.draw();
  }

  private draw(): void {
    const t = this.talk, box = this.root.querySelector('.talk-replies')!;
    this.root.querySelector('p')!.textContent = t.text;
    this.root.querySelector('em')!.textContent = this.h.money();
    this.said = performance.now();
    box.replaceChildren(...t.replies.map((o, i) => {
      const b = document.createElement('button'), k = document.createElement('kbd');
      b.type = 'button';
      k.textContent = String(i + 1);
      b.append(k, o.text);
      if (o.why) {
        const w = document.createElement('small');
        w.textContent = o.why;
        b.append(w);
      }
      b.classList.toggle('no', !!o.why);
      b.onclick = () => this.pick(i);
      b.onmousemove = () => this.point(i);
      return b;
    }));
    this.on = -1;
  }
  private point(i: number): void {
    this.on = i;
    this.root.querySelectorAll('.talk-replies button').forEach((b, k) => b.classList.toggle('on', k === i));
  }

  pick(i: number): void {
    if (this.closed || !this.talk.pick(i)) return;
    this.h.picked();
    if (this.talk.over) this.end(false);
    else this.draw();
  }

  private readonly key = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.altKey || e.metaKey || /^F\d/.test(e.code)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    const n = this.talk.replies.length, digit = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
    if (e.code === 'Escape') this.end(true);
    else if (digit) this.pick(Number(digit[1]) - 1);
    else if (e.code === 'ArrowDown') this.point((this.on + 1) % n);
    else if (e.code === 'ArrowUp') this.point((this.on + n - (this.on < 0 ? 0 : 1)) % n);
    else if ((e.code === 'Enter' || e.code === 'NumpadEnter') && this.on >= 0) this.pick(this.on);
  };

  /** The lips move while it is said; now and then the eyes shut. */
  private look(): void {
    const now = performance.now(), t = now - this.said, long = Math.min(5200, this.talk.text.length * LETTER);
    if (now > this.blinkAt + 160) this.blinkAt = now + 1800 + Math.random() * 3200;
    const mood: Mood = t < long && Math.floor(t / MOUTH) % 2 === 0 ? 'say' : now >= this.blinkAt && now < this.blinkAt + 160 ? 'blink' : 'rest';
    if (mood === this.shown) return;
    this.shown = mood;
    for (const k of ['rest', 'say', 'blink'] as const) this.faces[k].classList.toggle('on', k === mood);
  }

  private end(left: boolean): void {
    if (this.closed) return;
    this.close();
    this.h.end(left);
  }
  close(): void {
    this.closed = true;
    clearInterval(this.timer);
    window.removeEventListener('keydown', this.key, true);
    this.root.remove();
  }
}
