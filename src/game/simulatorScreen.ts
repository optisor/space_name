import { DRILLS } from '../data/drills';
import { EXAMS, FORGIVEN, type Exam } from '../data/exams';
import { LANDER_LESSONS, type Lesson, type SimShip } from '../data/lessons';
import { LEVELS, PER_RANK, RANKS, type Level } from '../data/levels';
import { HULL_IDS, SHIP_IDS, type HullId, type ShipId } from '../data/ships';
import { drillPicture } from './drillPictures';
import type { Result } from './levelScore';
import { craftName, habitLine, type Craft, type Licences } from './licences';
import { css, worldColours, worldName } from './workCards';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** A rank's badge: a shield with a bar for each rank; grey until it is earned. */
export const badgePicture = (rank: number, have: boolean): string => {
  const c = have ? css(RANKS[rank].colour) : '#3a4255', bars = Array.from({ length: rank + 1 }, (_, i) => `<path d="M12 ${27 - i * 5}l8 -4 8 4" />`).join('');
  return `<svg class="sim-badge" viewBox="0 0 40 44" aria-hidden="true"><path d="M20 2L37 8V22Q37 36 20 42Q3 36 3 22V8Z" fill="${c}" stroke="${have ? '#fff' : '#566078'}" stroke-width="2"/><g fill="none" stroke="${have ? '#fff' : '#8a93a8'}" stroke-width="3">${bars}</g></svg>`;
};
const stars = (n: number): string => `<i class="sim-stars" aria-label="${n} of 3 stars">${[1, 2, 3].map((k) => `<b class="${k <= n ? 'on' : ''}">★</b>`).join('')}</i>`;
const flown = (r: Result): string => `${r.down.toFixed(1)} m/s · ${r.off.toFixed(1)} m off the middle`;

/** Flying with no goal: the lander down on a world, or her from the station. */
export interface FreeFlight { world: string; lander: ShipId; hull: HullId; full: boolean }
export interface SeatHost {
  passed(l: Lesson): boolean;
  diploma(): boolean;
  licences: Licences;
  /** The best result of a level, or null; whether a rank's badge is earned; and where the levels' pictures are. */
  best(l: Level): Result | null;
  earned(rank: number): boolean;
  pictures: string;
  worlds: readonly string[];
  /** A ship's picture, or ''. */
  picture(id: Craft): string;
  advice: boolean;
  voice: boolean;
  /** One of the two was switched. */
  switched(): void;
}

/** The ship looked at last, at each seat. */
const LAST: { lander: Craft | null; her: Craft | null } = { lander: null, her: null };

/** The list at a seat of the simulator: a ship's drills and exam, the levels, free flight, and whether there is advice (simulator, ship exams designs). */
export class SeatScreen {
  onBack: () => void = () => {};
  onLesson: (l: Lesson) => void = () => {};
  onExam: (e: Exam) => void = () => {};
  onLevel: (l: Level) => void = () => {};
  onFree: (f: FreeFlight) => void = () => {};
  private readonly free: FreeFlight;
  private craft: Craft;

  constructor(private readonly root: HTMLElement, private readonly ship: SimShip, private readonly host: SeatHost) {
    this.free = { world: host.worlds.includes('moon-1001') ? 'moon-1001' : host.worlds[0], lander: 'basic', hull: 'standard', full: false };
    const kind: readonly Craft[] = ship === 'lander' ? SHIP_IDS : HULL_IDS;
    // One who begins goes to the first ship; else where it left off.
    this.craft = (host.licences.has(kind[0]) ? LAST[ship] ?? kind.find((c) => !host.licences.has(c)) : null) ?? kind[0];
    root.hidden = false;
    root.classList.add('clear');
    this.draw();
  }

  /** The ship chosen: what is odd about it, its exam, and its drills. */
  private school(): string {
    const { host, craft: id } = this, has = host.licences.has(id), all = DRILLS[id], next = has ? undefined : all.find((l) => !host.passed(l)), e = EXAMS[id], first = id === 'basic' || id === 'standard', habit = habitLine(id);
    const card = (l: Lesson) => `<button type="button" class="sim-card ${l === next ? 'next' : ''}" data-l="${l.id}">${drillPicture(l.id)}<b>${l.n}. ${esc(l.name)}</b><span>${esc(l.does)}</span>${host.passed(l) ? '<em>✓ Passed</em>' : ''}</button>`;
    return `<div class="sim-school"><button type="button" class="sim-card sim-exam-card ${has ? 'has' : ''}" data-exam="${id}">${drillPicture(id)}<b>Exam: ${esc(e.name)}</b><span>${esc(e.does)}</span><small>A new place each time, and one surprise. ${FORGIVEN} small mistakes are allowed</small>${has ? '<em>✓ Licence</em>' : ''}<i>${has ? 'Fly it again' : 'Take the exam'}</i></button>
      <div><p class="sim-habit">${habit ? esc(habit) : 'The first ship to learn'}</p><h3>Drills <small>${first ? (host.diploma() ? 'you have the flying school diploma' : 'all ten of the Pioneer and the Mothership earn the flying school diploma') : 'only if you need them'}</small></h3><div class="sim-cards">${all.map(card).join('')}</div></div></div>`;
  }

  private draw(): void {
    const { root, host, free: f } = this, own = this.ship === 'lander', all = DRILLS[this.craft];
    const todo = LANDER_LESSONS.filter((l) => !host.passed(l)).length;
    const level = (l: Level) => {
      const b = host.best(l);
      return `<button type="button" class="sim-card" data-v="${l.id}" ${todo ? 'disabled' : ''}><img src="${host.pictures}${l.id}.jpg" alt=""><b>${l.n}. ${esc(l.name)}</b><span>${esc(l.does)}</span><small>${esc(l.hard)}</small>${todo ? '' : `<u>${stars(b?.stars ?? 0)}${b ? `<small>Best: ${flown(b)}</small>` : ''}</u>`}</button>`;
    };
    const levels = !own ? '' : `<h3>Levels${todo ? ` <small>open after the five drills of the Pioneer: ${todo} to go</small>` : ' <small>any of them, in any order. Pass all five of a rank for its badge</small>'}</h3><div class="${todo ? 'sim-shut' : ''}">${RANKS.map((r, k) => `<div class="sim-rank" style="--c:${css(r.colour)}">${badgePicture(k, host.earned(k))}<b>${r.name}</b><small>${host.earned(k) ? 'Badge earned' : `${LEVELS.filter((l) => l.rank === k && host.best(l)).length} of ${PER_RANK} passed`}</small></div><div class="sim-cards">${LEVELS.filter((l) => l.rank === k).map(level).join('')}</div>`).join('')}</div>`;
    const world = (id: string) => {
      const [a, b, c] = worldColours(id);
      return `<button type="button" class="sim-pick ${id === f.world ? 'on' : ''}" data-w="${id}"><i style="background:radial-gradient(circle at 35% 32%, ${css(c)}, ${css(b)} 55%, ${css(a)})"></i>${esc(worldName(id))}</button>`;
    };
    const shuttle = (id: Craft) => `<button type="button" class="sim-pick ${id === (own ? f.lander : f.hull) ? 'on' : ''}" data-s="${id}">${host.picture(id) ? `<img src="${host.picture(id)}" alt="">` : ''}${esc(craftName(id))}</button>`;
    const kind: readonly Craft[] = own ? SHIP_IDS : HULL_IDS;
    const ships = kind.map((id) => `<button type="button" class="sim-ship ${id === this.craft ? 'on' : ''}" data-c="${id}">${host.picture(id) ? `<img src="${host.picture(id)}" alt="">` : ''}<b>${esc(craftName(id))}</b>${host.licences.has(id) ? '<em>✓ Licence</em>' : ''}</button>`).join('');
    const free = own ? `<div class="sim-row">${host.worlds.map(world).join('')}</div><div class="sim-row">${SHIP_IDS.map(shuttle).join('')}<button type="button" class="sim-pick ${f.full ? 'on' : ''}" data-full>${f.full ? '☑' : '☐'} Full hold</button></div>` : `<div class="sim-row">${HULL_IDS.map(shuttle).join('')}</div><p class="muted">From the station, anywhere you like. Her autopilot is aboard.</p>`;
    root.innerHTML = `<div class="panel ship sim"><div class="ship-top"><h1>Flight simulator: ${own ? 'the lander' : 'the mothership'}</h1><p class="muted">Crashing in here costs nothing</p><button type="button" class="her-does" data-back>Stand up</button></div>
      <h3>Licences <small>no ship is rented or sold without hers. Choose a ship</small></h3><div class="sim-ships">${ships}</div>${this.school()}
      ${levels}
      <h3>Free flight</h3><div class="sim-free"><div>${free}</div><button type="button" class="go" data-free>Fly</button></div>
      <div class="sim-switches"><button type="button" class="${host.advice ? 'on' : ''}" data-advice><i></i>Advice: the instructor helps you <small>key I while flying</small></button><button type="button" class="${host.voice ? 'on' : ''}" data-voice ${host.advice ? '' : 'disabled'}><i></i>Their voice</button></div></div>`;
    const on = (sel: string, go: (b: HTMLButtonElement) => void) => root.querySelectorAll<HTMLButtonElement>(sel).forEach((b) => (b.onclick = () => go(b)));
    const pick = (sel: string, go: (b: HTMLButtonElement) => void) => on(sel, (b) => {
      go(b);
      this.draw();
    });
    on('[data-back]', () => this.onBack());
    on('[data-l]', (b) => this.onLesson(all.find((l) => l.id === b.dataset.l)!));
    on('[data-exam]', (b) => this.onExam(EXAMS[b.dataset.exam as Craft]));
    pick('[data-c]', (b) => (this.craft = LAST[this.ship] = b.dataset.c as Craft));
    on('[data-v]', (b) => this.onLevel(LEVELS.find((l) => l.id === b.dataset.v)!));
    on('[data-free]', () => this.onFree({ ...f }));
    pick('[data-w]', (b) => (f.world = b.dataset.w!));
    pick('[data-s]', (b) => (own ? (f.lander = b.dataset.s as ShipId) : (f.hull = b.dataset.s as HullId)));
    pick('[data-full]', () => (f.full = !f.full));
    pick('[data-advice]', () => {
      host.advice = !host.advice;
      host.switched();
    });
    pick('[data-voice]', () => {
      host.voice = !host.voice;
      host.switched();
    });
  }
}

/** After a level: its stars, this landing beside the best one before it, and a badge if that earned one. */
export function scoredCard(root: HTMLElement, l: Level, now: Result, before: Result | null, badge: number | null, picture: string, best: boolean, choices: { name: string; go: () => void }[]): void {
  root.hidden = false;
  root.classList.add('clear');
  const for3 = [['Inside the circle', true], ['Softer than 1.8 m/s', now.stars === 3 || now.down < 1.8], ['Near the middle', now.stars === 3 || (now.stars === 2 && now.down >= 1.8)]] as const;
  root.innerHTML = `<div class="panel sim-passed sim-scored"><img src="${picture}" alt=""><h2>${l.n}. ${esc(l.name)}</h2>${stars(now.stars)}<ul>${for3.map(([t, ok]) => `<li class="${ok ? 'ok' : ''}">${ok ? '★' : '☆'} ${t}</li>`).join('')}</ul>
    <p>This time: ${flown(now)}</p><p class="${best ? 'best' : 'muted'}">${best ? (before ? `Your best yet! Before: ${flown(before)}` : 'Your first result here') : `Your best: ${'★'.repeat(before!.stars)} ${flown(before!)}`}</p>
    ${badge === null ? '' : `<div class="sim-won">${badgePicture(badge, true)}<span><b>${RANKS[badge].name} badge</b>You wear the highest one you have on your suit</span></div>`}<div class="list">${choices.map((c, i) => `<button type="button" data-i="${i}"><b>${esc(c.name)}</b></button>`).join('')}</div></div>`;
  root.querySelectorAll<HTMLButtonElement>('[data-i]').forEach((b) => (b.onclick = () => choices[Number(b.dataset.i)].go()));
}

/** After a lesson: passed, and what now. */
export function passedCard(root: HTMLElement, l: Lesson, diploma: string | null, choices: { name: string; go: () => void }[]): void {
  root.hidden = false;
  root.classList.add('clear');
  root.innerHTML = `<div class="panel sim-passed">${drillPicture(l.id)}<h2>✓ Passed: ${esc(l.name)}</h2>${diploma ? `<p class="sim-licence">${esc(diploma)}</p>` : ''}<div class="list">${choices.map((c, i) => `<button type="button" data-i="${i}"><b>${esc(c.name)}</b></button>`).join('')}</div></div>`;
  root.querySelectorAll<HTMLButtonElement>('[data-i]').forEach((b) => (b.onclick = () => choices[Number(b.dataset.i)].go()));
}
