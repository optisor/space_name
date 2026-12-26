import { BUILD_NAMES, WATER_ORE, type BuildKind } from '../data/modules';
import { amount, goodName, hasPlace, leastKg, loadsIn, LOAD_KG, loadText, partsOf, thingName, timeText, workName, type Standing, type Work } from './contracts';
import { credits } from './trade';
import { css, thingPicture, workPicture, worldColours, worldName, type CardFace, type WorkPictures } from './workCards';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const big = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

/** What they say of it, by who asks; `Builders` ask for stone and for work of your hands. */
const SAYS: Readonly<Record<string, string>> = {
  'Iron works': 'Our furnaces run day and night, and they are nearly empty.', 'Hull makers': 'A hull is half finished, and there it stops.', 'Wire makers': 'Every ship that docks wants wire. We have none left to draw.',
  'Water sellers': 'The station drinks more than it did last year.', Farmers: 'The beds need it before the next sowing.', 'Fuel makers': 'The tanks are low, and the next ships are on their way.',
  Builders: 'The plans are drawn and the people are waiting.', 'Glass house': 'We have more orders than sand.', 'Lamp makers': 'It takes very little of it, and without it no lamp burns.',
  Collectors: 'It is for a glass case. Please do not ask what we pay for the case.', Doctors: 'They are alive. They called us an hour ago. Please go.', Haulers: 'We lost a shuttle. The crew is home, the cargo is not.',
};

export interface ContractHost extends Standing {
  pictures: WorkPictures;
  money: number;
  /** What giving a contract up would leave you. */
  afterDrop: Standing;
  /** kg of a good in her hold and the storehouse; how many of a machine you have. */
  have(w: Work): number;
  machines(k: BuildKind): number;
}
/** One thing that is asked for, with its picture and how much of it you have. */
export interface Need { picture: string; text: string; have: string; share: number }
export function needsOf(w: Work, h: Pick<ContractHost, 'pictures' | 'have' | 'machines'>): Need[] {
  const machine = (k: BuildKind, n: number): Need => ({ picture: h.pictures.builds[k], text: `${n} × ${BUILD_NAMES[k].toLowerCase()}`, have: `You have ${h.machines(k)}`, share: Math.min(1, h.machines(k) / n) });
  switch (w.kind) {
    case 'goods': {
      const kg = h.have(w);
      return [{ picture: workPicture(w, h.pictures), text: `${loadText(w.kg)} of ${goodName(w.good).toLowerCase()}${loadsIn(w.kg) ? `, ${amount(w.kg)}` : ''}`, have: `You have ${amount(Math.floor(kg / 100) * 100)}`, share: Math.min(1, kg / leastKg(w)) }];
    }
    case 'field': return [machine('solar', w.solar), machine('battery', w.battery)];
    case 'pad': return [{ picture: h.pictures.pad, text: `Level ground, ${w.size} by ${w.size} m`, have: '', share: 0 }, machine('polelamp', w.lamps)];
    case 'load': return [{ picture: h.pictures.wreck, text: `The ${amount(w.kg)} of ${goodName(w.good).toLowerCase()} from the wreck`, have: '', share: 0 }];
    case 'miner': return [{ picture: h.pictures.miner, text: 'The miner, brought here alive', have: '', share: 0 }];
  }
}
const HOW: Readonly<Record<Work['kind'], string>> = {
  goods: 'Hand it over at this board. What you have already counts.', field: 'Build it at the mark, wired together. It is theirs when it stands.', pad: 'Build it at the mark, with every lamp burning. It is theirs when it stands.',
  load: 'Find the wreck at the mark, bring what it carried to the station and hand it over at this board.', miner: 'Find them at the mark, lead them to the shuttle and bring them to the station.',
};

/** One contract, opened (contracts design, "Opening a card"): all there is to know, and whether you want it. */
export class ContractScreen {
  onBack: () => void = () => {};
  onTake: () => void = () => {};
  onHand: () => void = () => {};
  onDrop: () => void = () => {};

  constructor(root: HTMLElement, f: CardFace, h: ContractHost) {
    const o = f.kind === 'offer' ? f.offer : f.job, w = o.work, mine = f.kind === 'job', late = mine && f.left < 0, p = h.pictures, pic = workPicture(w, p), prize = o.thing && !late ? thingPicture(o.thing, p) : '';
    const fact = (name: string, value: string, more = '') => `<div><small>${name}</small><b>${value}</b>${more ? `<span>${more}</span>` : ''}</div>`;
    const [c0, c1, c2] = worldColours(o.world), where = hasPlace(w) ? fact('Where', `<i class="ball" style="background:radial-gradient(circle at 32% 30%, ${css(c2 ?? 0x999999)}, ${css(c1 ?? 0x777777)} 45%, ${css(c0 ?? 0x333333)})"></i>${esc(worldName(o.world))}`, 'The place is marked on its map') : '';
    const needs = needsOf(w, h).map((n) => `<li>${n.picture ? `<img src="${n.picture}" alt="">` : ''}<div><b>${esc(n.text)}</b>${n.have ? `<small>${esc(n.have)}</small><i class="have"><i style="width:${Math.round(n.share * 100)}%"></i></i>` : ''}</div></li>`).join('');
    const time = mine ? fact('Time left', late ? 'Late' : timeText(f.left), late ? 'The pay falls, down to a half' : '') : fact('Time', timeText(o.time), 'From the moment you take it');
    const pay = fact('Pay', o.thing && !late ? `${prize ? `<img src="${prize}" alt="">` : ''}${esc(thingName(o.thing))}` : credits(mine ? f.cr : o.cr), late ? '' : 'Late, it falls to a half');
    const all = partsOf(h.stars), left = h.afterDrop, falls = left.stars < h.stars, fewer = h.parts - left.parts;
    const price = falls ? 'lose a star' : fewer > 0 ? `lose ${fewer} part${fewer > 1 ? 's' : ''} of your next star` : '';
    const star = !all ? fact('Stars', 'You have all five', 'Giving up costs you the fifth')
      : fact('Your next star', `${h.parts} of ${all} contracts`, `<i class="have"><i style="width:${Math.round((h.parts / all) * 100)}%"></i></i>${late ? 'Late: this one adds nothing' : 'On time, this one adds 1'}${price ? `. Giving up: you ${price}` : ''}`);
    const why = f.kind === 'offer' ? f.why : f.missing;
    root.innerHTML = `<div class="panel ship contract"><div class="ship-top"><h1>${esc(o.who)}</h1><b class="money">${credits(h.money)}</b><p class="muted">${mine ? 'Your contract' : 'A contract on the board'}</p><button type="button" class="link" data-back>Back (Esc)</button></div>
      <div class="deal"><div class="what">${pic ? `<img src="${pic}" alt="">` : ''}</div>
        <div><h2>${esc(big(workName(w)))}</h2><p class="says">“${esc(SAYS[o.who] ?? 'We need it, and we pay for it.')}”</p><h3>What they need</h3><ul>${needs}</ul><p>${HOW[w.kind]}${w.kind === 'goods' && loadsIn(w.kg) ? ` One load is your mothership's hold, full, as she was built: ${amount(LOAD_KG)}. It need not come in one trip.` : ''}${'good' in w && w.good === WATER_ORE ? ' Water ore, ice and ice crust all count, just as you dig them: nothing to melt. Salt-stained ice and ammonia ice do not.' : ''}</p></div>
        <div class="facts">${time}${pay}${where}${star}</div></div>
      <div class="ask">${mine
        ? `<p>${why ? esc(why) : 'All of it is here.'}</p><button type="button" class="go" data-hand${why ? ' disabled' : ''}>Hand it over</button><button type="button" data-drop>Give it up</button>`
        : `<p>${why ? esc(why) : 'Do you want to take this contract?'}</p><button type="button" class="go" data-take${why ? ' disabled' : ''}>Yes, take it</button><button type="button" data-no>No, not now</button>`}</div></div>`;
    root.hidden = false;
    root.classList.add('clear');
    const on = (s: string, does: () => void) => {
      const b = root.querySelector<HTMLButtonElement>(s);
      if (b) b.onclick = does;
    };
    on('[data-back]', () => this.onBack());
    on('[data-no]', () => this.onBack());
    on('[data-take]', () => this.onTake());
    on('[data-hand]', () => this.onHand());
    // Giving up asks once more, on the button itself.
    let sure = false;
    on('[data-drop]', () => {
      if (sure) return this.onDrop();
      sure = true;
      root.querySelector('[data-drop]')!.textContent = `Yes, give it up${price ? ` and ${price}` : ''}`;
    });
  }
}
