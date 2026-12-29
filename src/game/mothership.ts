import { PLANET_TYPES, type PlanetTypeId } from '../data/planetTypes';
import type { PlanetData } from '../planetgen/generate';
import { waterOf } from './baseCost';
import { Cargo } from './cargo';
import { resource } from '../data/resources';
import type { Report } from './groundSurvey';
import { DescentMap, placeWords, type DescentPlaces } from './descentMap';
import type { BlockIcons, Icons, OreIcons } from './itemIcons';
import { monthOf, type Market } from './market';
import { formatMass, type ItemKind } from './mass';
import { STORE_ORES } from './oreNames';
import { itemColour, itemName } from './pickup';
import { jobsHtml, type JobCard } from './workCards';
import { licenceCost, limitOf, type Laws } from './laws';
import type { FlightLine } from './office';
import { credits, sellWare, waresIn } from './trade';

/** The three cargoes aboard: the mothership's stores, and the lander's hold and locker. */
export interface Aboard { stores: Cargo; hold: Cargo; locker: Cargo }

/** Moves up to `n` of stack `i` of the stores into the lander: tools into its locker, all else into its hold as it fits. */
export function loadLander(a: Aboard, i: number, n: number): { moved: number; full: boolean } {
  const s = a.stores.stacks[i];
  if (!s) return { moved: 0, full: false };
  const want = Math.min(n, s.count), moved = a.stores.moveSome(i, want, s.item.kind === 'item' ? a.locker : a.hold);
  return { moved, full: moved < want };
}

/** Moves up to `n` of stack `i` of the hold or the locker back into the stores. */
export function unloadLander(a: Aboard, from: 'hold' | 'locker', i: number, n: number): number {
  return a[from].moveSome(i, n, a.stores);
}

/** Turns water in the stores, ice and ore alike, into fuel until `room` t are made or none is left; returns t made. */
export function fuelFromWater(stores: Cargo, room: number): number {
  let made = 0;
  for (let i = 0; i < stores.stacks.length;) {
    const s = stores.stacks[i], share = waterOf(s.item, STORE_ORES), each = ((s.kg / s.count) * share) / 1000;
    if (share <= 0 || room - made < each) {
      i++;
      continue;
    }
    const n = Math.min(s.count, Math.floor((room - made) / each + 1e-9)), all = n === s.count;
    made += (stores.takeAt(i, n) * share) / 1000;
    if (!all) i++;
  }
  return made;
}
/** t of water in the stores. */
export const waterIn = (stores: Cargo): number => stores.stacks.reduce((n, s) => n + (s.kg * waterOf(s.item, STORE_ORES)) / 1000, 0);

/** Moves every block and all ore (no equipment) from one store to the other. */
export const moveGoods = (from: Cargo, to: Cargo): number => {
  const kg = from.kg();
  from.moveInto(to, true, (it) => it.kind !== 'item');
  return kg - from.kg();
};

export interface Pictures { blocks: BlockIcons; ores: OreIcons; items: Icons }
/** What her screen shows of herself, and may do with her. */
export interface HerSelf { fuel: number; tank: number; reach: number; addFuel(t: number): void }
/** One of your shuttles as her screen shows it. */
/** A shuttle as its card shows it; `rented`: from the flight office, so a wreck goes back at the dock and is not mended. */
export interface ShuttleCard { n: number; name: string; picture: string; holdKg: number; seats: number; wrecked: boolean; flies: boolean; rented: boolean }

/** The small line under a shuttle's card: its hold, or what becomes of its wreck. */
export const shuttleLine = (s: ShuttleCard): string =>
  !s.wrecked ? formatMass(s.holdKg) : s.rented ? 'Goes back to the flight office at the dock' : 'Wrecked: the station mends it';
/** One of the crew as her screen shows them; `does`: what their trade gives, or ''. */
export interface CrewCard { name: string; picture: string; trade: string; does: string; hurt: number; next: boolean }
export interface MothershipHost {
  /** The world she circles. */
  planet: string;
  name: string;
  /** Its surface and what is yours there. */
  open(id: string): Promise<{ p: PlanetData; own: DescentPlaces }>;
  aboard: Aboard;
  crew: number;
  her: HerSelf;
  /** Your shuttles, for picking which one goes down; `use` says why not, or null. */
  shuttles(): ShuttleCard[];
  use(n: number): string | null;
  /** Your crew, for picking who goes down with it; the same. */
  team(): CrewCard[];
  lead(i: number): string | null;
  /** Something moved between the stores. */
  changed(): void;
  /** The work for others you have taken on (contracts design). */
  work(): JobCard[];
  /** Your survey of this world's ground (survey design), or null. */
  survey(): Report | null;
  pictures: Pictures;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const typeOfId = (id: string) => PLANET_TYPES[id.split('-')[0] as PlanetTypeId];
const css = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const RANK = { block: 0, ore: 1, item: 2 } as const;
const MAN = '<svg viewBox="0 0 20 24" width="17" height="20" aria-hidden="true"><path fill="#dfe6f2" d="M3 24v-6a7 5 0 0 1 14 0v6z"/><circle cx="10" cy="8" r="7" fill="#dfe6f2"/><rect x="5" y="5" width="10" height="6" rx="3" fill="#2d6f9c"/></svg>';
const men = (n: number) => `<span class="crew" title="${n} of the crew alive">${MAN.repeat(n)}</span>`;
const bar = (key: string) => `<div class="hold-bar" data-bar="${key}"><i></i></div>`;

const pictureOf = (pictures: Pictures, it: ItemKind): string =>
  it.kind === 'block' ? pictures.blocks[it.material] ?? '' : it.kind === 'item' ? pictures.items[it.id] : pictures.ores[STORE_ORES[it.slot - 1]] ?? '';

/** What a move of any number of a stack asks for. */
const many = (e: MouseEvent): number => (e.shiftKey ? Infinity : 1);
const HOW = 'click: move one · Shift: all · right-click: throw it out';

/**
 * A right click in orbit or at the station (throwing away design): all of a stack goes out into space, for good. Until
 * something else is said, a button takes it back. Equipment stays aboard.
 */
export function throwToSpace(from: Cargo, i: number, note: HTMLElement, changed: () => void): void {
  const s = from.stacks[i];
  if (!s) return;
  if (s.item.kind === 'item') return void (note.textContent = 'Equipment stays aboard.');
  const out = new Cargo(Infinity), kg = s.kg, name = itemName(s.item, STORE_ORES);
  from.moveSome(i, s.count, out);
  changed();
  note.textContent = `${name}, ${formatMass(kg)}, thrown out into space. `;
  const b = note.ownerDocument.createElement('button');
  b.type = 'button';
  b.className = 'link';
  b.textContent = 'Take it back';
  b.onclick = () => {
    const { left } = out.moveInto(from, true);
    changed();
    note.textContent = left ? `No room for ${left} of it.` : 'Taken back.';
  };
  note.append(b);
}

/** Fills a box with a picture for each stack; a click moves one, with Shift all of it, a right click throws it out. */
function fillTiles<K extends string>(el: HTMLElement, pictures: Pictures, from: { cargo: Cargo; key: K }[], none: string, move: (key: K, i: number, n: number) => void, toss: (cargo: Cargo, i: number) => void): void {
  const list = from.flatMap(({ cargo, key }) => cargo.stacks.map((s, i) => ({ s, i, key })));
  list.sort((x, y) => RANK[x.s.item.kind] - RANK[y.s.item.kind] || itemName(x.s.item, STORE_ORES).localeCompare(itemName(y.s.item, STORE_ORES)));
  el.innerHTML = list.map(({ s }) => {
    const src = pictureOf(pictures, s.item), name = itemName(s.item, STORE_ORES);
    return `<button type="button" title="${esc(name)} · ${s.count} · ${formatMass(s.kg)}">${src ? `<img src="${src}" alt="">` : `<i style="background:${css(itemColour(s.item, STORE_ORES))}"></i>`}<b>${s.count}</b><small>${esc(name.replace(/ (block|ore)$/, ''))}</small></button>`;
  }).join('') || `<p class="muted">${none}</p>`;
  el.querySelectorAll<HTMLButtonElement>('button').forEach((b, n) => {
    const { key, i } = list[n];
    b.onclick = (e) => move(key, i, many(e));
    b.oncontextmenu = (e) => {
      e.preventDefault();
      toss(from.find((f) => f.key === key)!.cargo, i);
    };
  });
}

/** What you have taken on, as pictures; nothing when there is none. */
function drawJobs(root: HTMLElement, list: JobCard[]): void {
  root.querySelector('[data-jobs]')!.innerHTML = list.length ? `<h3>Your work</h3>${jobsHtml(list)}` : '';
}

/** Her hold and her tank as two bars. */
function drawHer(root: HTMLElement, stores: Cargo, her: HerSelf): void {
  const set = (key: string, text: string, share: number) => {
    root.querySelector(`[data-is="${key}"]`)!.textContent = text;
    const b = root.querySelector<HTMLElement>(`[data-bar="${key}"]`)!;
    b.classList.toggle('full', share > 1);
    (b.firstElementChild as HTMLElement).style.width = `${Math.min(100, share * 100)}%`;
  };
  set('hold', `${formatMass(stores.kg())} of ${formatMass(stores.limitKg)}`, stores.kg() / stores.limitKg);
  set('tank', `${Math.round(her.fuel)} of ${her.tank} t`, her.fuel / her.tank);
}

/**
 * The mothership's screen in orbit (flight design, part 2; space flight design): the world below from above with your
 * bases, her hold and tank, what is in the stores, and what goes down with the shuttle. It fills the page's menu layer.
 */
export class Mothership {
  /** Down to a place on the world below. */
  onGo: (planetId: string, at: { x: number; z: number }) => void = () => {};
  /** Out of orbit. */
  onAway: () => void = () => {};
  onLeave: () => void = () => {};
  /** To read the ground survey. */
  onSurvey: () => void = () => {};
  private readonly map: DescentMap;
  private data: { p: PlanetData; own: DescentPlaces } | null = null;

  constructor(private readonly root: HTMLElement, private readonly host: MothershipHost, note: string) {
    const s = typeOfId(host.planet)?.surface ?? [0x888888, 0x888888, 0x888888, 0x888888];
    root.innerHTML = `<div class="panel ship">
      <div class="ship-top"><h1>The mothership</h1>${men(host.crew)}
        <p class="muted" data-note></p><button type="button" class="link" data-leave>Save and leave</button></div>
      <div class="ship-cols">
        <div class="ship-her">
          <i class="ball" style="background:radial-gradient(circle at 32% 30%, ${css(s[3])}, ${css(s[2])} 35%, ${css(s[1])} 62%, #05060c 98%)"></i>
          <b>${host.planet.startsWith('asteroid') ? 'Beside the asteroid' : `In orbit of ${esc(host.name)}`}</b>
          <h3>Her hold <span class="muted" data-is="hold"></span></h3>${bar('hold')}
          <h3>Her tank <span class="muted" data-is="tank"></span></h3>${bar('tank')}
          <button type="button" class="her-does" data-water></button>
          <div data-jobs></div>
          <button type="button" class="her-does" data-survey hidden>Ground survey<small>What may lie below, and why</small></button>
          <button type="button" class="her-does away" data-away>Leave orbit<small>Fly her to the station or another world</small></button>
        </div>
        <div><div class="zone-map"><canvas></canvas><p class="map-wait" data-wait>Reading the map…</p></div><div class="map-ores" data-ores></div></div>
        <div class="ship-side">
          <b data-name></b><p class="muted" data-line></p><p data-ground></p>
          <button type="button" class="go" data-go disabled>Go down here</button>
          <h3>Who goes down</h3><div class="crew-cards" data-team></div>
          <h3>Your shuttles</h3><div class="shuttles" data-shuttles></div>
          <h3>In the stores <span class="muted">${HOW}</span></h3><div class="tiles" data-stores></div>
          <h3>On the shuttle <span class="muted" data-is="lander"></span></h3>${bar('lander')}<div class="tiles" data-lander></div>
        </div>
      </div></div>`;
    root.hidden = false;
    root.classList.add('clear');
    this.q('[data-note]').textContent = note;
    this.map = new DescentMap(this.q<HTMLCanvasElement>('canvas'));
    this.map.onPick = () => this.words();
    this.q<HTMLButtonElement>('[data-leave]').onclick = () => this.onLeave();
    this.q<HTMLButtonElement>('[data-away]').onclick = () => this.onAway();
    this.oreAreas();
    this.q<HTMLButtonElement>('[data-water]').onclick = () => {
      const t = fuelFromWater(host.aboard.stores, host.her.tank - host.her.fuel);
      host.her.addFuel(t);
      this.q('[data-note]').textContent = `${Math.round(t)} t of water became fuel.`;
      this.host.changed();
      this.tiles();
    };
    this.q<HTMLButtonElement>('[data-go]').onclick = () => {
      if (this.data) this.onGo(host.planet, this.map.at);
    };
    this.tiles();
    void this.read();
  }

  private readonly toss = (from: Cargo, i: number): void => throwToSpace(from, i, this.q('[data-note]'), () => {
    this.host.changed();
    this.tiles();
  });

  private q<E extends HTMLElement = HTMLElement>(s: string): E {
    return this.root.querySelector<E>(s)!;
  }

  /** What the survey marks: a click on an ore shows where to begin looking for it. */
  private oreAreas(): void {
    const r = this.host.survey(), b = this.q<HTMLButtonElement>('[data-survey]'), list = r?.list.filter((s) => s.areas.length) ?? [], box = this.q('[data-ores]');
    b.hidden = !r;
    b.onclick = () => this.onSurvey();
    let on = -1;
    box.innerHTML = list.map((s) => `<button type="button" title="Where the survey would look for it">${this.host.pictures.ores[s.ore] ? `<img src="${this.host.pictures.ores[s.ore]}" alt="">` : ''}${esc(resource(s.ore).name)} ${s.found !== null ? '✓' : `${s.chance}%`}</button>`).join('');
    box.querySelectorAll<HTMLButtonElement>('button').forEach((o, i, all) => (o.onclick = () => {
      on = on === i ? -1 : i;
      all.forEach((x, k) => x.classList.toggle('on', k === on));
      this.map.mark(on < 0 ? [] : list[on].areas, on < 0 ? '' : css(resource(list[on].ore).color));
    }));
  }

  /** Picks a point of the map, in its pixels. */
  pick(px: number, py: number): void {
    this.map.choose(px, py);
  }

  private async read(): Promise<void> {
    const here = this.q('.ship');
    this.map.set(null, { sites: [], wrecks: [] });
    try {
      const d = await this.host.open(this.host.planet);
      // The screen is gone, or is another one by now.
      if (!this.root.contains(here)) return;
      this.data = d;
      this.map.set(d.p, d.own);
      this.q('[data-wait]').hidden = true;
      this.q<HTMLButtonElement>('[data-go]').disabled = false;
      this.words();
    } catch (err) {
      if (this.root.contains(here)) this.q('[data-wait]').textContent = `This world could not be read: ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  private words(): void {
    if (!this.data) return;
    const w = placeWords(this.data.p, this.data.own, this.map.at), g = this.q('[data-ground]');
    this.q('[data-name]').textContent = w.name;
    this.q('[data-line]').textContent = w.line || `${this.host.name} · gravity ${typeOfId(this.data.p.meta.id)?.gravity ?? '?'} m/s²`;
    g.textContent = w.ground;
    g.style.color = w.colour;
  }

  private tiles(): void {
    const { aboard: a, her, pictures } = this.host, move = (from: 'stores' | 'hold' | 'locker', i: number, n: number) => this.move(from, i, n);
    const toss = this.toss;
    fillTiles(this.q('[data-stores]'), pictures, [{ cargo: a.stores, key: 'stores' }], 'Nothing yet. What you bring up in the hold comes here.', move, toss);
    fillTiles(this.q('[data-lander]'), pictures, [{ cargo: a.hold, key: 'hold' }, { cargo: a.locker, key: 'locker' }], 'Empty', move, toss);
    drawJobs(this.root, this.host.work());
    this.shuttles();
    this.team();
    drawHer(this.root, a.stores, her);
    this.q('[data-is="lander"]').textContent = `hold ${formatMass(a.hold.kg())} of ${formatMass(a.hold.limitKg)}`;
    this.q('[data-bar="lander"] i').style.width = `${Math.min(100, (100 * a.hold.kg()) / a.hold.limitKg)}%`;
    const w = waterIn(a.stores), b = this.q<HTMLButtonElement>('[data-water]'), room = her.tank - her.fuel;
    b.innerHTML = `Make fuel from water<small>${w < 0.05 ? 'Bring up ice or water ore' : room < 1 ? 'The tank is full' : `${formatMass(w * 1000)} of it aboard`}</small>`;
    b.disabled = w < 0.05 || room < 1;
  }

  /** A picture of each shuttle; a click picks the one that goes down. */
  private shuttles(): void {
    const list = this.host.shuttles(), box = this.q('[data-shuttles]');
    box.innerHTML = list.map((s) => `<button type="button" class="${s.flies ? 'on' : ''}" ${s.wrecked ? 'disabled' : ''} title="${esc(s.name)} · hold ${formatMass(s.holdKg)}${s.seats > 1 ? ` · ${s.seats} seats` : ''}">
      ${s.picture ? `<img src="${s.picture}" alt="">` : ''}<b>${esc(s.name)}</b><small>${shuttleLine(s)}</small></button>`).join('');
    box.querySelectorAll<HTMLButtonElement>('button').forEach((b, i) => (b.onclick = () => {
      if (list[i].flies) return;
      this.q('[data-note]').textContent = this.host.use(list[i].n) ?? `The ${list[i].name} goes down next. The lander tanks filled it as far as they go.`;
      this.tiles();
    }));
  }

  /** A face for each of the crew; a click picks who goes down. */
  private team(): void {
    const list = this.host.team(), box = this.q('[data-team]');
    box.innerHTML = list.map((c) => `<button type="button" class="${c.next ? 'on' : ''}" title="${esc(c.name)}${c.does ? ` · ${esc(c.does)}` : ''}${c.hurt ? ' · hurt: carries less, and the air lasts less long' : ''}">
      ${c.picture ? `<img src="${c.picture}" alt="">` : ''}<b>${esc(c.name)}</b><small class="${c.hurt ? 'hurt' : ''}">${c.hurt ? 'Hurt' : esc(c.trade)}</small></button>`).join('');
    box.querySelectorAll<HTMLButtonElement>('button').forEach((b, i) => (b.onclick = () => {
      if (list[i].next) return;
      this.q('[data-note]').textContent = this.host.lead(i) ?? `${list[i].name} goes down next.${list[i].hurt ? ' They are hurt.' : list[i].does ? ` ${list[i].does}.` : ''}`;
      this.tiles();
    }));
  }

  private move(from: 'stores' | 'hold' | 'locker', i: number, n: number): void {
    const a = this.host.aboard, note = this.q('[data-note]');
    if (from === 'stores') {
      if (loadLander(a, i, n).full) note.textContent = "The shuttle's hold is full.";
    } else {
      const want = Math.min(n, a[from].stacks[i]?.count ?? 0);
      if (unloadLander(a, from, i, n) < want) note.textContent = 'Her hold is full.';
    }
    this.host.changed();
    this.tiles();
  }
}

export interface StationHost { stores: Cargo; station: Cargo; crew: number; her: HerSelf; market: Market; clock(): number; changed(): void; /** A sale brought so much. */ sold(cr: number): void; work(): JobCard[]; pictures: Pictures; /** cr a day for what lies at the station. */ rent(): number; laws: Laws; /** Whether the next flight is paid (flight office design). */ flight(): FlightLine }

/** What the station buys of all there is here, each with its picture and price; `sold`: something was. */
function drawWares(box: HTMLElement, host: Pick<StationHost, 'stores' | 'station' | 'market' | 'clock' | 'pictures' | 'sold' | 'laws'>, sold: (text: string) => void): void {
  const { stores, station, market, pictures } = host, clock = host.clock(), from = [station, stores], list = waresIn(from, market, clock), barred = host.laws.barred(from, clock);
  box.innerHTML = list.map((w) => {
    const src = pictureOf(pictures, w.item), low = Math.round((1 - w.standing) * 100), name = itemName(w.item, STORE_ORES);
    return `<button type="button">${src ? `<img src="${src}" alt="">` : `<i style="background:${css(itemColour(w.item, STORE_ORES))}"></i>`}
      <b>${esc(name.replace(/ (block|ore)$/, ''))}</b><span>${formatMass(w.kg)} · ${w.price.toFixed(1)} cr a tonne</span>
      <u class="${low >= 10 ? 'low' : ''}"><i style="width:${Math.round(w.standing * 100)}%"></i></u><small>${low >= 1 ? `${low}% down from your sales` : 'Full price'}</small><em>Sell for ${credits(w.all)}</em></button>`;
  }).join('') + barred.map((b) => `<button type="button" class="barred">${pictures.ores[b.ore] ? `<img src="${pictures.ores[b.ore]}" alt="">` : ''}<b>${esc(resource(b.ore).name)}</b><span>${formatMass(b.kg)}</span><small>${b.why === 'licence' ? 'By law only with a licence' : `By law no more than ${limitOf(b.ore)} t`}</small><em>${b.why === 'licence' ? `Buy the licence: ${credits(licenceCost(b.ore))}` : 'The limit is reached'}</em></button>`).join('') || '<p class="muted">Nothing aboard that it buys. Bring ore, bricks, glass or cut stone.</p>';
  box.querySelectorAll<HTMLButtonElement>('button').forEach((b, i) => (b.onclick = (e) => {
    const no = barred[i - list.length];
    if (no) return sold(no.why === 'licence' ? host.laws.buyLicence(no.ore, host.clock()) ?? 'The licence is yours for good.' : 'The trader may not take more of it while the law lasts.');
    const w = list[i], cr = sellWare(from, w.item, e.shiftKey ? 10 : Infinity, market, host.clock());
    host.sold(cr);
    sold(`${itemName(w.item, STORE_ORES)} sold for ${credits(cr)}.`);
  }));
}

const taxText = (h: StationHost): string => {
  const n = h.laws.inForce(h.clock()).find((l) => l.kind === 'tax')?.n;
  return n ? `· ${n}% sales tax is off already ` : '';
};

/** At the trader's counter (station design): what they buy, and nothing else. */
export class TradeScreen {
  onBack: () => void = () => {};

  constructor(private readonly root: HTMLElement, private readonly host: StationHost) {
    root.innerHTML = `<div class="panel ship station trade">
      <div class="ship-top"><h1>Trade</h1><b class="money" data-is="money"></b><p class="muted" data-note>From her hold and your store here</p><button type="button" class="link" data-back>Back (Esc)</button></div>
      <h3 class="wares-head">Click to sell all of it · Shift 10 <span class="muted"><span data-is="tax"></span>· real prices of <span data-is="month"></span></span></h3>
      <div class="wares" data-wares></div></div>`;
    root.hidden = false;
    root.classList.add('clear');
    root.querySelector<HTMLButtonElement>('[data-back]')!.onclick = () => this.onBack();
    this.draw();
  }

  private draw(): void {
    const q = (s: string) => this.root.querySelector<HTMLElement>(s)!, { market } = this.host;
    q('[data-is="money"]').textContent = credits(market.money);
    q('[data-is="month"]').textContent = monthOf(market.day(this.host.clock()));
    q('[data-is="tax"]').textContent = taxText(this.host);
    drawWares(q('[data-wares]'), this.host, (text) => {
      this.host.changed();
      this.draw();
      q('[data-note]').textContent = text;
    });
  }
}

/** At the storehouse's counter (station rooms design): what lies in her hold and what you keep here, and the rent. */
export class StoreScreen {
  onBack: () => void = () => {};

  constructor(private readonly root: HTMLElement, private readonly host: Pick<StationHost, 'stores' | 'station' | 'pictures' | 'changed' | 'market' | 'rent'>) {
    root.innerHTML = `<div class="panel ship station storehouse">
      <div class="ship-top"><h1>Storehouse</h1><b class="money" data-is="money"></b><p class="muted" data-note>Rent for what lies here is taken as time goes by, in bed too. Short of money, some of it is sold</p><button type="button" class="link" data-back>Back (Esc)</button></div>
      <div class="store-cols"><div><h3>In her hold <span class="muted" data-is="hold"></span></h3><div class="tiles" data-stores></div><button type="button" class="her-does" data-all>Bring everything here<small>Blocks and ore; equipment stays aboard</small></button></div>
        <div><h3>Here <span class="muted" data-is="station"></span></h3><div class="tiles" data-station></div><p class="rent" data-is="rent"></p></div></div>
      <p class="muted">${HOW}</p></div>`;
    root.hidden = false;
    root.classList.add('clear');
    this.q<HTMLButtonElement>('[data-back]').onclick = () => this.onBack();
    this.q<HTMLButtonElement>('[data-all]').onclick = () => {
      this.q('[data-note]').textContent = `${formatMass(moveGoods(host.stores, host.station))} brought here.`;
      host.changed();
      this.draw();
    };
    this.draw();
  }
  private readonly toss = (from: Cargo, i: number): void => throwToSpace(from, i, this.q('[data-note]'), () => {
    this.host.changed();
    this.draw();
  });

  private q<E extends HTMLElement = HTMLElement>(s: string): E {
    return this.root.querySelector<E>(s)!;
  }
  private draw(): void {
    const { stores, station, pictures, changed, market, rent } = this.host, move = (from: Cargo, to: Cargo) => (_: string, i: number, n: number) => {
      const want = Math.min(n, from.stacks[i]?.count ?? 0);
      if (from.moveSome(i, n, to) < want) this.q('[data-note]').textContent = 'Her hold is full.';
      changed();
      this.draw();
    };
    fillTiles(this.q('[data-stores]'), pictures, [{ cargo: stores, key: 'hold' }], 'Empty', move(stores, station), this.toss);
    fillTiles(this.q('[data-station]'), pictures, [{ cargo: station, key: 'station' }], 'Nothing yet', move(station, stores), this.toss);
    this.q('[data-is="money"]').textContent = credits(market.money);
    this.q('[data-is="hold"]').textContent = formatMass(stores.kg());
    this.q('[data-is="station"]').textContent = formatMass(station.kg());
    this.q('[data-is="rent"]').textContent = rentText(rent());
    this.q<HTMLButtonElement>('[data-all]').disabled = stores.stacks.every((s) => s.item.kind === 'item');
  }
}
/** Rent for a trading day, as it is said: that is five minutes of play. */
export const rentText = (cr: number): string => (cr <= 0 ? 'No rent' : `Rent: ${cr < 1 ? cr.toFixed(2) : cr < 10 ? cr.toFixed(1) : Math.round(cr)} cr every 5 minutes`);

/** Docked at the station (space flight design, part 3): what is in her hold, what lies here, and the way out. On foot it is the quick list (station design). */
export class StationScreen {
  /** On foot again: where you were, or (`board`) before the board of work. */
  onBay: (board: boolean) => void = () => {};
  onSurvey: () => void = () => {};
  onLaws: () => void = () => {};
  onOffice: () => void = () => {};
  /** One of the simulator's two seats. */
  onSimulator: (ship: 'lander' | 'her') => void = () => {};
  onAway: () => void = () => {};
  onLeave: () => void = () => {};

  constructor(private readonly root: HTMLElement, private readonly host: StationHost, note: string, onFoot = true) {
    root.innerHTML = `<div class="panel ship station">
      <div class="ship-top"><h1>Docked at the station</h1>${men(host.crew)}<b class="money" data-is="money"></b>
        <p class="muted" data-note></p><button type="button" class="link" data-leave>Save and leave</button></div>
      <div class="bill-top"><p class="bill-row" data-flight></p><button type="button" class="her-does" data-office-open>The flight office<small>Choose and pay for the flight</small></button><button type="button" class="her-does" data-sim="lander">Simulator: shuttles<small>Licences and lessons</small></button><button type="button" class="her-does" data-sim="her">Simulator: motherships<small>Licences and lessons</small></button></div>
      <div class="dock-cols">
        <div><h3>In her hold <span class="muted" data-is="hold"></span></h3>${bar('hold')}<div class="tiles" data-stores></div>
          <button type="button" class="her-does" data-all>Unload everything<small>Blocks and ore; equipment stays aboard</small></button></div>
        <div><h3>At the station <span class="muted" data-is="station"></span></h3><div class="tiles" data-station></div>
          <p class="muted">${HOW}</p></div>
        <div><h3>Her tank <span class="muted" data-is="tank"></span></h3>${bar('tank')}
          <button type="button" class="go" data-bay${onFoot ? '' : ' hidden'}>Walk on<small>Tab or Esc does the same</small></button>
          <button type="button" class="her-does" data-board${onFoot ? '' : ' hidden'}>See the board of work<small>What others at the station will pay for</small></button>
          <button type="button" class="her-does" data-survey>Ground surveys<small>What may lie in a world, and how deep</small></button>
          <button type="button" class="her-does" data-laws>The council's laws<small>What is in force, and what they vote on</small></button>
          <div data-jobs></div>
          <button type="button" class="her-does away" data-away>Undock and fly</button></div>
      </div>
      <h3 class="wares-head">The station buys <span class="muted">click to sell all of it · Shift 10 <span data-is="tax"></span>· real prices of <span data-is="month"></span></span></h3>
      <div class="wares" data-wares></div>
      <p class="muted source">Prices: World Bank Commodity Price Data (The Pink Sheet), CC BY 4.0, changed for the game</p></div>`;
    root.hidden = false;
    root.classList.add('clear');
    this.q('[data-note]').textContent = note;
    this.q<HTMLButtonElement>('[data-leave]').onclick = () => this.onLeave();
    this.q<HTMLButtonElement>('[data-away]').onclick = () => this.onAway();
    this.q<HTMLButtonElement>('[data-survey]').onclick = () => this.onSurvey();
    this.q<HTMLButtonElement>('[data-laws]').onclick = () => this.onLaws();
    this.q<HTMLButtonElement>('[data-office-open]').onclick = () => this.onOffice();
    root.querySelectorAll<HTMLButtonElement>('[data-sim]').forEach((b) => (b.onclick = () => this.onSimulator(b.dataset.sim as 'lander' | 'her')));
    this.q<HTMLButtonElement>('[data-bay]').onclick = () => this.onBay(false);
    this.q<HTMLButtonElement>('[data-board]').onclick = () => this.onBay(true);
    this.q<HTMLButtonElement>('[data-all]').onclick = () => {
      const kg = moveGoods(host.stores, host.station);
      this.q('[data-note]').textContent = `${formatMass(kg)} unloaded.`;
      host.changed();
      this.tiles();
    };
    this.tiles();
  }

  private readonly toss = (from: Cargo, i: number): void => throwToSpace(from, i, this.q('[data-note]'), () => {
    this.host.changed();
    this.tiles();
  });

  private q<E extends HTMLElement = HTMLElement>(s: string): E {
    return this.root.querySelector<E>(s)!;
  }

  private tiles(): void {
    const { stores, station, her, pictures } = this.host;
    const move = (from: Cargo, to: Cargo) => (_: string, i: number, n: number) => {
      const want = Math.min(n, from.stacks[i]?.count ?? 0);
      if (from.moveSome(i, n, to) < want) this.q('[data-note]').textContent = 'Her hold is full.';
      this.host.changed();
      this.tiles();
    };
    fillTiles(this.q('[data-stores]'), pictures, [{ cargo: stores, key: 'hold' }], 'Empty', move(stores, station), this.toss);
    fillTiles(this.q('[data-station]'), pictures, [{ cargo: station, key: 'station' }], 'Nothing yet', move(station, stores), this.toss);
    drawHer(this.root, stores, her);
    drawJobs(this.root, this.host.work());
    this.q('[data-is="station"]').textContent = `${formatMass(station.kg())} · ${rentText(this.host.rent())}`;
    this.wares();
    this.q<HTMLButtonElement>('[data-all]').disabled = stores.stacks.every((s) => s.item.kind === 'item');
  }

  private wares(): void {
    const { market } = this.host, line = this.host.flight(), row = this.q('[data-flight]');
    row.textContent = line.text;
    row.classList.toggle('warn', !line.paid);
    this.q('[data-is="money"]').textContent = credits(market.money);
    this.q('[data-is="month"]').textContent = monthOf(market.day(this.host.clock()));
    this.q('[data-is="tax"]').textContent = taxText(this.host);
    drawWares(this.q('[data-wares]'), this.host, (text) => {
      this.q('[data-note]').textContent = text;
      this.host.changed();
      this.tiles();
    });
  }
}
