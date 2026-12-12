import { KEYS } from '../data/keys';
import { TUNING as T } from '../data/tuning';
import type { GearKind } from './mass';
import { formatMass } from './pickup';
import type { CargoLine, EquipState, HudState } from './session';

const O = T.onFoot;
const G = T.gear;
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const pct = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 100);

/** "8 m" or "1.2 km". */
export function formatDistance(m: number): string {
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`;
}

/** "O₂ 63%". */
export function oxygenText(share: number): string {
  return `O₂ ${pct(share)}%`;
}

/** "Granite block × 3 · 8.1 t", or without the count for one item. */
export function stackText(l: Pick<CargoLine, 'name' | 'count' | 'kg'>): string {
  return `${l.name}${l.count > 1 ? ` × ${l.count}` : ''} · ${formatMass(l.kg)}`;
}

/** "Load 41 / 667 kg": what the suit bears against its limit on this planet. */
export function loadText(kg: number, limitKg: number): string {
  return Number.isFinite(limitKg) ? `Load ${Math.round(kg)} / ${Math.round(limitKg)} kg` : `Load ${Math.round(kg)} kg`;
}

/** "Laser 63%", or the swap under way. */
export function batteryText(charge: number, swapping: number): string {
  return swapping > 0 ? `Swapping ${pct(swapping)}%` : `Laser ${pct(charge)}%`;
}

/** "Mule following · 2.7 t · 6 m", "Mule stuck · 23 m", "Mule waiting at the edge · 9 m". */
export function muleText(m: HudState['mule']): string {
  if (m.state === 'Stuck') return `Mule stuck · ${formatDistance(m.dist)}`;
  if (m.state === 'Waiting') return `Mule waiting at the edge · ${formatDistance(m.dist)}`;
  return `Mule ${m.state.toLowerCase()} · ${formatMass(m.kg)} · ${formatDistance(m.dist)}`;
}

/**
 * The suffocation view: opacity follows `suffocating` (and a slight dim as the tank runs under `dimBelow`); the gradient
 * is clear out to a share of the half-width and half-height (60% down to 20% as suffocating goes 0 to 1), then goes to
 * black at the screen edge, so the full opacity is reached at the edges and the narrowing is plain to see.
 */
export function vignetteCss(oxygen: number, suffocating: number): { opacity: string; background: string } {
  const v = O.vignette;
  const dim = oxygen < v.dimBelow ? (1 - Math.max(0, oxygen) / v.dimBelow) * v.dimMax : 0;
  const opacity = Math.max(suffocating, dim);
  const clear = (v.clearFrom + (v.clearTo - v.clearFrom) * suffocating) * 100;
  return { opacity: opacity.toFixed(3), background: `radial-gradient(ellipse closest-side at 50% 50%, transparent ${clear.toFixed(1)}%, #000 100%)` };
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent?: HTMLElement, text?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent?.appendChild(e);
  return e;
};

/** Sets text only when it changed (the HUD updates ten times a second). */
const setText = (e: HTMLElement, t: string) => {
  if (e.textContent !== t) e.textContent = t;
};

/** Arrow colours: the lander, the mule, then each body. */
const LANDER_COLOUR = '#7fd6ff', MULE_COLOUR = '#ffd24f', BODY_COLOUR = '#ff9a6b';
const GEAR_NAME: Record<GearKind, string> = { laser: 'Laser', pack: 'Pack', charge: 'Charges' };
const lineSig = (ls: readonly CargoLine[]) => ls.map((l) => `${l.name}:${l.count}:${l.kg.toFixed(1)}:${l.keep ? 1 : 0}`).join('|');

/** A bar with a fill and a label. */
interface Bar { root: HTMLElement; fill: HTMLElement; text: HTMLElement }

/** The equipment panel's controls, built once. */
interface EquipEls {
  slots: HTMLSelectElement[];
  packs: HTMLElement;
  packsOf: HTMLElement;
  charges: HTMLElement;
  chargesOf: HTMLElement;
  load: HTMLElement;
  cells: HTMLElement;
  reserve: HTMLElement;
  owned: HTMLElement;
}

/**
 * The on-foot HUD (on-foot design, 4.7; gear design): bars for oxygen, jetpack, suit load and the laser's pack; the four
 * tool slots; arrows to the lander, the mule and bodies; the mule's state; the backpack as a short list; the aimed block
 * and drop under the crosshair; messages; the vignette; and two panels opened with Tab: the backpack (outside) and the
 * equipment (aboard).
 */
export class Hud {
  /** A backpack stack's keep mark was clicked. */
  onKeep: (i: number) => void = () => {};
  /** The equipment panel set a tool slot; returns what the slot holds after it (a refused choice is undone). */
  onSlot: (i: number, g: GearKind | null) => GearKind | null = () => null;
  /** The equipment panel changed the spare packs or charges taken. */
  onSpares: (packs: number, charges: number) => void = () => {};

  private readonly box: HTMLElement;
  private readonly vignette: HTMLElement;
  private readonly fadeEl: HTMLElement;
  private fadeShown = '';
  private readonly o2: Bar;
  private readonly jet: Bar;
  private readonly load: Bar;
  private readonly battery: Bar;
  private readonly toolSlots: { root: HTMLElement; name: HTMLElement }[] = [];
  private readonly arrows: HTMLElement;
  private readonly arrowEls: { root: HTMLElement; glyph: HTMLElement; text: HTMLElement }[] = [];
  private readonly crew: HTMLElement;
  private readonly muleEl: HTMLElement;
  private readonly packShort: HTMLElement;
  private readonly aimName: HTMLElement;
  private readonly pips: HTMLElement[] = [];
  private readonly aim: HTMLElement;
  private readonly drop: HTMLElement;
  private readonly prompt: HTMLElement;
  private readonly toolText: HTMLElement;
  private readonly messages: HTMLElement;
  private readonly bannerEl: HTMLElement;
  private readonly equipButton: HTMLButtonElement;
  private readonly packPanel: HTMLElement;
  private readonly packList: HTMLElement;
  private readonly muleList: HTMLElement;
  private readonly muleHead: HTMLElement;
  private readonly equipPanel: HTMLElement;
  private readonly equip: EquipEls;
  private last: HudState | null = null;
  private lastPack = '';
  private lastMule = '';
  private lastVignette = '';
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private readonly onKey: (e: KeyboardEvent) => void;
  private readonly onLock: () => void;

  constructor(root: HTMLElement) {
    const b = (this.box = el('div', 'hud-layer', root));
    this.vignette = el('div', 'vignette', b);
    this.fadeEl = el('div', 'fade', b);

    const bars = el('div', 'bars', b);
    const bar = (cls: string, label?: string): Bar => {
      const r = el('div', `bar ${cls}`, bars);
      return { root: r, fill: el('div', 'fill', r), text: el('span', 'bar-text', r, label) };
    };
    this.o2 = bar('o2');
    this.jet = bar('jet', 'Jet');
    this.load = bar('load');
    this.battery = bar('battery');

    const slots = el('div', 'slots', b);
    for (let i = 0; i < G.toolSlots; i++) {
      const r = el('div', 'slot', slots);
      el('span', 'slot-key', r, String(i + 1));
      this.toolSlots.push({ root: r, name: el('span', 'slot-name', r) });
    }
    this.toolText = el('div', 'tool', b);
    this.prompt = el('div', 'prompt', b);
    this.arrows = el('div', 'arrows', b);
    const side = el('div', 'side', b);
    this.crew = el('div', 'crew', side);
    this.muleEl = el('div', 'mule-state', side);
    this.packShort = el('div', 'pack-short', side);
    el('div', 'crosshair', b);
    const under = el('div', 'under', b);
    this.drop = el('div', 'drop-aim', under);
    this.aim = el('div', 'aim', under);
    this.aimName = el('span', 'aim-name', this.aim);
    const pips = el('span', 'pips', this.aim);
    for (let i = 0; i < T.blockDig.crackStages; i++) this.pips.push(el('i', 'pip', pips));
    this.messages = el('div', 'messages', b);
    this.bannerEl = el('div', 'banner', b);
    this.bannerEl.hidden = true;
    this.equipButton = el('button', 'equip-button', b, 'Equipment (Tab)');
    this.equipButton.type = 'button';
    this.equipButton.hidden = true;
    this.equipButton.onclick = () => this.togglePanel('equipment');

    this.packPanel = el('div', 'pack-panel', b);
    this.packPanel.hidden = true;
    el('h2', '', this.packPanel, 'Backpack');
    this.packList = el('div', 'pack-list', this.packPanel);
    this.muleHead = el('h3', '', this.packPanel, 'Mule');
    this.muleList = el('div', 'pack-list', this.packPanel);
    el('p', 'pack-hint', this.packPanel, 'Click a stack to mark it keep: kept items stay with you when the lander unloads. Tab or Esc closes.');

    this.equipPanel = el('div', 'pack-panel equip-panel', b);
    this.equipPanel.hidden = true;
    this.equip = this.buildEquip(this.equipPanel);

    const tab: readonly string[] = KEYS.backpack;
    this.onKey = (e) => {
      if (e.code === 'Escape' && this.isOpen()) this.closePanel();
      // Tab in a panel's own control (the game's keys ignore it there) still closes the panel.
      else if (tab.includes(e.code) && this.isOpen() && e.target instanceof HTMLSelectElement) {
        e.preventDefault();
        this.closePanel();
      }
    };
    // Clicking the view takes the pointer lock back: the panel is done with.
    this.onLock = () => {
      if (document.pointerLockElement) this.closePanel();
    };
    window.addEventListener('keydown', this.onKey);
    document.addEventListener('pointerlockchange', this.onLock);
  }

  private buildEquip(p: HTMLElement): EquipEls {
    el('h2', '', p, 'Equipment');
    const slotsRow = el('div', 'eq-slots', p);
    const slots: HTMLSelectElement[] = [];
    for (let i = 0; i < G.toolSlots; i++) {
      const l = el('label', 'eq-slot', slotsRow);
      el('span', 'eq-key', l, String(i + 1));
      const s = el('select', '', l);
      for (const [v, t] of [['', 'Empty'], ['laser', 'Laser'], ['charge', 'Charges']]) {
        const o = el('option', '', s, t);
        o.value = v;
      }
      s.onchange = () => {
        s.value = this.onSlot(i, (s.value || null) as GearKind | null) ?? '';
      };
      slots.push(s);
    }
    const stepper = (label: string, change: (d: number) => void) => {
      const r = el('div', 'eq-row', p);
      el('span', 'eq-label', r, label);
      const minus = el('button', 'eq-step', r, '−');
      const n = el('span', 'eq-count', r);
      const plus = el('button', 'eq-step', r, '+');
      const of = el('span', 'eq-of', r);
      minus.type = plus.type = 'button';
      minus.onclick = () => change(-1);
      plus.onclick = () => change(1);
      return { n, of };
    };
    const spares = (dp: number, dc: number) => {
      const e = this.last?.equip;
      if (e) this.onSpares(e.sparePacks + dp, e.spareCharges + dc);
    };
    const packs = stepper('Spare packs', (d) => spares(d, 0));
    const charges = stepper('Charges', (d) => spares(0, d));
    const els: EquipEls = {
      slots, packs: packs.n, packsOf: packs.of, charges: charges.n, chargesOf: charges.of,
      load: el('div', 'eq-line', p), cells: el('div', 'eq-line', p), reserve: el('div', 'eq-line', p), owned: el('div', 'eq-line muted', p),
    };
    el('p', 'pack-hint', p, 'Tools go in slots 1 to 4. Packs charge aboard from the ship\'s reserve. Tab or Esc closes.');
    return els;
  }

  /** Shows the state; text and styles change in place, lists are rebuilt only when their contents change. */
  update(s: HudState): void {
    this.last = s;
    setText(this.o2.text, oxygenText(s.oxygen));
    this.o2.fill.style.width = `${pct(s.oxygen)}%`;
    this.o2.root.classList.toggle('low', s.oxygen < O.lowOxygen);
    this.jet.fill.style.width = `${pct(s.jet)}%`;
    this.jet.root.classList.toggle('locked', s.jetLocked);
    const share = Number.isFinite(s.suitLimitKg) ? s.suitKg / s.suitLimitKg : 0;
    setText(this.load.text, loadText(s.suitKg, s.suitLimitKg));
    this.load.fill.style.width = `${pct(share)}%`;
    this.load.root.classList.toggle('heavy', share > G.loadFree && share <= 1);
    this.load.root.classList.toggle('over', share > 1);
    setText(this.battery.text, batteryText(s.battery, s.swapping));
    this.battery.fill.style.width = `${pct(s.swapping > 0 ? s.swapping : s.battery)}%`;
    this.battery.root.classList.toggle('low', s.swapping === 0 && s.battery <= G.batteryWarn);

    this.setVignette(s);

    // Arrows: the lander, the mule, then one per body.
    const targets = [{ ...s.lander, colour: LANDER_COLOUR }, { dist: s.mule.dist, bearing: s.mule.bearing, colour: MULE_COLOUR },
      ...s.bodies.map((t) => ({ ...t, colour: BODY_COLOUR }))];
    while (this.arrowEls.length < targets.length) {
      const root = el('div', 'arrow', this.arrows);
      this.arrowEls.push({ root, glyph: el('span', 'glyph', root, '▲'), text: el('span', 'dist', root) });
    }
    this.arrowEls.forEach((a, i) => {
      const t = targets[i];
      a.root.hidden = !t;
      if (!t) return;
      a.root.style.color = t.colour;
      a.glyph.style.transform = `rotate(${t.bearing}rad)`;
      setText(a.text, formatDistance(t.dist));
    });

    setText(this.crew, `Crew ${s.crewLeft}`);
    setText(this.muleEl, muleText(s.mule));
    this.muleEl.classList.toggle('warn', s.mule.state === 'Stuck');

    // The tool slots and the hand's tool.
    this.toolSlots.forEach((t, i) => {
      const g = s.slots[i];
      setText(t.name, g === 'charge' ? `${GEAR_NAME.charge} ${s.chargesCarried}` : g ? GEAR_NAME[g] : '');
      t.root.classList.toggle('empty', !g);
      t.root.classList.toggle('chosen', i === s.slot);
    });
    const g = s.slots[s.slot];
    const tool = g === 'laser' ? `Laser tier ${s.tier}` : g === 'charge' ? `Charges (${s.chargesCarried}) size ${s.chargeSize}, tier ${s.tier}` : `Slot ${s.slot + 1} empty`;
    setText(this.toolText, `${tool}${s.selected ? ` · Place ${s.selected.name} (${s.selected.count})` : ''}`);

    // Aboard, the walking bars, tool slots and arrows give way to the cockpit's screens.
    this.box.classList.toggle('aboard', s.aboard);
    const prompt = s.aboard ? 'E: step out · click a screen' : s.canBoard ? 'E: board' : s.nearBody ? 'E: take backpack' : '';
    setText(this.prompt, prompt);
    this.prompt.hidden = !prompt;
    this.equipButton.hidden = !s.aboard;

    this.aim.hidden = !s.aimed;
    if (s.aimed) {
      setText(this.aimName, s.aimed.name);
      this.pips.forEach((p, i) => p.classList.toggle('on', i < s.aimed!.crack));
    }
    this.drop.hidden = !s.drop;
    if (s.drop) setText(this.drop, s.drop);

    this.syncLists(s);
    // Boarding closes the backpack list (Tab aboard opens the equipment).
    if (s.aboard && !this.packPanel.hidden) this.closePanel();
    if (!this.equipPanel.hidden) {
      if (!s.aboard) this.closePanel();
      else this.syncEquip(s.equip);
    }
  }

  private setVignette(s: HudState): void {
    const v = vignetteCss(s.oxygen, s.suffocating);
    const key = `${v.opacity}/${v.background}`;
    if (key === this.lastVignette) return;
    this.lastVignette = key;
    this.vignette.style.opacity = v.opacity;
    this.vignette.style.background = v.background;
  }

  /** The short backpack list and the panel's lists follow the cargo; rebuilt only when a stack changed. */
  private syncLists(s: HudState): void {
    const sig = `${lineSig(s.pack)}#${s.selected?.name ?? ''}`;
    if (sig !== this.lastPack) {
      this.lastPack = sig;
      this.packShort.textContent = '';
      this.packList.textContent = '';
      s.pack.slice(0, G.packLines).forEach((l) => this.line(this.packShort, l, false));
      if (s.pack.length > G.packLines) el('div', 'line more', this.packShort, `and ${s.pack.length - G.packLines} more`);
      s.pack.forEach((l, i) => this.line(this.packList, l, true, () => this.onKeep(i)));
      if (!s.pack.length) el('p', 'muted', this.packList, 'Empty');
    }
    const mule = lineSig(s.mule.load);
    if (mule !== this.lastMule) {
      this.lastMule = mule;
      this.muleList.textContent = '';
      s.mule.load.forEach((l) => this.line(this.muleList, l, false));
      if (!s.mule.load.length) el('p', 'muted', this.muleList, 'Empty');
    }
    setText(this.muleHead, `Mule (${formatMass(s.mule.kg)} of ${formatMass(G.muleKg)})`);
  }

  private line(parent: HTMLElement, l: CargoLine, button: boolean, click?: () => void): void {
    const e = el(button ? 'button' : 'div', 'line', parent);
    const sw = el('span', 'swatch', e);
    sw.style.background = hex(l.colour);
    el('span', 'line-name', e, stackText(l));
    if (button) {
      el('span', 'keep-mark', e, l.keep ? '★ keep' : 'keep?');
      e.tabIndex = -1;
      if (click) e.onclick = click;
    } else if (l.keep) el('span', 'keep-mark', e, '★');
    if (l.keep) e.classList.add('kept');
  }

  private syncEquip(q: EquipState): void {
    const e = this.equip;
    e.slots.forEach((sel, i) => {
      const v = q.slots[i] ?? '';
      if (sel.value !== v && document.activeElement !== sel) sel.value = v;
    });
    setText(e.packs, String(q.sparePacks));
    setText(e.packsOf, `of ${q.maxSparePacks}`);
    setText(e.charges, String(q.spareCharges));
    setText(e.chargesOf, `of ${q.charges}`);
    const share = Number.isFinite(q.suitLimitKg) ? ` (${Math.round((q.suitKg / q.suitLimitKg) * 100)}% of ${Math.round(q.suitLimitKg)} kg here)` : '';
    setText(e.load, `Suit load ${Math.round(q.suitKg)} kg${share}`);
    const where = { laser: 'in the laser', spare: 'spare', lander: 'in the lander' } as const;
    setText(e.cells, `Packs: ${q.packs.map((p) => `${pct(p.charge)}% ${where[p.where]}`).join(', ') || 'none'}`);
    setText(e.reserve, `Ship's reserve ${q.reserveKWh.toFixed(1)} of ${G.reserveKWh} kWh`);
    setText(e.owned, `Owned: ${q.lasers} laser${q.lasers === 1 ? '' : 's'}, ${q.packs.length} packs, ${q.charges} charges`);
  }

  /** The black over the view while boarding or stepping out, 0 to 1. */
  fade(opacity: number): void {
    const v = Math.max(0, Math.min(1, opacity)).toFixed(3);
    if (v === this.fadeShown) return;
    this.fadeShown = v;
    this.fadeEl.style.opacity = v;
  }

  /** A short message that fades after `messageSeconds`; at most `messageMax` show. */
  message(text: string, warn = false): void {
    const m = el('div', warn ? 'msg warn' : 'msg', this.messages, text);
    m.style.animationDuration = `${O.messageSeconds}s`;
    while (this.messages.children.length > O.messageMax) this.messages.firstElementChild!.remove();
    const t = setTimeout(() => {
      this.timers.delete(t);
      m.remove();
    }, O.messageSeconds * 1000);
    this.timers.add(t);
  }

  /** The banner at the top: a note that stays until cleared with null. */
  banner(text: string | null): void {
    this.bannerEl.hidden = text === null;
    if (text !== null) this.bannerEl.textContent = text;
  }

  isOpen(): boolean {
    return !this.packPanel.hidden || !this.equipPanel.hidden;
  }

  /** Tab: opens a panel and frees the pointer so it can be clicked, or closes the open one. Closing does not re-lock. */
  togglePanel(which: 'backpack' | 'equipment'): void {
    if (this.isOpen()) {
      this.closePanel();
      return;
    }
    (which === 'equipment' ? this.equipPanel : this.packPanel).hidden = false;
    if (which === 'equipment' && this.last) this.syncEquip(this.last.equip);
    if (document.pointerLockElement) document.exitPointerLock();
  }

  closePanel(): void {
    this.packPanel.hidden = true;
    this.equipPanel.hidden = true;
  }

  /** Clears messages and the panels for a new visit. */
  reset(): void {
    this.messages.textContent = '';
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.closePanel();
    this.fade(0);
    this.box.classList.remove('aboard');
    this.last = null;
    this.lastPack = '';
    this.lastMule = '';
    this.lastVignette = '';
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKey);
    document.removeEventListener('pointerlockchange', this.onLock);
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.box.remove();
  }
}
