import { CHAPTERS, chapterOf, chaptersOn, PARTS } from '../books';
import { drawing, rock, text } from '../books/art';
import { BLANKET, COPPER_HILL, copperTop } from '../books/heat';
import { KEY, type Named } from '../books/key';
import type { Chapter } from '../books/types';
import { COMMODITY_IDS, RESOURCES, type CommodityId } from '../data/resources';
import { material, PHYLLIC, POTASSIC, PROPYLITIC, GOSSAN, SILTSTONE } from '../geology/materials';

export interface BookHost { oreIcon(id: CommodityId): string | undefined; blockIcon(id: number): string | undefined }
type View = 'course' | 'ores' | 'key';
/** Where the book was left open, as long as the game runs. */
const mark: { view: View; chapter: string } = { view: 'course', chapter: 'rocks' };
const css = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const number = (c: Chapter) => CHAPTERS.indexOf(c) + 1;

/** What lies under your feet on the copper hill, `d` from its middle, and what a drill brings up there. */
const GROUND = { plain: [SILTSTONE, 'Fresh brown rock', 'Nothing has happened to this rock. Walk on.'], green: [PROPYLITIC, 'Green altered rock', 'Warm water was here. You are on the outer edge of something big. Follow the green until it turns pale.'], pale: [PHYLLIC, 'Bleached rock', 'White mica, quartz and a lot of fool’s gold. You are close. Look for rust in the middle of it.'], rust: [GOSSAN, 'Rusty cap', 'A test up here shows little copper. Remember why.'] } as const;
export const copperGround = (x: number): keyof typeof GROUND => {
  const d = Math.abs(x - 500);
  return d < 118 ? 'rust' : d < 235 ? 'pale' : d < 395 ? 'green' : 'plain';
};
export function copperCore(x: number): { fill: string; h: number; name: string; ore?: true }[] {
  const d = Math.abs(x - 500), k = copperGround(x);
  if (k === 'rust') return [{ fill: rock(GOSSAN), h: 46, name: 'rusty cap: little copper' }, { fill: BLANKET, h: 26, name: 'dark blanket: the richest copper', ore: true }, { fill: rock(PHYLLIC), h: d < 60 ? 14 : 60, name: 'bleached rock' }, { fill: rock(POTASSIC), h: d < 60 ? 144 : 98, name: 'pink rock: copper', ore: true }];
  if (k === 'pale') return [{ fill: rock(PHYLLIC), h: 150, name: 'bleached rock, fool’s gold' }, d < 160 ? { fill: rock(POTASSIC), h: 80, name: 'the edge of the copper, deep down', ore: true } : { fill: rock(PHYLLIC), h: 80, name: 'still bleached, no copper' }];
  return k === 'green' ? [{ fill: rock(PROPYLITIC), h: 230, name: 'green rock all the way' }] : [{ fill: rock(SILTSTONE), h: 230, name: 'brown rock all the way' }];
}

/** The geology books on the library's shelves (geology books design): a course, an index by ore and a key to name a rock. They stay here. */
export class BookScreen {
  onBack: () => void = () => {};
  private more = false;
  private answer: number | null = null;
  /** Of the key: the question and the answers that led to it. */
  private path: { q: string; said: string }[] = [];
  private named: readonly Named[] | null = null;

  constructor(private readonly root: HTMLElement, private readonly host: BookHost) {
    root.innerHTML = `<div class="panel ship books"><div class="ship-top"><h1>Geology</h1><div class="book-tabs"><button type="button" data-view="course">The course</button><button type="button" data-view="ores">Where to find what</button><button type="button" data-view="key">Name a rock</button></div><p class="muted">The books stay in the library</p><button type="button" class="link" data-back>Back (Esc)</button></div>
      <div class="book-cols"><div class="book-list" data-list></div><div class="book-page" data-page></div></div></div>`;
    root.hidden = false;
    root.classList.add('clear');
    root.querySelector<HTMLButtonElement>('[data-back]')!.onclick = () => this.onBack();
    root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => (b.onclick = () => {
      mark.view = b.dataset.view as View;
      this.path = [];
      this.named = null;
      this.draw();
      root.querySelector('[data-page]')!.scrollTop = 0;
    }));
    this.draw();
  }

  private open(id: string): void {
    mark.chapter = id;
    mark.view = 'course';
    this.more = false;
    this.answer = null;
    this.draw();
    this.root.querySelector('[data-page]')!.scrollTop = 0;
  }
  private ore(o: CommodityId): string {
    const src = this.host.oreIcon(o);
    return src ? `<img src="${src}" alt="">` : `<i style="background:${css(RESOURCES[o].color)}"></i>`;
  }
  private block(m: number): string {
    const src = this.host.blockIcon(m);
    return src ? `<img src="${src}" alt="">` : `<i style="background:${css(material(m).color)}"></i>`;
  }

  private draw(): void {
    this.root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === mark.view));
    this.root.querySelector('.book-cols')!.classList.toggle('wide', mark.view !== 'course');
    const list = this.root.querySelector<HTMLElement>('[data-list]')!, page = this.root.querySelector<HTMLElement>('[data-page]')!;
    list.hidden = mark.view !== 'course';
    if (mark.view === 'course') {
      list.innerHTML = PARTS.map((p) => `<h3>${p.title}</h3>${p.chapters.map((c) => `<button type="button" data-c="${c.id}" class="${c.id === mark.chapter ? 'on' : ''}"><b>${number(c)}</b><span>${c.title}</span></button>`).join('')}`).join('');
      page.innerHTML = this.chapter(chapterOf(mark.chapter)!);
      const c = chapterOf(mark.chapter)!;
      if (c.exercise.walk) this.walk(page.querySelector('[data-ask]')!);
      list.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
    } else page.innerHTML = mark.view === 'ores' ? this.index() : this.key();
    this.root.querySelectorAll<HTMLButtonElement>('[data-c]').forEach((b) => (b.onclick = () => this.open(b.dataset.c!)));
    page.querySelectorAll<HTMLElement>('[data-a]').forEach((b) => b.addEventListener('click', () => {
      this.answer = Number(b.dataset.a);
      this.keepScroll(page);
    }));
    page.querySelectorAll<HTMLButtonElement>('[data-w]').forEach((b) => (b.onclick = () => {
      const q = this.path.at(-1)?.q ?? 'start', at = this.named ? null : KEY[this.next(q)], way = at?.ways[Number(b.dataset.w)];
      if (!way) return;
      this.path.push({ q: typeof way.to === 'string' ? way.to : q, said: way.say });
      this.named = typeof way.to === 'string' ? null : way.to;
      this.draw();
    }));
    page.querySelectorAll<HTMLButtonElement>('[data-up]').forEach((b) => (b.onclick = () => {
      this.path = this.path.slice(0, Number(b.dataset.up));
      this.named = null;
      this.draw();
    }));
    const more = page.querySelector<HTMLButtonElement>('[data-more]');
    if (more) more.onclick = () => {
      this.more = !this.more;
      this.keepScroll(page);
    };
  }
  private next(q: string): string {
    return q in KEY ? q : 'start';
  }
  private keepScroll(page: HTMLElement): void {
    const y = page.scrollTop;
    this.draw();
    page.scrollTop = y;
  }

  private chapter(c: Chapter): string {
    const n = number(c), at = CHAPTERS.indexOf(c), step = (k: Chapter | undefined, t: string) => (k ? `<button type="button" class="turn" data-c="${k.id}"><small>${t}</small>${k.title}</button>` : '<span></span>');
    return `<p class="no">Chapter ${n}</p><h2>${c.title}</h2>${c.ores.length ? `<div class="ores">${c.ores.map((o) => `<span>${this.ore(o)}${RESOURCES[o].name}</span>`).join('')}</div>` : ''}
      <div class="pic">${c.picture}</div>${c.short.map((t) => `<p>${t}</p>`).join('')}
      <div class="boxes"><div class="box e"><b>On Earth</b>${c.earth}</div><div class="box g"><b>In the game</b>${c.game}</div>${c.made ? `<div class="box m"><b>Made up</b>${c.made}</div>` : ''}</div>
      <button type="button" class="more" data-more>${this.more ? 'Close the full explanation' : 'Read more'}</button>
      ${this.more ? `<div class="full">${c.more.map((m) => `<h4>${m.head}</h4><p>${m.text}</p>`).join('')}${c.mines.length ? `<h4>Real places</h4><ul>${c.mines.map(([a, b]) => `<li><b>${a}</b>: ${b}</li>`).join('')}</ul>` : ''}<h4>Where this was checked</h4><ul class="src">${c.sources.map(([t, u]) => `<li>${t}<br><a href="${u}" target="_blank" rel="noopener noreferrer">${u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 74)}</a></li>`).join('')}</ul></div>` : ''}
      <div class="ask" data-ask>${c.exercise.walk ? '' : this.exercise(c)}</div><div class="turns">${step(CHAPTERS[at - 1], 'Before')}${step(CHAPTERS[at + 1], 'Next')}</div>`;
  }

  private exercise(c: Chapter): string {
    const e = c.exercise, a = this.answer === null ? null : e.answers[this.answer], cls = (i: number) => (this.answer === i ? (e.answers[i].ok ? 'yes' : 'no') : '');
    const spots = e.answers.map((k, i) => (k.at ? `<g data-a="${i}" class="spot ${cls(i)}"><circle cx="${k.at[0]}" cy="${k.at[1]}" r="22"/><text x="${k.at[0]}" y="${k.at[1] + 8}" text-anchor="middle">${i + 1}</text></g>` : '')).join('');
    return `<h3>Try it</h3><p>${e.ask}</p>${e.picture ? `<div class="pic">${e.picture.replace(/<\/svg>$/, `${spots}</svg>`)}</div>` : ''}
      <div class="answers ${e.answers.some((k) => k.stone) ? 'stones' : ''}">${e.answers.map((k, i) => `<button type="button" data-a="${i}" class="${cls(i)}">${k.stone ?? `<b>${i + 1}</b>`}<span>${k.label}</span></button>`).join('')}</div>${a ? `<p class="why ${a.ok ? 'yes' : 'no'}">${a.why}</p>` : ''}`;
  }

  /** The hill of the copper chapter: walk over it, see the rock, drill. */
  private walk(box: HTMLElement): void {
    const c = chapterOf('copper')!;
    box.innerHTML = `<h3>Try it</h3><p>${c.exercise.ask}</p><div class="pic" data-hill></div><div class="walk"><span>Walk</span><input type="range" min="20" max="980" value="45"><button type="button" data-drill>Drill here</button></div><div class="dug"><div data-ground></div><div data-core></div></div>`;
    let x = 45, hole: number | null = null;
    const input = box.querySelector('input')!, show = () => {
      const [m, name, words] = GROUND[copperGround(x)], y = copperTop(x);
      // Until the first hole, only the surface is to be seen.
      const cover = hole === null ? `<path d="M0 ${copperTop(0) + 9}L${Array.from({ length: 51 }, (_, i) => `${i * 20} ${(copperTop(i * 20) + 9).toFixed(1)}`).join('L')}L1000 420H0Z" fill="#2b2520"/>${text(500, 330, 'What is below? Drill to see.')}` : `<path d="M${hole} ${copperTop(hole)}V410" stroke="#fff" stroke-width="5"/>`;
      box.querySelector('[data-hill]')!.innerHTML = drawing(`${COPPER_HILL}${cover}<path d="M${x} ${y - 6}l-11-20h22z" fill="#7ff3ff"/><circle cx="${x}" cy="${y - 36}" r="9" fill="#7ff3ff"/>`);
      box.querySelector('[data-ground]')!.innerHTML = `<div class="top">${this.block(m)}<b>${name}</b></div><p>${words}</p>`;
      const core = hole === null ? [] : copperCore(hole), first = core.findIndex((k) => k.ore), depth = first < 0 ? 0 : core.slice(0, first).reduce((s, k) => s + k.h, 0);
      let top = 0;
      box.querySelector('[data-core]')!.innerHTML = core.length ? `${drawing(core.map((k) => `<rect x="20" y="${top}" width="190" height="${k.h * 1.7}" fill="${k.fill}"/>${text(240, (top += k.h * 1.7) - k.h * 0.85 + 8, k.name, 'start')}`).join(''), 'core').replace('0 0 1000 420', '0 0 640 392')}<p class="why ${first === 1 && depth < 60 ? 'yes' : 'no'}">${first < 0 ? 'No copper. Walk on and read the colours.' : depth < 60 ? 'Yes. Under the poor rust lies the rich blanket, and below it the copper goes on.' : 'There is copper, but very deep. Is there a better place?'}</p>` : '';
    };
    input.oninput = () => {
      x = Number(input.value);
      show();
    };
    box.querySelector<HTMLButtonElement>('[data-drill]')!.onclick = () => {
      hole = x;
      show();
    };
    show();
  }

  private index(): string {
    return `<h2>Where to find what</h2><p>Choose what you want. The first chapter is the one that is most about it.</p><div class="find">${COMMODITY_IDS.map((o) => `<div>${this.ore(o)}<div><b>${RESOURCES[o].name}</b>${chaptersOn(o).map((c) => `<button type="button" data-c="${c.id}">${number(c)} · ${c.title}</button>`).join('')}</div></div>`).join('')}</div>`;
  }

  private key(): string {
    const trail = this.path.length ? `<div class="trail"><button type="button" data-up="0">From the start</button>${this.path.map((p, i) => `<button type="button" data-up="${i + 1}" ${i === this.path.length - 1 ? 'disabled' : ''}>${p.said}</button>`).join('')}</div>` : '';
    if (this.named) return `<h2>Name a rock</h2>${trail}${this.named.map((k) => `<div class="named">${this.block(k.rock)}<div><h3>${material(k.rock).name}</h3><p>${k.sure}</p><button type="button" data-c="${k.chapter}">Read chapter ${number(chapterOf(k.chapter)!)}: ${chapterOf(k.chapter)!.title}</button></div></div>`).join('')}`;
    const q = KEY[this.path.at(-1)?.q ?? 'start'];
    return `<h2>Name a rock</h2>${trail}<h3>${q.ask}</h3><p>${q.how}</p><div class="ways">${q.ways.map((w, i) => `<button type="button" data-w="${i}">${w.say}</button>`).join('')}</div>`;
  }
}
