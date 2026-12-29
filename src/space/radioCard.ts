import { el, setText } from '../game/dom';

/** Somebody who calls her while she flies (special contracts design). */
export interface Radio { who: string; colour: string; face: string; says: string; pay: string; /** What the keys Y and N say, when not the usual. */ keys?: readonly [string, string]; /** s until they give up. */ left: number; of: number }

/** The call, over the window: who it is, what they want, and the two keys. */
export class RadioCard {
  onAnswer: (yes: boolean) => void = () => {};
  private readonly root: HTMLElement;
  private readonly face: HTMLImageElement;
  private readonly who: HTMLElement;
  private readonly says: HTMLElement;
  private readonly pay: HTMLElement;
  private readonly left: HTMLElement;
  private readonly names: HTMLElement[] = [];

  constructor(host: HTMLElement) {
    const r = (this.root = el('div', 'radio', host));
    r.hidden = true;
    this.face = el('img', '', r);
    this.face.alt = '';
    const text = el('div', '', r);
    this.who = el('b', '', text);
    this.says = el('p', '', text);
    this.pay = el('em', '', text);
    const go = el('div', 'radio-keys', text);
    for (const [k, name, yes] of [['Y', 'Help them', true], ['N', 'Fly on', false]] as const) {
      const b = el('button', '', go);
      b.type = 'button';
      b.tabIndex = -1;
      el('kbd', '', b, k);
      this.names.push(el('span', '', b, name));
      b.onmousedown = (e) => e.preventDefault();
      b.onclick = () => this.onAnswer(yes);
    }
    this.left = el('u', '', r);
  }
  show(c: Radio | null): void {
    this.root.hidden = !c;
    if (!c) return;
    this.root.style.setProperty('--who', c.colour);
    if (this.face.getAttribute('src') !== c.face) this.face.src = c.face;
    this.face.hidden = !c.face;
    setText(this.who, `Radio: ${c.who}`);
    setText(this.says, c.says);
    setText(this.pay, c.pay);
    (c.keys ?? ['Help them', 'Fly on']).forEach((k, i) => setText(this.names[i], k));
    this.left.style.width = `${(100 * c.left) / c.of}%`;
  }
}
