import { TUNING as T } from '../data/tuning';
import type { Lender, LineKind } from './lender';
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
  /** Asks the station for `t` of fuel in her tank, and for `n` lander tanks. */
  fuel(t: number): void;
  tanks(n: number): void;
}

/** The lender's bill (leasing design, "The bill"): what it is for, paying it, and the way out, paid or not. */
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
    this.q('[data-asks]').innerHTML = `<div class="bill-ask">${LINE_PICTURES.fuel}<span>Her fuel</span><button type="button" data-fuel="-1">−</button><b data-is="fuel"></b><button type="button" data-fuel="1">+</button></div>`;
    for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-fuel]')) btn.onclick = () => {
      // In tenths of her tank; the lender keeps it between none and the room there was.
      host.fuel(Math.round(host.lender.bill!.fuel.t + Number(btn.dataset.fuel) * 0.1 * host.her().tank));
      this.draw();
    };
    this.q('[data-pay]').onclick = () => this.said(host.pay(false));
    this.q('[data-sell]').onclick = () => this.said(host.pay(true));
    this.q('[data-go]').onclick = () => this.onGo();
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

  /** Draws it as it stands now. */
  draw(): void {
    const { lender: l, market } = this.host, due = l.due, worth = this.host.worth(), left = T.lease.misses - l.misses - 1;
    this.q('[data-lines]').innerHTML = (l.bill?.lines ?? []).map((x) => `<li>${LINE_PICTURES[x.kind]}<span>${esc(x.text)}</span><b>${credits(x.cr)}</b></li>`).join('') || '<li class="muted">Nothing on it</li>';
    this.q('[data-is="money"]').textContent = credits(market.money);
    this.q('[data-is="due"]').textContent = due > 0 ? `Due: ${credits(due)}` : 'Paid';
    this.q('[data-is="debt"]').textContent = l.debt > 0 ? `Debt besides: ${credits(l.debt)}` : '';
    this.q('[data-is="worth"]').textContent = worth > 0 ? `Your cargo would bring ${credits(worth)}` : 'No cargo the station buys';
    const b = l.bill;
    this.q('[data-is="fuel"]').textContent = b ? `${Math.round(b.fuel.t)} t of ${Math.round(b.fuel.room)}` : '';
    for (const btn of this.root.querySelectorAll<HTMLButtonElement>('[data-fuel]')) btn.disabled = !b || b.paid > 0;
    this.q<HTMLButtonElement>('[data-pay]').disabled = !(due > 0 && market.money > 0);
    this.q<HTMLButtonElement>('[data-sell]').disabled = !(due > 0 && worth > 0);
    const go = this.q<HTMLButtonElement>('[data-go]');
    go.textContent = due > 0 ? `Go without paying: ${credits(due)} becomes debt, a missed payment (${left > 0 ? `${left} more and the lender takes her` : 'the lender takes her when you are back, unless the debt is cleared'})` : 'Undock and fly';
    go.classList.toggle('warn', due > 0);
  }
}
