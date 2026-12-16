import { TUNING as T } from '../data/tuning';
import type { Cargo } from './cargo';
import { el, hex, setTitle } from './dom';
import type { LoadIcons } from './equipmentScreen';
import { formatMass, ofText } from './mass';
import { Orders, heldIn, kgIn, lineWait, orderItemKey, type OrderItem } from './orders';
import { itemColour } from './pickup';

/**
 * The capsule's Base stores panel (capsule ordering, 10): each storage unit as a column of pictures with counts and
 * fill, greyed with "No belt to the port" when its arm reaches no run to the loading port; beside them the order to the
 * hold, one line per thing ordered, and the hold's free room. Click a picture for one more, Shift-click for five,
 * right-click for one less; right-click a line to cancel what is not sent. More than a unit holds adds what is left and
 * says so; a refusal flashes the picture red and says why. The state is pure (`storesPanelState`) and so is what the
 * panel asks for (`storesSource`); the DOM is `StoresPanel`.
 */

/** A storage unit as the panel sees it: its module id, its name ("Unit 1"), its store, and whether it can send. */
export interface StoresUnit { id: number; name: string; store: Cargo; canSend: boolean }

/** A unit named for a line whose unit was taken back. */
export const TAKEN_BACK = 'taken back';
/** The refusal for a unit that is not (or no longer) a storage unit. */
export const NO_UNIT = 'No such storage unit';
/** The refusal while there is no visit (no orders to add to). */
export const NOT_NOW = 'Not now';

/** The last click's note (a refusal or a top-up): which picture (`key`), its text, and whether the picture still shows red. */
export interface Refusal { key: string; text: string; red: boolean }

export interface StoresPic {
  /** `${unit}:${orderItemKey(item)}`: names the picture across redraws. */
  key: string;
  item: OrderItem;
  name: string;
  count: number;
  /** Ordered from this unit and not yet sent. */
  ordered: number;
  /** The last picture clicked. */
  hot: boolean;
  /** Flashing red: the last click on it was refused. */
  bad: boolean;
}

export interface StoresUnitView {
  id: number;
  name: string;
  /** "6.2 / 10 t" */
  kgText: string;
  /** Its fill, 0 to 1. */
  fill: number;
  greyed: boolean;
  why: string | null;
  pics: StoresPic[];
}

export interface StoresLineView {
  id: number;
  item: OrderItem;
  /** "Brick block ×3 · Unit 1" */
  text: string;
  /** The mass of all n. */
  massText: string;
  /** "1 aboard · 2 on the belt", "waiting: hold full", "waiting: no belt to the port" or "all aboard". */
  state: string;
  cls: '' | 'wait' | 'done';
}

export interface StoresPanelState {
  units: StoresUnitView[];
  lines: StoresLineView[];
  /** "hold: 31.6 t free" */
  holdText: string;
  /** "Fits: 4.8 t of 31.6 t free" while anything ordered is not aboard; null otherwise. */
  fitsText: string | null;
  /** The last note's text, or null. */
  note: string | null;
}

export interface StoresPanelInput {
  units: readonly StoresUnit[];
  orders: Orders;
  holdFreeKg: number;
  /** Whether the hold has room for `kg` more and all on its way to it (`BaseArms.sendRoom`). */
  sendRoom: (kg: number) => boolean;
  nameOf: (item: OrderItem) => string;
  hot?: string | null;
  refusal?: Refusal | null;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));

/** The key of a unit's picture of an item. */
export const picKey = (unit: number, item: OrderItem): string => `${unit}:${orderItemKey(item)}`;

/**
 * What the panel shows now. A line is "all aboard" once every item is in; while it has items to send, "waiting: no belt
 * to the port" when its unit can't send and "waiting: hold full" when the hold has no room for the next (`lineWait`);
 * otherwise how many are aboard and how many ride the belt. A line whose unit is gone names it "taken back".
 */
export function storesPanelState(s: StoresPanelInput): StoresPanelState {
  const hot = s.hot ?? null, ref = s.refusal ?? null, o = s.orders;
  const units = s.units.map((u): StoresUnitView => {
    const pics: StoresPic[] = [];
    for (const st of u.store.stacks) {
      const it = st.item;
      if (it.kind === 'item') continue;
      const key = picKey(u.id, it), line = o.find(u.id, it);
      pics.push({
        key, item: it.kind === 'block' ? { kind: 'block', material: it.material } : { kind: 'ore', slot: it.slot },
        name: s.nameOf(it), count: st.count, ordered: line ? line.n - line.sent : 0,
        hot: key === hot, bad: !!ref && ref.red && ref.key === key,
      });
    }
    const kg = u.store.kg();
    return {
      id: u.id, name: u.name, kgText: ofText(kg, u.store.limitKg, ' / '), fill: clamp01(kg / u.store.limitKg),
      greyed: !u.canSend, why: u.canSend ? null : 'No belt to the port', pics,
    };
  });
  const lines = o.lines.map((l): StoresLineView => {
    const unit = l.gone ? undefined : s.units.find((u) => u.id === l.unit);
    const done = l.aboard >= l.n, wait = lineWait(l, !!unit?.canSend, s.sendRoom);
    return {
      id: l.id, item: { ...l.item },
      text: `${s.nameOf(l.item)} ×${l.n} · ${unit ? unit.name : TAKEN_BACK}`,
      massText: formatMass(l.n * l.kg),
      state: done ? 'all aboard' : wait ?? `${l.aboard} aboard · ${l.sent - l.aboard} on the belt`,
      cls: done ? 'done' : wait ? 'wait' : '',
    };
  });
  const free = Math.max(0, Number.isFinite(s.holdFreeKg) ? s.holdFreeKg : 0), pending = o.pendingKg();
  return {
    units, lines,
    holdText: `hold: ${formatMass(free)} free`,
    fitsText: pending > 0 ? `Fits: ${formatMass(pending)} of ${formatMass(free)} free` : null,
    note: ref ? ref.text : null,
  };
}

/**
 * What a rebuild of the panel's elements depends on: the units, each unit's pictures and the order lines, by id. Counts,
 * states, the hold, the note and the hot and red pictures change in place.
 */
export function structureKey(s: StoresPanelState): string {
  let k = '';
  for (const u of s.units) {
    k += `u${u.id}[`;
    for (const p of u.pics) k += `${p.key},`;
    k += ']';
  }
  k += '|';
  for (const l of s.lines) k += `${l.id},`;
  return k;
}

/** What the panel works on: the session's world. */
export interface StoresWorld {
  /** The base's orders; null with no visit. */
  orders(): Orders | null;
  /** The storage units, in the order they are named. */
  units(): StoresUnit[];
  holdFreeKg(): number;
  sendRoom(kg: number): boolean;
  /** How many of a line's items a unit's arm has in its claw (lent out of the store, not yet sent): 0 or 1. */
  inClaw(unit: number, line: number): number;
  nameOf(item: OrderItem): string;
  /** The planet's commodities, for ore pictures. */
  commodities(): readonly string[];
  /** The orders changed: the session saves them with the base. */
  changed(): void;
}

/**
 * What came of a click adding to the order: the note to show (why fewer or none went in; null when all did), and
 * whether it was refused (nothing went in: the picture flashes red).
 */
export interface StoresAdd { note: string | null; refused: boolean }

/** What the panel asks for. */
export interface StoresSource {
  /** Null with no visit: the panel closes. */
  view(hot: string | null, refusal: Refusal | null): StoresPanelState | null;
  /** The panel opened: done lines go. */
  opened(): void;
  /** Up to d more of a unit's item to the hold (`Orders.add`). */
  add(unit: number, item: OrderItem, d: number): StoresAdd;
  /** One less; whether there was one unsent to take off. */
  less(unit: number, item: OrderItem): boolean;
  /** Cancels what of a line is not sent. */
  cancel(id: number): void;
  commodities(): readonly string[];
}

export function storesSource(w: StoresWorld): StoresSource {
  return {
    view: (hot, refusal) => {
      const orders = w.orders();
      return orders ? storesPanelState({ units: w.units(), orders, holdFreeKg: w.holdFreeKg(), sendRoom: (kg) => w.sendRoom(kg), nameOf: (it) => w.nameOf(it), hot, refusal }) : null;
    },
    opened: () => w.orders()?.clearDone(),
    add: (unit, item, d) => {
      const orders = w.orders();
      if (!orders) return { note: NOT_NOW, refused: true };
      const u = w.units().find((x) => x.id === unit);
      if (!u) return { note: NO_UNIT, refused: true };
      // One of this line's in the arm's claw is out of the stacks but still unsent: it counts as held.
      const line = orders.find(unit, item), held = heldIn(u.store, item) + (line ? w.inClaw(unit, line.id) : 0);
      const rev = orders.revision;
      const note = orders.add(unit, item, d, { held, kg: kgIn(u.store, item), freeKg: w.holdFreeKg(), canSend: u.canSend, unitName: u.name });
      const refused = orders.revision === rev;
      if (!refused) w.changed();
      return { note, refused };
    },
    less: (unit, item) => {
      const ok = w.orders()?.less(unit, item) ?? false;
      if (ok) w.changed();
      return ok;
    },
    cancel: (id) => {
      const o = w.orders();
      if (!o || !o.get(id)) return;
      o.cancel(id);
      w.changed();
    },
    commodities: () => w.commodities(),
  };
}

/** A unit column's elements that change in place. */
interface UnitEls { col: HTMLElement; name: Text; kg: HTMLElement; fill: HTMLElement; why: HTMLElement; slots: SlotEls[] }
interface SlotEls { slot: HTMLElement; count: HTMLElement; ordered: HTMLElement }
interface LineEls { row: HTMLElement; text: HTMLElement; kg: HTMLElement; state: HTMLElement }

const setClass = (e: HTMLElement, c: string): void => {
  if (e.className !== c) e.className = c;
};
const setShown = (e: HTMLElement, on: boolean): void => {
  if (e.hidden === on) e.hidden = !on;
};
const setTextIf = (e: HTMLElement | Text, t: string): void => {
  if (e.textContent !== t) e.textContent = t;
};

/**
 * The panel on the page. Opening frees the mouse; Esc or a click on the view (which takes the mouse back) closes it.
 * Its elements are rebuilt only when the units, their pictures or the order lines change (`structureKey`), keeping both
 * lists' scroll; counts, states and the rest change in place, so a click is never lost to a redraw. The session calls
 * `refresh` at the HUD's rate while it is open.
 */
export class StoresPanel {
  onClose: () => void = () => {};
  private readonly root: HTMLElement;
  private readonly unitsCol: HTMLElement;
  private readonly unitList: HTMLElement;
  private readonly order: HTMLElement;
  private readonly lineList: HTMLElement;
  private readonly hold: HTMLElement;
  private readonly fits: HTMLElement;
  private readonly note: HTMLElement;
  private units: UnitEls[] = [];
  private lines: LineEls[] = [];
  private key: string | null = null;
  private hot: string | null = null;
  private refusal: Refusal | null = null;
  /** When the refused picture went red, ms (performance.now). */
  private refusedAt = 0;
  private readonly unbind: () => void;

  constructor(parent: HTMLElement, private readonly icons: LoadIcons, private readonly source: StoresSource) {
    const r = (this.root = el('div', 'stores-panel', parent));
    r.hidden = true;
    el('div', 'sp-title', r, 'BASE STORES');
    const body = el('div', 'sp-body', r);
    this.unitsCol = el('div', 'sp-units', body);
    this.unitList = el('div', 'sp-list', this.unitsCol);
    this.order = el('div', 'sp-order', body);
    const h = el('div', 'sp-h', this.order, 'ORDER TO THE HOLD');
    this.hold = el('span', '', h);
    this.lineList = el('div', 'sp-list', this.order);
    this.fits = el('div', 'sp-fits', this.order);
    this.note = el('div', 'sp-note', this.order);
    el('p', 'sp-hint', r, 'Click a picture: one more to the hold. Shift-click: five more. Right-click: one less. Right-click a line: cancel it. Esc closes.');
    // The panel's own right-clicks never open the page's menu.
    r.addEventListener('contextmenu', (e) => e.preventDefault());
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
    this.hot = null;
    this.refusal = null;
    this.source.opened();
    if (document.pointerLockElement) document.exitPointerLock();
    this.refresh();
  }

  close(): void {
    if (this.root.hidden) return;
    this.root.hidden = true;
    this.onClose();
  }

  /** Rebuilds when the structure changed, then sets what is shown in place; a refused picture's red fades after `T.cockpit.refusedFlash`. */
  refresh(): void {
    if (!this.isOpen()) return;
    const ref = this.refusal;
    if (ref?.red && performance.now() - this.refusedAt > T.cockpit.refusedFlash * 1000) ref.red = false;
    const s = this.source.view(this.hot, ref);
    if (!s) {
      this.close();
      return;
    }
    const k = structureKey(s);
    if (k !== this.key) {
      this.key = k;
      this.build(s);
    }
    this.patch(s);
  }

  dispose(): void {
    this.unbind();
    this.root.remove();
  }

  /**
   * Browser checks: what the panel's page shows, read back from its elements: each unit's header, greying and slots
   * (tooltip, count, ordered badge, hot, red), each order line's text and state, the hold, fits and refusal lines.
   */
  debugDom(): {
    open: boolean;
    units: { head: string; greyed: boolean; why: string | null; slots: { title: string; count: string; ordered: string | null; hot: boolean; bad: boolean; pic: boolean }[] }[];
    lines: { text: string; kg: string; state: string; cls: string }[];
    hold: string; fits: string | null; note: string | null;
  } {
    const shown = (e: HTMLElement | null) => (e && !e.hidden ? e.textContent : null);
    return {
      open: this.isOpen(),
      units: [...this.root.querySelectorAll('.sp-unit')].map((u) => ({
        head: u.querySelector('.sp-h')?.textContent ?? '',
        greyed: u.classList.contains('off'),
        why: shown(u.querySelector<HTMLElement>('.sp-why')),
        slots: [...u.querySelectorAll<HTMLElement>('.sp-slot:not(.e)')].map((sl) => ({
          title: sl.title, count: sl.querySelector(':scope > i')?.textContent ?? '', ordered: shown(sl.querySelector<HTMLElement>('em')),
          hot: sl.classList.contains('hot'), bad: sl.classList.contains('bad'), pic: !!sl.querySelector('img'),
        })),
      })),
      lines: [...this.root.querySelectorAll('.sp-line')].map((l) => ({
        text: l.querySelector('.sp-text')?.textContent ?? '', kg: l.querySelector('.sp-kg')?.textContent ?? '', state: l.querySelector('b')?.textContent ?? '', cls: l.className,
      })),
      hold: this.hold.textContent ?? '',
      fits: shown(this.fits),
      note: shown(this.note),
    };
  }

  /** After a click: the picture is hot, its note shown, and red when refused. */
  private act(key: string, r: StoresAdd): void {
    this.hot = key;
    this.refusal = r.note === null ? null : { key, text: r.note, red: r.refused };
    if (r.refused) this.refusedAt = performance.now();
    this.refresh();
  }

  /** An item's picture, or its colour where none could be drawn; its name in the tooltip. */
  private pic(parent: HTMLElement, item: OrderItem, name: string, cls: string): HTMLElement {
    const box = el('span', cls, parent);
    setTitle(box, name);
    const commodities = this.source.commodities();
    const src = item.kind === 'block' ? this.icons.blocks[item.material] : this.icons.ores[commodities[item.slot - 1] ?? ''];
    if (src) {
      const img = el('img', '', box);
      img.alt = '';
      img.src = src;
      img.draggable = false;
    } else box.style.background = hex(itemColour(item, commodities));
    return box;
  }

  /** The units' columns and the order lines, new; both lists keep their scroll. */
  private build(s: StoresPanelState): void {
    const unitTop = this.unitsCol.scrollTop, orderTop = this.order.scrollTop;
    const ul = this.unitList;
    ul.textContent = '';
    this.units = [];
    if (s.units.length === 0) el('div', 'sp-empty', ul, 'No storage units yet.');
    for (const u of s.units) {
      const col = el('div', 'sp-unit', ul);
      const h = el('div', 'sp-h', col);
      const name = document.createTextNode('');
      h.appendChild(name);
      const kg = el('span', '', h);
      const fill = el('i', '', el('div', 'sp-fill', col));
      const grid = el('div', 'sp-grid', col);
      const slots: SlotEls[] = [];
      for (const p of u.pics) {
        const slot = el('div', 'sp-slot', grid);
        this.pic(slot, p.item, p.name, 'sp-pic');
        const count = el('i', '', slot);
        const ordered = el('em', '', slot);
        const unit = u.id, item = p.item, key = p.key;
        slot.onclick = (e) => this.act(key, this.source.add(unit, item, e.shiftKey ? 5 : 1));
        slot.oncontextmenu = (e) => {
          e.preventDefault();
          this.source.less(unit, item);
          this.act(key, { note: null, refused: false });
        };
        slots.push({ slot, count, ordered });
      }
      const empty = Math.max(4, Math.ceil(u.pics.length / 4) * 4) - u.pics.length;
      for (let i = 0; i < empty; i++) el('div', 'sp-slot e', grid);
      const why = el('div', 'sp-why', col);
      this.units.push({ col, name, kg, fill, why, slots });
    }
    const ll = this.lineList;
    ll.textContent = '';
    this.lines = [];
    if (s.lines.length === 0) el('div', 'sp-empty', ll, 'Click a picture to order one.');
    for (const l of s.lines) {
      const row = el('div', 'sp-line', ll);
      this.pic(row, l.item, l.text, 'sp-pic');
      const text = el('span', 'sp-text', row);
      const kg = el('span', 'sp-kg', row);
      const state = el('b', '', row);
      setTitle(row, 'Right-click to cancel what is not sent');
      const id = l.id;
      row.oncontextmenu = (e) => {
        e.preventDefault();
        this.source.cancel(id);
        this.refusal = { key: '', text: 'Cancelled.', red: false };
        this.refresh();
      };
      this.lines.push({ row, text, kg, state });
    }
    this.unitsCol.scrollTop = unitTop;
    this.order.scrollTop = orderTop;
  }

  /** Sets everything that changes without a rebuild. */
  private patch(s: StoresPanelState): void {
    s.units.forEach((u, i) => {
      const e = this.units[i];
      setClass(e.col, u.greyed ? 'sp-unit off' : 'sp-unit');
      setTextIf(e.name, u.name);
      setTextIf(e.kg, u.kgText);
      const w = `${Math.round(u.fill * 100)}%`;
      if (e.fill.style.width !== w) e.fill.style.width = w;
      setTextIf(e.why, u.why ?? '');
      setShown(e.why, !!u.why);
      u.pics.forEach((p, k) => {
        const sl = e.slots[k];
        setClass(sl.slot, `sp-slot${p.hot ? ' hot' : ''}${p.bad ? ' bad' : ''}`);
        setTitle(sl.slot, `${p.name}: ${p.count} in ${u.name}`);
        setTextIf(sl.count, String(p.count));
        setTextIf(sl.ordered, p.ordered > 0 ? `+${p.ordered}` : '');
        setShown(sl.ordered, p.ordered > 0);
      });
    });
    s.lines.forEach((l, i) => {
      const e = this.lines[i];
      setClass(e.row, `sp-line${l.cls ? ` ${l.cls}` : ''}`);
      setTextIf(e.text, l.text);
      setTextIf(e.kg, l.massText);
      setTextIf(e.state, l.state);
    });
    setTextIf(this.hold, s.holdText);
    setTextIf(this.fits, s.fitsText ?? '');
    setShown(this.fits, !!s.fitsText);
    setTextIf(this.note, s.note ?? '');
    setShown(this.note, !!s.note);
  }
}
