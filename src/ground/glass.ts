import { el, setText } from '../game/dom';
import { SceneGlass } from '../encounter/sceneGlass';
import type { ActHud } from './act';

/** What special work on the ground shows on the glass: a few bars, whoever rides with you, and questions (special contracts design). */
export class GroundGlass {
  onChoose: (n: number) => void = () => {};
  private readonly glass: SceneGlass;
  private readonly rider: HTMLElement;
  private readonly face: HTMLImageElement;
  private readonly name: HTMLElement;
  private readonly says: HTMLElement;
  private open: number | null = null;

  constructor(host: HTMLElement, private readonly picture: (f: NonNullable<ActHud['face']>) => string) {
    this.glass = new SceneGlass(host);
    this.glass.root.classList.add('on-ground');
    this.glass.onChoose = (n) => this.onChoose(n);
    this.rider = el('div', 'enc-rider', this.glass.root);
    this.face = document.createElement('img');
    this.face.alt = '';
    this.rider.append(this.face);
    this.name = el('b', '', this.rider);
    this.says = el('p', '', this.rider);
    // The mouse is held for looking about: a number answers.
    window.addEventListener('keydown', (e) => {
      if (this.open === null || this.glass.root.hidden || e.repeat) return;
      const n = /^Digit([1-9])$/.exec(e.code), any = !this.open && ['KeyE', 'Enter', 'Space'].includes(e.code);
      if (!any && !(n && Number(n[1]) <= this.open)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      this.onChoose(n && !any ? Number(n[1]) - 1 : 0);
    }, true);
  }

  update(h: ActHud | null): void {
    const g = this.glass;
    this.open = h?.sheet ? h.sheet.choices.length : null;
    g.root.hidden = !h;
    if (!h) return;
    g.root.classList.toggle('bare', !h.title || !!h.face);
    g.update({ title: h.title, bars: h.bars, lines: h.lines, sheet: h.sheet, prompt: null, keys: '', say: null, cross: null, black: 0 });
    const f = h.face;
    this.rider.hidden = !f;
    if (!f) return;
    const src = this.picture(f);
    if (this.face.getAttribute('src') !== src) this.face.src = src;
    this.rider.className = `enc-rider ${f.mood}`;
    setText(this.name, `${h.title} · ${h.bars[0]?.name ?? ''}`);
    setText(this.says, f.says);
  }
}
