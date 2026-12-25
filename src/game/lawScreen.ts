import { RESOURCES, type CommodityId } from '../data/resources';
import { TUNING as T } from '../data/tuning';
import type { Cargo } from './cargo';
import { goodName, timeText } from './contracts';
import { lawAbout, lawName, licenceCost, RANKS, rankOf, type Law, type Laws } from './laws';
import type { Market } from './market';
import { formatMass } from './mass';
import { credits } from './trade';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const big = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
const css = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
export interface LawHost { laws: Laws; market: Market; stars: number; clock(): number; ores: Readonly<Record<string, string>>; found: readonly CommodityId[]; stores: readonly Cargo[]; changed(): void }

/** What a law is about, drawn: an ore with a sign on it, coins, a person, a bottle of air. */
const SIGNS: Readonly<Record<string, string>> = {
  tax: '<circle cx="18" cy="30" r="12" fill="#ffd27a"/><circle cx="32" cy="22" r="12" fill="#c8a040"/><path d="M32 22V10A12 12 0 0 1 43 26Z" fill="#ff9a8a"/>',
  well: '<circle cx="25" cy="13" r="7" fill="#e6c3a0"/><path d="M13 44V28q0-6 12-6t12 6v16z" fill="#7fc8c0"/><path d="M25 27v12M19 33h12" stroke="#fff" stroke-width="4"/>',
  air: '<rect x="15" y="14" width="20" height="31" rx="8" fill="#5f9fd0"/><rect x="21" y="6" width="8" height="9" fill="#c8ccd4"/><path d="M19 28h12" stroke="#fff" stroke-width="4"/>',
};
const MARKS: Readonly<Record<string, string>> = { cap: '<path d="M4 8H46" stroke="#ff9a8a" stroke-width="5"/>', support: '<path d="M40 44V28M33 34l7-8 7 8" stroke="#4fd27a" stroke-width="5" fill="none"/>', limit: '<circle cx="38" cy="38" r="9" fill="#ffd27a"/><path d="M33 38h10" stroke="#111" stroke-width="3"/>', licence: '<rect x="25" y="28" width="21" height="17" rx="2" fill="#f4efe0"/><path d="M29 34h13M29 39h8" stroke="#94464a" stroke-width="2"/>', repeal: '<path d="M8 8L42 42M42 8L8 42" stroke="#ff9a8a" stroke-width="5"/>' };
export function lawPicture(l: Law, ores: Readonly<Record<string, string>>): string {
  const src = l.ore && ores[l.ore], base = l.ore ? (src ? `<image href="${src}" width="50" height="50"/>` : `<rect x="8" y="8" width="34" height="34" rx="6" fill="${css(RESOURCES[l.ore].color)}"/>`) : SIGNS[l.kind] ?? '';
  return `<svg class="law-pic" viewBox="0 0 50 50">${base}${MARKS[l.kind] ?? ''}</svg>`;
}

/** At the council's board (council design): the laws in force, what is voted on, and what you may do about it. */
export class LawScreen {
  onBack: () => void = () => {};

  constructor(private readonly root: HTMLElement, private readonly host: LawHost) {
    root.innerHTML = `<div class="panel ship council"><div class="ship-top"><h1>The council</h1><b class="money" data-money></b><p class="muted" data-note>What is decided here holds for everybody</p><button type="button" class="link" data-back>Back (Esc)</button></div><div class="law-cols" data-all></div></div>`;
    root.hidden = false;
    root.classList.add('clear');
    root.querySelector<HTMLButtonElement>('[data-back]')!.onclick = () => this.onBack();
    this.draw();
  }

  private card(l: Law, more: string, cls = ''): string {
    return `<div class="law ${cls}">${lawPicture(l, this.host.ores)}<div><b>${esc(big(lawName(l)))}</b><span>${esc(lawAbout(l, this.host.laws))}</span>${more}</div></div>`;
  }

  private draw(): void {
    const { laws, market, stars } = this.host, clock = this.host.clock(), T0 = T.laws, rank = rankOf(stars), bill = laws.bill(clock), voted = laws.voted(clock), turn = laws.turn(clock), mine = laws.proposed(clock);
    this.root.querySelector('[data-money]')!.textContent = credits(market.money);
    const ends = (l: Law) => (l.until === Infinity ? 'Until another comes' : l.until - turn < 2 ? `Ends in ${timeText(laws.left(clock))}` : `For another ${timeText((l.until - turn - 1) * T0.turn + laws.left(clock))}`);
    const force = laws.inForce(clock).map((l) => this.card(l, `<small>${ends(l)}</small>${l.kind === 'licence' && l.ore ? (laws.has(l.ore) ? '<em class="yes">You have the licence</em>' : `<button type="button" data-lic="${l.ore}">Buy it for ${credits(licenceCost(l.ore))}</button>`) : ''}`)).join('') || '<p class="muted">No laws are in force.</p>';
    const seats = bill ? [...Array<string>(bill.yes).fill('yes'), ...Array<string>(bill.unsure).fill('un'), ...Array<string>(bill.no).fill('no')].map((c) => `<svg class="seat ${c}" viewBox="0 0 24 34"><circle cx="12" cy="8" r="6.5"/><path d="M1 34V24q0-8 11-8t11 8v10z"/></svg>`).join('') : '';
    const vote = !bill ? '' : `${this.card(bill.law, bill.mine ? '<em class="yes">Your proposal</em>' : '', 'big')}<div class="seats">${seats}</div><p class="muted">${bill.yes} for, ${bill.no} against, ${bill.unsure} not sure. ${rank ? 'Those not sure go with your vote.' : ''} Decided in ${timeText(laws.left(clock))}.</p>
      ${rank ? `<div class="votes"><button type="button" data-v="1" class="${voted === 1 ? 'on' : ''}">For</button><button type="button" data-v="2" class="${voted === 2 ? 'on' : ''}">Against</button></div>` : ''}`;
    const ladder = RANKS.map((n, i) => `<div class="rank ${i === rank ? 'on' : i < rank ? 'had' : ''}"><b>${n}</b><span>${['Reads the laws', 'Has a vote', 'May propose a law'][i]}</span><small>${i ? `${[0, T0.resident, T0.citizen][i]} stars` : 'Everybody'}</small></div>`).join('');
    const can = rank < 2 ? '' : mine ? `<h3>Your proposal, next on the table</h3>${this.card(mine, '')}` : `<h3>Propose a law <span class="muted">voted on next</span></h3><div class="props">${laws.proposals(clock, this.host.found).map((l, i) => `<button type="button" data-p="${i}">${lawPicture(l, this.host.ores)}<span>${esc(big(lawName(l)))}</span></button>`).join('')}</div>`;
    this.root.querySelector('[data-all]')!.innerHTML = `<div><h3>In force</h3>${force}</div><div><h3>Before the council now</h3>${vote}</div><div><h3>Your rights <span class="muted">you have ${stars} star${stars === 1 ? '' : 's'}</span></h3>${ladder}${can}</div>`;
    const say = (t: string) => {
      this.host.changed();
      this.draw();
      this.root.querySelector('[data-note]')!.textContent = t;
    };
    this.root.querySelectorAll<HTMLButtonElement>('[data-lic]').forEach((b) => (b.onclick = () => say(laws.buyLicence(b.dataset.lic as CommodityId, clock) ?? 'The licence is yours for good.')));
    this.root.querySelectorAll<HTMLButtonElement>('[data-v]').forEach((b) => (b.onclick = () => say(laws.vote(b.dataset.v === '1', stars, clock) ?? 'Your vote is counted. You can change it until the decision.')));
    this.root.querySelectorAll<HTMLButtonElement>('[data-p]').forEach((b) => (b.onclick = () => say(laws.propose(laws.proposals(clock, this.host.found)[Number(b.dataset.p)], stars, clock) ?? 'It is on the table next. Come back to vote for it.')));
  }
}

/** Somebody in the bar who buys what the trader may not (council design). */
export class DealerScreen {
  onBack: () => void = () => {};

  constructor(private readonly root: HTMLElement, private readonly host: LawHost) {
    root.innerHTML = `<div class="panel ship station trade dealer"><div class="ship-top"><h1>In the corner</h1><b class="money" data-money></b><p class="muted" data-note></p><button type="button" class="link" data-back>Back (Esc)</button></div><div class="wares" data-wares></div><p class="muted">Pays ${Math.round(T.laws.away * 100)}% of the price for what the law keeps from the trader. Seen by the station watch, you lose the load and pay a fine. Click to sell all of it · Shift 10</p></div>`;
    root.hidden = false;
    root.classList.add('clear');
    root.querySelector<HTMLButtonElement>('[data-back]')!.onclick = () => this.onBack();
    this.draw('“I am only drinking my tea. What do you have?”');
  }
  private draw(note: string): void {
    const { laws, market, stores, ores } = this.host, clock = this.host.clock(), list = laws.dealer(clock) ? laws.barred(stores, clock) : [];
    this.root.querySelector('[data-money]')!.textContent = credits(market.money);
    this.root.querySelector('[data-note]')!.textContent = note;
    const box = this.root.querySelector('[data-wares]')!;
    box.innerHTML = list.map((w) => `<button type="button">${ores[w.ore] ? `<img src="${ores[w.ore]}" alt="">` : `<i style="background:${css(RESOURCES[w.ore].color)}"></i>`}<b>${esc(goodName(w.ore))}</b><span>${formatMass(w.kg)}</span><small>${w.why === 'licence' ? 'You have no licence' : 'Over the limit'}</small><em>${credits(w.cr)}, no questions</em></button>`).join('') || `<p class="muted">${laws.dealer(clock) ? (laws.over(stores, clock) ? '“The trader may still take some of it. Bring me what is left over.”' : '“Nothing for me. The trader takes all that you have.”') : 'The chair is empty. Somebody left in a hurry.'}</p>`;
    box.querySelectorAll<HTMLButtonElement>('button').forEach((b, i) => (b.onclick = (e) => {
      const d = laws.deal(list[i].ore, e.shiftKey ? 10 : Infinity, stores, clock);
      this.host.changed();
      this.draw(d.text);
    }));
  }
}
