import { HULL_IDS, HULLS, SHIP_IDS, SHIPS, type HullId, type ShipId } from '../data/ships';
import { TUNING as T } from '../data/tuning';
import { buyHullOffer, buyRentedOffer, chooseHull, giveBack, packsOffered, rentLander, takePack, type Desk } from './counter';
import { PACKS, wholeTanks, LEAST_T, TANK_KG, type FlightNow, type LineKind, type PackId } from './office';
import { habitLine, licenceFirst, NO_LICENCE, type Craft } from './licences';
import { shipOffer, type Offer } from './shop';
import { credits } from './trade';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const LANDER = '<path d="M20 3l7 13H13z" fill="#c3c8cf"/><rect x="13" y="16" width="14" height="14" fill="#c3c8cf"/><path d="M10 37l5-7h10l5 7" stroke="#8a929c" stroke-width="3" fill="none"/>';
const HER = '<rect x="4" y="16" width="32" height="9" rx="4" fill="#c3c8cf"/><rect x="8" y="10" width="10" height="21" rx="3" fill="#dfe3e8"/><rect x="22" y="10" width="10" height="21" rx="3" fill="#dfe3e8"/>';

/** What each kind of line is for, drawn: a package, her, a lander, her fuel, lander tanks, a wrench. */
export const LINE_PICTURES: Readonly<Record<LineKind, string>> = {
  pack: `<svg viewBox="0 0 40 40"><g transform="translate(-4 4) scale(.7)">${HER}</g><g transform="translate(18 10) scale(.55)">${LANDER}</g></svg>`,
  her: `<svg viewBox="0 0 40 40">${HER}</svg>`,
  lander: `<svg viewBox="0 0 40 40">${LANDER}</svg>`,
  fuel: '<svg viewBox="0 0 40 40"><rect x="9" y="6" width="22" height="30" rx="5" fill="#dfe3e8"/><rect x="9" y="19" width="22" height="17" rx="5" fill="#4fa3ff"/></svg>',
  tanks: '<svg viewBox="0 0 40 40"><rect x="6" y="11" width="12" height="24" rx="4" fill="#4fa3ff"/><rect x="22" y="11" width="12" height="24" rx="4" fill="#4fa3ff"/><rect x="9" y="6" width="6" height="5" fill="#c8ccd4"/><rect x="25" y="6" width="6" height="5" fill="#c8ccd4"/></svg>',
  damage: '<svg viewBox="0 0 40 40"><path d="M7 33l15-15" stroke="#ffb066" stroke-width="5" stroke-linecap="round"/><circle cx="26" cy="14" r="8" fill="none" stroke="#ffb066" stroke-width="4"/></svg>',
};

/** Over a ship you may not fly yet. */
const LOCK = '<svg class="lock" viewBox="0 0 40 44" aria-hidden="true"><path d="M11 20V13a9 9 0 0 1 18 0v7" fill="none" stroke="#ffd27a" stroke-width="5"/><rect x="5" y="19" width="30" height="22" rx="5" fill="#ffd27a"/><path d="M20 27v7" stroke="#1a1406" stroke-width="5" stroke-linecap="round"/></svg>';

/** What the office's screen works with. */
export interface OfficeHost {
  /** The clerk's desk: money, your craft, the office's book, which mothership she is. */
  desk(): Desk;
  /** t in her tank now, and t it takes. */
  her(): { fuel: number; tank: number };
  /** cr all the cargo you may sell would bring now. */
  worth(): number;
  /** Pays for the flight from money and then (`sell`) from cargo at the day's price; says what came of it. */
  pay(sell: boolean): string;
  /** Asks for `t` of fuel in her tank with the flight. */
  fuel(t: number): void;
  /** Buys `t` of fuel for cash once the flight is paid; says what came of it. */
  buyFuel(t: number): string;
  /** Asks for `n` lander tanks with the flight. */
  tanks(n: number): void;
  /** Buys `n` lander tanks for cash; says what came of it. */
  buyTanks(n: number): string;
  /** A choice was made or something bought: the session redraws and saves; says what it did besides, as with a smaller mothership's cargo. */
  changed(): string | void;
  /** Pictures: a lander, whole or wrecked, and a mothership. */
  ship(id: ShipId, wrecked: boolean): string;
  hull(id: HullId): string;
}

/** The flight office (flight office design): all a flight needs, chosen and paid for on one screen; no undocking unpaid. */
export class OfficeScreen {
  onGo: () => void = () => {};
  onBack: () => void = () => {};

  constructor(private readonly root: HTMLElement, private readonly host: OfficeHost) {
    root.innerHTML = `<div class="panel office">
      <div class="ship-top"><h1>The flight office</h1><b class="money" data-is="money"></b><p class="muted" data-note></p></div>
      <div data-craft></div>
      <div class="bill-asks"><div class="bill-ask">${LINE_PICTURES.fuel}<span><em data-is="how"></em><small data-is="buys"></small></span><button type="button" data-do="fuel:-1">−</button><b data-is="fuel"></b><button type="button" data-do="fuel:1">+</button></div>
      <div class="bill-ask">${LINE_PICTURES.tanks}<span><em data-is="tank-how"></em><small data-is="tank-buys"></small></span><button type="button" data-do="tanks:-1">−</button><b data-is="tanks"></b><button type="button" data-do="tanks:1">+</button></div></div>
      <ul class="office-lines" data-lines></ul>
      <p class="office-sum"><b data-is="due"></b></p>
      <button type="button" class="go" data-pay>Pay from your money</button>
      <button type="button" class="her-does" data-sell>Sell cargo to pay the rest<small data-is="worth"></small></button>
      <button type="button" class="her-does away" data-go></button>
      <button type="button" class="link" data-back>Back</button></div>`;
    root.hidden = false;
    root.classList.add('clear');
    this.q('.office').onclick = (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-do]');
      if (btn && !btn.disabled) this.act(btn.dataset.do!);
    };
    this.q('[data-pay]').onclick = () => this.said(host.pay(false));
    this.q('[data-sell]').onclick = () => this.said(host.pay(true));
    this.q('[data-go]').onclick = () => {
      if (this.canGo) this.onGo();
    };
    this.q('[data-back]').onclick = () => this.onBack();
    this.draw();
  }

  private q<E extends HTMLElement = HTMLElement>(s: string): E {
    return this.root.querySelector<E>(s)!;
  }
  /** Says what came of a choice and draws again; nothing once the screen is gone, as when paying ended the journey. */
  private said(text: string): void {
    const note = this.root.querySelector('.office [data-note]');
    if (!note) return;
    note.textContent = text;
    this.draw();
  }
  private now(): FlightNow {
    const d = this.host.desk();
    return { hull: d.hull, fleet: d.fleet, her: this.host.her() };
  }
  /** Paid, or nothing to pay, and a lander that flies. */
  private get canGo(): boolean {
    const d = this.host.desk();
    return !this.first && (d.office.paid || d.office.total(this.now()) <= 0) && d.fleet.whole.length > 0;
  }

  /** The ship of this flight you have no licence for, or null. */
  private get first(): Craft | null {
    const d = this.host.desk();
    return d.licences.missing(d.hull, d.fleet);
  }

  /** One of the screen's buttons: `what:arg`. */
  private act(key: string): void {
    const [what, arg] = key.split(':'), d = this.host.desk(), o = d.office, n = Number(arg);
    const offer = (x: Offer) => {
      if (!x.buy()) return this.said(x.why ?? 'That could not be done');
      const more = this.host.changed();
      // A lander swapped out drains its fuel into the tanks aboard: the flight asks for no more than tops them up.
      if (!o.paid) this.host.tanks(o.tanks);
      this.said([x.done ?? `${x.name} bought for ${credits(x.cost ?? 0)}`, more].filter(Boolean).join(' · '));
    };
    switch (what) {
      case 'pack': return offer(takePack(d, arg as PackId));
      case 'hull': return offer(chooseHull(d, arg as HullId));
      case 'buyHull': return offer(buyHullOffer(d, arg as HullId));
      case 'rent': return offer(rentLander(d, arg as ShipId));
      case 'buy': return offer(shipOffer(d, arg as ShipId));
      case 'back': return offer(giveBack(d, n));
      case 'own': {
        const x = buyRentedOffer(d, n), s = d.fleet.get(n);
        if (s) x.done = `${SHIPS[s.id].name} is yours`;
        return offer(x);
      }
      case 'fuel': {
        if (o.paid) return this.said(this.host.buyFuel(this.cashFuel()));
        // In tenths of her tank; the office keeps it between none and the room there is.
        this.host.fuel(Math.round(o.fuelT(this.now()) + n * 0.1 * this.host.her().tank));
        return this.draw();
      }
      case 'tanks': {
        // Past what the flight asks for, one more is bought for cash at once.
        if (o.paid || (n > 0 && o.tanks >= o.mostTanks)) return this.said(this.host.buyTanks(1));
        this.host.tanks(o.tanks + n);
        return this.draw();
      }
    }
  }

  /** t the next cash buy brings once the flight is paid: a tenth of her tank, less for the room or the money there is. */
  private cashFuel(): number {
    const { fuel, tank } = this.host.her(), t = Math.min(0.1 * tank, tank - fuel, this.host.desk().market.money / T.office.fuel);
    return t >= LEAST_T ? t : 0;
  }

  private card(attr: string, pictures: string, name: string, says: string, buttons: [string, string, string | null][], on = false, ids: readonly Craft[] = []): string {
    // Without her licence there is nothing to press: a closed lock, and where to earn it.
    const shut = this.host.desk().licences.refusal(...ids) !== null, habit = ids.length === 1 ? habitLine(ids[0]) : '';
    if (shut) buttons = [];
    const btns = buttons.map(([key, label, why]) => `<button type="button" data-do="${key}"${why ? ` disabled title="${esc(why)}"` : ''}>${esc(label)}</button>`).join('');
    return `<div class="office-card${on ? ' on' : ''}${shut ? ' shut' : ''}" ${attr}><div class="office-pics">${pictures}${shut ? LOCK : ''}</div><b>${esc(name)}</b>${habit ? `<i>${esc(habit)}</i>` : ''}<small>${esc(says)}</small>${shut ? `<em>${NO_LICENCE}</em>` : btns}</div>`;
  }

  /** The craft there are to choose: packages, motherships, landers. */
  private drawCraft(): string {
    const d = this.host.desk(), o = d.office, img = (src: string) => `<img alt="" src="${src}">`;
    const packs = packsOffered(d).map((id) => {
      const x = takePack(d, id), P = PACKS[id], on = o.packIn(d.hull, d.fleet) === id;
      return this.card(`data-pack="${id}"`, img(this.host.hull(P.her)) + P.landers.map((l) => img(this.host.ship(l, false))).join(''), P.name, `${credits(x.cost!)} for the trip`, on ? [] : [[`pack:${id}`, 'Rent this', x.why]], on, [P.her, ...P.landers]);
    });
    const hulls = HULL_IDS.map((id) => {
      const c = chooseHull(d, id), b = buyHullOffer(d, id), here = id === d.hull, yours = o.own === id;
      const says = yours ? (here ? 'Yours: flies' : 'Yours: stays at the station') : here ? `Rented: ${credits(HULLS[id].rent)} for the trip` : `Rent ${credits(HULLS[id].rent)} a trip · buy ${credits(b.cost!)}`;
      const btns: [string, string, string | null][] = [];
      if (!here) btns.push([`hull:${id}`, yours ? 'Fly yours' : 'Rent for this trip', c.why]);
      if (!yours) btns.push([`buyHull:${id}`, `Buy: ${credits(b.cost!)}`, b.why]);
      return this.card(`data-hull="${id}"`, img(this.host.hull(id)), HULLS[id].name, says, btns, here, [id]);
    });
    const mine = d.fleet.list.map((s) => {
      const rented = o.isRented(s.n), btns: [string, string, string | null][] = [];
      if (rented && !s.wrecked) btns.push([`back:${s.n}`, 'Give back', giveBack(d, s.n).why], [`own:${s.n}`, `Buy: ${credits(SHIPS[s.id].price)}`, buyRentedOffer(d, s.n).why]);
      const says = s.wrecked ? (rented ? 'Wrecked: it goes back to the office' : 'Wrecked: the workshop brings it back') : rented ? `Rented: ${credits(SHIPS[s.id].rent)} for the trip` : 'Yours';
      return this.card(`data-lander="${s.n}"`, img(this.host.ship(s.id, s.wrecked)), SHIPS[s.id].name, says, btns, !s.wrecked, [s.id]);
    });
    const more = SHIP_IDS.map((id) => {
      const r = rentLander(d, id), b = shipOffer(d, id);
      return this.card(`data-lander="${id}"`, img(this.host.ship(id, false)), SHIPS[id].name, `Rent ${credits(SHIPS[id].rent)} a trip · buy ${credits(SHIPS[id].price)}`, [[`rent:${id}`, 'Rent for this trip', r.why], [`buy:${id}`, 'Buy', b.why]], false, [id]);
    });
    const row = (title: string, cards: string[]) => (cards.length ? `<h2>${title}</h2><div class="office-row">${cards.join('')}</div>` : '');
    return row('Packages', packs) + row('The mothership', hulls) + row('Your landers for the flight', mine) + row('More landers', more);
  }

  /** Draws it as it stands now. */
  draw(): void {
    const d = this.host.desk(), o = d.office, m = d.market, f = this.now(), lines = o.lines(f), due = o.paid ? 0 : o.total(f), worth = this.host.worth();
    this.q('[data-craft]').innerHTML = this.drawCraft();
    this.q('[data-lines]').innerHTML = o.paid ? '<li class="muted">The flight is paid</li>' : lines.map((x) => `<li>${LINE_PICTURES[x.kind]}<span>${esc(x.text)}</span><b>${credits(x.cr)}</b></li>`).join('') || '<li class="muted">Nothing to pay</li>';
    this.q('[data-is="money"]').textContent = credits(m.money);
    this.q('[data-is="due"]').textContent = o.paid ? 'Flight paid' : `The flight: ${credits(due)}`;
    this.q('[data-is="worth"]').textContent = worth > 0 ? `Your cargo would bring ${credits(worth)}` : 'No cargo the station buys';
    // Her fuel: what the flight asks, or once it is paid more for cash.
    const her = f.her, cash = o.paid ? this.cashFuel() : 0, [fLess, fMore] = this.root.querySelectorAll<HTMLButtonElement>('[data-do^="fuel"]');
    const room = Math.max(0, her.tank - her.fuel);
    this.q('[data-is="how"]').textContent = o.paid ? 'Buy her fuel, paid now' : 'Her fuel, with the flight';
    this.q('[data-is="buys"]').textContent = cash > 0 ? `+${Math.round(cash)} t: ${credits(Math.round(cash * T.office.fuel))}` : '';
    this.q('[data-is="fuel"]').textContent = o.paid ? `${Math.round(her.fuel)} t of ${Math.round(her.tank)}` : `${Math.round(o.fuelT(f))} t of ${Math.round(room)}`;
    fLess.hidden = o.paid;
    fLess.disabled = room < LEAST_T;
    fMore.disabled = o.paid ? !(cash > 0) : room < LEAST_T;
    // Lander tanks: up to the usual number with the flight; more for cash at any time.
    const [tLess, tMore] = this.root.querySelectorAll<HTMLButtonElement>('[data-do^="tanks"]'), aboard = wholeTanks(o.landerKg), cashTank = o.paid || o.tanks >= o.mostTanks;
    this.q('[data-is="tank-how"]').textContent = o.paid ? 'Buy lander tanks, paid now' : 'Lander tanks, with the flight';
    this.q('[data-is="tank-buys"]').textContent = cashTank && m.money >= T.office.tank ? `+1 tank: ${credits(T.office.tank)}${o.paid ? '' : ', paid now'}` : '';
    this.q('[data-is="tanks"]').textContent = o.paid ? `${Math.floor((o.landerKg / TANK_KG) * 10 + 1e-6) / 10} aboard` : o.tanks ? `${aboard} aboard · ${o.tanks} more with the flight → ${aboard + o.tanks}` : `${aboard} aboard`;
    tLess.hidden = o.paid;
    tLess.disabled = o.tanks === 0;
    tMore.disabled = cashTank && m.money < T.office.tank;
    this.q<HTMLButtonElement>('[data-pay]').disabled = !(due > 0 && m.money > 0);
    this.q<HTMLButtonElement>('[data-sell]').disabled = !(due > 0 && worth > 0);
    const go = this.q<HTMLButtonElement>('[data-go]');
    go.disabled = !this.canGo;
    go.textContent = this.first ? licenceFirst(this.first) : this.canGo ? 'Go aboard and undock' : d.fleet.whole.length ? 'Pay for the flight first' : 'Choose a lander first';
  }
}
