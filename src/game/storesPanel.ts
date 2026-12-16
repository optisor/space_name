import { TUNING as T } from '../data/tuning';
import type { Cargo } from './cargo';
import { el, hex, setTitle } from './dom';
import type { LoadIcons } from './equipmentScreen';
import { formatMass, ofText } from './mass';
import { Orders, heldIn, kgIn, orderItemKey, type OrderItem } from './orders';
import { itemColour } from './pickup';

/**
 * The capsule's Base stores panel (capsule ordering, 10): each storage unit as a column of pictures with counts and
 * fill, greyed with "No belt to the port" when its arm reaches no run to the loading port; beside them the order to the
 * hold, one line per thing ordered, and the hold's free room. Click a picture for one more, Shift-click for five,
 * right-click for one less; right-click a line to cancel what is not sent. A refusal flashes the picture red and says
 * why. The state is pure (`storesPanelState`) and so is what the panel asks for (`storesSource`); the DOM is `StoresPanel`.
 */

/** A storage unit as the panel sees it: its module id, its name ("Unit 1"), its store, and whether it can send. */
export interface StoresUnit { id: number; name: string; store: Cargo; canSend: boolean }

/** A unit named for a line whose unit was taken back. */
export const TAKEN_BACK = 'taken back';
/** The refusal for a unit that is not (or no longer) a storage unit. */
export const NO_UNIT = 'No such storage unit';
/** The refusal while there is no visit (no orders to add to). */
export const NOT_NOW = 'Not now';

/** The last refusal: which picture (`key`), its text, and whether the picture still shows red. */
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
  /** "1 aboard · 2 on the belt", "waiting: hold full" or "all aboard". */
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
  /** The last refusal's text, or null. */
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
 * What the panel shows now. A line is "all aboard" once every item is in; "waiting: hold full" while it has items to
 * send and the hold has no room for the next; otherwise how many are aboard and how many ride the belt. A line whose
 * unit is gone names it "taken back".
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
    const done = l.aboard >= l.n, waiting = !done && l.n - l.sent > 0 && !s.sendRoom(l.kg);
    return {
      id: l.id, item: { ...l.item },
      text: `${s.nameOf(l.item)} ×${l.n} · ${unit ? unit.name : TAKEN_BACK}`,
      massText: formatMass(l.n * l.kg),
      state: done ? 'all aboard' : waiting ? 'waiting: hold full' : `${l.aboard} aboard · ${l.sent - l.aboard} on the belt`,
      cls: done ? 'done' : waiting ? 'wait' : '',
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

/** What the panel works on: the session's world. */
export interface StoresWorld {
  /** The base's orders; null with no visit. */
  orders(): Orders | null;
  /** The storage units, in the order they are named. */
  units(): StoresUnit[];
  holdFreeKg(): number;
  sendRoom(kg: number): boolean;
  nameOf(item: OrderItem): string;
  /** The planet's commodities, for ore pictures. */
  commodities(): readonly string[];
  /** The orders changed: the session saves them with the base. */
  changed(): void;
}

/** What the panel asks for. */
export interface StoresSource {
  /** Null with no visit: the panel closes. */
  view(hot: string | null, refusal: Refusal | null): StoresPanelState | null;
  /** The panel opened: done lines go. */
  opened(): void;
  /** d more of a unit's item to the hold; a refusal text, or null when ordered. */
  add(unit: number, item: OrderItem, d: number): string | null;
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
      if (!orders) return NOT_NOW;
      const u = w.units().find((x) => x.id === unit);
      if (!u) return NO_UNIT;
      const why = orders.add(unit, item, d, { held: heldIn(u.store, item), kg: kgIn(u.store, item), freeKg: w.holdFreeKg(), canSend: u.canSend, unitName: u.name });
      if (why === null) w.changed();
      return why;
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

/**
 * The panel on the page. Opening frees the mouse; Esc or a click on the view (which takes the mouse back) closes it.
 * Redrawn only when what it shows changed; the session calls `refresh` at the HUD's rate while it is open.
 */
export class StoresPanel {
  onClose: () => void = () => {};
  private readonly root: HTMLElement;
  private readonly body: HTMLElement;
  private key = '';
  private hot: string | null = null;
  private refusal: Refusal | null = null;
  /** When the refused picture went red, ms (performance.now). */
  private refusedAt = 0;
  private readonly unbind: () => void;

  constructor(parent: HTMLElement, private readonly icons: LoadIcons, private readonly source: StoresSource) {
    const r = (this.root = el('div', 'stores-panel', parent));
    r.hidden = true;
    el('div', 'sp-title', r, 'BASE STORES');
    this.body = el('div', 'sp-body', r);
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
    this.key = '';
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

  /** Redraws when anything shown changed; a refused picture's red fades after `T.cockpit.refusedFlash`. */
  refresh(): void {
    if (!this.isOpen()) return;
    const ref = this.refusal;
    if (ref?.red && performance.now() - this.refusedAt > T.cockpit.refusedFlash * 1000) ref.red = false;
    const s = this.source.view(this.hot, ref);
    if (!s) {
      this.close();
      return;
    }
    const k = JSON.stringify(s);
    if (k === this.key) return;
    this.key = k;
    this.draw(s);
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
    const txt = (e: Element | null) => e?.textContent ?? null;
    const q = (sel: string) => this.root.querySelector(sel);
    return {
      open: this.isOpen(),
      units: [...this.root.querySelectorAll('.sp-unit')].map((u) => ({
        head: txt(u.querySelector('.sp-h')) ?? '',
        greyed: u.classList.contains('off'),
        why: txt(u.querySelector('.sp-why')),
        slots: [...u.querySelectorAll('.sp-slot:not(.e)')].map((s) => ({
          title: (s as HTMLElement).title, count: txt(s.querySelector(':scope > i')) ?? '', ordered: txt(s.querySelector('em')),
          hot: s.classList.contains('hot'), bad: s.classList.contains('bad'), pic: !!s.querySelector('img'),
        })),
      })),
      lines: [...this.root.querySelectorAll('.sp-line')].map((l) => ({
        text: txt(l.querySelector('.sp-text')) ?? '', kg: txt(l.querySelector('.sp-kg')) ?? '', state: txt(l.querySelector('b')) ?? '', cls: l.className,
      })),
      hold: txt(q('.sp-order > .sp-h span')) ?? '',
      fits: txt(q('.sp-fits')),
      note: txt(q('.sp-note')),
    };
  }

  /** After a click: the picture is hot, and red with its text when refused. */
  private act(key: string, why: string | null): void {
    this.hot = key;
    this.refusal = why === null ? null : { key, text: why, red: true };
    if (why !== null) this.refusedAt = performance.now();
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

  private draw(s: StoresPanelState): void {
    const b = this.body;
    b.textContent = '';
    const unitsCol = el('div', 'sp-units', b);
    if (s.units.length === 0) el('div', 'sp-empty', unitsCol, 'No storage units yet.');
    for (const u of s.units) {
      const col = el('div', u.greyed ? 'sp-unit off' : 'sp-unit', unitsCol);
      const h = el('div', 'sp-h', col, u.name);
      el('span', '', h, u.kgText);
      const bar = el('div', 'sp-fill', col);
      el('i', '', bar).style.width = `${Math.round(u.fill * 100)}%`;
      const grid = el('div', 'sp-grid', col);
      for (const p of u.pics) {
        const slot = el('div', `sp-slot${p.hot ? ' hot' : ''}${p.bad ? ' bad' : ''}`, grid);
        this.pic(slot, p.item, p.name, 'sp-pic');
        el('i', '', slot, String(p.count));
        if (p.ordered > 0) el('em', '', slot, `+${p.ordered}`);
        setTitle(slot, `${p.name}: ${p.count} in ${u.name}`);
        slot.onclick = (e) => this.act(p.key, this.source.add(u.id, p.item, e.shiftKey ? 5 : 1));
        slot.oncontextmenu = (e) => {
          e.preventDefault();
          this.source.less(u.id, p.item);
          this.act(p.key, null);
        };
      }
      const empty = Math.max(4, Math.ceil(u.pics.length / 4) * 4) - u.pics.length;
      for (let i = 0; i < empty; i++) el('div', 'sp-slot e', grid);
      if (u.why) el('div', 'sp-why', col, u.why);
    }
    const order = el('div', 'sp-order', b);
    const h = el('div', 'sp-h', order, 'ORDER TO THE HOLD');
    el('span', '', h, s.holdText);
    if (s.lines.length === 0) el('div', 'sp-empty', order, 'Click a picture to order one.');
    for (const l of s.lines) {
      const row = el('div', `sp-line${l.cls ? ` ${l.cls}` : ''}`, order);
      this.pic(row, l.item, l.text, 'sp-pic');
      el('span', 'sp-text', row, l.text);
      el('span', 'sp-kg', row, l.massText);
      el('b', '', row, l.state);
      setTitle(row, 'Right-click to cancel what is not sent');
      row.oncontextmenu = (e) => {
        e.preventDefault();
        this.source.cancel(l.id);
        this.refusal = null;
        this.refresh();
      };
    }
    if (s.fitsText) el('div', 'sp-fits', order, s.fitsText);
    if (s.note) el('div', 'sp-note', order, s.note);
  }
}
