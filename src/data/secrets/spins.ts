import { mulberry32 } from '../../core/random';

/** What turns out to be so aboard a spinning ship. Not to be told to whoever plays (special contracts design, "Secrets"). */
export interface SpinTale {
  people?: number;
  /** rad/s² her spin grows by. */
  grows?: number;
  /** Said when you come near, and when it is over. */
  near: string;
  end: string;
  /** Times the pay. */
  share?: number;
}
const PLAIN: readonly SpinTale[] = [
  { near: 'They see your lights. Somebody is waving a torch behind the glass.', end: 'All of them are over. One of them will not let go of your sleeve.' },
  { near: 'A voice, very calm: “Take your time. No, please do not take your time.”', end: 'They are over. The calm one sits down on the floor and shakes.' },
  { near: 'Somebody aboard is counting the turns aloud. They are at four thousand and six.', end: 'All over. The counting stops at last.' },
];
const TWISTS: readonly SpinTale[] = [
  { people: 7, near: 'The list said three aboard. There are more faces than that at the glass.', end: 'Seven. Four of them were on nobody’s list, and they ask you not to write one.', share: 1.3 },
  { people: 1, grows: 0.0011, near: 'A tank of hers is venting. She turns faster all the time.', end: 'Only one came over, with a cat under the jacket. The cat is not on the list either.', share: 1.15 },
  { people: 4, near: '“Stay away, please,” says the voice. “We did this on purpose. We changed our minds.”', end: 'They set her spinning for the insurance. They will tell the service so themselves, they say, and pay you for keeping quiet or for not.', share: 1.4 },
  { people: 2, grows: 0.0007, near: 'Nobody answers. But somebody has written BE QUICK on the inside of the glass.', end: 'Two children, eight and eleven. They had read the manual. They had got as far as chapter four.', share: 1.25 },
];
export function spinTale(seed: number, twist: boolean): SpinTale {
  const list = twist ? TWISTS : PLAIN;
  return list[Math.floor(mulberry32(seed ^ 0x77a1)() * list.length)];
}
