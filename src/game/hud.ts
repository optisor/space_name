import { TUNING as T } from '../data/tuning';
import type { Icons } from './itemIcons';
import { itemTitle } from './kitPlay';
import { formatMass } from './pickup';
import type { CargoLine, HudState } from './session';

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
const lineSig = (ls: readonly CargoLine[]) => ls.map((l) => `${l.name}:${l.count}:${l.kg.toFixed(1)}:${l.keep ? 1 : 0}`).join('|');

/** A bar with a fill and a label. */
interface Bar { root: HTMLElement; fill: HTMLElement; text: HTMLElement }

/** The slot row's labels: the right hand, the left hand and the belt (equipment design, 4). */
const SLOT_LABELS = ['R', 'L', '1', '2', '3', '4'] as const;

/**
 * The on-foot HUD (on-foot design, 4.7; gear design; equipment design, 4): bars for oxygen, jetpack, suit load and the
 * laser's pack; the hands and the belt; arrows to the lander, the mule and bodies; the mule's state; the backpack as a
 * short list; the aimed block and drop under the crosshair; messages; the vignette; and the backpack list opened with Tab.
 */
export class Hud {
  /** A backpack stack's keep mark was clicked. */
  onKeep: (i: number) => void = () => {};

  private readonly box: HTMLElement;
  private readonly vignette: HTMLElement;
  private readonly fadeEl: HTMLElement;
  private fadeShown = '';
  private readonly o2: Bar;
  private readonly jet: Bar;
  private readonly load: Bar;
  private readonly battery: Bar;
  private readonly toolSlots: { root: HTMLElement; pic: HTMLImageElement; count: HTMLElement; charge: HTMLElement }[] = [];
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
  private readonly packPanel: HTMLElement;
  private readonly packList: HTMLElement;
  private readonly muleList: HTMLElement;
  private readonly muleHead: HTMLElement;
  private lastPack = '';
  private lastMule = '';
  private lastVignette = '';
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private readonly onKey: (e: KeyboardEvent) => void;
  private readonly onLock: () => void;

  constructor(root: HTMLElement, private readonly icons: Icons) {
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
    for (const label of SLOT_LABELS) {
      const r = el('div', 'slot', slots);
      el('span', 'slot-key', r, label);
      const pic = el('img', 'slot-pic', r);
      pic.alt = '';
      pic.hidden = true;
      this.toolSlots.push({ root: r, pic, count: el('span', 'slot-count', r), charge: el('i', 'slot-charge', r) });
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

    this.packPanel = el('div', 'pack-panel', b);
    this.packPanel.hidden = true;
    el('h2', '', this.packPanel, 'Backpack');
    this.packList = el('div', 'pack-list', this.packPanel);
    this.muleHead = el('h3', '', this.packPanel, 'Mule');
    this.muleList = el('div', 'pack-list', this.packPanel);
    el('p', 'pack-hint', this.packPanel, 'Click a stack to mark it keep: kept items stay with you when the lander unloads. Tab or Esc closes.');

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

  /** Shows the state; text and styles change in place, lists are rebuilt only when their contents change. */
  update(s: HudState): void {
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

    // The hands, the belt and the right hand's tool.
    const h = s.hands;
    this.toolSlots.forEach((t, i) => {
      const v = i === 0 ? h.right : i === 1 ? h.left : h.belt[i - 2] ?? null;
      const src = v ? this.icons[v.id] : '';
      if ((t.pic.getAttribute('src') ?? '') !== src) {
        if (src) t.pic.src = src;
        else t.pic.removeAttribute('src');
      }
      t.pic.hidden = !src;
      t.root.title = v ? itemTitle(v) : '';
      setText(t.count, v?.count !== undefined ? String(v.count) : '');
      t.charge.hidden = v?.charge === undefined;
      if (v?.charge !== undefined) t.charge.style.width = `calc(${pct(v.charge)}% - 6px)`;
      t.root.classList.toggle('empty', !v);
      t.root.classList.toggle('chosen', i === 0);
    });
    const r = h.right;
    const tool = r && r.id.startsWith('laser') ? `Laser tier ${s.tier}`
      : r?.id === 'charge' ? `Charges (${r.count}) size ${s.chargeSize}, tier ${s.tier}` : 'Hands free';
    setText(this.toolText, `${tool}${s.selected ? ` · Place ${s.selected.name} (${s.selected.count})` : ''}`);

    // Aboard, the walking bars, tool slots and arrows give way to the cockpit's screens.
    this.box.classList.toggle('aboard', s.aboard);
    const prompt = s.aboard ? 'E: step out · click a screen' : s.canBoard ? 'E: board' : s.nearBody ? 'E: take from the backpack' : '';
    setText(this.prompt, prompt);
    this.prompt.hidden = !prompt;

    this.aim.hidden = !s.aimed;
    if (s.aimed) {
      setText(this.aimName, s.aimed.name);
      this.pips.forEach((p, i) => p.classList.toggle('on', i < s.aimed!.crack));
    }
    this.drop.hidden = !s.drop;
    if (s.drop) setText(this.drop, s.drop);

    this.syncLists(s);
    // Boarding closes the backpack list.
    if (s.aboard && !this.packPanel.hidden) this.closePanel();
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
    return !this.packPanel.hidden;
  }

  /** Tab: opens the backpack list and frees the pointer so it can be clicked, or closes it. Closing does not re-lock. */
  togglePanel(): void {
    if (this.isOpen()) {
      this.closePanel();
      return;
    }
    this.packPanel.hidden = false;
    if (document.pointerLockElement) document.exitPointerLock();
  }

  closePanel(): void {
    this.packPanel.hidden = true;
  }

  /** Clears messages and the panels for a new visit. */
  reset(): void {
    this.messages.textContent = '';
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.closePanel();
    this.fade(0);
    this.box.classList.remove('aboard');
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
