import { BUILD_KINDS, BUILD_NAMES } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import { material } from '../geology/materials';
import { el, hex, setText, setTitle } from './dom';
import type { BlockIcons, BuildIcons, Icons } from './itemIcons';
import { itemTitle } from './kitPlay';
import { formatMass } from './pickup';
import type { MenuPhase } from './buildMenu';
import type { BuildHud, CargoLine, HudState } from './session';

const O = T.onFoot;
const G = T.gear;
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

/** "Mule following · 2.7 t · 6 m", "Mule stuck · 23 m", "Can't reach you: waiting · 9 m" (mule path design, 4). */
export function muleText(m: HudState['mule']): string {
  if (m.state === 'Stuck') return `Mule stuck · ${formatDistance(m.dist)}`;
  if (m.state === 'Waiting') return `Can't reach you: waiting · ${formatDistance(m.dist)}`;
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

/** The prompt line while build mode is open, by the build bar's phase. */
export function buildPrompt(phase: MenuPhase): string {
  switch (phase) {
    case 'groups':
      return 'wheel: group · click: open · right-click or B: done';
    case 'pieces':
      return 'wheel: piece · click: choose · right-click: back';
    case 'placing':
      return 'click: place · wheel or R: turn · X: take back · right-click: choose · B: done';
  }
}

/** The key shown on the build strip's cell `i` (0-based): 1 to 9, 0 for the tenth, then − and =. */
export const buildKeyLabel = (i: number): string => (i === 10 ? '−' : i === 11 ? '=' : String((i + 1) % 10));

/** The prompt line: aboard, what E and a click do; on foot, what E or F would do here (in a room E works the hatch first). */
export function promptText(s: Pick<HudState, 'aboard' | 'canBoard' | 'nearBody' | 'bodyAimed' | 'hatch' | 'inRoom' | 'builder' | 'port' | 'storage'> & { build?: BuildHud | null }): string {
  if (s.build) return buildPrompt(s.build.phase);
  if (s.aboard) return 'E: step out · click a screen';
  if (s.hatch && s.inRoom) return 'E: cycle the hatch';
  if (s.port) return 'E: the hold';
  if (s.storage) return 'E: storage unit';
  if (s.canBoard) return 'E: board';
  if (s.hatch) return 'E: cycle the hatch';
  if (s.builder) return 'E: the builder unit';
  if (s.nearBody) return "E: the body's kit";
  if (s.bodyAimed) return 'F: load the body onto the mule';
  return '';
}

/** The room line (base part 1b, 4): the nearest hatch's room, sealed, filling, leaking or out of oxygen. */
export function roomText(r: HudState['room']): string | null {
  if (!r) return null;
  switch (r.status.kind) {
    case 'sealed': return 'Room: sealed';
    case 'filling': return `Room: filling ${pct(r.status.share)}%`;
    case 'empty': return 'No oxygen to fill the room';
    case 'leaks': return `Room: leaks (${formatDistance(r.dist)})`;
    default: return null;
  }
}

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
 * short list; the aimed block and drop under the crosshair; messages; and the vignette. (Tab opens the equipment screen.)
 */
export class Hud {
  private readonly box: HTMLElement;
  private readonly vignette: HTMLElement;
  private readonly fadeEl: HTMLElement;
  private fadeShown = '';
  private readonly o2: Bar;
  private readonly jet: Bar;
  private readonly load: Bar;
  private readonly battery: Bar;
  /** `shown` is the charge bar's last width in percent, -1 while hidden (written only when it changes). */
  private readonly toolSlots: { root: HTMLElement; pic: HTMLImageElement; count: HTMLElement; charge: HTMLElement; shown: number }[] = [];
  private readonly arrows: HTMLElement;
  private readonly arrowEls: { root: HTMLElement; glyph: HTMLElement; text: HTMLElement }[] = [];
  private readonly crew: HTMLElement;
  private readonly muleEl: HTMLElement;
  private readonly packShort: HTMLElement;
  private readonly aimName: HTMLElement;
  /** The survey helmet's reading above the crosshair. */
  private readonly visor: HTMLElement;
  /** BASE AIR while breathing the base's oxygen (base design, 4). */
  private readonly baseAir: HTMLElement;
  /** The nearest hatch's room (base part 1b, 4). */
  private readonly roomLine: HTMLElement;
  /** The block chosen for placing: its picture and the "leaks" badge. */
  private readonly chosen: { root: HTMLElement; pic: HTMLImageElement; badge: HTMLElement };
  private readonly pips: HTMLElement[] = [];
  private readonly aim: HTMLElement;
  private readonly drop: HTMLElement;
  private readonly prompt: HTMLElement;
  private readonly toolText: HTMLElement;
  private readonly messages: HTMLElement;
  private readonly bannerEl: HTMLElement;
  /** Build mode: the strip of module pictures, its cells, the free-building note and the reason under the crosshair. */
  private readonly strip: HTMLElement;
  private readonly freeNote: HTMLElement;
  private readonly cells: { root: HTMLElement; count: HTMLElement }[] = [];
  private readonly buildWhy: HTMLElement;
  /** A click on the strip chose module i. */
  onChooseModule: (i: number) => void = () => {};
  onChooseGroup: (g: number) => void = () => {};
  private lastPack = '';
  private lastVignette = '';
  private timers = new Set<ReturnType<typeof setTimeout>>();

  constructor(root: HTMLElement, private readonly icons: Icons, buildIcons: BuildIcons, private readonly blockIcons: BlockIcons) {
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
      const charge = el('i', 'slot-charge', r);
      charge.hidden = true;
      this.toolSlots.push({ root: r, pic, count: el('span', 'slot-count', r), charge, shown: -1 });
    }
    this.toolText = el('div', 'tool', b);
    this.prompt = el('div', 'prompt', b);
    this.arrows = el('div', 'arrows', b);
    const side = el('div', 'side', b);
    this.crew = el('div', 'crew', side);
    this.muleEl = el('div', 'mule-state', side);
    this.packShort = el('div', 'pack-short', side);
    el('div', 'crosshair', b);
    this.visor = el('div', 'visor', b);
    this.visor.hidden = true;
    this.baseAir = el('div', 'base-air', b, 'BASE AIR');
    this.baseAir.hidden = true;
    this.roomLine = el('div', 'room-line', b);
    this.roomLine.hidden = true;
    const ch = el('div', 'chosen-block', b);
    const cpic = el('img', 'chosen-pic', ch);
    cpic.alt = '';
    this.chosen = { root: ch, pic: cpic, badge: el('span', 'leaks-badge', ch, 'leaks') };
    ch.hidden = true;
    const under = el('div', 'under', b);
    this.drop = el('div', 'drop-aim', under);
    this.aim = el('div', 'aim', under);
    this.aimName = el('span', 'aim-name', this.aim);
    const pips = el('span', 'pips', this.aim);
    for (let i = 0; i < T.blockDig.crackStages; i++) this.pips.push(el('i', 'pip', pips));
    this.buildWhy = el('div', 'build-why', under);
    this.buildWhy.hidden = true;
    this.strip = el('div', 'build-strip', b);
    this.strip.hidden = true;
    this.freeNote = el('div', 'build-free', this.strip, 'Free building');
    BUILD_KINDS.forEach((k, i) => {
      const cell = el('div', 'build-cell', this.strip);
      setTitle(cell, BUILD_NAMES[k]);
      el('span', 'build-key', cell, buildKeyLabel(i));
      const pic = el('img', 'build-pic', cell);
      pic.alt = '';
      if (buildIcons[k]) pic.src = buildIcons[k];
      else {
        // No WebGL: no picture could be drawn, so the name stands in.
        pic.hidden = true;
        el('span', 'build-alt', cell, BUILD_NAMES[k]);
      }
      const count = el('span', 'build-count', cell);
      cell.addEventListener('click', () => this.onChooseModule(i));
      this.cells.push({ root: cell, count });
    });
    this.messages = el('div', 'messages', b);
    this.bannerEl = el('div', 'banner', b);
    this.bannerEl.hidden = true;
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
    this.muleEl.classList.toggle('wait', s.mule.state === 'Waiting');

    // The hands, the belt and the right hand's tool.
    const h = s.hands;
    this.toolSlots.forEach((t, i) => {
      const v = i === 0 ? h.right : i === 1 ? h.left : h.belt[i - 2] ?? null;
      const src = v ? this.icons[v.id] : '';
      if ((t.pic.getAttribute('src') ?? '') !== src) {
        if (src) t.pic.src = src;
        else t.pic.removeAttribute('src');
      }
      if (t.pic.hidden !== !src) t.pic.hidden = !src;
      setTitle(t.root, v ? itemTitle(v) : '');
      setText(t.count, v?.count !== undefined ? String(v.count) : '');
      const shown = v?.charge === undefined ? -1 : pct(v.charge);
      if (shown !== t.shown) {
        t.shown = shown;
        t.charge.hidden = shown < 0;
        if (shown >= 0) t.charge.style.width = `calc(${shown}% - 6px)`;
      }
      t.root.classList.toggle('empty', !v);
      t.root.classList.toggle('chosen', i === 0);
    });
    const r = h.right;
    const tool = r && r.id.startsWith('laser') ? `Laser tier ${s.tier}`
      : r?.id === 'charge' ? `Charges (${r.count}) size ${s.chargeSize}, tier ${s.tier}` : 'Hands free';
    setText(this.toolText, `${tool}${s.selected ? ` · Place ${s.selected.name} (${s.selected.count})` : ''}`);

    // Aboard, the walking bars, tool slots and arrows give way to the cockpit's screens.
    this.box.classList.toggle('aboard', s.aboard);
    const prompt = promptText(s);
    setText(this.prompt, prompt);
    this.prompt.hidden = !prompt;

    this.aim.hidden = !s.aimed;
    if (s.aimed) {
      setText(this.aimName, s.aimed.name);
      this.pips.forEach((p, i) => p.classList.toggle('on', i < s.aimed!.crack));
    }
    this.drop.hidden = !s.drop;
    if (s.drop) setText(this.drop, s.drop);
    this.visor.hidden = !s.visor;
    if (s.visor) setText(this.visor, s.visor);
    this.baseAir.hidden = !s.baseAir;
    const rt = roomText(s.room);
    this.roomLine.hidden = !rt;
    if (rt) {
      setText(this.roomLine, rt);
      this.roomLine.classList.toggle('warn', s.room?.status.kind === 'leaks' || s.room?.status.kind === 'empty');
    }
    const sel = s.selected, c = this.chosen;
    c.root.hidden = !sel;
    if (sel) {
      const src = this.blockIcons[sel.material] ?? '';
      if ((c.pic.getAttribute('src') ?? '') !== src) {
        if (src) c.pic.src = src;
        else c.pic.removeAttribute('src');
      }
      c.pic.hidden = !src;
      c.root.style.background = src ? '' : hex(material(sel.material).color);
      setTitle(c.root, `${sel.name} (${sel.count})${sel.leaks ? ': leaks' : ''}`);
      c.badge.hidden = !sel.leaks;
    }

    const bd = s.build;
    this.box.classList.toggle('building', !!bd);
    this.strip.hidden = !bd;
    this.buildWhy.hidden = !bd?.why;
    if (bd) {
      this.freeNote.hidden = !bd.free;
      if (bd.why) setText(this.buildWhy, bd.why);
      this.cells.forEach((c, i) => {
        c.root.classList.toggle('chosen', i === bd.chosen);
        const n = bd.counts[i];
        setText(c.count, n === null || n === undefined ? '∞' : `×${n}`);
        c.root.classList.toggle('none', n === 0);
      });
    }

    this.syncPack(s);
  }

  private setVignette(s: HudState): void {
    const v = vignetteCss(s.oxygen, s.suffocating);
    const key = `${v.opacity}/${v.background}`;
    if (key === this.lastVignette) return;
    this.lastVignette = key;
    this.vignette.style.opacity = v.opacity;
    this.vignette.style.background = v.background;
  }

  /** The short backpack list follows the cargo; rebuilt only when a stack changed. */
  private syncPack(s: HudState): void {
    const sig = `${lineSig(s.pack)}#${s.selected?.name ?? ''}`;
    if (sig === this.lastPack) return;
    this.lastPack = sig;
    this.packShort.textContent = '';
    s.pack.slice(0, G.packLines).forEach((l) => this.line(this.packShort, l));
    if (s.pack.length > G.packLines) el('div', 'line more', this.packShort, `and ${s.pack.length - G.packLines} more`);
  }

  private line(parent: HTMLElement, l: CargoLine): void {
    const e = el('div', 'line', parent);
    const sw = el('span', 'swatch', e);
    sw.style.background = hex(l.colour);
    el('span', 'line-name', e, stackText(l));
    if (l.keep) {
      el('span', 'keep-mark', e, '★');
      e.classList.add('kept');
    }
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

  /** Clears messages for a new visit. */
  reset(): void {
    this.messages.textContent = '';
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.fade(0);
    this.box.classList.remove('aboard');
    this.box.classList.remove('building');
    this.lastPack = '';
    this.lastVignette = '';
  }

  dispose(): void {
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.box.remove();
  }
}
