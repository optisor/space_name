import type { BlockIcons, OreIcons } from './itemIcons';
import type { Base } from './base';
import { el, setText } from './dom';
import type { OrderItem } from './orders';
import type { Yard } from './yard';

/**
 * The storage yard's part of its full screen (storage yard design, "The computer"): the pad from above, each place in
 * its material's colour with its height; a picture of each thing held with its count; and what to send out. The state
 * is pure (`yardView`), the DOM is `YardPanel`.
 */
export const NO_OUT = 'Lay a belt from the tray';

export interface YardPlace { x: number; z: number; colour: number | null; name: string; text: string }
export interface YardThing { key: string; item: OrderItem; name: string; count: number; ready: number }
export interface YardView {
  places: YardPlace[];
  /** A rail crane's: two rows of places with the tray at the end. */
  crane: boolean;
  things: YardThing[];
  /** Whether a belt leaves the tray. */
  out: boolean;
  /** What is being sent and how many are still to come; null for nothing asked. */
  sending: { name: string; left: number; jammed: boolean; feeding: boolean } | null;
}

const keyOf = (i: OrderItem): string => (i.kind === 'block' ? `b${i.material}` : `o${i.slot}`);

export function yardView(y: Yard, out: boolean, name: (i: OrderItem) => string, colour: (i: OrderItem) => number): YardView {
  const places = y.spec.bays.map((b, i): YardPlace => {
    const l = y.looks[i];
    if (i === y.binBay) return { ...b, colour: 0x5f7d95, name: 'Ore bin', text: `${Math.round(y.bin.kg() / 1000)} t` };
    if (!l.blocks) return { ...b, colour: null, name: 'Empty', text: '' };
    const mixed = i === y.mixed, item: OrderItem = { kind: 'block', material: l.own };
    return { ...b, colour: mixed ? 0x6d6a78 : colour(item), name: mixed ? 'Mixed' : name(item), text: `${l.top} m` };
  });
  const o = y.outgoing();
  return {
    places, crane: y.spec.crane, out,
    things: y.holds().map((h) => ({ key: keyOf(h.item), item: h.item, name: name(h.item), count: h.count, ready: h.ready })),
    sending: o ? { name: name(o.item), left: o.left, jammed: y.jammed, feeding: y.feeding } : null,
  };
}

/** What a yard in the base refuses to send, or null once asked. */
export function askYard(base: Base, id: number, out: boolean, item: OrderItem, n: number): string | null {
  const y = base.yards.get(id);
  if (!y) return 'No storage yard here';
  if (!out) return NO_OUT;
  if (y.outgoing() && !y.feeding) return 'Still sending the last request';
  return y.ask(item, n) > 0 ? null : 'None can be reached: only the top of a mixed tower can';
}

export interface YardActions {
  ask(item: OrderItem, n: number): string | null;
  cancel(): void;
  refused(why: string): void;
}
/** The pictures a yard's things are shown by; an ore's by the planet's commodity in its slot. */
export interface YardIcons { blocks: BlockIcons; ores: OreIcons; commodity(slot: number): string | undefined }

const AMOUNTS = [1, 9, 27] as const;
const css = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
/** Dark or light text over a colour. */
const inkOn = (c: number): string => (((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11 > 120 ? '#10131a' : '#f4f6ff');

export class YardPanel {
  private readonly places: { box: HTMLElement; text: HTMLElement; name: HTMLElement }[] = [];
  private readonly list: HTMLElement;
  private readonly note: HTMLElement;
  private readonly amounts: HTMLButtonElement[] = [];
  private readonly typed: HTMLInputElement;
  private readonly send: HTMLButtonElement;
  private readonly cancel: HTMLButtonElement;
  private cards = new Map<string, { b: HTMLButtonElement; count: HTMLElement; top: HTMLElement }>();
  private cardsKey = '';
  private picked: string | null = null;
  /** How many to send: a number, or all. */
  private amount: number | 'all' = 9;
  private view: YardView | null = null;

  constructor(parent: HTMLElement, view: YardView, private readonly icons: YardIcons, private readonly act: YardActions) {
    const root = el('div', 'ys', parent), left = el('div', 'ys-side', root), right = el('div', 'ys-side', root);
    el('div', 'bs-label', left, 'From above');
    const map = el('div', 'ys-map', left), rows = view.places.length / 2, step = (v: number) => String(v / 4 + 2);
    const tile = (x: number, z: number, cls: string): HTMLElement => {
      const t = el('div', `ys-place ${cls}`, map);
      t.style.gridColumn = view.crane ? (x < 0 ? '1' : x > 0 ? '2' : '1 / 3') : step(x);
      // A crane's far end is at the top, its tray at the bottom.
      t.style.gridRow = view.crane ? String(rows + 1 + z / 4) : step(z);
      return t;
    };
    if (view.crane) {
      const h = Math.max(20, Math.min(56, Math.floor(330 / (rows + 1)) - 6));
      map.classList.add('crane');
      map.classList.toggle('low', h < 40);
      map.style.gridTemplate = `repeat(${rows + 1}, ${h}px) / repeat(2, 118px)`;
    }
    for (const p of view.places) {
      const box = tile(p.x, p.z, '');
      this.places.push({ box, text: el('b', '', box), name: el('span', '', box) });
    }
    if (!view.crane) el('span', '', tile(0, 0, 'arm'), 'Arm');
    el('span', '', tile(0, view.crane ? 0 : 4, 'tray'), 'Tray');
    el('div', 'bs-label', right, 'What it holds');
    this.list = el('div', 'ys-list', right);
    el('div', 'bs-label', right, 'Send out');
    const row = el('div', 'bs-row', right);
    for (const n of [...AMOUNTS, 'all'] as const) {
      const b = el('button', 'bs-btn', row, n === 'all' ? 'All' : String(n));
      b.type = 'button';
      b.onclick = () => {
        this.amount = n;
        this.typed.value = '';
        this.redraw();
      };
      this.amounts.push(b);
    }
    this.typed = el('input', 'ys-typed', row);
    this.typed.type = 'text';
    this.typed.inputMode = 'numeric';
    this.typed.maxLength = 4;
    this.typed.placeholder = 'other';
    this.typed.setAttribute('aria-label', 'How many to send');
    this.typed.oninput = () => {
      this.typed.value = this.typed.value.replace(/\D/g, '');
      if (this.typed.value) this.amount = Math.max(1, Number(this.typed.value));
      this.redraw();
    };
    // Its digits are not the game's keys.
    this.typed.onkeydown = (e) => {
      if (/^\d$|^Backspace$|^Delete$|^Arrow/.test(e.key)) e.stopPropagation();
    };
    const go = el('div', 'bs-row', right);
    this.send = el('button', 'bs-btn ys-send', go, 'Send');
    this.send.type = 'button';
    this.send.onclick = () => {
      const t = this.view?.things.find((x) => x.key === this.picked);
      if (!t) return;
      const why = this.act.ask(t.item, this.amount === 'all' ? t.ready : this.amount);
      if (why) this.act.refused(why);
    };
    this.cancel = el('button', 'bs-btn', go, 'Cancel');
    this.cancel.type = 'button';
    this.cancel.onclick = () => this.act.cancel();
    this.note = el('div', 'ys-note', right);
    this.refresh(view);
  }

  refresh(v: YardView): void {
    this.view = v;
    v.places.forEach((p, i) => {
      const e = this.places[i], c = p.colour;
      e.box.style.background = c === null ? '' : css(c);
      e.box.style.color = c === null ? '' : inkOn(c);
      setText(e.text, p.text);
      setText(e.name, p.name);
    });
    const k = v.things.map((t) => t.key).join();
    if (k !== this.cardsKey || !this.list.childElementCount) {
      this.cardsKey = k;
      this.build(v.things);
    }
    if (!v.things.some((t) => t.key === this.picked)) this.picked = v.things[0]?.key ?? null;
    this.redraw();
  }

  private build(things: readonly YardThing[]): void {
    this.list.textContent = '';
    this.cards = new Map();
    if (!things.length) el('div', 'ys-note', this.list, 'Nothing yet. Lay a belt that ends at the tray.');
    for (const t of things) {
      const b = el('button', 'ys-card', this.list), id = t.item.kind === 'ore' ? this.icons.commodity(t.item.slot) : undefined;
      b.type = 'button';
      b.title = t.name;
      const src = t.item.kind === 'block' ? this.icons.blocks[t.item.material] : id ? this.icons.ores[id] : undefined;
      if (src) {
        const img = el('img', '', b);
        img.src = src;
        img.alt = '';
      }
      el('span', 'ys-name', b, t.name);
      this.cards.set(t.key, { b, count: el('b', '', b), top: el('span', 'ys-top', b) });
      b.onclick = () => {
        this.picked = t.key;
        this.redraw();
      };
    }
  }

  private redraw(): void {
    const v = this.view!;
    for (const t of v.things) {
      const c = this.cards.get(t.key);
      if (!c) continue;
      c.b.classList.toggle('on', t.key === this.picked);
      setText(c.count, String(t.count));
      setText(c.top, t.ready < t.count ? `${t.ready} in reach` : '');
    }
    this.amounts.forEach((b, i) => b.classList.toggle('on', !this.typed.value && this.amount === (AMOUNTS[i] ?? 'all')));
    const t = v.things.find((x) => x.key === this.picked), s = v.sending, busy = !!s && !s.feeding;
    this.send.disabled = !v.out || busy || !t || t.ready < 1;
    this.cancel.disabled = !busy;
    const n = t ? Math.min(t.ready, this.amount === 'all' ? t.ready : this.amount) : 0;
    setText(this.send, t && n > 0 && !busy ? `Send ${n}` : 'Send');
    setText(this.note, s ? `${s.feeding ? 'For the builder' : 'Sending'}: ${s.name}, ${s.left} left${s.jammed ? '. The belt out is full' : ''}` : !v.out ? NO_OUT : t && t.ready < 1 ? 'None on top to take' : '');
  }
}
