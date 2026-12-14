import { ITEMS, type ItemId } from '../data/items';
import { TUNING as T } from '../data/tuning';
import { el, hex, setTitle } from './dom';
import { ABOARD_ONLY, SLOT_IDS, fits, statsOf, type Look, type MoveResult, type SlotId } from './equipment';
import {
  FIG, contextKey, itemAt, looseLines, previewLook, previewSlot, slotPositions, statRows, storeCargo, storeTabs, storeTiles,
  type EquipContext, type Px, type SpotRef, type StoreId,
} from './equipView';
import type { Icons, Stage } from './itemIcons';
import { itemTitle, slotView } from './kitPlay';
import { formatMass } from './pickup';

/** What the screen asks of the session. */
export interface EquipSource {
  view(): EquipContext;
  move(from: SpotRef, to: SpotRef): MoveResult;
  toggleKeep(store: StoreId, i: number): void;
  /** Moves n of a store's blocks or ore into another store (hold design, 1). */
  moveLoad(from: SpotRef, to: StoreId, n: number): MoveResult;
  /** Sets n of a block or ore stack, or a tool, pack or charge stack whole, down on the ground (hold design, 1 and 2). */
  setDown(from: SpotRef, n: number): MoveResult;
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
const TAB_NAME: Record<StoreId, string> = { locker: 'Lander locker', hold: 'Lander hold', backpack: 'Backpack', mule: 'Mule', body: 'Body' };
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
 * The equipment screen (equipment design, 5), layout C: front and back figures with the slots on them, a stats panel
 * and picture tabs of storage. Drag a picture onto a slot (green if it fits, red if not) or back to storage; hover a
 * stored item to see it worn and its stats before → after; drag a figure to turn both. Tab or Esc closes; the game
 * goes on meanwhile.
 */
export class EquipmentScreen {
  private readonly root: HTMLElement;
  private readonly figs: HTMLCanvasElement[];
  private readonly slots = new Map<SlotId, SlotEl>();
  private readonly statsEl: HTMLElement;
  private readonly tabsEl: HTMLElement;
  private readonly grid: HTMLElement;
  private readonly loose: HTMLElement;
  private readonly status: HTMLElement;
  private ctx: EquipContext | null = null;
  private tab: StoreId | null = null;
  private yaw = 0;
  private preview: Look | null = null;
  private drag: SpotRef | null = null;
  private key = '';
  private layoutKey = '';
  /** The storage tab's tiles as drawn, so their tooltips (pack charge) update in place. */
  private tiles: HTMLElement[] = [];
  private readonly unbind: () => void;

  constructor(parent: HTMLElement, private readonly stage: Stage | null, private readonly icons: Icons, private readonly source: EquipSource) {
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
    this.grid = el('div', 'eq-grid', store);
    this.loose = el('div', 'eq-loose', store);
    store.ondragover = (e) => e.preventDefault();
    store.ondrop = (e) => {
      e.preventDefault();
      if (this.drag && this.tab && !(this.drag.kind === 'store' && this.drag.store === this.tab)) {
        this.moveTo(this.drag, { kind: 'store', store: this.tab, stack: -1 });
      }
    };
    this.status = el('div', 'eq-status', r);
    el('p', 'eq-hint', r, 'Drag an item onto the body to wear it, back to storage to take it off. Drag a figure to turn it. Tab or Esc closes.');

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
      if (e.code === 'Escape' && this.isOpen()) this.close();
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

  isOpen(): boolean {
    return !this.root.hidden;
  }

  /** Opens on a tab (the first open one by default) and frees the pointer so the screen can be used. */
  open(tab?: StoreId): void {
    this.root.hidden = false;
    this.tab = tab ?? null;
    this.key = '';
    this.preview = null;
    this.status.textContent = '';
    this.refresh();
    if (document.pointerLockElement) document.exitPointerLock();
  }

  close(): void {
    this.root.hidden = true;
    this.drag = null;
    this.preview = null;
  }

  toggle(tab?: StoreId): void {
    if (this.isOpen()) this.close();
    else this.open(tab);
  }

  /**
   * Redraws when anything shown has changed (the session calls this at the HUD's rate while open). Never under a hover
   * preview or a drag: those finish first; meanwhile only the tooltips (pack charge) follow, in place.
   */
  refresh(): void {
    if (!this.isOpen()) return;
    const c = (this.ctx = this.source.view());
    const k = contextKey(c);
    if (k === this.key || this.drag || this.preview) {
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

  /** The slots' and tiles' tooltips, written only when they change (a rewrite makes an open tooltip flicker). */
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

  private moveTo(from: SpotRef, to: SpotRef): void {
    const r = this.source.move(from, to);
    this.status.textContent = r.ok ? '' : r.why;
    this.status.classList.toggle('warn', !r.ok);
    this.drag = null;
    this.preview = null;
    this.key = '';
    this.refresh();
  }

  /** Slot places follow the figures' anchors, projected once per worn look with the figures unturned. */
  private layout(c: EquipContext): void {
    const look = c.me.look(), k = JSON.stringify(look);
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
      else b.textContent = t === 'locker' ? '🚀' : t === 'hold' ? '📦' : t === 'mule' ? '🚜' : t === 'backpack' ? '🎒' : '🧑‍🚀';
      b.onclick = () => {
        this.tab = t;
        this.key = '';
        this.refresh();
      };
    }
    this.grid.textContent = '';
    this.loose.textContent = '';
    this.tiles = [];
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
    const cargo = storeCargo(tab, c);
    if (cargo) {
      // Blocks and ore, read-only: in the locker they are what a body's backpack brought home past the hold's room.
      for (const l of looseLines(cargo, c.commodities)) {
        const b = el('button', l.keep ? 'eq-line kept' : 'eq-line', this.loose);
        b.type = 'button';
        el('span', 'swatch', b).style.background = hex(l.colour);
        el('span', 'eq-line-name', b, `${l.name}${l.count > 1 ? ` × ${l.count}` : ''} · ${formatMass(l.kg)}`);
        if (tab === 'backpack') {
          el('span', 'keep-mark', b, l.keep ? '★ keep' : 'keep?');
          b.title = 'Kept items stay with you when the lander unloads';
          b.onclick = () => {
            this.source.toggleKeep(tab, l.stack);
            this.key = '';
            this.refresh();
          };
        }
      }
    }
  }
}
