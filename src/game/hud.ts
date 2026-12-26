import type { PilotMode } from './shuttlePilot';
import { BUILD_GROUPS, BUILD_KINDS, BUILD_NAMES, type BuildKind } from '../data/modules';
import { TUNING as T } from '../data/tuning';
import { material } from '../geology/materials';
import { el, hex, setText, setTitle } from './dom';
import { GlassGauges } from './glassGauges';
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
  if (m.state === 'Aboard') return 'Mule in the ship';
  if (m.state === 'Tipped') return `Mule tipped over · ${formatDistance(m.dist)}`;
  if (m.state === 'Gust') return `Mule waiting out the gust · ${formatDistance(m.dist)}`;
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

/** The prompt line while a piece is moving (edit and big lift, 3). */
export const MOVE_PROMPT = 'click: set down · wheel or R: turn · right-click or Esc: put back';

const aimTags = new Map<BuildKind, string>();

/** The tag under the crosshair naming the built piece aimed at in build mode (edit and big lift, 1): made once a kind. */
export function aimTag(kind: BuildKind): string {
  let t = aimTags.get(kind);
  if (t === undefined) aimTags.set(kind, (t = `${BUILD_NAMES[kind]} · X: take back${kind === 'rail' ? '' : ' · M: move'}`));
  return t;
}

/** The prompt line while build mode is open, by the build bar's phase; the moving prompt while a piece is moving. */
export function buildPrompt(phase: MenuPhase, moving = false): string {
  if (moving) return MOVE_PROMPT;
  switch (phase) {
    case 'groups':
      return 'wheel: group · click: open · right-click or B: done';
    case 'pieces':
      return 'wheel: piece · click: choose · right-click: back';
    case 'placing':
      return 'click: place · wheel or R: turn · X: take back · right-click: choose · B: done';
  }
}

/**
 * The prompt line: aboard, what E and a click do; on foot, what E or F would do here, in whatE's order (a piece's screen
 * looked at first, then in a room the hatch).
 */
export function promptText(s: Pick<HudState, 'aboard' | 'canBoard' | 'nearBody' | 'bodyAimed' | 'wreck' | 'hatch' | 'inRoom' | 'builder' | 'port' | 'screen' | 'muleTipped' | 'dusty' | 'dropF'> & { shipWreck?: boolean; build?: BuildHud | null; flying?: boolean; auto?: PilotMode | 'can' | null; mend?: string | null; call?: string | null; miner?: string | null; heap?: boolean }): string {
  if (s.build) return buildPrompt(s.build.phase, !!s.build.moving);
  const auto = s.auto ? ' · P O: autopilot' : '';
  if (s.auto && s.auto !== 'can') return `Autopilot: ${s.auto === 'fast' ? 'fast' : 'saving fuel'} · any flying key: you fly · V: view`;
  if (s.flying) return `Space: engine · W S A D: tilt · Q E: turn${auto} · L: lights · V: view`;
  if (s.aboard && s.call) return `${s.call} · E: step out`;
  if (s.aboard) return `E: step out · click a screen · hold Space: take off${auto} · V: look from outside`;
  if (s.mend) return s.mend;
  if (s.screen && !s.port) return `E: ${s.screen}`;
  if (s.hatch && s.inRoom) return 'E: cycle the hatch';
  if (s.port) return 'E: the hold';
  if (s.muleTipped) return 'E: right the mule';
  if (s.dusty) return 'E: wipe the dust off the panels';
  if (s.heap) return 'E: the heap';
  if (s.canBoard) return 'E: board';
  if (s.miner) return s.miner;
  if (s.hatch) return 'E: cycle the hatch';
  if (s.builder) return 'E: the builder unit';
  if (s.nearBody) return "E: the body's kit";
  if (s.shipWreck) return 'E: take what is in the wreck';
  if (s.wreck) return 'E: search the probe';
  if (s.bodyAimed) return 'F: load the body onto the mule';
  return s.dropF ?? '';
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
  /** The readings on the helmet's glass, in place of the bars while you look out of one (helmet design). */
  private readonly gaugesLeft: GlassGauges;
  private readonly gaugesRight: GlassGauges;
  /** What rides on the glass and lags behind the head. */
  private readonly onGlass: HTMLElement[] = [];
  private swayShown = '0px 0px';
  private readonly fadeEl: HTMLElement;
  private fadeShown = '';
  private readonly o2: Bar;
  private readonly jet: Bar;
  private readonly load: Bar;
  private readonly battery: Bar;
  /** The radiation dose (day and night design, 9), shown while there is any. */
  private readonly dose: Bar;
  /** `shown` is the charge bar's last width in percent, -1 while hidden (written only when it changes). */
  private readonly toolSlots: { root: HTMLElement; pic: HTMLImageElement; count: HTMLElement; charge: HTMLElement; shown: number }[] = [];
  private readonly arrows: HTMLElement;
  private readonly arrowEls: { root: HTMLElement; glyph: HTMLElement; text: HTMLElement }[] = [];
  private readonly crew: HTMLElement;
  private readonly muleEl: HTMLElement;
  /** The work for others on this world, a line each (contracts design). */
  private readonly workBox: HTMLElement;
  private readonly workEls: HTMLElement[] = [];
  /** The lender's line (leasing design). */
  private readonly billEl: HTMLElement;
  private readonly packShort: HTMLElement;
  private readonly aimName: HTMLElement;
  /** The survey helmet's reading above the crosshair. */
  private readonly visor: HTMLElement;
  /** BASE AIR while breathing the base's oxygen (base design, 4). */
  private readonly baseAir: HTMLElement;
  /** The nearest hatch's room (base part 1b, 4). */
  private readonly roomLine: HTMLElement;
  /** The sky chip: local time and the next sunrise or sunset (day and night design, 8). */
  private readonly skyEl: HTMLElement;
  /** The forecast chip: bad weather now or soon, and eclipses (day and night design, 8). */
  private readonly forecastEl: HTMLElement;
  /** The block chosen for placing: its picture and the "leaks" badge. */
  private readonly chosen: { root: HTMLElement; pic: HTMLImageElement; badge: HTMLElement };
  private readonly pips: HTMLElement[] = [];
  private readonly aim: HTMLElement;
  private readonly drop: HTMLElement;
  private readonly prompt: HTMLElement;
  private readonly toolText: HTMLElement;
  private readonly messages: HTMLElement;
  private readonly bannerEl: HTMLElement;
  /** Build mode: the two-row bar (groups on top, the group's pieces below), the placing cell, the free-building note and the reason under the crosshair. */
  private readonly bar: HTMLElement;
  private readonly freeNote: HTMLElement;
  private readonly groupRow: HTMLElement;
  private readonly pieceRow: HTMLElement;
  private readonly groupCells: HTMLElement[] = [];
  /** One per build kind; `group` and `idx` place it in BUILD_GROUPS, `kind` indexes BUILD_KINDS. */
  private readonly pieceCells: { root: HTMLElement; count: HTMLElement; group: number; idx: number; kind: number }[] = [];
  private readonly placeCell: { root: HTMLElement; pic: HTMLImageElement; alt: HTMLElement; name: HTMLElement; count: HTMLElement };
  private readonly buildWhy: HTMLElement;
  /** The aimed piece's name and keys under the crosshair (edit and big lift, 1). */
  private readonly buildTag: HTMLElement;
  private readonly buildIcons: BuildIcons;
  /** A click on a group cell. */
  onChooseGroup: (g: number) => void = () => {};
  /** A click on a piece cell: its index within the current group. */
  onChoosePiece: (i: number) => void = () => {};
  private lastPack = '';
  private lastVignette = '';
  private timers = new Set<ReturnType<typeof setTimeout>>();

  constructor(root: HTMLElement, private readonly icons: Icons, buildIcons: BuildIcons, private readonly blockIcons: BlockIcons) {
    this.buildIcons = buildIcons;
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
    this.dose = bar('dose');
    this.dose.root.hidden = true;
    this.gaugesLeft = new GlassGauges(b, 'left', ['air', 'jet', 'dose']);
    this.gaugesRight = new GlassGauges(b, 'right', ['load', 'laser']);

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
    this.skyEl = el('div', 'sky-clock', side);
    this.skyEl.hidden = true;
    this.forecastEl = el('div', 'sky-clock forecast', side);
    this.forecastEl.hidden = true;
    this.crew = el('div', 'crew', side);
    this.muleEl = el('div', 'mule-state', side);
    this.workBox = el('div', 'work-lines', side);
    this.billEl = el('div', 'bill-line', side);
    this.billEl.hidden = true;
    this.packShort = el('div', 'pack-short', side);
    this.onGlass.push(this.gaugesLeft.root, this.gaugesRight.root, slots, this.toolText, this.arrows, side);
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
    this.buildTag = el('div', 'build-tag', under);
    this.buildTag.hidden = true;
    this.buildWhy = el('div', 'build-why', under);
    this.buildWhy.hidden = true;
    this.bar = el('div', 'build-bar', b);
    this.bar.hidden = true;
    this.freeNote = el('div', 'build-free', this.bar, 'Free building');
    this.groupRow = el('div', 'build-row build-groups', this.bar);
    this.pieceRow = el('div', 'build-row build-pieces', this.bar);
    BUILD_GROUPS.forEach((g, gi) => {
      const cell = this.makeCell(this.groupRow, 'build-cell build-group', g.kinds[0], g.name);
      cell.addEventListener('click', () => this.onChooseGroup(gi));
      this.groupCells.push(cell);
    });
    BUILD_GROUPS.forEach((g, gi) => g.kinds.forEach((k, idx) => {
      const cell = this.makeCell(this.pieceRow, 'build-cell', k, BUILD_NAMES[k]);
      cell.hidden = true;
      const count = el('span', 'build-count', cell);
      cell.addEventListener('click', () => this.onChoosePiece(idx));
      this.pieceCells.push({ root: cell, count, group: gi, idx, kind: BUILD_KINDS.indexOf(k) });
    }));
    const pc = this.makeCell(this.bar, 'build-cell build-place', BUILD_KINDS[0], '');
    pc.hidden = true;
    this.placeCell = {
      root: pc, pic: pc.querySelector('.build-pic') as HTMLImageElement, alt: pc.querySelector('.build-alt') as HTMLElement,
      name: pc.querySelector('.build-name') as HTMLElement, count: el('span', 'build-count', pc),
    };
    this.messages = el('div', 'messages', b);
    this.bannerEl = el('div', 'banner', b);
    this.bannerEl.hidden = true;
  }

  /** A bar cell: the kind's picture (its name stands in without WebGL) and a small name under it. */
  private makeCell(parent: HTMLElement, cls: string, kind: (typeof BUILD_KINDS)[number], name: string): HTMLElement {
    const cell = el('div', cls, parent);
    setTitle(cell, name);
    const pic = el('img', 'build-pic', cell);
    pic.alt = '';
    const alt = el('span', 'build-alt', cell, name);
    const nm = el('span', 'build-name', cell, name);
    this.setCellPic(pic, alt, nm, kind);
    return cell;
  }

  private setCellPic(pic: HTMLImageElement, alt: HTMLElement, nm: HTMLElement, kind: (typeof BUILD_KINDS)[number]): void {
    const src = this.buildIcons[kind];
    if (src) {
      if (pic.getAttribute('src') !== src) pic.src = src;
    } else pic.removeAttribute('src');
    pic.hidden = !src;
    alt.hidden = !!src;
    nm.hidden = !src;
  }

  /** The gauges on the glass, while there is a helmet before your eyes. */
  private setGauges(s: HudState, load: number, dose: number): void {
    const tier = s.helmet ?? 0;
    this.box.classList.toggle('helmeted', tier > 0);
    this.box.classList.toggle('close-up', !!s.closeUp);
    for (let i = 1; i <= T.helmet.glass.length; i++) this.box.classList.toggle(`helmet-${i}`, tier === i);
    if (!tier) return this.sway(0, 0);
    const swap = s.swapping > 0, L = this.gaugesLeft, R = this.gaugesRight;
    L.set('air', { share: s.oxygen, text: `${pct(s.oxygen)}%`, state: s.oxygen < O.lowOxygen ? 'low' : '' });
    L.set('jet', { share: s.jet, text: `${pct(s.jet)}%`, state: s.jetLocked ? 'locked' : '' });
    L.set('dose', { share: dose, text: `${pct(dose)}%`, state: dose < 0.005 ? 'hidden' : dose >= 0.75 ? 'low' : '' });
    R.set('load', { share: load, text: `${Math.round(s.suitKg)} kg`, state: load > 1 ? 'low' : load > G.loadFree ? 'heavy' : '' });
    R.set('laser', { share: swap ? s.swapping : s.battery, text: swap ? 'Swap' : `${pct(s.battery)}%`, state: !swap && s.battery <= G.batteryWarn ? 'low' : '' });
  }

  /** The readings lag behind the turn of the head, px at 1080 lines. */
  sway(x: number, y: number): void {
    const k = (window.innerHeight || 1080) / 1080, t = `${(x * k).toFixed(1)}px ${(y * k).toFixed(1)}px`.replace(/-0\.0px/g, '0.0px');
    if (t === this.swayShown) return;
    this.swayShown = t;
    for (const e of this.onGlass) e.style.translate = t;
  }

  /** Shows the state; text and styles change in place, lists are rebuilt only when their contents change. */
  update(s: HudState): void {
    setText(this.o2.text, oxygenText(s.oxygen));
    this.o2.fill.style.width = `${pct(s.oxygen)}%`;
    this.o2.root.classList.toggle('low', s.oxygen < O.lowOxygen);
    const dose = s.dose ?? 0;
    this.dose.root.hidden = dose < 0.005;
    if (dose >= 0.005) {
      setText(this.dose.text, `Radiation ${pct(dose)}%`);
      this.dose.fill.style.width = `${Math.min(100, pct(dose))}%`;
      this.dose.root.classList.toggle('low', dose >= 0.75);
    }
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

    this.setGauges(s, share, dose);
    this.setVignette(s);

    // Arrows: the lander, the mule, then one per body.
    const targets = [{ ...s.lander, colour: LANDER_COLOUR }, ...(s.mule.state === 'Aboard' ? [] : [{ dist: s.mule.dist, bearing: s.mule.bearing, colour: MULE_COLOUR }]),
      ...s.bodies.map((t) => ({ ...t, colour: BODY_COLOUR })), ...(s.pod ? [{ ...s.pod, colour: '#4fd27a' }] : []), ...(s.work ?? []).flatMap((w) => (w.to ? [{ ...w.to, colour: '#d79bff' }] : []))];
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

    const work = s.work ?? [];
    while (this.workEls.length < work.length) this.workEls.push(el('div', '', this.workBox));
    this.workBox.hidden = !work.length;
    this.workEls.forEach((e, i) => {
      e.hidden = !work[i];
      if (!work[i]) return;
      setText(e, work[i].text);
      e.classList.toggle('late', work[i].late);
    });

    this.billEl.hidden = !s.bill;
    if (s.bill) {
      setText(this.billEl, s.bill.text);
      this.billEl.classList.toggle('warn', s.bill.warn);
    }

    setText(this.crew, `Crew ${s.crewLeft}${s.hurt ? ' · you are hurt' : ''}`);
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
    this.forecastEl.hidden = !s.forecast;
    if (s.forecast) {
      setText(this.forecastEl, s.forecast.text);
      this.forecastEl.classList.toggle('warn', s.forecast.warn);
    }
    this.skyEl.hidden = !s.sky;
    if (s.sky) {
      setText(this.skyEl, s.sky.text);
      setTitle(this.skyEl, s.sky.title);
      this.skyEl.classList.toggle('night', s.sky.night);
    }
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
    this.bar.hidden = !bd;
    this.box.classList.toggle('build-rows', !!bd && bd.phase !== 'placing');
    this.box.classList.toggle('build-placing', bd?.phase === 'placing');
    this.buildWhy.hidden = !bd?.why;
    this.buildTag.hidden = !bd?.tag;
    if (bd) {
      if (bd.why) setText(this.buildWhy, bd.why);
      if (bd.tag) setText(this.buildTag, bd.tag);
      const placing = bd.phase === 'placing';
      this.groupRow.hidden = placing;
      this.pieceRow.hidden = placing;
      this.freeNote.hidden = !bd.free || placing;
      this.groupRow.classList.toggle('dim', bd.phase === 'pieces');
      this.pieceRow.classList.toggle('dim', bd.phase === 'groups');
      for (let g = 0; g < this.groupCells.length; g++) {
        const c = this.groupCells[g];
        c.classList.toggle('selected', bd.phase === 'groups' && g === bd.group);
        c.classList.toggle('marked', bd.phase === 'pieces' && g === bd.group);
      }
      for (const c of this.pieceCells) {
        const show = c.group === bd.group;
        c.root.hidden = !show;
        if (!show) continue;
        c.root.classList.toggle('selected', bd.phase === 'pieces' && c.idx === bd.piece);
        const n = bd.counts[c.kind];
        setText(c.count, n === null || n === undefined ? '∞' : `×${n}`);
        c.root.classList.toggle('none', n === 0);
      }
      const pl = this.placeCell;
      pl.root.hidden = !placing;
      if (placing && bd.chosen >= 0) {
        const k = BUILD_KINDS[bd.chosen];
        setTitle(pl.root, BUILD_NAMES[k]);
        setText(pl.name, BUILD_NAMES[k]);
        setText(pl.alt, BUILD_NAMES[k]);
        this.setCellPic(pl.pic, pl.alt, pl.name, k);
        // A moving piece is not taken from the kit: no count.
        const n = bd.counts[bd.chosen];
        pl.count.hidden = !!bd.moving;
        setText(pl.count, n === null || n === undefined ? '∞' : `×${n}`);
        pl.root.classList.toggle('none', n === 0 && !bd.moving);
      }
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
