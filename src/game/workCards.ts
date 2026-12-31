import type { ItemId } from '../data/items';
import { PLANET_TYPES, type PlanetTypeId } from '../data/planetTypes';
import { TUNING } from '../data/tuning';
import { STATION_ID, bodyOf, isRock, makeBodies } from '../space/system';
import { hasPlace, itemOf, jobName, thingName, timeText, workName, type Job, type Offer, type Thing, type Work, type WorkDesk } from './contracts';
import type { BlockIcons, BuildIcons, Icons, OreIcons } from './itemIcons';
import { credits } from './trade';

/** The pictures cards are made of; '' for one that could not be drawn. */
export interface WorkPictures { blocks: BlockIcons; ores: OreIcons; items: Icons; builds: BuildIcons; wreck: string; miner: string; pad: string }

export function workPicture(w: Work, p: WorkPictures): string {
  switch (w.kind) {
    case 'goods': {
      const it = itemOf(w.good);
      return it.kind === 'block' ? p.blocks[it.material] ?? '' : p.ores[w.good] ?? '';
    }
    case 'field': return p.builds.solar;
    case 'pad': return p.pad;
    case 'load': return p.wreck;
    case 'miner': return p.miner;
  }
}
export const thingPicture = (t: Thing, p: WorkPictures): string => (t.kind === 'machine' ? p.builds[t.id] : t.kind === 'item' ? p.items[t.id as ItemId] : '');

const bodies = makeBodies();
export const worldName = (id: string): string => (isRock(id) ? 'The asteroid' : null) ?? bodyOf(bodies, id === STATION_ID ? null : id)?.name ?? id;
/** As one says it: "the calm moon", but "Storm world 8". */
export const theWorld = (id: string): string => {
  const n = worldName(id);
  return /\d$/.test(n) ? n : `the ${n.toLowerCase()}`;
};
export const css = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;
export const worldColours = (id: string): readonly number[] => PLANET_TYPES[id.split('-')[0] as PlanetTypeId]?.surface ?? [0x888888, 0x888888, 0x888888, 0x888888];

/** A place of the board: a card to take, or work taken on. */
export type CardFace =
  | { kind: 'offer'; offer: Offer; why: string | null }
  | { kind: 'job'; job: Job; missing: string | null; left: number; cr: number };
export const CARD_PX = { w: 390, h: 480 } as const;

const loaded = new Map<string, Promise<HTMLImageElement | null>>();
function image(src: string): Promise<HTMLImageElement | null> {
  let p = loaded.get(src);
  if (!p) {
    p = !src ? Promise.resolve(null) : new Promise((done) => {
      const i = new Image();
      i.onload = () => done(i);
      i.onerror = () => done(null);
      i.src = src;
    });
    loaded.set(src, p);
  }
  return p;
}

/** Whether a card was hung at the tick of the board it is now: a number of its id says when. */
export const hungNow = (id: string, clock: number): boolean => {
  const t = Number(id.split('-')[1]);
  return t > 0 && t === Math.floor(clock / TUNING.contracts.turn);
};

/** The last drawing asked of each canvas: one whose pictures load late never covers a newer one. */
const latest = new WeakMap<HTMLCanvasElement, CardFace>();

/** Draws a card: the thing large, then how much, the pay, the time and the stars. Not where: that is no matter of who asks. */
export async function drawCard(c: HTMLCanvasElement, f: CardFace, pics: WorkPictures): Promise<boolean> {
  latest.set(c, f);
  const o = f.kind === 'offer' ? f.offer : f.job, [pic, prize] = await Promise.all([image(workPicture(o.work, pics)), image(o.thing ? thingPicture(o.thing, pics) : '')]);
  if (latest.get(c) !== f) return false;
  const g = c.getContext('2d'), { w, h } = CARD_PX;
  c.width = w;
  c.height = h;
  if (!g) return false;
  const ready = f.kind === 'job' && !f.missing, late = f.kind === 'job' && f.left < 0, shut = f.kind === 'offer' && f.why !== null;
  const text = (s: string, x: number, y: number, size: number, colour: string, align: CanvasTextAlign = 'center', weight = 700, wide = w - 30) => {
    g.font = `${weight} ${size}px 'Work Sans', system-ui, sans-serif`;
    g.textAlign = align;
    g.fillStyle = colour;
    g.fillText(s, x, y, wide);
  };
  g.textBaseline = 'middle';
  g.fillStyle = ready ? '#1d3b2a' : '#1a2030';
  g.beginPath();
  g.roundRect(0, 0, w, h, 26);
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = ready ? '#4fd27a' : late ? '#ffb06a' : f.kind === 'job' ? '#7ff3ff' : '#3a4360';
  g.stroke();
  text(o.who, w / 2, 34, 26, '#a9b0c2', 'center', 600);
  if (pic) {
    const s = Math.min(190 / pic.width, 190 / pic.height);
    g.drawImage(pic, w / 2 - (pic.width * s) / 2, 148 - (pic.height * s) / 2, pic.width * s, pic.height * s);
  }
  const label = workName(o.work);
  text(label.charAt(0).toUpperCase() + label.slice(1), w / 2, 278, 40, '#ffffff');
  if (o.thing && !late) {
    if (prize) g.drawImage(prize, 40, 316, 60, 60);
    text(thingName(o.thing), prize ? w / 2 + 36 : w / 2, 346, 30, '#ffd27a', 'center', 700, prize ? 240 : w - 40);
  } else text(credits(f.kind === 'job' ? f.cr : o.cr), w / 2, 346, 44, late ? '#ffb06a' : '#ffd27a');
  if (f.kind === 'offer') {
    text(timeText(o.time), 26, 432, 27, '#cdd5e4', 'left', 600, 180);
    if (o.stars) text('★'.repeat(o.stars), w - 26, 432, 30, shut ? '#ff8a8a' : '#ffd24f', 'right', 700, 180);
    else text('For anyone', w - 26, 432, 24, '#7f8aa0', 'right', 600, 180);
    if (shut) {
      g.fillStyle = 'rgba(8,10,18,.34)';
      g.beginPath();
      g.roundRect(0, 0, w, h, 26);
      g.fill();
    }
  } else {
    text(ready ? 'Hand it over' : f.missing!, w / 2, 412, 26, ready ? '#8df0ae' : '#cdd5e4', 'center', 600);
    text(late ? 'Late: the pay falls' : `${timeText(f.left)} left`, w / 2, 448, 26, late ? '#ffb06a' : '#a9b0c2', 'center', 600);
  }
  return true;
}

/** Work of yours as the screens aboard her and at the station show it. */
export interface JobCard { picture: string; name: string; /** Where it is; '' for goods. */ world: string; line: string; time: string; state: 'open' | 'ready' | 'late' }
export const jobCards = (d: WorkDesk, p: WorkPictures): JobCard[] => [
  ...d.jobs.map(({ job, missing, left }): JobCard => ({
    picture: workPicture(job.work, p), name: jobName(job), world: hasPlace(job.work) ? worldName(job.world) : '', line: missing ?? 'Ready to hand over',
    time: left < 0 ? 'Late' : `${timeText(left)} left`, state: missing ? (left < 0 ? 'late' : 'open') : 'ready',
  })),
  ...d.tales.map(({ job, missing }): JobCard => ({ picture: workPicture(job.work, p), name: jobName(job), world: worldName(job.world), line: missing ?? `Go and tell ${job.who}`, time: 'No hurry', state: missing ? 'open' : 'ready' })),
];
export const jobsHtml = (list: readonly JobCard[]): string => list.map((c) => `<div class="job-card ${c.state}">${c.picture ? `<img src="${c.picture}" alt="">` : ''}<b>${c.name}</b><small>${c.world ? `${c.world} · ` : ''}${c.time}</small><small>${c.line}</small></div>`).join('');

/** A line for the plate under the cross-hair. */
export const payText = (o: Offer): string => (o.thing ? thingName(o.thing) : credits(o.cr));

