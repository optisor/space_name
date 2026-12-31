import { FORGIVEN, type Exam } from '../data/exams';
import type { Lesson } from '../data/lessons';
import type { Mistake, WayPoint } from './examRun';
import { craftName } from './licences';

/** Something the way led to: a circle on the ground, a ring in the air, a world or the station. m, or km in space. */
export interface FlownMark { kind: 'circle' | 'gate' | 'world'; name: string; x: number; y: number; z: number; r: number }
/** An exam that is over. */
export interface Flown { ship: 'lander' | 'her'; passed: boolean; why: string; mistakes: readonly Mistake[]; way: readonly WayPoint[]; marks: readonly FlownMark[] }

const W = 640, H = 270, EDGE = 26;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const n1 = (v: number) => Math.round(v * 10) / 10;

/** The way flown with each mistake on it: a lander's from the side, a mothership's from above. */
export function flownPicture(f: Flown): string {
  const { way, marks } = f, side = f.ship === 'lander';
  if (!way.length) return '';
  // From the side: along the line from where it began to the furthest place it had to go to.
  const o = way[0], far = [...marks, ...way].reduce((a, b) => (Math.hypot(b.x - o.x, b.z - o.z) > Math.hypot(a.x - o.x, a.z - o.z) ? b : a)), l = Math.hypot(far.x - o.x, far.z - o.z) || 1, ux = (far.x - o.x) / l, uz = (far.z - o.z) / l;
  const at = (p: { x: number; y: number; z: number }): [number, number] => (side ? [(p.x - o.x) * ux + (p.z - o.z) * uz, -p.y] : [p.x, p.z]);
  // The climb home goes on for hundreds of metres: what matters is lower down.
  const low = side ? Math.min(...way.map((p) => p.ground)) : 0, top = side ? low + Math.max(120, ...marks.map((m) => m.y - low + 60), o.y - low + 20) : 0, seen = side ? way.filter((p) => p.y <= top) : way;
  const pts = [...seen.map(at), ...marks.map(at), ...marks.filter((m) => m.kind === 'world').flatMap((m) => [[m.x - m.r, m.z - m.r], [m.x + m.r, m.z + m.r]] as [number, number][])], xs = pts.map((p) => p[0]), ys = [...pts.map((p) => p[1]), ...(side ? [-low, -top] : [])];
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = Math.min((W - EDGE * 2) / Math.max(x1 - x0, 1), (H - EDGE * 2) / Math.max(y1 - y0, 1)), mx = (W - (x1 - x0) * k) / 2, my = (H - (y1 - y0) * k) / 2;
  const to = (p: { x: number; y: number; z: number }): [number, number] => {
    const [x, y] = at(p);
    return [n1(mx + (x - x0) * k), n1(my + (y - y0) * k)];
  };
  let ground = '';
  if (side) {
    const bins = new Map<number, { sum: number; n: number }>();
    const put = (x: number, y: number) => {
      const b = Math.round(x / 8), q = bins.get(b) ?? { sum: 0, n: 0 };
      q.sum += y;
      q.n++;
      bins.set(b, q);
    };
    for (const p of way) put(to({ ...p, y: p.ground })[0], to({ ...p, y: p.ground })[1]);
    for (const m of marks) if (m.kind === 'circle') put(...to(m));
    const line = [...bins].sort((a, b) => a[0] - b[0]).map(([b, q]) => [b * 8, n1(q.sum / q.n)] as const);
    ground = `<path d="M0 ${H}L0 ${line[0][1]}${line.map(([x, y]) => `L${x} ${y}`).join('')}L${W} ${line[line.length - 1][1]}L${W} ${H}Z" fill="#6f6a60"/>`;
  }
  // Worlds move: one come to twice is drawn twice, and named once if that is nearly the same place.
  const named: [string, number, number][] = [];
  const drawn = marks.map((m) => {
    const [x, y] = to(m), r = n1(m.r * k), again = named.some(([n, a, b]) => n === m.name && Math.hypot(a - x, b - y) < 60);
    named.push([m.name, x, y]);
    if (m.kind === 'circle') return `<rect x="${n1(x - Math.max(r, 7))}" y="${y - 2}" width="${n1(Math.max(r, 7) * 2)}" height="5" fill="#4fd27a"/>`;
    if (m.kind === 'gate') return `<ellipse cx="${x}" cy="${y}" rx="4" ry="${Math.max(r, 6)}" fill="none" stroke="#59d8ff" stroke-width="3"/>`;
    return `<circle cx="${x}" cy="${y}" r="${Math.max(r, 6)}" fill="${m.r ? '#8f8a7e' : 'none'}" stroke="#dfe5ec" stroke-width="${m.r ? 0 : 3}"/>${again ? '' : `<text x="${Math.max(44, Math.min(W - 44, x))}" y="${Math.min(H - 6, y + Math.max(r, 6) + 16)}" text-anchor="middle" fill="#cfd8e3" font-size="13">${esc(m.name)}</text>`}`;
  }).join('');
  const line = seen.map((p) => to(p).join(' ')).join('L');
  const [ex, ey] = to(way[way.length - 1]), end = f.passed ? '' : `<path d="M${n1(ex - 7)} ${n1(ey - 7)}l14 14M${n1(ex + 7)} ${n1(ey - 7)}l-14 14" stroke="#ff5a4f" stroke-width="4"/>`;
  // Two on one spot stand beside each other.
  const put: [number, number][] = [];
  const dots = f.mistakes.map((m, i) => {
    let [x, y] = to(way[Math.min(m.at, way.length - 1)]);
    x = Math.max(12, Math.min(W - 12, x));
    y = Math.max(12, Math.min(H - 12, y));
    while (put.some(([a, b]) => Math.hypot(a - x, b - y) < 21)) x = x > W / 2 ? x - 22 : x + 22;
    put.push([x, y]);
    return `<g class="exam-dot"><circle cx="${n1(x)}" cy="${n1(y)}" r="11" fill="#ff5a4f"/><text x="${n1(x)}" y="${n1(y + 5)}" text-anchor="middle" fill="#fff" font-size="14" font-weight="800">${i + 1}</text></g>`;
  }).join('');
  return `<svg class="exam-flown" viewBox="0 0 ${W} ${H}" role="img" aria-label="Your flight, ${f.mistakes.length} mistakes marked"><rect width="${W}" height="${H}" fill="#070b16"/>${ground}${drawn}<path d="M${line}" fill="none" stroke="#7ff3ff" stroke-width="2.5" stroke-dasharray="7 5"/>${end}${dots}</svg>`;
}

/** After an exam: the way flown, what went wrong on it, and the drill for each. */
export function examCard(root: HTMLElement, e: Exam, f: Flown, drills: readonly Lesson[], fly: (l: Lesson) => void, choices: readonly { name: string; go: () => void }[]): void {
  root.hidden = false;
  root.classList.add('clear');
  const name = esc(craftName(e.craft)), row = (m: Mistake, i: number) => {
    const d = drills[Math.min(m.drill, drills.length - 1)];
    return `<li><b>${i + 1}</b><span>${esc(m.text)}</span><button type="button" data-d="${d.n}">Drill ${d.n}: ${esc(d.name)}</button></li>`;
  };
  root.innerHTML = `<div class="panel sim-passed sim-exam ${f.passed ? '' : 'not'}"><h2>${f.passed ? `✓ ${name}: your licence` : 'Not passed yet'}</h2>
    <p>${f.passed ? `You may rent, buy and fly the ${name}. The licence hangs in your room, for good.` : `${esc(f.why)}. A new try is in a new place.`}</p>${flownPicture(f)}
    <h3>${f.mistakes.length ? `${f.mistakes.length} ${f.mistakes.length === 1 ? 'mistake' : 'mistakes'}, ${FORGIVEN} are allowed` : f.passed ? 'No mistakes at all' : 'No small mistakes'}</h3>${f.mistakes.length ? `<ol>${f.mistakes.map(row).join('')}</ol>` : ''}
    <div class="list">${choices.map((c, i) => `<button type="button" data-i="${i}"><b>${esc(c.name)}</b></button>`).join('')}</div></div>`;
  root.querySelectorAll<HTMLButtonElement>('[data-i]').forEach((b) => (b.onclick = () => choices[Number(b.dataset.i)].go()));
  root.querySelectorAll<HTMLButtonElement>('[data-d]').forEach((b) => (b.onclick = () => fly(drills.find((d) => d.n === Number(b.dataset.d))!)));
}
