import { el, setText } from '../game/dom';
import type { SceneHud } from './types';

/** What stands on the glass while a scene in space is played. */
export class SceneGlass {
  readonly root: HTMLElement;
  onChoose: (n: number) => void = () => {};
  private readonly title: HTMLElement;
  private readonly lines: HTMLElement;
  private readonly bars: HTMLElement;
  private readonly prompt: HTMLElement;
  private readonly say: HTMLElement;
  private readonly keys: HTMLElement;
  private readonly cross: HTMLElement;
  private readonly sheet: HTMLElement;
  private readonly black: HTMLElement;
  private drawn = '';
  private sheetNow = '';

  constructor(host: HTMLElement) {
    const r = (this.root = el('div', 'enc', host));
    r.hidden = true;
    this.black = el('div', 'enc-black', r);
    this.cross = el('div', 'enc-cross', r);
    const side = el('div', 'enc-side', r);
    this.title = el('b', '', side);
    this.bars = el('div', 'enc-bars', side);
    this.lines = el('div', 'enc-lines', side);
    this.say = el('div', 'enc-say', r);
    this.prompt = el('div', 'enc-prompt', r);
    this.keys = el('div', 'enc-keys', r);
    this.sheet = el('div', 'enc-sheet', r);
    this.sheet.hidden = true;
  }

  update(h: SceneHud): void {
    setText(this.title, h.title);
    setText(this.say, h.say ?? '');
    setText(this.prompt, h.prompt ?? '');
    setText(this.keys, `${h.keys} · Esc: pause`);
    this.cross.className = `enc-cross ${h.cross ?? 'none'}`;
    this.black.style.opacity = String(h.black);
    const key = JSON.stringify([h.lines, h.bars.map((b) => [b.name, b.text, b.tone, Math.round(b.share * 100)])]);
    if (key !== this.drawn) {
      this.drawn = key;
      this.lines.replaceChildren(...h.lines.map((l) => {
        const d = document.createElement('div');
        d.className = l.tone ?? '';
        d.textContent = l.text;
        return d;
      }));
      this.bars.replaceChildren(...h.bars.map((b) => {
        const d = document.createElement('div'), i = document.createElement('i'), u = document.createElement('u');
        d.className = b.tone;
        d.append(b.text ? `${b.name} ${b.text}` : b.name, i);
        u.style.width = `${Math.round(Math.max(0, Math.min(1, b.share)) * 100)}%`;
        i.append(u);
        return d;
      }));
    }
    const s = h.sheet, sk = s ? JSON.stringify(s) : '';
    if (sk === this.sheetNow) return;
    this.sheetNow = sk;
    this.sheet.replaceChildren();
    this.sheet.hidden = !s;
    if (!s) return;
    el('h3', '', this.sheet, s.title);
    for (const p of s.text.split('\n')) el('p', '', this.sheet, p);
    s.choices.forEach((c, i) => {
      const b = el('button', '', this.sheet);
      b.type = 'button';
      el('kbd', '', b, String(i + 1));
      b.append(c);
      b.onclick = () => this.onChoose(i);
    });
    if (!s.choices.length) el('small', '', this.sheet, 'E: go on');
  }
}
