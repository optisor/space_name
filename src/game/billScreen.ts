import { TUNING as T } from '../data/tuning';
import { TANK_KG, wholeTanks, type Bill, type Lender, type LineKind } from './lender';
import type { Market } from './market';
import { credits } from './trade';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** What each kind of line is for, drawn: a shuttle, her fuel, lander tanks, a wrench, interest, coins. */
export const LINE_PICTURES: Readonly<Record<LineKind, string>> = {
  fee: '<svg viewBox="0 0 40 40"><path d="M20 3l7 13H13z" fill="#c3c8cf"/><rect x="13" y="16" width="14" height="14" fill="#c3c8cf"/><path d="M10 37l5-7h10l5 7" stroke="#8a929c" stroke-width="3" fill="none"/></svg>',
  fuel: '<svg viewBox="0 0 40 40"><rect x="9" y="6" width="22" height="30" rx="5" fill="#dfe3e8"/><rect x="9" y="19" width="22" height="17" rx="5" fill="#4fa3ff"/></svg>',
  tanks: '<svg viewBox="0 0 40 40"><rect x="6" y="11" width="12" height="24" rx="4" fill="#4fa3ff"/><rect x="22" y="11" width="12" height="24" rx="4" fill="#4fa3ff"/><rect x="9" y="6" width="6" height="5" fill="#c8ccd4"/><rect x="25" y="6" width="6" height="5" fill="#c8ccd4"/></svg>',
  damage: '<svg viewBox="0 0 40 40"><path d="M7 33l15-15" stroke="#ffb066" stroke-width="5" stroke-linecap="round"/><circle cx="26" cy="14" r="8" fill="none" stroke="#ffb066" stroke-width="4"/></svg>',
  interest: '<svg viewBox="0 0 40 40"><circle cx="13" cy="13" r="5" fill="#ff9a8a"/><circle cx="27" cy="27" r="5" fill="#ff9a8a"/><path d="M29 9L11 31" stroke="#ff9a8a" stroke-width="4"/></svg>',
  debt: '<svg viewBox="0 0 40 40"><circle cx="16" cy="24" r="11" fill="#ffd27a"/><circle cx="25" cy="15" r="11" fill="#c8a040"/></svg>',
};

/** What the bill screen works with. */
export interface BillHost {
  lender: Lender;
  market: Market;
  /** t in her tank now, and t it takes. */
  her(): { fuel: number; tank: number };
  /** cr all the cargo you may sell would bring now. */
  worth(): number;
  /** Pays the bill from money and then (`sell`) from cargo at the day's price; says what came of it. */
  pay(sell: boolean): string;
  /** Asks on the open bill for `t` of fuel in her tank, and for `n` lander tanks. */
  fuel(t: number): void;
  /** Buys `t` of fuel for cash at once, when no bill can ask for it; says what came of it. */
  buy(t: number): string;
  tanks(n: number): void;
  /** Buys `n` lander tanks for cash at once, when no bill can ask for them; says what came of it. */
  buyTanks(n: number): string;
}

/** Less than this of room in her tank is a full tank: it would show as 0 t. */
const LEAST_T = 0.5;

/** kg short of the usual lander tanks that is only rounding. */
const LEAST_KG = 0.5;

/** Whether this screen comes before undocking: a bill is due, or there is fuel to be had for her or for the lander tanks. */
export const billFirst = (due: number, her: { fuel: number; tank: number }, landerKg: number): boolean =>
  due > 0 || her.tank - her.fuel >= LEAST_T || T.lease.keepTanks * TANK_KG - landerKg >= LEAST_KG;

/** The lender's bill (leasing design, "The bill"): what it is for, paying it, and the way out: paid, or unpaid only when money and cargo cannot cover it. */
export class BillScreen {
  onGo: () => void = () => {};
  onBack: () => void = () => {};

  constructor(private readonly root: HTMLElement, private readonly host: BillHost) {
    root.innerHTML = `<div class="panel bill">
      <div class="ship-top"><h1>The lender's bill</h1><b class="money" data-is="money"></b><p class="muted" data-note></p></div>
      <ul class="bill-lines" data-lines></ul>
      <div class="bill-asks" data-asks></div>
      <p class="bill-sum"><b data-is="due"></b> <span class="muted" data-is="debt"></span></p>
      <button type="button" class="go" data-pay>Pay from your money</button>
      <button type="button" class="her-does" data-sell>Sell cargo to pay the rest<small data-is="worth"></small></button>
      <button type="button" class="her-does away" data-go></button>
      <button type="button" class="link" data-back>Back</button></div>`;
    root.hidden = false;
    root.classList.add('clear');
    // Not a label: a click beside the buttons would press the first of them.
    this.q('[data-asks]').innerHTML = `<div class="bill-ask">${LINE_PICTURES.fuel}<span><em data-is="how"></em><small data-is="buys"></small></span><button type="button" data-fuel="-1">−</button><b data-is="fuel"></b><button type="button" data-fuel="1">+</button></div>`
      + `<div class="bill-ask">${LINE_PICTURES.tanks}<span><em data-is="tank-how"></em><small data-is="tank-buys"></small></span><button type="button" data-tanks="-1">−</button><b data-is="tanks"></b><button type="button" data-tanks="1">+</button></div>`;
    for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-tanks]')) btn.onclick = () => {
      const b = this.asking;
      if (!b) return this.said(host.buyTanks(1));
      host.tanks(b.tanks + Number(btn.dataset.tanks));
      this.draw();
    };
    for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-fuel]')) btn.onclick = () => {
      const b = this.asking;
      if (!b) return this.said(host.buy(this.buys()));
      // In tenths of her tank; the lender keeps it between none and the room there was.
      host.fuel(Math.round(b.fuel.t + Number(btn.dataset.fuel) * 0.1 * host.her().tank));
      this.draw();
    };
    this.q('[data-pay]').onclick = () => this.said(host.pay(false));
    this.q('[data-sell]').onclick = () => this.said(host.pay(true));
    // Shut while money and cargo cover the bill: you pay first.
    this.q('[data-go]').onclick = () => {
      if (!this.mustPay) this.onGo();
    };
    this.q('[data-back]').onclick = () => this.onBack();
    this.draw();
  }

  private q<E extends HTMLElement = HTMLElement>(s: string): E {
    return this.root.querySelector<E>(s)!;
  }

  private said(text: string): void {
    this.q('[data-note]').textContent = text;
    this.draw();
  }

  /** Money and cargo cover what is due: it is paid before you go. */
  private get mustPay(): boolean {
    return this.host.lender.mustPay(this.host.market.money, this.host.worth());
  }

  /** The open bill, while nothing is paid on it: the fuel row changes what it asks. Else the row sells for cash. */
  private get asking(): Bill | null {
    const b = this.host.lender.bill;
    return b && b.paid === 0 ? b : null;
  }

  /** The lander tanks row: it changes what the open bill asks, or sells one for cash. */
  private drawTanks(): void {
    const { lender: l, market } = this.host, b = this.asking, [less, more] = this.root.querySelectorAll<HTMLButtonElement>('[data-tanks]');
    const tanks = l.landerKg / TANK_KG, whole = wholeTanks(l.landerKg), pays = market.money >= T.lease.tank;
    this.q('[data-is="tank-how"]').textContent = b ? 'Lander tanks, on the bill' : 'Buy lander tanks, paid now';
    this.q('[data-is="tank-buys"]').textContent = !b && pays ? `+1 tank: ${credits(T.lease.tank)}` : '';
    this.q('[data-is="tanks"]').textContent = b ? `${b.tanks} bought · ${Math.max(0, whole - b.tanks)} aboard before` : `${Math.floor(tanks * 10 + 1e-6) / 10} aboard`;
    // Bought tanks are not sold back, and one already used stays on the bill.
    less.hidden = !b;
    less.disabled = !b || b.tanks === 0 || whole < 1;
    // The bill asks for no more than the usual number aboard; more are bought for cash once it is paid.
    more.disabled = b ? b.tanks >= l.mostTanks : !pays;
  }

  /** t the next cash buy brings: a tenth of her tank, less for the room or the money there is. */
  private buys(): number {
    const { fuel, tank } = this.host.her(), t = Math.min(0.1 * tank, tank - fuel, this.host.market.money / T.lease.fuel);
    return t >= LEAST_T ? t : 0;
  }

  /** Draws it as it stands now. */
  draw(): void {
    const { lender: l, market } = this.host, due = l.due, worth = this.host.worth(), left = T.lease.misses - l.misses - 1;
    this.q('[data-lines]').innerHTML = (l.bill?.lines ?? []).map((x) => `<li>${LINE_PICTURES[x.kind]}<span>${esc(x.text)}</span><b>${credits(x.cr)}</b></li>`).join('') || '<li class="muted">Nothing on it</li>';
    this.q('[data-is="money"]').textContent = credits(market.money);
    this.q('[data-is="due"]').textContent = due > 0 ? `Due: ${credits(due)}` : l.bill ? 'Paid' : 'Nothing due';
    this.q('[data-is="debt"]').textContent = l.debt > 0 ? `Debt in all: ${credits(l.debt)}` : '';
    this.q('[data-is="worth"]').textContent = worth > 0 ? `Your cargo would bring ${credits(worth)}` : 'No cargo the station buys';
    const b = this.asking, her = this.host.her(), t = b ? 0 : this.buys(), [less, more] = this.root.querySelectorAll<HTMLButtonElement>('[data-fuel]');
    this.q('[data-is="how"]').textContent = b ? 'Her fuel, on the bill' : 'Buy her fuel, paid now';
    this.q('[data-is="buys"]').textContent = t > 0 ? `+${Math.round(t)} t: ${credits(Math.round(t * T.lease.fuel))}` : '';
    this.q('[data-is="fuel"]').textContent = b ? `${Math.round(b.fuel.t)} t of ${Math.round(b.fuel.room)}` : `${Math.round(her.fuel)} t of ${Math.round(her.tank)}`;
    // Bought fuel is not sold back.
    less.hidden = !b;
    less.disabled = !b || b.fuel.room < LEAST_T;
    more.disabled = b ? b.fuel.room < LEAST_T : !(t > 0);
    this.drawTanks();
    this.q<HTMLButtonElement>('[data-pay]').disabled = !(due > 0 && market.money > 0);
    this.q<HTMLButtonElement>('[data-sell]').disabled = !(due > 0 && worth > 0);
    const go = this.q<HTMLButtonElement>('[data-go]');
    const must = l.mustPay(market.money, worth);
    go.disabled = must;
    go.textContent = must ? `Pay the bill first: ${market.money >= due ? 'you have the money' : 'your money and cargo cover it'}` : due > 0 ? `Go without paying: ${credits(due)} becomes debt, a missed payment (${left > 0 ? `${left} more and the lender takes her` : 'the lender takes her when you are back, unless the debt is cleared'})` : 'Undock and fly';
    go.classList.toggle('warn', due > 0 && !must);
  }
}
