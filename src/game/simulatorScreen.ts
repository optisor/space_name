import { HER_LESSONS, LANDER_LESSONS, type Lesson, type SimShip } from '../data/lessons';
import { LEVELS, PER_RANK, RANKS, type Level } from '../data/levels';
import { LICENCE_FLIGHTS, type LicenceFlight } from '../data/licenceFlights';
import { HULL_IDS, SHIP_IDS, type HullId, type ShipId } from '../data/ships';
import type { Result } from './levelScore';
import { craftName, habitLine, type Craft, type Licences } from './licences';
import { css, worldColours, worldName } from './workCards';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** The two ships, small, about their middle; `turn`: degrees. */
const lander = (x: number, y: number, k = 1, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k})"><path d="M-9 -4L-6 -15H6L9 -4V4H-9Z" fill="#dfe5ec"/><path d="M-9 -4H9V4H-9Z" fill="#c8a040"/><path d="M-8 4L-13 13M8 4L13 13M-16 13H-10M10 13H16" stroke="#8a929e" stroke-width="2.4" fill="none"/></g>`;
const her = (x: number, y: number, k = 1, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k})"><path d="M24 0L14 -5H-14V5H14Z" fill="#dfe5ec"/><path d="M-10 -9H6V-5H-10ZM-10 5H6V9H-10Z" fill="#35a0c0"/><path d="M-14 -4L-20 -7V7L-14 4Z" fill="#8a929e"/></g>`;
const ground = (c: string, y = 78) => `<path d="M0 ${y}Q30 ${y - 7} 60 ${y}T120 ${y}T160 ${y - 3}V96H0Z" fill="${c}"/>`;
const flame = (x: number, y: number, turn = 0, l = 16) => `<path d="M-4 0L0 ${l}L4 0Z" transform="translate(${x} ${y}) rotate(${turn})" fill="#ffb060"/>`;
const arrow = (d: string, c = '#7ff3ff') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="3" stroke-dasharray="5 5"/>`;
const ball = (x: number, y: number, r: number, c: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const MOON = '#8f8a7e', STORM = '#7a5a94', GIANT = '#c0703a', STATION = '<g fill="none" stroke="#dfe5ec" stroke-width="4"><circle cx="126" cy="46" r="17"/><path d="M126 29V63M109 46H143" stroke-width="2"/></g>';
const circle = (x: number, y: number) => `<g fill="none" stroke="#7ff3ff" stroke-width="2.5"><circle cx="${x}" cy="${y}" r="9"/><path d="M${x - 17} ${y}h6M${x + 11} ${y}h6M${x} ${y - 17}v6M${x} ${y + 11}v6"/></g>`;
/** What each lesson is about, drawn. */
const PICTURE: Readonly<Record<string, string>> = {
  l1: `${ground(MOON)}<path d="M20 56H140M20 26H140" stroke="#4fd27a" stroke-width="2" stroke-dasharray="6 5"/>${flame(80, 48)}${lander(80, 42, 0.9)}`,
  l2: `${ground(MOON)}<path d="M124 6V76" stroke="#7ff3ff" stroke-width="5" opacity=".8"/>${arrow('M50 40Q84 22 112 40')}${flame(33, 53, 18)}${lander(36, 44, 0.9, 16)}`,
  l3: `${ground(MOON)}${arrow('M80 6V34')}${flame(80, 66, 0, 11)}${lander(80, 58, 0.95)}`,
  l4: `${ground(MOON, 86)}${her(80, 14, 0.9)}${arrow('M80 48V28')}${flame(80, 72)}${lander(80, 64, 0.8)}`,
  l5: `${ground(STORM, 80)}<path d="M80 96V74Q110 68 160 78V96Z" fill="${GIANT}"/><path d="M6 24H52M14 36H64M4 48H44" stroke="#c79aff" stroke-width="3" stroke-linecap="round"/>${lander(48, 62, 0.8, -14)}${lander(122, 60, 1.05)}`,
  h1: `${STATION}${circle(92, 46)}<path d="M4 46L18 42V50Z" fill="#ffb060"/>${her(40, 46, 0.95)}`,
  h2: `${ball(30, 26, 9, '#9fd8ff')}${ball(128, 34, 15, MOON)}${ball(66, 18, 6, '#9a7b5e')}<path d="M128 13l7 7-7 7-7-7z" transform="translate(0 14)" fill="none" stroke="#7ff3ff" stroke-width="3"/>${arrow('M52 70Q90 66 112 44')}${her(32, 74, 0.85, -8)}`,
  h3: `${ball(134, 48, 20, MOON)}${flame(82, 48, -90, 22)}${her(56, 48, 0.95, 180)}<path d="M20 38l20 20M40 38l-20 20" transform="translate(-14 0)" stroke="#ffb060" stroke-width="3"/>`,
  h4: `${STATION}${arrow('M66 46H104', '#4fd27a')}${her(38, 46, 0.95)}`,
  h5: `${ball(136, 28, 15, MOON)}${arrow('M44 68Q90 66 120 40')}${her(28, 72, 0.7, -10)}<rect x="12" y="12" width="66" height="13" rx="4" fill="#2b3442"/><rect x="12" y="12" width="56" height="13" rx="4" fill="#4fd27a"/>`,
};
const picture = (id: string) => `<svg viewBox="0 0 160 96" aria-hidden="true"><rect width="160" height="96" fill="#070b16"/><g fill="#fff" opacity=".7"><circle cx="18" cy="14" r="1"/><circle cx="60" cy="8" r="1"/><circle cx="104" cy="16" r="1"/><circle cx="148" cy="66" r="1"/><circle cx="12" cy="58" r="1"/></g>${PICTURE[id]}</svg>`;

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

/** The list at a seat of the simulator: its five lessons, free flight, and whether there is advice (simulator design). */
export class SeatScreen {
  onBack: () => void = () => {};
  onLesson: (l: Lesson) => void = () => {};
  onLicence: (l: LicenceFlight) => void = () => {};
  onLevel: (l: Level) => void = () => {};
  onFree: (f: FreeFlight) => void = () => {};
  private readonly free: FreeFlight;

  constructor(private readonly root: HTMLElement, private readonly ship: SimShip, private readonly host: SeatHost) {
    this.free = { world: host.worlds.includes('moon-1001') ? 'moon-1001' : host.worlds[0], lander: 'basic', hull: 'standard', full: false };
    root.hidden = false;
    root.classList.add('clear');
    this.draw();
  }

  /** A ship's licence: earned, or its lesson and exam to fly. */
  private licenceCard(id: Craft, next: boolean): string {
    const { host } = this, L = host.licences, has = L.has(id), taught = L.taught(id), pic = host.picture(id), [lesson, exam] = LICENCE_FLIGHTS[id];
    const btn = (n: 0 | 1, name: string, done: boolean, shut = false) => `<button type="button" data-lic="${id}" data-exam="${n}" class="${done ? 'done' : ''}" title="${esc((n ? exam : lesson).does)}" ${shut ? 'disabled' : ''}>${done ? '✓ ' : ''}${name}</button>`;
    return `<div class="sim-card sim-lic ${next ? 'next' : ''} ${has ? 'has' : ''}">${pic ? `<img src="${pic}" alt="">` : ''}<b>${esc(craftName(id))}</b><span>${esc(habitLine(id) || lesson.does)}</span>${has ? '<em>✓ Licence</em>' : ''}<div>${btn(0, 'Lesson', taught)}${btn(1, 'Exam', has, !taught)}</div></div>`;
  }

  private draw(): void {
    const { root, host, free: f } = this, own = this.ship === 'lander', all = own ? LANDER_LESSONS : HER_LESSONS, begins = !host.licences.has(own ? 'basic' : 'standard'), next = begins ? undefined : all.find((l) => !host.passed(l));
    const lessons = all.map((l) => `<button type="button" class="sim-card ${l === next ? 'next' : ''}" data-l="${l.id}">${picture(l.id)}<b>${l.n}. ${esc(l.name)}</b><span>${esc(l.does)}</span>${host.passed(l) ? '<em>✓ Passed</em>' : ''}</button>`).join('');
    const todo = LANDER_LESSONS.filter((l) => !host.passed(l)).length;
    const level = (l: Level) => {
      const b = host.best(l);
      return `<button type="button" class="sim-card" data-v="${l.id}" ${todo ? 'disabled' : ''}><img src="${host.pictures}${l.id}.jpg" alt=""><b>${l.n}. ${esc(l.name)}</b><span>${esc(l.does)}</span><small>${esc(l.hard)}</small>${todo ? '' : `<u>${stars(b?.stars ?? 0)}${b ? `<small>Best: ${flown(b)}</small>` : ''}</u>`}</button>`;
    };
    const levels = !own ? '' : `<h3>Levels${todo ? ` <small>open after the five lessons: ${todo} to go</small>` : ' <small>any of them, in any order. Pass all five of a rank for its badge</small>'}</h3><div class="${todo ? 'sim-shut' : ''}">${RANKS.map((r, k) => `<div class="sim-rank" style="--c:${css(r.colour)}">${badgePicture(k, host.earned(k))}<b>${r.name}</b><small>${host.earned(k) ? 'Badge earned' : `${LEVELS.filter((l) => l.rank === k && host.best(l)).length} of ${PER_RANK} passed`}</small></div><div class="sim-cards">${LEVELS.filter((l) => l.rank === k).map(level).join('')}</div>`).join('')}</div>`;
    const world = (id: string) => {
      const [a, b, c] = worldColours(id);
      return `<button type="button" class="sim-pick ${id === f.world ? 'on' : ''}" data-w="${id}"><i style="background:radial-gradient(circle at 35% 32%, ${css(c)}, ${css(b)} 55%, ${css(a)})"></i>${esc(worldName(id))}</button>`;
    };
    const shuttle = (id: Craft) => `<button type="button" class="sim-pick ${id === (own ? f.lander : f.hull) ? 'on' : ''}" data-s="${id}">${host.picture(id) ? `<img src="${host.picture(id)}" alt="">` : ''}${esc(craftName(id))}</button>`;
    const kind: readonly Craft[] = own ? SHIP_IDS : HULL_IDS, first = host.licences.has(kind[0]) ? null : kind[0];
    const free = own ? `<div class="sim-row">${host.worlds.map(world).join('')}</div><div class="sim-row">${SHIP_IDS.map(shuttle).join('')}<button type="button" class="sim-pick ${f.full ? 'on' : ''}" data-full>${f.full ? '☑' : '☐'} Full hold</button></div>` : `<div class="sim-row">${HULL_IDS.map(shuttle).join('')}</div><p class="muted">From the station, anywhere you like. Her autopilot is aboard.</p>`;
    root.innerHTML = `<div class="panel ship sim"><div class="ship-top"><h1>Flight simulator: ${own ? 'the lander' : 'the mothership'}</h1><p class="muted">Crashing in here costs nothing</p><button type="button" class="her-does" data-back>Stand up</button></div>
      <h3>Licences <small>no ship is rented or sold without hers: a lesson, then an exam</small></h3><div class="sim-cards sim-lics">${kind.map((id) => this.licenceCard(id, id === first)).join('')}</div>
      <h3>Flying school <small>${host.diploma() ? 'you have its diploma' : 'all ten lessons, five at each seat, earn its diploma'}</small></h3><div class="sim-cards">${lessons}</div>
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
    on('[data-lic]', (b) => this.onLicence(LICENCE_FLIGHTS[b.dataset.lic as Craft][Number(b.dataset.exam)]));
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
  root.innerHTML = `<div class="panel sim-passed">${picture(l.id)}<h2>✓ Passed: ${esc(l.name)}</h2>${diploma ? `<p class="sim-licence">${esc(diploma)}</p>` : ''}<div class="list">${choices.map((c, i) => `<button type="button" data-i="${i}"><b>${esc(c.name)}</b></button>`).join('')}</div></div>`;
  root.querySelectorAll<HTMLButtonElement>('[data-i]').forEach((b) => (b.onclick = () => choices[Number(b.dataset.i)].go()));
}

/** After a lesson or an exam towards a licence; `picture`: the ship. */
export function earnedCard(root: HTMLElement, l: LicenceFlight, picture: string, choices: { name: string; go: () => void }[]): void {
  root.hidden = false;
  root.classList.add('clear');
  const name = esc(craftName(l.craft)), habit = habitLine(l.craft);
  root.innerHTML = `<div class="panel sim-passed sim-earned">${picture ? `<img src="${picture}" alt="">` : ''}<h2>✓ ${l.exam ? `${name}: your licence` : `${name}: lesson passed`}</h2>
    <p class="${l.exam ? 'sim-licence' : ''}">${l.exam ? `You may rent, buy and fly the ${name}. The licence hangs in your room, for good.` : esc(habit ? `Remember: ${habit.charAt(0).toLowerCase()}${habit.slice(1)}.` : 'The exam is open now.')}</p><div class="list">${choices.map((c, i) => `<button type="button" data-i="${i}"><b>${esc(c.name)}</b></button>`).join('')}</div></div>`;
  root.querySelectorAll<HTMLButtonElement>('[data-i]').forEach((b) => (b.onclick = () => choices[Number(b.dataset.i)].go()));
}
