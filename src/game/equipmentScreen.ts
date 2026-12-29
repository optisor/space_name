import { ITEMS, type ItemId } from '../data/items';
import { MULES, type MuleKind } from '../data/mules';
import { TUNING as T } from '../data/tuning';
import type { Stack } from './cargo';
import { el, setTitle } from './dom';
import { ABOARD_ONLY, SLOT_IDS, fits, statsOf, type Look, type MoveResult, type SlotId } from './equipment';
import {
  FIG, contextKey, dragTitle, fillBar, fitLoad, groundVerdict, itemAt, jumpButton, loadAt, loadTiles, previewLook, previewSlot, refindLoad, slotPositions, statRows,
  loadsOnly, storeTabs, storeTiles, tabVerdict, type EquipContext, type Px, type SpotRef, type StoreId,
} from './equipView';
import type { BlockIcons, Icons, OreIcons, Stage } from './itemIcons';
import { itemTitle, slotView } from './kitPlay';
import { formatMass, type ItemKind } from './mass';
import { itemName } from './pickup';
import { kitNow } from '../people/kitNow';

/** What the screen asks of the session. */
export interface EquipSource {
  view(): EquipContext;
  move(from: SpotRef, to: SpotRef): MoveResult;
  toggleKeep(store: StoreId, i: number): void;
  /** Moves n of a store's blocks or ore into another store (hold design, 1). */
  moveLoad(from: SpotRef, to: StoreId, n: number): MoveResult;
  /** Sets n of a block or ore stack, or a tool, pack or charge stack whole, down on the ground (hold design, 1 and 2). */
  setDown(from: SpotRef, n: number): MoveResult;
  /** Throws a whole stack out: blocks and ore onto the heap, a tool, pack or charges onto the ground (throwing away design). */
  throwOut(from: SpotRef): MoveResult;
  /** Jump on the mule's tab (mule jets design, 1): null when the mule starts looking for a place to land, else why not. */
  muleJump?(): string | null;
  /** The ship gives another mule for this one (mules design): null when done, else why not. */
  changeMule?(kind: MuleKind): string | null;
}

/** The pictures of blocks (by material) and ore lumps (by commodity id) on the store tabs (hold design, 1). */
/** The pictures of blocks and ore, and of a storage unit for its tab (the build strip's, '' or absent for none). */
export interface LoadIcons { blocks: BlockIcons; ores: OreIcons; storage?: string; mules?: Readonly<Record<MuleKind, string>> }
export const NO_LOAD_ICONS: LoadIcons = { blocks: {}, ores: {} };
/** A flame, on the mule's Jump button. */
const FLAME_SVG = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M8 1c1 3 4 4.5 4 8a4 4 0 0 1-8 0c0-2 1-3 2-4 0 1.5.6 2.4 1.4 2.6C7 6 7 3.5 8 1z" fill="#ffa040"/></svg>';

/** One of the picker's buttons (hold design, 3): how many, its words, whether it is the marked one, whether it fits. */
export interface PickChoice { n: number; label: string; max: boolean; ok: boolean }

/** "1", "½" (half, rounded up) and "All that fit (n)", the last marked; a choice of more than fit is greyed. */
export function pickerChoices(count: number, fit: number): PickChoice[] {
  const f = Math.min(fit, count), half = Math.ceil(count / 2);
  return [
    { n: 1, label: '1', max: false, ok: f >= 1 },
    { n: half, label: '½', max: false, ok: half <= f },
    { n: f, label: `All that fit (${f})`, max: true, ok: f >= 1 },
  ];
}

/** The Set down strip's words (hold design, 1): outside the door aboard, here outside; with what is dragged over it. */
export function groundLabel(aboard: boolean, what?: string): string {
  const base = aboard ? 'Set down outside' : 'Set down here';
  return what ? `${base}: ${what}` : base;
}

/** A picker's left or top (px) kept on screen: `want`, but at most `room` less its own `size` and a margin. */
export function pickerAt(want: number, room: number, size: number): number {
  return Math.max(0, Math.round(Math.min(want, room - size - 8)));
}

const LABEL: Record<SlotId, string> = {
  helmet: 'Helmet', suit: 'Suit', breath: 'Breathing', jet: 'Jetpack', backpack: 'Backpack', boots: 'Boots',
  right: 'Right hand', left: 'Left hand', belt1: '1', belt2: '2', belt3: '3', belt4: '4',
};
/** An empty slot shows the faded picture of a tier 1 item for it. */
const BLANK: Record<SlotId, ItemId> = {
  helmet: 'helmet1', suit: 'suit1', breath: 'breath1', jet: 'jet1', backpack: 'backpack1', boots: 'boots1',
  right: 'laser1', left: 'laser1', belt1: 'charge', belt2: 'charge', belt3: 'charge', belt4: 'charge',
};
export const TAB_NAME: Readonly<Record<StoreId, string>> = {
  locker: 'Lander locker', hold: 'Lander hold', storage: 'Storage unit', backpack: 'Backpack', mule: 'Mule', heap: 'The heap', body: 'Body',
};
/** A tab's mark when it has no item picture. */
const TAB_MARK: Record<StoreId, string> = { locker: '🚀', hold: '📦', storage: '🗄', backpack: '🎒', mule: '🚜', heap: '🪨', body: '🧑‍🚀' };
/** The Set down strip's picture: a patch of ground with a block, a tool and an arrow down (hold design, 1). */
const GROUND_SVG = '<svg viewBox="0 0 64 40"><ellipse cx="32" cy="30" rx="30" ry="8" fill="#6b655e"/><rect x="14" y="14" width="12" height="12" fill="#a4553a" stroke="#4a2215"/><rect x="30" y="18" width="10" height="9" fill="#8d96a3" stroke="#333"/><path d="M48 10 v12 m-5 -5 l5 5 l5 -5" stroke="#ffe38a" stroke-width="2.5" fill="none"/></svg>';
/** Anchor pixels for laying out the slots when there is no stage to project them (no WebGL). */
const FALLBACK: Record<SlotId, Px> = {
  helmet: [155, 95], suit: [155, 200], right: [110, 300], left: [200, 300], boots: [155, 560], belt1: [125, 270],
  belt2: [140, 272], belt3: [170, 272], belt4: [185, 270], breath: [155, 210], jet: [200, 230], backpack: [155, 300],
};

/**
 * An item's picture, or with no pictures (no WebGL) its name in small type, so a tile never shows a broken image.
 * Returns the name's element, or null.
 */
function picture(parent: HTMLElement, src: string, name: string): HTMLElement | null {
  if (src) {
    const img = el('img', '', parent);
    img.alt = '';
    img.src = src;
    return null;
  }
  return el('span', 'eq-alt', parent, name);
}

interface SlotEl { root: HTMLElement; img: HTMLImageElement; alt: HTMLElement; tier: HTMLElement }

/**
 * The equipment screen (equipment design, 5; hold design, 1), layout C: front and back figures with the slots on
 * them, a stats panel and picture tabs of storage with a fill bar. Drag a picture onto a slot (green if it fits, red if
 * not), onto a tab to move it into that store (blocks and ore ask how many), or onto the Set down strip to leave it on
 * the ground; hover a stored item to see it worn and its stats before → after; drag a figure to turn both. Tab or Esc
 * closes (Esc closes an open picker first); the game goes on meanwhile.
 */
export class EquipmentScreen {
  private readonly root: HTMLElement;
  private readonly figs: HTMLCanvasElement[];
  private readonly slots = new Map<SlotId, SlotEl>();
  private readonly statsEl: HTMLElement;
  private readonly tabsEl: HTMLElement;
  private readonly bar: HTMLElement;
  private readonly barText: HTMLElement;
  private readonly barFill: HTMLElement;
  private readonly grid: HTMLElement;
  private readonly ground: HTMLElement;
  private readonly groundText: HTMLElement;
  private readonly status: HTMLElement;
  private readonly picker: HTMLElement;
  private ctx: EquipContext | null = null;
  private tab: StoreId | null = null;
  private yaw = 0;
  private preview: Look | null = null;
  private drag: SpotRef | null = null;
  private key = '';
  private layoutKey = '';
  /** The storage tab's item tiles as drawn, so their tooltips (pack charge) update in place. */
  private tiles: HTMLElement[] = [];
  private readonly unbind: () => void;

  constructor(parent: HTMLElement, private readonly stage: Stage | null, private readonly icons: Icons, private readonly source: EquipSource,
    private readonly pics: LoadIcons = NO_LOAD_ICONS) {
    const [W, H] = T.equip.figurePx;
    const r = (this.root = el('div', 'equip-screen', parent));
    r.hidden = true;
    el('div', 'eq-title', r, 'EQUIPMENT');
    el('div', 'eq-cap', r, 'Front').style.left = '215px';
    el('div', 'eq-cap', r, 'Back').style.left = '545px';
    this.figs = [FIG.frontX, FIG.backX].map((x) => {
      const c = el('canvas', 'eq-fig', r);
      const pr = Math.min(2, window.devicePixelRatio || 1);
      c.width = W * pr;
      c.height = H * pr;
      c.style.cssText = `left:${x}px;top:${FIG.top}px;width:${W}px;height:${H}px`;
      return c;
    });
    for (const s of SLOT_IDS) {
      const root = el('div', 'eq-slot', r);
      const img = el('img', '', root);
      img.alt = '';
      const alt = el('span', 'eq-alt', root);
      const tier = el('span', 'eq-tier', root);
      el('span', 'eq-lab', root, LABEL[s]);
      this.slots.set(s, { root, img, alt, tier });
      const ref: SpotRef = { kind: 'slot', owner: 'me', slot: s };
      root.oncontextmenu = () => {
        if (this.ctx && itemAt(ref, this.ctx)) this.toss(ref);
      };
      root.ondragstart = (e) => {
        this.drag = ref;
        e.dataTransfer?.setData('text/plain', s);
      };
      root.ondragend = () => this.dragEnded();
      root.ondragover = (e) => {
        e.preventDefault();
        const it = this.drag && this.ctx ? itemAt(this.drag, this.ctx) : null;
        root.classList.toggle('ok', fits(it, s, !!this.ctx?.aboard));
        root.classList.toggle('bad', !fits(it, s, !!this.ctx?.aboard));
      };
      root.ondragleave = () => root.classList.remove('ok', 'bad');
      root.ondrop = (e) => {
        e.preventDefault();
        root.classList.remove('ok', 'bad');
        if (this.drag) this.moveTo(this.drag, ref);
      };
    }
    this.statsEl = el('div', 'eq-stats', r);
    const store = el('div', 'eq-store', r);
    this.tabsEl = el('div', 'eq-tabs', store);
    this.bar = el('div', 'eq-bar', store);
    this.barText = el('span', '', this.bar);
    this.barFill = el('i', '', el('span', 'eq-fill', this.bar));
    this.grid = el('div', 'eq-grid', store);
    this.ground = el('div', 'eq-ground', store);
    el('span', 'eq-ground-pic', this.ground).innerHTML = GROUND_SVG;
    this.groundText = el('span', '', this.ground);
    store.ondragover = (e) => e.preventDefault();
    // A drop on the open store's grid works like a drop on its tab.
    store.ondrop = (e) => {
      e.preventDefault();
      if (this.drag && this.tab) this.dropOnStore(this.drag, this.tab, this.grid);
    };
    this.ground.ondragover = (e) => {
      if (!this.drag || !this.ctx) return;
      e.preventDefault();
      // Green only for what it will take; red, with the reason, for worn kit and a body's things.
      const v = groundVerdict(this.drag, this.ctx);
      this.ground.classList.toggle('ok', v.ok);
      this.ground.classList.toggle('bad', !v.ok);
      this.groundText.textContent = v.ok ? groundLabel(this.ctx.aboard, dragTitle(this.drag, this.ctx)) : v.text;
    };
    this.ground.ondragleave = () => this.groundIdle();
    this.ground.ondrop = (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.groundIdle();
      if (this.drag) this.dropOnGround(this.drag);
    };
    this.status = el('div', 'eq-status', r);
    el('p', 'eq-hint', r, 'Drag an item onto the body to wear it, onto a tab to move it there, onto Set down to leave it on the ground. Right-click throws it out. Drag a figure to turn it. Tab or Esc closes.');
    this.picker = el('div', 'eq-picker', r);
    this.picker.hidden = true;
    // The screen's own right-clicks never open the page's menu.
    r.addEventListener('contextmenu', (e) => e.preventDefault());
    // A click anywhere but the picker cancels it.
    r.addEventListener('pointerdown', (e) => {
      if (!this.picker.hidden && !this.picker.contains(e.target as Node)) this.closePicker();
    });

    // Turning the figures by dragging them.
    let turning: number | null = null;
    for (const c of this.figs) {
      c.onpointerdown = (e) => {
        turning = e.clientX;
        c.setPointerCapture(e.pointerId);
      };
      c.onpointermove = (e) => {
        if (turning === null) return;
        this.yaw += (e.clientX - turning) * T.equip.figureTurn;
        turning = e.clientX;
        this.drawFigures();
      };
      c.onpointerup = c.onpointercancel = () => (turning = null);
    }
    const key = (e: KeyboardEvent) => {
      if (e.code !== 'Escape' || !this.isOpen()) return;
      if (!this.picker.hidden) this.closePicker();
      else this.close();
    };
    // Clicking the view takes the pointer back: the screen is done with.
    const lock = () => {
      if (document.pointerLockElement) this.close();
    };
    window.addEventListener('keydown', key);
    document.addEventListener('pointerlockchange', lock);
    this.unbind = () => {
      window.removeEventListener('keydown', key);
      document.removeEventListener('pointerlockchange', lock);
    };
  }

  /** The screen closed (Tab, Esc, a click on the view, or the session closing it). */
  onClose: () => void = () => {};

  isOpen(): boolean {
    return !this.root.hidden;
  }

  /** Opens on a tab (the first open one by default) and frees the pointer so the screen can be used. */
  open(tab?: StoreId): void {
    this.root.hidden = false;
    this.tab = tab ?? null;
    this.key = '';
    this.preview = null;
    this.picker.hidden = true;
    this.status.textContent = '';
    this.refresh();
    if (document.pointerLockElement) document.exitPointerLock();
  }

  close(): void {
    const was = this.isOpen();
    this.root.hidden = true;
    this.picker.hidden = true;
    this.drag = null;
    this.preview = null;
    if (was) this.onClose();
  }

  toggle(tab?: StoreId): void {
    if (this.isOpen()) this.close();
    else this.open(tab);
  }

  /**
   * Redraws when anything shown has changed (the session calls this at the HUD's rate while open). Never under a hover
   * preview, a drag or the picker: those finish first; meanwhile only the tooltips (pack charge) follow, in place.
   */
  refresh(): void {
    if (!this.isOpen()) return;
    const c = (this.ctx = this.source.view());
    const k = contextKey(c);
    if (k === this.key || this.drag || this.preview || !this.picker.hidden) {
      this.retitle(c);
      return;
    }
    this.key = k;
    const tabs = storeTabs(c);
    if (!this.tab || !tabs.includes(this.tab)) this.tab = tabs[0] ?? null;
    this.layout(c);
    this.drawFigures();
    this.fillSlots(c);
    this.fillStats(null);
    this.fillStore(c, tabs);
  }

  dispose(): void {
    this.unbind();
    this.root.remove();
  }

  /** A drag ended without a drop on the screen (or after one): the preview goes, and a held-back redraw runs. */
  private dragEnded(): void {
    if (!this.drag && !this.preview) return;
    this.drag = null;
    if (this.preview) {
      this.preview = null;
      this.drawFigures();
      this.fillStats(null);
    }
    this.refresh();
  }

  /** The slots' and item tiles' tooltips, written only when they change (a rewrite makes an open tooltip flicker). */
  private retitle(c: EquipContext): void {
    for (const [s, e] of this.slots) setTitle(e.root, this.slotTitle(c, s));
    if (!this.tab) return;
    const tiles = storeTiles(this.tab, c);
    if (tiles.length !== this.tiles.length) return;
    tiles.forEach((t, i) => setTitle(this.tiles[i], itemTitle(t.view)));
  }

  private slotTitle(c: EquipContext, s: SlotId): string {
    const it = c.me.slots[s];
    return it ? itemTitle(slotView(it, c.charge)!) : `${LABEL[s]}: empty`;
  }

  /** The status line: a move's refusal, or what a drag over a tab would do. */
  private say(text: string, warn: boolean): void {
    this.status.textContent = text;
    this.status.classList.toggle('warn', warn);
  }

  /** A move is done (or refused): its words, and a redraw. */
  private finish(r: MoveResult): void {
    this.say(r.ok ? '' : r.why, !r.ok);
    this.drag = null;
    this.preview = null;
    this.key = '';
    this.refresh();
  }

  /** A right click: all of it goes out of its store. */
  private toss(from: SpotRef): void {
    if (this.drag) return;
    this.picker.hidden = true;
    this.finish(this.source.throwOut(from));
  }

  private moveTo(from: SpotRef, to: SpotRef): void {
    this.finish(this.source.move(from, to));
  }

  /**
   * A drop on a store's tab, or on the open store's grid (hold design, 1): an item moves as before (never into the
   * hold); blocks and ore move at once when the stack is one, else the picker asks how many; refused with why.
   */
  private dropOnStore(from: SpotRef, to: StoreId, anchor: HTMLElement): void {
    const c = this.ctx;
    if (!c || (from.kind === 'store' && from.store === to)) return;
    const load = loadAt(from, c);
    if (!load) {
      const only = loadsOnly(to);
      if (only) this.finish({ ok: false, why: only });
      else this.moveTo(from, { kind: 'store', store: to, stack: -1 });
      return;
    }
    const f = fitLoad(from, to, c);
    if (!f.ok) this.finish(f);
    else if (load.count === 1) this.finish(this.source.moveLoad(from, to, 1));
    else this.openPicker(from, load, f.n, anchor, (ref, n) => this.source.moveLoad(ref, to, n));
  }

  /** A drop on the Set down strip (hold design, 1): blocks and ore ask how many when more than one; items go whole. */
  private dropOnGround(from: SpotRef): void {
    const c = this.ctx;
    if (!c) return;
    const load = loadAt(from, c);
    if (load && load.count > 1) this.openPicker(from, load, load.count, this.ground, (ref, n) => this.source.setDown(ref, n));
    else this.finish(this.source.setDown(from, 1));
  }

  /**
   * The picker (hold design, 3) beside the drop target: the stack's picture, then 1, ½ and "All that fit (n)". A choice
   * finds the stack again (the builder unit may have taken from it) and moves that many.
   */
  private openPicker(from: SpotRef, s: Stack, fit: number, anchor: HTMLElement, go: (ref: SpotRef, n: number) => MoveResult): void {
    const p = this.picker, c = this.ctx!, item = structuredClone(s.item), name = itemName(item, c.commodities);
    p.textContent = '';
    const pic = el('span', 'eq-pick-pic', p);
    picture(pic, this.loadPic(item, c), name);
    pic.title = `${name} × ${s.count}`;
    for (const ch of pickerChoices(s.count, fit)) {
      const b = el('button', ch.max ? 'max' : '', p, ch.label);
      b.type = 'button';
      b.disabled = !ch.ok;
      b.title = ch.ok ? `${ch.n} × ${name}` : 'Not that many fit';
      b.onclick = () => {
        p.hidden = true;
        const ref = refindLoad(from, item, this.source.view());
        this.finish(ref ? go(ref, ch.n) : { ok: false, why: 'It is gone' });
      };
    }
    // Shown first at the corner so it has its own size (not one squeezed by where it last stood), then kept inside the screen (all that fit must not be cut off at its edge).
    p.style.left = p.style.top = '0px';
    p.hidden = false;
    const a = anchor.getBoundingClientRect(), o = this.root.getBoundingClientRect();
    const left = pickerAt(a.left - o.left, this.root.clientWidth, p.offsetWidth);
    const top = pickerAt(anchor === this.ground ? a.top - o.top - 56 : a.bottom - o.top + 4, this.root.clientHeight, p.offsetHeight);
    p.style.left = `${left}px`;
    p.style.top = `${top}px`;
  }

  private closePicker(): void {
    this.picker.hidden = true;
    this.key = '';
    this.refresh();
  }

  /** A block's or ore lump's picture; '' without one (no WebGL), when the tile names it instead. */
  private loadPic(item: ItemKind, c: EquipContext): string {
    if (item.kind === 'block') return this.pics.blocks[item.material] ?? '';
    if (item.kind === 'ore') return this.pics.ores[c.commodities[item.slot - 1] ?? ''] ?? '';
    return '';
  }

  /** The Set down strip at rest: its words for aboard or outside, and what it does in the tooltip. */
  private groundIdle(c: EquipContext | null = this.ctx): void {
    const aboard = !!c?.aboard;
    this.ground.classList.remove('ok', 'bad');
    this.groundText.textContent = groundLabel(aboard);
    setTitle(this.ground, aboard
      ? "Drop things here and they go on the ground by the lander's door; F picks them up again"
      : 'Drop things here and they land at your feet; F picks them up again');
  }

  /** Slot places follow the figures' anchors, projected once per worn look with the figures unturned. */
  private layout(c: EquipContext): void {
    // The slots move onto the real body when it comes.
    const look = c.me.look(), k = `${JSON.stringify(look)}${kitNow() ? ' real' : ''}`;
    if (k === this.layoutKey) return;
    this.layoutKey = k;
    const [W, H] = T.equip.figurePx;
    const front = this.stage ? this.stage.figure(look, 0, false, W, H) : FALLBACK;
    const back = this.stage ? this.stage.figure(look, 0, true, W, H) : FALLBACK;
    const pos = slotPositions(front, back);
    for (const [s, e] of this.slots) {
      e.root.style.left = `${Math.round(pos[s][0])}px`;
      e.root.style.top = `${Math.round(pos[s][1])}px`;
    }
  }

  private drawFigures(): void {
    const c = this.ctx;
    if (!c || !this.stage) return;
    const [W, H] = T.equip.figurePx, look = this.preview ?? c.me.look();
    this.figs.forEach((canvas, i) => {
      this.stage!.figure(look, this.yaw, i === 1, W, H);
      const g = canvas.getContext('2d');
      if (!g) return;
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.drawImage(this.stage!.canvas(), 0, 0, canvas.width, canvas.height);
    });
  }

  private fillSlots(c: EquipContext): void {
    for (const [s, e] of this.slots) {
      const it = c.me.slots[s], locked = !c.aboard && ABOARD_ONLY.has(s);
      const src = this.icons[it?.id ?? BLANK[s]];
      if ((e.img.getAttribute('src') ?? '') !== src) {
        if (src) e.img.src = src;
        else e.img.removeAttribute('src');
      }
      e.img.hidden = !src;
      e.alt.textContent = !src && it ? ITEMS[it.id].name : '';
      e.root.classList.toggle('empty', !it);
      e.root.classList.toggle('locked', locked);
      e.tier.textContent = it ? `T${ITEMS[it.id].tier}` : '';
      setTitle(e.root, this.slotTitle(c, s));
      e.root.draggable = !!it && !locked;
    }
  }

  /** The stats now, or before → after while a stored item is hovered. */
  private fillStats(after: Look | null): void {
    const c = this.ctx;
    if (!c) return;
    const now = statsOf(c.me.look());
    const rows = statRows(now, after ? statsOf(after) : now, c.gravity);
    this.statsEl.textContent = '';
    el('div', 'eq-world', this.statsEl, `Gravity ${c.gravity.toFixed(2)} m/s²`);
    for (const r of rows) {
      const row = el('div', 'eq-row', this.statsEl);
      el('span', 'eq-ic', row, r.icon);
      el('span', 'eq-name', row, r.label);
      el('em', r.change, row, r.before ? `${r.before} → ${r.after}` : r.after);
    }
  }

  private fillStore(c: EquipContext, tabs: StoreId[]): void {
    this.tabsEl.textContent = '';
    for (const t of tabs) {
      const b = el('button', t === this.tab ? 'eq-tab on' : 'eq-tab', this.tabsEl);
      b.type = 'button';
      b.title = TAB_NAME[t];
      const pic = t === 'backpack' ? c.me.slots.backpack?.id : t === 'body' ? c.body?.slots.suit?.id ?? 'suit1' : null;
      if (pic && this.icons[pic]) el('img', '', b).src = this.icons[pic];
      else if (t === 'storage' && this.pics.storage) el('img', '', b).src = this.pics.storage;
      else if (t === 'mule' && c.mules && this.pics.mules) el('img', 'wide', b).src = this.pics.mules[c.mules.kind];
      else b.textContent = TAB_MARK[t];
      b.onclick = () => {
        this.tab = t;
        this.key = '';
        this.refresh();
      };
      // A tab is a drop target: green with how many fit, red with why not (hold design, 1).
      b.ondragover = (e) => {
        const v = this.drag && this.ctx ? tabVerdict(this.drag, t, this.ctx) : null;
        if (!v) return;
        e.preventDefault();
        b.classList.toggle('ok', v.ok);
        b.classList.toggle('bad', !v.ok);
        this.say(v.text, !v.ok);
      };
      b.ondragleave = () => {
        b.classList.remove('ok', 'bad');
        this.say('', false);
      };
      b.ondrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        b.classList.remove('ok', 'bad');
        if (this.drag) this.dropOnStore(this.drag, t, b);
      };
    }
    this.grid.textContent = '';
    this.tiles = [];
    const bar = this.tab ? fillBar(this.tab, c) : null;
    this.bar.hidden = !bar;
    if (bar) {
      this.barText.textContent = bar.text;
      this.barFill.style.width = `${Math.round(bar.share * 100)}%`;
      this.bar.classList.toggle('over', bar.over);
    }
    this.groundIdle(c);
    if (!this.tab) {
      el('p', 'muted', this.grid, 'Nothing to take from here.');
      return;
    }
    const tab = this.tab;
    for (const tile of storeTiles(tab, c)) {
      const t = el('div', 'eq-tile', this.grid);
      t.draggable = true;
      picture(t, this.icons[tile.view.id], ITEMS[tile.view.id].name);
      el('span', 'eq-tier', t, `T${tile.tier}`);
      if (tile.view.count !== undefined) el('span', 'eq-count', t, String(tile.view.count));
      t.title = itemTitle(tile.view);
      this.tiles.push(t);
      t.oncontextmenu = () => this.toss(tile.ref);
      t.ondragstart = (e) => {
        this.drag = tile.ref;
        e.dataTransfer?.setData('text/plain', tile.view.id);
      };
      t.ondragend = () => this.dragEnded();
      t.onmouseenter = () => {
        const it = itemAt(tile.ref, c);
        if (!it) return;
        this.preview = previewLook(c.me.look(), previewSlot(it), it.id);
        this.drawFigures();
        this.fillStats(this.preview);
      };
      t.onmouseleave = () => {
        if (!this.preview) return;
        this.preview = null;
        this.drawFigures();
        this.fillStats(null);
        this.refresh();
      };
    }
    // Blocks and ore as pictures with their mass and count; a body's stay where they are (they come home with it).
    for (const lt of loadTiles(tab, c)) {
      const t = el('div', lt.keep ? 'eq-tile kept' : 'eq-tile', this.grid);
      picture(t, this.loadPic(lt.item, c), itemName(lt.item, c.commodities));
      el('span', 'eq-kg', t, formatMass(lt.kg));
      if (lt.count > 1) el('span', 'eq-count', t, String(lt.count));
      t.title = lt.title;
      t.oncontextmenu = () => this.toss(lt.ref);
      if (tab === 'body') continue;
      t.draggable = true;
      t.ondragstart = (e) => {
        this.drag = lt.ref;
        e.dataTransfer?.setData('text/plain', 'load');
      };
      t.ondragend = () => this.dragEnded();
      if (tab === 'backpack' && lt.ref.kind === 'store') {
        const i = lt.ref.stack;
        el('span', 'eq-keep', t, lt.keep ? '★' : '☆');
        t.onclick = () => {
          this.source.toggleKeep(tab, i);
          this.key = '';
          this.refresh();
        };
      }
    }
    // Which mule it is, and those the ship could give for it (mules design), as pictures.
    if (tab === 'mule' && c.mules) {
      const row = el('div', 'eq-mules', this.grid);
      const card = (kind: MuleKind, tag: 'div' | 'button', under: string) => {
        const m = MULES[kind], b = el(tag, tag === 'div' ? 'eq-mule here' : 'eq-mule', row);
        picture(el('span', 'eq-mule-pic', b), this.pics.mules?.[kind] ?? '', m.name);
        el('b', '', b, m.name);
        el('span', '', b, `${m.kg / 1000} t · ${m.speed} m/s`);
        el('small', '', b, under);
        b.title = m.about;
        return b;
      };
      card(c.mules.kind, 'div', 'With you now');
      for (const o of c.mules.others) {
        const b = card(o.kind, 'button', o.why ?? (o.n === null ? 'Change to it' : `Change to it · ${o.n} in the ship`)) as HTMLButtonElement;
        b.type = 'button';
        b.disabled = o.why !== null;
        b.onclick = () => {
          this.source.changeMule?.(o.kind);
          this.key = '';
          this.refresh();
        };
      }
    }
    // The mule's jets (mule jets design, 7): a Jump button under its load.
    if (tab === 'mule' && c.muleJets) {
      const j = jumpButton(c.muleJets), row = el('div', 'eq-jets', this.grid), b = el('button', 'eq-jump', row);
      b.type = 'button';
      b.disabled = !j.ok;
      el('span', 'eq-jump-pic', b).innerHTML = FLAME_SVG;
      el('span', '', b, j.text);
      b.onclick = () => {
        // The session says it (the look, or why not): one line only.
        this.source.muleJump?.();
        this.key = '';
        this.refresh();
      };
    }
  }
}
