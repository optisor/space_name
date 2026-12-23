import { PLANET_TYPES, type PlanetTypeId } from '../data/planetTypes';
import type { PlanetData } from '../planetgen/generate';
import type { Cargo } from './cargo';
import { DescentMap, placeWords, type DescentPlaces } from './descentMap';
import type { BlockIcons, Icons, OreIcons } from './itemIcons';
import { formatMass, type ItemKind } from './mass';
import { STORE_ORES } from './oreNames';
import { itemColour, itemName } from './pickup';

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

export interface PlanetRow { id: string; bases: number }
export interface MothershipHost {
  planets: PlanetRow[];
  /** The planet's surface and what is yours there. */
  open(id: string): Promise<{ p: PlanetData; own: DescentPlaces }>;
  aboard: Aboard;
  crew: number;
  /** Another planet is chosen: the picture behind shows it. */
  onPlanet(type: PlanetTypeId): void;
  pictures: { blocks: BlockIcons; ores: OreIcons; items: Icons };
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const typeOfId = (id: string) => PLANET_TYPES[id.split('-')[0] as PlanetTypeId];
const css = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const RANK = { block: 0, ore: 1, item: 2 } as const;
const MAN = '<svg viewBox="0 0 20 24" width="17" height="20" aria-hidden="true"><path fill="#dfe6f2" d="M3 24v-6a7 5 0 0 1 14 0v6z"/><circle cx="10" cy="8" r="7" fill="#dfe6f2"/><rect x="5" y="5" width="10" height="6" rx="3" fill="#2d6f9c"/></svg>';

/**
 * The mothership's one screen (flight design, part 2): the planets, the chosen one from above with your bases, what is
 * in the stores, and what goes down with the lander. It fills the page's menu layer.
 */
export class Mothership {
  /** Down to a place on a planet. */
  onGo: (planetId: string, at: { x: number; z: number }) => void = () => {};
  onLeave: () => void = () => {};
  private readonly map: DescentMap;
  private planet: string | null = null;
  private data: { p: PlanetData; own: DescentPlaces } | null = null;
  private token = 0;

  constructor(private readonly root: HTMLElement, private readonly host: MothershipHost, first: string | null, note: string) {
    root.innerHTML = `<div class="panel ship">
      <div class="ship-top"><h1>The mothership</h1><span class="crew" title="${host.crew} of the crew alive">${MAN.repeat(host.crew)}</span>
        <p class="muted" data-note></p><button type="button" class="link" data-leave>Save and leave</button></div>
      <div class="ship-cols">
        <div class="ship-planets">${host.planets.map((r) => {
          const t = typeOfId(r.id), s = t?.surface ?? [0x888888, 0x888888, 0x888888, 0x888888];
          return `<button type="button" data-planet="${esc(r.id)}"><i style="background:radial-gradient(circle at 32% 30%, ${css(s[3])}, ${css(s[2])} 35%, ${css(s[1])} 62%, #05060c 98%)"></i><span><b>${esc(t?.name ?? r.id)}</b><small>${esc(r.id.split('-')[1] ?? '')}${r.bases ? ` · <em>${r.bases === 1 ? 'your base' : `${r.bases} bases`}</em>` : ''}</small></span></button>`;
        }).join('') || '<p class="muted">No planets yet. Generate one in the viewer, or run "npm run gen".</p>'}</div>
        <div class="zone-map"><canvas></canvas><p class="map-wait" data-wait>Reading the map…</p></div>
        <div class="ship-side">
          <b data-name></b><p class="muted" data-line></p><p data-ground></p>
          <button type="button" class="go" data-go disabled>Go down here</button>
          <h3>In the stores <span class="muted">click to load · Shift 10 · right-click all</span></h3><div class="tiles" data-stores></div>
          <h3>On the lander <span class="muted" data-hold></span></h3><div class="hold-bar"><i data-bar></i></div><div class="tiles" data-lander></div>
        </div>
      </div></div>`;
    root.hidden = false;
    root.classList.add('clear');
    this.q('[data-note]').textContent = note;
    this.map = new DescentMap(this.q<HTMLCanvasElement>('canvas'));
    this.map.onPick = () => this.words();
    this.q<HTMLButtonElement>('[data-leave]').onclick = () => this.onLeave();
    this.q<HTMLButtonElement>('[data-go]').onclick = () => {
      if (this.planet && this.data) this.onGo(this.planet, this.map.at);
    };
    root.querySelectorAll<HTMLButtonElement>('[data-planet]').forEach((b) => (b.onclick = () => void this.choose(b.dataset.planet!)));
    this.tiles();
    const start = host.planets.find((r) => r.id === first) ?? host.planets.find((r) => r.bases) ?? host.planets[0];
    if (start) void this.choose(start.id);
  }

  private q<E extends HTMLElement = HTMLElement>(s: string): E {
    return this.root.querySelector<E>(s)!;
  }

  /** Picks a point of the map, in its pixels. */
  pick(px: number, py: number): void {
    this.map.choose(px, py);
  }

  async choose(id: string): Promise<void> {
    const token = ++this.token;
    this.planet = id;
    this.data = null;
    this.root.querySelectorAll<HTMLElement>('[data-planet]').forEach((b) => b.classList.toggle('on', b.dataset.planet === id));
    this.q<HTMLButtonElement>('[data-go]').disabled = true;
    this.q('[data-wait]').hidden = false;
    this.q('[data-wait]').textContent = 'Reading the map…';
    this.map.set(null, { sites: [], wrecks: [] });
    this.host.onPlanet(id.split('-')[0] as PlanetTypeId);
    try {
      const d = await this.host.open(id);
      // Another planet was chosen meanwhile, or the screen is gone.
      if (token !== this.token || !this.root.querySelector('.ship')) return;
      this.data = d;
      this.map.set(d.p, d.own);
      this.q('[data-wait]').hidden = true;
      this.q<HTMLButtonElement>('[data-go]').disabled = false;
      this.words();
    } catch (err) {
      if (token === this.token && this.root.querySelector('.ship')) this.q('[data-wait]').textContent = `This planet could not be read: ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  private words(): void {
    if (!this.data) return;
    const w = placeWords(this.data.p, this.data.own, this.map.at), g = this.q('[data-ground]');
    this.q('[data-name]').textContent = w.name;
    this.q('[data-line]').textContent = w.line || `${typeOfId(this.data.p.meta.id)?.name ?? ''} · gravity ${typeOfId(this.data.p.meta.id)?.gravity ?? '?'} m/s²`;
    g.textContent = w.ground;
    g.style.color = w.colour;
  }

  private picture(it: ItemKind): string {
    const k = this.host.pictures;
    return it.kind === 'block' ? k.blocks[it.material] ?? '' : it.kind === 'item' ? k.items[it.id] : k.ores[STORE_ORES[it.slot - 1]] ?? '';
  }

  private tiles(): void {
    const a = this.host.aboard;
    const fill = (el: HTMLElement, from: { cargo: Cargo; key: 'stores' | 'hold' | 'locker' }[], none: string) => {
      const list = from.flatMap(({ cargo, key }) => cargo.stacks.map((s, i) => ({ s, i, key })));
      list.sort((x, y) => RANK[x.s.item.kind] - RANK[y.s.item.kind] || itemName(x.s.item, STORE_ORES).localeCompare(itemName(y.s.item, STORE_ORES)));
      el.innerHTML = list.map(({ s, i, key }) => {
        const src = this.picture(s.item), name = itemName(s.item, STORE_ORES);
        return `<button type="button" data-from="${key}" data-i="${i}" title="${esc(name)} · ${s.count} · ${formatMass(s.kg)}">${src ? `<img src="${src}" alt="">` : `<i style="background:${css(itemColour(s.item, STORE_ORES))}"></i>`}<b>${s.count}</b><small>${esc(name.replace(/ (block|ore)$/, ''))}</small></button>`;
      }).join('') || `<p class="muted">${none}</p>`;
      el.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
        const go = (n: number) => this.move(b.dataset.from as 'stores' | 'hold' | 'locker', Number(b.dataset.i), n);
        b.onclick = (e) => go(e.shiftKey ? 10 : 1);
        b.oncontextmenu = (e) => {
          e.preventDefault();
          go(Infinity);
        };
      });
    };
    fill(this.q('[data-stores]'), [{ cargo: a.stores, key: 'stores' }], 'Nothing yet. What you bring up in the hold comes here.');
    fill(this.q('[data-lander]'), [{ cargo: a.hold, key: 'hold' }, { cargo: a.locker, key: 'locker' }], 'Empty');
    this.q('[data-hold]').textContent = `hold ${formatMass(a.hold.kg())} of ${formatMass(a.hold.limitKg)}`;
    this.q('[data-bar]').style.width = `${Math.min(100, (100 * a.hold.kg()) / a.hold.limitKg)}%`;
  }

  private move(from: 'stores' | 'hold' | 'locker', i: number, n: number): void {
    const a = this.host.aboard;
    if (from === 'stores') {
      if (loadLander(a, i, n).full) this.q('[data-note]').textContent = 'The hold is full.';
    } else unloadLander(a, from, i, n);
    this.tiles();
  }
}
