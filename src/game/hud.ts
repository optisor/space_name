import { resource } from '../data/resources';
import { TUNING as T } from '../data/tuning';
import { material } from '../geology/materials';
import type { Slot } from '../voxel/inventory';
import type { HudState } from './session';

const O = T.onFoot;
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

/** The ore commodity of a slot key "o:<n>": the planet's commodity n − 1, if it has one. */
function oreId(slot: Slot, commodities: readonly string[]): string | undefined {
  return commodities[Number(slot.key.slice(2)) - 1];
}

/** Material name and count for blocks; commodity name with tonnes to 2 decimals for ore. */
export function slotLabel(slot: Slot, commodities: readonly string[]): string {
  if (slot.key.startsWith('b:')) return `${material(Number(slot.key.slice(2))).name} × ${slot.count}`;
  const id = oreId(slot, commodities);
  return `${id ? `${resource(id).name} ore` : 'Ore'} ${slot.tonnes.toFixed(2)} t`;
}

function slotColour(slot: Slot, commodities: readonly string[]): string {
  if (slot.key.startsWith('b:')) return hex(material(Number(slot.key.slice(2))).color);
  const id = oreId(slot, commodities);
  return id ? hex(resource(id).color) : '#888888';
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

/** Arrow colours: the lander, then each body. */
const LANDER_COLOUR = '#7fd6ff', BODY_COLOUR = '#ff9a6b';

/** The on-foot HUD (on-foot design, 4.7): bars, backpack slots, arrows, crosshair, messages, vignette and the Tab panel. */
export class Hud {
  /** A slot of the Tab panel was clicked. */
  onKeep: (i: number) => void = () => {};
  /** The planet's commodities (ids), for naming and colouring ore slots. */
  commodities: readonly string[] = [];

  private readonly box: HTMLElement;
  private readonly vignette: HTMLElement;
  private readonly o2Fill: HTMLElement;
  private readonly o2Text: HTMLElement;
  private readonly jetFill: HTMLElement;
  private readonly jetBar: HTMLElement;
  private readonly bar: HTMLElement;
  private readonly arrows: HTMLElement;
  private readonly arrowEls: { root: HTMLElement; glyph: HTMLElement; text: HTMLElement }[] = [];
  private readonly crew: HTMLElement;
  private readonly aimName: HTMLElement;
  private readonly pips: HTMLElement[] = [];
  private readonly aim: HTMLElement;
  private readonly prompt: HTMLElement;
  private readonly toolText: HTMLElement;
  private readonly messages: HTMLElement;
  private readonly bannerEl: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly panelList: HTMLElement;
  private slotEls: HTMLElement[] = [];
  private lastPack = '';
  private lastVignette = '';
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private readonly onKey: (e: KeyboardEvent) => void;
  private readonly onLock: () => void;

  constructor(root: HTMLElement) {
    const b = (this.box = el('div', 'hud-layer', root));
    this.vignette = el('div', 'vignette', b);

    const bars = el('div', 'bars', b);
    const o2 = el('div', 'bar o2', bars);
    this.o2Fill = el('div', 'fill', o2);
    this.o2Text = el('span', 'bar-text', o2);
    this.jetBar = el('div', 'bar jet', bars);
    this.jetFill = el('div', 'fill', this.jetBar);
    el('span', 'bar-text', this.jetBar, 'Jet');

    this.bar = el('div', 'slots', b);
    this.toolText = el('div', 'tool', b);
    this.prompt = el('div', 'prompt', b);
    this.arrows = el('div', 'arrows', b);
    this.crew = el('div', 'crew', b);
    el('div', 'crosshair', b);
    this.aim = el('div', 'aim', b);
    this.aimName = el('span', 'aim-name', this.aim);
    const pips = el('span', 'pips', this.aim);
    for (let i = 0; i < T.blockDig.crackStages; i++) this.pips.push(el('i', 'pip', pips));
    this.messages = el('div', 'messages', b);
    this.bannerEl = el('div', 'banner', b);
    this.bannerEl.hidden = true;

    this.panel = el('div', 'pack-panel', b);
    this.panel.hidden = true;
    el('h2', '', this.panel, 'Backpack');
    this.panelList = el('div', 'pack-list', this.panel);
    el('p', 'pack-hint', this.panel, 'Click a slot to mark it keep: kept items stay with you when the lander unloads. Tab or Esc closes.');

    this.onKey = (e) => {
      if (e.code === 'Escape' && this.isOpen()) this.closePanel();
    };
    // Clicking the view takes the pointer lock back: the panel is done with.
    this.onLock = () => {
      if (document.pointerLockElement) this.closePanel();
    };
    window.addEventListener('keydown', this.onKey);
    document.addEventListener('pointerlockchange', this.onLock);
  }

  /** Shows the state; text and styles change in place, slots are rebuilt only when their contents change. */
  update(s: HudState): void {
    setText(this.o2Text, oxygenText(s.oxygen));
    this.o2Fill.style.width = `${pct(s.oxygen)}%`;
    this.o2Fill.parentElement!.classList.toggle('low', s.oxygen < O.lowOxygen);
    this.jetFill.style.width = `${pct(s.jet)}%`;
    this.jetBar.classList.toggle('locked', s.jetLocked);

    this.setVignette(s);

    // Arrows: the lander, then one per body.
    const targets = [{ ...s.lander, colour: LANDER_COLOUR }, ...s.bodies.map((t) => ({ ...t, colour: BODY_COLOUR }))];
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
    setText(this.toolText, s.tool === 'laser' ? `Laser tier ${s.tier}` : `Charges size ${s.chargeSize}, tier ${s.tier}`);

    const prompt = s.aboard ? 'E: step out' : s.canBoard ? 'E: board' : s.nearBody ? 'E: take backpack' : '';
    setText(this.prompt, prompt);
    this.prompt.hidden = !prompt;

    this.aim.hidden = !s.aimed;
    if (s.aimed) {
      setText(this.aimName, s.aimed.name);
      this.pips.forEach((p, i) => p.classList.toggle('on', i < s.aimed!.crack));
    }

    this.syncSlots(s);
  }

  private setVignette(s: HudState): void {
    const v = vignetteCss(s.oxygen, s.suffocating);
    const key = `${v.opacity}/${v.background}`;
    if (key === this.lastVignette) return;
    this.lastVignette = key;
    this.vignette.style.opacity = v.opacity;
    this.vignette.style.background = v.background;
  }

  /** The bar and the panel list follow the pack; rebuilt only when a slot's contents or keep mark changed. */
  private syncSlots(s: HudState): void {
    const sig = s.pack.map((p) => (p ? `${p.key}:${p.count}:${p.tonnes.toFixed(2)}:${p.keep ? 1 : 0}` : '-')).join('|');
    if (sig !== this.lastPack) {
      this.lastPack = sig;
      this.bar.textContent = '';
      this.panelList.textContent = '';
      this.slotEls = [];
      s.pack.forEach((slot, i) => {
        this.slotEls.push(this.slot(this.bar, slot, false, i));
        this.slot(this.panelList, slot, true, i);
      });
    }
    // The material chosen for placing has a light border.
    this.slotEls.forEach((e, i) => e.classList.toggle('chosen', !!s.selected && s.pack[i]?.key === `b:${s.selected}` && this.firstOf(s, i)));
  }

  /** Only the first slot of the chosen material is outlined. */
  private firstOf(s: HudState, i: number): boolean {
    return s.pack.findIndex((p) => p?.key === s.pack[i]?.key) === i;
  }

  private slot(parent: HTMLElement, slot: Slot | null, panel: boolean, i: number): HTMLElement {
    const e = el(panel ? 'button' : 'div', slot ? 'slot' : 'slot empty', parent);
    if (!slot) return e;
    const sw = el('span', 'swatch', e);
    sw.style.background = slotColour(slot, this.commodities);
    if (panel) {
      el('span', 'slot-name', e, slotLabel(slot, this.commodities));
      el('span', 'keep-mark', e, slot.keep ? '★ keep' : 'keep?');
      e.tabIndex = -1;
      e.onclick = () => this.onKeep(i);
    } else {
      el('span', 'slot-count', e, slot.key.startsWith('b:') ? String(slot.count) : slot.tonnes.toFixed(1));
      if (slot.keep) el('span', 'keep-mark', e, '★');
    }
    if (slot.keep) e.classList.add('kept');
    return e;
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
    return !this.panel.hidden;
  }

  /** Tab: opens the backpack panel and frees the pointer so slots can be clicked, or closes it. Closing does not re-lock. */
  togglePanel(): void {
    if (this.isOpen()) this.closePanel();
    else {
      this.panel.hidden = false;
      if (document.pointerLockElement) document.exitPointerLock();
    }
  }

  closePanel(): void {
    this.panel.hidden = true;
  }

  /** Clears messages and the panel for a new visit. */
  reset(): void {
    this.messages.textContent = '';
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.closePanel();
    this.lastPack = '';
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
