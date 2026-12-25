import { groundOf } from '../data/ground';
import { resource } from '../data/resources';
import { SURVEY_DEPTHS, SURVEY_NAMES, SURVEY_PRICES, type Grade } from '../data/surveyKinds';
import { material } from '../geology/materials';
import type { PlanetData } from '../planetgen/generate';
import { drawAreas } from './descentMap';
import type { Report, Surveys, Suspect } from './groundSurvey';
import type { Pictures } from './mothership';
import { credits } from './trade';
import { css, worldColours, worldName } from './workCards';
import { MAP_PX, terrainOf } from './zoneMap';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const GRADES: readonly Grade[] = [0, 1, 2];

export interface SurveyHost {
  surveys: Surveys;
  /** The worlds shown: those with a survey to be had, or the one you are at. */
  worlds: readonly string[];
  /** At the station: buys one; says why not, or null. Without it the screen is only for reading. */
  buy?(world: string, grade: Grade): string | null;
  money(): number;
  /** A world's surface, for the map. */
  open(world: string): Promise<PlanetData>;
  pictures: Pictures;
}

/** Depth to the picture: the metres near the surface get more room. */
const W = 900, H = 500, TOP = 40;
export const yOf = (depth: number): number => TOP + (H - TOP - 10) * (depth / SURVEY_DEPTHS[2]) ** 0.6;
const wave = (y: number, s: number, a = 5): string => {
  let p = '';
  for (let x = 0; x <= W; x += 30) p += `${x ? 'L' : 'M'}${x} ${(y + Math.sin(x / 90 + s) * a + Math.sin(x / 37 + s * 2) * a * 0.4).toFixed(1)}`;
  return p;
};

/** Where each ore's spot goes across the picture, and the height of its name: names never lie on each other. */
export function placeSpots(list: readonly Suspect[]): { x: number; y0: number; y1: number; name: number }[] {
  const out: { x: number; y0: number; y1: number; name: number }[] = [], slots = Math.max(5, Math.min(8, list.length));
  for (const [i, s] of list.entries()) {
    const y0 = yOf(s.depth[0]), y1 = Math.max(y0 + 26, yOf(s.depth[1])), mid = (y0 + y1) / 2;
    let best = { x: 0, name: mid }, least = Infinity;
    for (let k = 0; k < slots; k++) for (const [n, by] of [0, 24, -24, 48, 72, 96].entries()) {
      const x = 110 + ((W - 190) * k) / (slots - 1), name = Math.max(TOP - 10, mid + by);
      const clash = out.some((o) => Math.abs(o.x - x) < 90 && Math.abs(o.name - name) < 46) ? 1e4 : 0;
      const cost = clash + n * 25 + out.reduce((sum, o) => sum + Math.max(0, Math.min(o.y1, y1) - Math.max(o.y0, y0) + 30) * Math.max(0, 1 - Math.abs(o.x - x) / 190), 0) + ((k * 5 + i * 3) % slots) * 0.5;
      if (cost < least) {
        least = cost;
        best = { x, name };
      }
    }
    out.push({ ...best, y0, y1 });
  }
  return out;
}

/** The ground cut open: the commonest rocks, a soft spot for each suspected ore, dark below what was looked at. */
export function cutPicture(world: string, r: Report | null, chosen: string | null): string {
  const g = groundOf(world), end = r ? yOf(SURVEY_DEPTHS[r.grade]) : TOP;
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The ground cut open"><defs>`;
  for (const o of r?.list ?? []) {
    const c = css(resource(o.ore).color);
    s += `<radialGradient id="cut-${o.ore}"><stop offset="0" stop-color="${c}"/><stop offset=".55" stop-color="${c}" stop-opacity=".5"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
  }
  s += '</defs>';
  if (r) for (const [i, [depth, m]] of (g?.ground ?? []).entries()) s += `<path d="${wave(yOf(depth), i * 1.7)}L${W} ${H}L0 ${H}Z" fill="${css(material(m).color)}" opacity=".6"/>`;
  if (!r || r.grade < 2) s += `<path d="${wave(end, 3, 3)}L${W} ${H}L0 ${H}Z" fill="#05070f"/><text x="${W / 2}" y="${Math.min(H - 20, Math.max(end + 50, r ? 0 : H / 2))}" fill="#8b97a6" font-size="19" font-weight="700" text-anchor="middle">${r ? 'Not looked at' : 'Nobody has looked into this ground for you yet'}</text>`;
  if (r) {
    const at = placeSpots(r.list), order = r.list.map((_, i) => i).sort((a, b) => Number(r.list[a].ore === chosen) - Number(r.list[b].ore === chosen));
    for (const i of order) {
      const o = r.list[i], { x, y0, y1, name } = at[i], y = (y0 + Math.min(y1, end)) / 2, ry = Math.max(20, (Math.min(y1, end) - y0) / 2 + 12), rx = 96 - o.chance * 0.3, on = !chosen || chosen === o.ore;
      s += `<g data-ore="${o.ore}" class="spot"><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#cut-${o.ore})" opacity="${on ? (0.35 + o.chance / 155).toFixed(2) : '.12'}"/>`;
      if (chosen === o.ore) s += `<ellipse cx="${x}" cy="${y}" rx="${rx + 4}" ry="${ry + 3}" fill="none" stroke="#7ff3ff" stroke-width="2.5" stroke-dasharray="7 6"/>`;
      s += `<text x="${x}" y="${name - 3}" class="cut-text" font-size="16" opacity="${on ? 1 : 0.25}">${esc(resource(o.ore).name.replace(/ \(.*/, ''))}</text><text x="${x}" y="${name + 18}" class="cut-text" font-size="21" opacity="${on ? 1 : 0.25}">${o.found !== null ? 'found' : `${o.chance}%`}</text></g>`;
    }
  }
  for (const d of [10, 50, 150, 300, 500]) s += `<path d="M0 ${yOf(d)}h12" stroke="#fff" stroke-width="2"/><text x="16" y="${Math.min(H - 5, yOf(d) + 5)}" class="cut-text" style="text-anchor:start" font-size="14">${d} m</text>`;
  return `${s}</svg>`;
}

/** A ring filled as far as the chance goes. */
const ring = (s: Suspect): string => {
  const c = s.found !== null ? '#4fd27a' : s.chance >= 60 ? '#4fd27a' : s.chance >= 35 ? '#ffd27a' : '#ff9a8a';
  const inside = s.found !== null ? `<path d="M14 24l6 6 12-14" fill="none" stroke="${c}" stroke-width="5"/>` : `<text x="23" y="28" fill="#fff" font-size="13" font-weight="700" text-anchor="middle">${s.chance}%</text>`;
  return `<svg class="ring" viewBox="0 0 46 46"><circle cx="23" cy="23" r="19" fill="none" stroke="#263040" stroke-width="6"/><circle cx="23" cy="23" r="19" fill="none" stroke="${c}" stroke-width="6" stroke-dasharray="${(s.found !== null ? 100 : s.chance) * 1.194} 200" transform="rotate(-90 23 23)"/>${inside}</svg>`;
};
/** A drill's core, coloured as deep as a kind of survey looks. */
const core = (d: Grade): string => {
  const h = 46, e = [0.3, 0.6, 1][d];
  return `<svg class="core" viewBox="0 0 20 ${h}">${['#9a948a', '#c9c3ae', '#5d6270', '#d2a65e', '#7d7468', '#9c7b72'].map((c, i) => `<rect x="1" y="${(i * h) / 6}" width="18" height="${h / 6 + 0.5}" fill="${c}"/>`).join('')}<rect x="1" y="${h * e}" width="18" height="${h}" fill="#05070f" opacity=".88"/></svg>`;
};
const INSTRUMENT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 13h4l2-7 4 14 3-10 2 3h5" fill="none" stroke="#7ff3ff" stroke-width="2" stroke-linejoin="round"/></svg>';

/**
 * Ground surveys (survey design): at the station's screen they are bought and read, elsewhere only read. It fills the
 * page's menu layer.
 */
export class SurveyScreen {
  onBack: () => void = () => {};
  private world: string;
  private chosen: string | null = null;
  private map = false;

  constructor(private readonly root: HTMLElement, private readonly host: SurveyHost, world?: string) {
    this.world = world ?? host.worlds.find((w) => host.surveys.grade(w) !== null) ?? host.worlds[0] ?? '';
    root.innerHTML = `<div class="panel ship survey">
      <div class="ship-top"><h1>Ground surveys</h1>${host.buy ? '<b class="money" data-is="money"></b>' : ''}<p class="muted" data-note></p><button type="button" class="link" data-back>Back (Esc)</button></div>
      <div class="survey-cols"><div class="survey-worlds" data-worlds></div>
        <div><div class="survey-kinds" data-kinds></div>
          <div class="survey-view" data-view></div>
          <div class="survey-tabs" data-tabs></div></div>
        <div class="survey-list" data-list></div></div></div>`;
    root.hidden = false;
    root.classList.add('clear');
    this.q<HTMLButtonElement>('[data-back]').onclick = () => this.onBack();
    this.draw();
  }

  private q<E extends HTMLElement = HTMLElement>(s: string): E {
    return this.root.querySelector<E>(s)!;
  }
  private note(text: string, warn = false): void {
    const n = this.q('[data-note]');
    n.textContent = text;
    n.classList.toggle('err', warn);
  }

  private draw(): void {
    const { surveys, buy } = this.host, r = surveys.report(this.world);
    if (this.chosen && !r?.list.some((s) => s.ore === this.chosen)) this.chosen = null;
    if (r?.grade !== 2) this.map = false;
    if (buy) this.q('[data-is="money"]').textContent = credits(this.host.money());
    this.worlds();
    this.kinds();
    this.view(r);
    this.list(r);
  }

  private worlds(): void {
    const { worlds, surveys } = this.host, box = this.q('[data-worlds]');
    box.innerHTML = worlds.map((w) => {
      const [, a, b, c] = worldColours(w), g = surveys.grade(w);
      return `<button type="button" class="${w === this.world ? 'on' : ''}" data-world="${esc(w)}"><i style="background:radial-gradient(circle at 32% 30%, ${css(c)}, ${css(b)} 35%, ${css(a)} 62%, #05060c 98%)"></i><b>${esc(worldName(w))}</b><small>${g === null ? 'No survey yet' : SURVEY_NAMES[g]}</small></button>`;
    }).join('');
    box.querySelectorAll<HTMLButtonElement>('button').forEach((b, i) => (b.onclick = () => {
      this.world = worlds[i];
      this.chosen = null;
      this.note('');
      this.draw();
    }));
  }

  private kinds(): void {
    const { surveys, buy } = this.host, box = this.q('[data-kinds]'), have = surveys.grade(this.world);
    box.hidden = !buy;
    if (!buy) return;
    box.innerHTML = GRADES.map((d) => {
      const cr = surveys.price(this.world, d), upgrade = cr !== null && cr < SURVEY_PRICES[d];
      return `<button type="button" data-buy="${d}" class="${have === d ? 'on' : ''}${cr !== null && cr > this.host.money() ? ' dear' : ''}" ${cr === null ? 'disabled' : ''}>${core(d)}<span><b>${SURVEY_NAMES[d]}</b><small>down to ${SURVEY_DEPTHS[d]} m${d === 2 ? ', and where to begin' : ''}</small>
        <em>${cr === null ? (have === d ? 'You have it' : 'You have a better one') : `Buy for ${credits(cr)}${upgrade ? ', the difference' : ''}`}</em></span></button>`;
    }).join('');
    box.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach((b) => (b.onclick = () => {
      const d = Number(b.dataset.buy) as Grade, why = buy(this.world, d);
      this.note(why ?? `The ground of ${worldName(this.world)}, down to ${SURVEY_DEPTHS[d]} m`, !!why);
      if (!why) this.draw();
    }));
  }

  private choose(ore: string): void {
    this.chosen = this.chosen === ore ? null : ore;
    this.draw();
  }

  private view(r: Report | null): void {
    const box = this.q('[data-view]'), tabs = this.q('[data-tabs]');
    box.classList.toggle('map', this.map);
    tabs.innerHTML = r?.grade === 2 ? `<button type="button" data-tab="cut" class="${this.map ? '' : 'on'}">The ground cut open</button><button type="button" data-tab="map" class="${this.map ? 'on' : ''}">Where to begin looking</button>` : '';
    tabs.querySelectorAll<HTMLButtonElement>('button').forEach((b) => (b.onclick = () => {
      this.map = b.dataset.tab === 'map';
      this.draw();
    }));
    if (this.map) return void this.places(box, r!);
    box.innerHTML = cutPicture(this.world, r, this.chosen);
    box.querySelectorAll<SVGGElement>('[data-ore]').forEach((g) => g.addEventListener('click', () => this.choose(g.dataset.ore!)));
  }

  /** The world from above, with the areas of the chosen ore, or all of them faintly. */
  private async places(box: HTMLElement, r: Report): Promise<void> {
    box.innerHTML = '<canvas></canvas><p class="map-wait">Reading the map…</p>';
    const canvas = box.querySelector('canvas')!, dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = canvas.height = Math.round(MAP_PX * dpr);
    try {
      const p = await this.host.open(this.world);
      // Another world, ore or picture was chosen by now.
      if (!canvas.isConnected) return;
      const c = canvas.getContext('2d'), t = terrainOf(p);
      if (c) {
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (t) c.drawImage(t, 0, 0, MAP_PX, MAP_PX);
        const named: { x: number; y: number }[] = [];
        for (const s of r.list) {
          if (this.chosen && s.ore !== this.chosen) continue;
          drawAreas(c, s.areas, p.meta.size, css(resource(s.ore).color), !this.chosen);
          c.font = "700 13px 'Work Sans', system-ui, sans-serif";
          c.textAlign = 'center';
          c.lineWidth = 3;
          c.strokeStyle = '#000a';
          c.fillStyle = '#fff';
          for (const a of s.areas) {
            const text = resource(s.ore).name.replace(/ \(.*/, ''), x = (a.x * MAP_PX) / p.meta.size;
            let y = (a.z * MAP_PX) / p.meta.size + 4;
            // Below the names already there.
            for (let i = 0; i < named.length; i++) if (Math.abs(named[i].x - x) < 90 && Math.abs(named[i].y - y) < 15) {
              y = named[i].y + 15;
              i = -1;
            }
            named.push({ x, y });
            c.strokeText(text, x, y);
            c.fillText(text, x, y);
          }
        }
      }
      const s = r.list.find((x) => x.ore === this.chosen), wait = box.querySelector<HTMLElement>('.map-wait')!;
      wait.hidden = !s?.everywhere;
      wait.textContent = 'In many places: no one of them is best';
    } catch (err) {
      if (canvas.isConnected) box.querySelector('.map-wait')!.textContent = `This world could not be read: ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  private list(r: Report | null): void {
    const box = this.q('[data-list]'), { pictures } = this.host;
    if (!r) {
      box.innerHTML = `<p class="muted">${this.host.buy ? 'A survey says what a geologist suspects, how deep and why, never what is surely there. It can be wrong, and it can miss things: a deeper one misses less.' : 'You have no survey of this world. The station sells them.'}</p>`;
      return;
    }
    const pic = (ore: string) => (pictures.ores[ore] ? `<img src="${pictures.ores[ore]}" alt="">` : `<i style="background:${css(resource(ore).color)}"></i>`);
    box.innerHTML = `<h3>Suspected in the ground</h3>${r.list.map((s) => `<button type="button" data-ore="${s.ore}" class="${s.ore === this.chosen ? 'on' : ''}">
      <span class="ore-top">${pic(s.ore)}<span><b>${esc(resource(s.ore).name)}</b><small>${s.found !== null ? `you found it ${s.found} m down` : `${s.depth[0]} to ${s.depth[1]} m${s.deeper ? ' or deeper' : ' down'}`}${s.found === null && s.chance !== s.bought ? ` · was ${s.bought}%` : ''}</small></span>${ring(s)}</span>
      <span class="clues">${s.clues.map((c) => `<span class="${c.dug ? 'dug' : ''}"${c.dug ? ' title="You dug this here"' : ''}>${c.material === null ? INSTRUMENT : pictures.blocks[c.material] ? `<img src="${pictures.blocks[c.material]}" alt="">` : ''}${esc(c.words)}${c.dug ? ' ✓' : ''}</span>`).join('')}</span></button>`).join('')}
      ${r.missed.length ? `<h3>Found by you, seen by nobody</h3>${r.missed.map((m) => `<div class="ore-top">${pic(m.ore)}<span><b>${esc(resource(m.ore).name)}</b><small>${m.depth} m down</small></span></div>`).join('')}` : ''}
      <p class="muted">60% means it is there about 60 times in 100. Ore that nobody saw may still be there.</p>`;
    box.querySelectorAll<HTMLButtonElement>('[data-ore]').forEach((b) => (b.onclick = () => this.choose(b.dataset.ore!)));
  }
}
