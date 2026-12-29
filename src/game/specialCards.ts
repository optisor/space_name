import { CLIENT_IDS, CLIENTS, type ClientId } from '../data/clients';
import { SPECIAL } from '../data/special';
import { timeText } from './contracts';
import { MOST_TRUST, type SpecialJob, type SpecialOffer } from './special';
import { drawSpecial, specialPicture } from './specialArt';
import { credits } from './trade';
import { CARD_PX, worldName, type JobCard } from './workCards';

/** Special work as the station shows it. */
export interface SpecialDesk {
  clients: { id: ClientId; level: number; parts: number; of: number }[];
  cards: ({ offer: SpecialOffer; why: string | null } | null)[];
  jobs: { job: SpecialJob; left: number | null; line: string }[];
  take(o: SpecialOffer): SpecialJob | null;
  /** The pay for work that is done. */
  collect(id: string): { cr: number; level: number | null; star: boolean; gift: string } | null;
  drop(id: string): boolean;
}
export type SpecialFace = { kind: 'offer'; offer: SpecialOffer; why: string | null } | { kind: 'job'; job: SpecialJob; left: number | null; line: string };

const font = (weight: number, px: number) => `${weight} ${px}px 'Work Sans', system-ui, sans-serif`;
const leftText = (s: number | null): string => (s === null ? 'No hurry' : `${timeText(s)} left`);

/** Draws a card: who asks across its head, the picture, the pay, the time and the trust it takes. */
export function drawSpecialCard(c: HTMLCanvasElement, f: SpecialFace): void {
  const { w, h } = CARD_PX, g = c.getContext('2d'), o = f.kind === 'offer' ? f.offer : f.job, who = CLIENTS[o.client], won = f.kind === 'job' && f.job.end === 'won';
  c.width = w;
  c.height = h;
  if (!g) return;
  const text = (s: string, x: number, y: number, px: number, colour: string, align: CanvasTextAlign = 'center', weight = 700, wide = w - 30) => {
    g.font = font(weight, px);
    g.textAlign = align;
    g.fillStyle = colour;
    g.fillText(s, x, y, wide);
  };
  g.textBaseline = 'middle';
  g.beginPath();
  g.roundRect(0, 0, w, h, 26);
  g.clip();
  g.fillStyle = won ? '#1d3b2a' : '#1a2030';
  g.fillRect(0, 0, w, h);
  g.fillStyle = who.colour;
  g.fillRect(0, 0, w, 58);
  text(who.name, w / 2, 31, 28, '#151b24');
  drawSpecial(g, o.kind, 20, 74, w - 40, 176);
  text(SPECIAL[o.kind].name, w / 2, 286, 36, '#ffffff');
  text(credits(o.cr), w / 2, 342, 44, '#ffd27a');
  if (f.kind === 'offer') {
    text(o.time === null ? 'No time limit' : timeText(o.time), 26, 436, 27, '#cdd5e4', 'left', 600, 190);
    if (o.trust) text('◆'.repeat(o.trust), w - 26, 436, 28, f.why ? '#ff8a8a' : who.colour, 'right', 700, 160);
    else text('For anyone', w - 26, 436, 24, '#7f8aa0', 'right', 600, 160);
    if (f.why) {
      g.fillStyle = 'rgba(8,10,18,.34)';
      g.fillRect(0, 0, w, h);
    }
  } else {
    text(won ? 'Done: take your pay' : f.line, w / 2, 402, 26, won ? '#8df0ae' : '#cdd5e4', 'center', 600);
    if (!won) text(leftText(f.left), w / 2, 442, 26, '#a9b0c2', 'center', 600);
  }
  g.lineWidth = 8;
  g.strokeStyle = won ? '#4fd27a' : f.kind === 'job' ? who.colour : '#3a4360';
  g.beginPath();
  g.roundRect(0, 0, w, h, 26);
  g.stroke();
}

export const TRUST_PX = { w: 816, h: 480 } as const;
/** Draws how far each client trusts you: five marks, the next one filling. */
export function drawTrust(c: HTMLCanvasElement, clients: SpecialDesk['clients']): void {
  const { w, h } = TRUST_PX, g = c.getContext('2d');
  c.width = w;
  c.height = h;
  if (!g) return;
  g.fillStyle = '#141a26';
  g.beginPath();
  g.roundRect(0, 0, w, h, 26);
  g.fill();
  g.textBaseline = 'middle';
  g.fillStyle = '#cdd5e4';
  g.font = font(600, 32);
  g.textAlign = 'center';
  g.fillText('Who trusts you', w / 2, 40);
  clients.forEach((k, i) => {
    const y = 118 + i * 94, who = CLIENTS[k.id];
    g.fillStyle = who.colour;
    g.fillRect(28, y - 30, 10, 60);
    g.textAlign = 'left';
    g.font = font(700, 32);
    g.fillText(who.name, 58, y, 290);
    for (let n = 0; n < MOST_TRUST; n++) {
      const x = 376 + n * 84, share = n < k.level ? 1 : n === k.level && k.of ? k.parts / k.of : 0;
      g.fillStyle = '#2a3346';
      g.fillRect(x, y - 17, 74, 34);
      g.fillStyle = who.colour;
      g.fillRect(x, y - 17, 74 * share, 34);
    }
  });
}
/** All clients in order, those who do not speak to you yet left out. */
export const clientRows = (level: (c: ClientId) => number, next: (c: ClientId) => { parts: number; of: number }, stars: number): SpecialDesk['clients'] =>
  CLIENT_IDS.filter((id) => CLIENTS[id].stars <= stars).map((id) => ({ id, level: level(id), ...next(id) }));

export const specialJobCards = (d: Pick<SpecialDesk, 'jobs'>): JobCard[] => d.jobs.map(({ job, left, line }) => ({
  picture: specialPicture(job.kind), name: SPECIAL[job.kind].name, world: job.world ? worldName(job.world) : '', line: job.end === 'won' ? 'Done: your pay waits at the station' : line, time: job.end ? '' : leftText(left), state: job.end === 'won' ? 'ready' : 'open',
}));

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** One piece of special work, opened: who asks, what they say, what there is to do, and whether you want it. */
export class SpecialScreen {
  onBack: () => void = () => {};
  onTake: () => void = () => {};
  onCollect: () => void = () => {};
  onDrop: () => void = () => {};

  constructor(root: HTMLElement, f: SpecialFace, h: { money: number; client: SpecialDesk['clients'][number] | undefined }) {
    const o = f.kind === 'offer' ? f.offer : f.job, s = SPECIAL[o.kind], who = CLIENTS[o.client], won = f.kind === 'job' && f.job.end === 'won', k = h.client;
    const fact = (name: string, value: string, more = '') => `<div><small>${name}</small><b>${value}</b>${more ? `<span>${more}</span>` : ''}</div>`;
    const steps = Array.from({ length: MOST_TRUST }, (_, n) => `<i style="background:linear-gradient(90deg, ${who.colour} ${(!k ? 0 : n < k.level ? 1 : n === k.level && k.of ? k.parts / k.of : 0) * 100}%, #2a3346 0)"></i>`).join('');
    const pic = specialPicture(o.kind);
    root.innerHTML = `<div class="panel ship contract special" style="--who:${who.colour}"><div class="ship-top"><h1>${esc(who.name)}</h1><b class="money">${credits(h.money)}</b><p class="muted">${esc(who.about)}</p><button type="button" class="link" data-back>Back (Esc)</button></div>
      <div class="deal"><div class="what">${pic ? `<img src="${pic}" alt="">` : ''}</div>
        <div><h2>${esc(s.name)}</h2><p class="says">“${esc(s.says)}”</p><h3>What there is to do</h3><p>${esc(s.how)}</p>${f.kind === 'job' && !won ? `<h3>So far</h3><p>${esc(f.line)}</p>` : ''}</div>
        <div class="facts">${fact(f.kind === 'job' ? 'Time left' : 'Time', f.kind === 'job' ? (f.job.end ? 'Done' : leftText(f.left)) : o.time === null ? 'No limit' : timeText(o.time), o.time === null || won ? '' : 'After that it is lost')}${fact('Pay', credits(o.cr))}${o.world ? fact('Where', esc(worldName(o.world)), 'The place is marked on its map') : s.on === 'space' ? fact('Where', 'In space', 'She finds it with Tab, as she finds a world') : ''}
          ${fact('Their trust', `<span class="trust">${steps}</span>`, won ? '' : 'Done, it grows. Lost or given up, it falls back a little')}</div></div>
      <div class="ask">${f.kind === 'offer' ? `<p>${f.why ? esc(f.why) : 'Do you want this job?'}</p><button type="button" class="go" data-take${f.why ? ' disabled' : ''}>Yes, take it</button><button type="button" data-back>No, not now</button>`
        : won ? '<p>It is done, and they know.</p><button type="button" class="go" data-collect>Take the pay</button>' : '<p>It is yours to do.</p><button type="button" data-drop>Give it up</button>'}</div></div>`;
    root.hidden = false;
    root.classList.add('clear');
    const on = (q: string, does: () => void) => root.querySelectorAll<HTMLButtonElement>(q).forEach((b) => (b.onclick = does));
    on('[data-back]', () => this.onBack());
    on('[data-take]', () => this.onTake());
    on('[data-collect]', () => this.onCollect());
    let sure = false;
    on('[data-drop]', () => {
      if (sure) return this.onDrop();
      sure = true;
      root.querySelector('[data-drop]')!.textContent = 'Yes, give it up';
    });
  }
}
