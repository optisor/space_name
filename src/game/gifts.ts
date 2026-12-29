import type { ClientId } from '../data/clients';
import type { HerSteps } from '../data/prices';
import type { Grade } from '../data/surveyKinds';
import type { Surveys } from './groundSurvey';
import type { Market } from './market';
import type { Memory } from './memory';
import { credits } from './trade';

/** What a client's gift may touch. */
export interface GiftHost { market: Market; memory: Memory; surveys: Surveys; worlds: readonly string[]; time: number; her: HerSteps; refit(): void }

/** The best survey you do not have yet, of the first `n` worlds that lack one: how many there were. */
function survey(h: GiftHost, grade: Grade, n: number): number {
  let k = 0;
  for (const w of h.worlds) if (k < n && h.surveys.price(w, grade) !== null) {
    h.surveys.take(w, grade);
    k++;
  }
  return k;
}
/** What a client gives when their trust reaches 2, and 4 (special contracts design): once each. Says what it is. */
export function giveGift(c: ClientId, level: number, h: GiftHost): string {
  const fact = `gift.${c}${level}`, big = level >= 4;
  if (h.memory.get(fact)) return '';
  h.memory.set(fact, 1, h.time);
  const money = (cr: number, says: string) => {
    h.market.money += cr;
    return `${says} ${credits(cr)}`;
  };
  if (c === 'rescue') return money(big ? 9000 : 2500, big ? 'The rescue service passed round a helmet for you:' : 'The rescue service pays for your air from now on. For the last year, too:');
  if (c === 'science') {
    const n = big ? survey(h, 2, 3) : survey(h, 1, 2);
    return n ? `The scientists give you their own ${big ? 'deep' : 'middle'} surveys of ${n} world${n === 1 ? '' : 's'}: at the survey desk` : money(big ? 12_000 : 2400, 'The scientists have nothing left to teach you about rock, and pay instead:');
  }
  if (c === 'company') {
    if (big && !h.her.autopilot) {
      h.her.autopilot = 1;
      h.refit();
      return 'The company has put its own autopilot into the mothership: P, or O to save fuel';
    }
    return money(big ? 12_000 : 3000, big ? 'The company calls it a bonus:' : 'The company likes you. It says so in numbers:');
  }
  return money(big ? 11_000 : 3500, big ? 'A book lies on your bed. It is not a book:' : 'There is an envelope in your helmet:');
}
