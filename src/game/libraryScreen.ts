import { SIGNS } from '../data/clues';
import { COMMODITY_IDS, RESOURCES, type CommodityId } from '../data/resources';
import { material } from '../geology/materials';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const css = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
export interface LibraryHost { found: { ores: readonly CommodityId[]; rocks: readonly number[] }; oreIcon(id: CommodityId): string | undefined; blockIcon(id: number): string | undefined }
/** The ores a rock is a clue to. */
export const cluesOf = (rock: number): CommodityId[] => COMMODITY_IDS.filter((o) => SIGNS[o].rocks.some(([m]) => m === rock));

/** The library's cases (station rooms design): every rock and ore you dug, each with a page. */
export class LibraryScreen {
  onBack: () => void = () => {};
  private at = '';

  constructor(private readonly root: HTMLElement, private readonly host: LibraryHost) {
    root.innerHTML = `<div class="panel ship survey library"><div class="ship-top"><h1>The library's stones</h1><p class="muted">Everything you have dug lies in the cases</p><button type="button" class="link" data-back>Back (Esc)</button></div>
      <div class="library-cols"><div data-stones></div><div class="library-page" data-page></div></div></div>`;
    root.hidden = false;
    root.classList.add('clear');
    root.querySelector<HTMLButtonElement>('[data-back]')!.onclick = () => this.onBack();
    const f = host.found;
    this.at = f.ores[0] ?? (f.rocks.length ? `r${f.rocks[0]}` : '');
    this.draw();
  }

  private picture(src: string | undefined, colour: number): string {
    return src ? `<img src="${src}" alt="">` : `<i style="background:${css(colour)}"></i>`;
  }
  private rock(m: number): string {
    return this.picture(this.host.blockIcon(m), material(m).color);
  }
  private ore(o: CommodityId): string {
    return this.picture(this.host.oreIcon(o), RESOURCES[o].color);
  }

  private draw(): void {
    const f = this.host.found, tile = (key: string, pic: string, name: string) => `<button type="button" data-k="${key}" class="${key === this.at ? 'on' : ''}">${pic}<small>${esc(name)}</small></button>`;
    const box = this.root.querySelector<HTMLElement>('[data-stones]')!;
    box.innerHTML = `<h3>Ores <span class="muted">${f.ores.length} of ${COMMODITY_IDS.length}</span></h3><div class="stones">${f.ores.map((o) => tile(o, this.ore(o), RESOURCES[o].name)).join('') || '<p class="muted">None yet. Dig some, and it lies here when you come back.</p>'}</div>
      <h3>Rocks <span class="muted">${f.rocks.length}</span></h3><div class="stones">${f.rocks.map((m) => tile(`r${m}`, this.rock(m), material(m).name)).join('') || '<p class="muted">None yet.</p>'}</div>`;
    box.querySelectorAll<HTMLButtonElement>('button').forEach((b) => (b.onclick = () => {
      this.at = b.dataset.k!;
      this.draw();
    }));
    this.root.querySelector<HTMLElement>('[data-page]')!.innerHTML = this.page();
  }

  private page(): string {
    if (!this.at) return '<p class="muted">The cases are empty, and polished. They are waiting for you.</p>';
    if (/^r\d+$/.test(this.at)) {
      const m = Number(this.at.slice(1)), to = cluesOf(m);
      return `<div class="top">${this.rock(m)}<h2>${esc(material(m).name)}</h2></div><p>${to.length ? 'Where this rock is, these may be near:' : 'It speaks for no ore. You may dig through it with a good conscience.'}</p>
        ${to.map((o) => `<div class="clue">${this.ore(o)}<div><b>${esc(RESOURCES[o].name)}</b><small>${esc(SIGNS[o].rocks.find(([k]) => k === m)![1])}</small></div></div>`).join('')}`;
    }
    const o = this.at as CommodityId, s = SIGNS[o], has = new Set(this.host.found.rocks);
    return `<div class="top">${this.ore(o)}<h2>${esc(RESOURCES[o].name)}</h2></div><p>Usually looked for ${s.depth[0]} to ${s.depth[1]} m down. Rocks that go with it, the best sign first:</p>
      ${s.rocks.map(([m, words]) => `<div class="clue ${has.has(m) ? '' : 'new'}">${this.rock(m)}<div><b>${esc(material(m).name)}</b><small>${esc(words)}${has.has(m) ? '' : ' · you have not dug any yet'}</small></div></div>`).join('')}<p class="muted">Instruments show it as a ${esc(s.reading)}.</p>`;
  }
}
