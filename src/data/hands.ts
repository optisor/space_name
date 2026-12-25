import { NAMED, type Looks } from './people';

/** Those who can be of your crew (station design, "Crew"): the ones you began with, and the ones for hire. */
export type Trade = 'pilot' | 'miner' | 'digger' | 'medic';
export interface Hand {
  id: string;
  name: string;
  looks: Looks;
  /** Those you began with have none. */
  trade?: Trade;
  /** 2 is better at it. */
  level?: 1 | 2;
  /** cr to hire them. */
  price?: number;
  /** For hire at the station: where they sit, and when there (a need, see talk/types.ts). */
  seeks?: { spot: string; if?: string };
}

/** What a trade does, by level, while the one who has it goes down: a medic does theirs aboard. */
export const TRADES = {
  /** 1/s the ship rights itself at with nobody at the keys; bought steering help does 1.6. */
  pilot: { name: 'Pilot', does: 'The ship rights itself a little when you let go', by: [0.4, 0.75] },
  /** Times what a suit bears. */
  miner: { name: 'Miner', does: 'Carries more', by: [1.25, 1.4] },
  /** Times how fast the laser breaks things. */
  digger: { name: 'Digger', does: 'The laser works faster', by: [1.25, 1.5] },
  /** s one hurt person takes to mend. */
  medic: { name: 'Medic', does: 'Mends the hurt aboard, slowly, for nothing', by: [10800, 5400] },
} as const satisfies Record<Trade, { name: string; does: string; by: readonly [number, number] }>;

/** The most there can be of you. */
export const MOST_CREW = 6;
export const HURT = {
  /** Times what the hurt can carry, and how fast they use air. */
  load: 0.7, air: 1.3,
  /** Share of the suffocation somebody may live through before they are hurt. */
  air0: 0.5,
  /** cr the clinic takes for one. */
  cost: 120,
} as const;

const S = { light: 0xf0c8a4, tan: 0xd9a27e, olive: 0xb67a50, brown: 0x8d5a3c, dark: 0x5f3a28 }, H = { black: 0x2b1d14, brown: 0x6b3a1e, grey: 0x9a9a9a, fair: 0xc79a4a, red: 0xa04a24, white: 0xd8d8d8 };
const suit = { cloth: 0xc9ccd0, trim: 0xe0702a, suit: 1 } as const;
/** The first of every journey are from these; they have no trade. */
export const OWN_CREW: readonly Hand[] = ([
  ['Ada Holm', { body: 'woman', skin: S.light, hair: H.fair, style: 'short', tall: 1, age: 0.35 }], ['Ben Osei', { body: 'man', skin: S.dark, hair: H.black, style: 'short', tall: 1.04, age: 0.3, beard: 1 }],
  ['Cleo Marsh', { body: 'woman', skin: S.tan, hair: H.red, style: 'curly', tall: 0.97, age: 0.25 }], ['Dara Singh', { body: 'woman', skin: S.olive, hair: H.black, style: 'bun', tall: 0.98, age: 0.4 }],
  ['Emil Novak', { body: 'man', skin: S.light, hair: H.brown, style: 'cap', tall: 1.03, age: 0.5, beard: 1 }], ['Faye Lin', { body: 'woman', skin: S.light, hair: H.black, style: 'long', tall: 0.95, age: 0.2, glasses: true }],
  ['Gil Torres', { body: 'man', skin: S.olive, hair: H.grey, style: 'short', tall: 1, age: 0.65, beard: 2 }], ['Hana Petek', { body: 'woman', skin: S.tan, hair: H.brown, style: 'bun', tall: 0.96, age: 0.45 }],
  ['Isak Berg', { body: 'man', skin: S.light, hair: H.white, style: 'bald', tall: 1.05, age: 0.7, beard: 1 }], ['Joy Mensah', { body: 'woman', skin: S.dark, hair: H.black, style: 'curly', tall: 0.99, age: 0.3 }],
  ['Kai Watts', { body: 'man', skin: S.brown, hair: H.brown, style: 'long', tall: 1.02, age: 0.15 }], ['Lou Carter', { body: 'woman', skin: S.tan, hair: H.grey, style: 'cap', tall: 0.97, age: 0.6, glasses: true }],
] as const).map(([name, looks], i) => ({ id: `own-${i + 1}`, name, looks: { ...suit, ...looks } }));

const known = (id: string) => NAMED.find((n) => n.id === id)!;
export const HIRES: readonly Hand[] = [
  { id: 'juno', name: known('juno').name, looks: known('juno').looks, trade: 'pilot', level: 2, price: 1200 },
  { id: 'dov', name: 'Dov Marek', trade: 'miner', level: 1, price: 350, seeks: { spot: 'seek-1' }, looks: { body: 'man', cloth: 0x7a6a58, trim: 0x3a2f28, skin: S.light, hair: H.brown, style: 'bald', tall: 1.07, age: 0.55, beard: 2 } },
  { id: 'suri', name: 'Suri Anand', trade: 'digger', level: 1, price: 400, seeks: { spot: 'seek-2' }, looks: { body: 'woman', cloth: 0x3f6f68, trim: 0x26343a, skin: S.olive, hair: H.black, style: 'short', tall: 0.95, age: 0.4, glasses: true } },
  { id: 'wren', name: 'Wren Abara', trade: 'medic', level: 1, price: 450, seeks: { spot: 'seek-3' }, looks: { body: 'woman', cloth: 0xa8adb5, trim: 0x94464a, skin: S.dark, hair: H.black, style: 'long', coat: true, tall: 0.98, age: 0.25 } },
  { id: 'kit', name: 'Kit Halloran', trade: 'pilot', level: 1, price: 400, seeks: { spot: 'seek-4', if: 'now.visit>=4' }, looks: { body: 'man', cloth: 0x4a6a94, trim: 0xe0702a, skin: S.light, hair: H.red, style: 'short', suit: 1, tall: 1.02, age: 0.2 } },
  { id: 'gus', name: 'Gus Petrov', trade: 'miner', level: 2, price: 950, seeks: { spot: 'seek-1', if: 'now.stars>=2 hired.dov' }, looks: { body: 'man', cloth: 0x5d6b45, trim: 0x3a2f28, skin: S.tan, hair: H.grey, style: 'short', tall: 1.08, age: 0.75, beard: 1 } },
  { id: 'imke', name: 'Imke Vos', trade: 'digger', level: 2, price: 1100, seeks: { spot: 'seek-2', if: 'now.stars>=3 hired.suri' }, looks: { body: 'woman', cloth: 0x2f3f5c, trim: 0xb0803a, skin: S.light, hair: H.white, style: 'short', tall: 1, age: 0.8 } },
  { id: 'sol', name: 'Dr Sol Pereira', trade: 'medic', level: 2, price: 1200, seeks: { spot: 'seek-3', if: 'now.stars>=2 hired.wren' }, looks: { body: 'man', cloth: 0xe9eef2, trim: 0x2d333c, skin: S.brown, hair: H.grey, style: 'curly', coat: true, tall: 1.01, age: 0.65, glasses: true } },
  // Those two come by their stories.
  { id: 'pip', name: known('pip').name, looks: known('pip').looks, trade: 'pilot', level: 1 },
  { id: 'sami', name: 'Sami Rask', trade: 'digger', level: 1, seeks: { spot: 'seek-5', if: 'viktor.v2' }, looks: { body: 'man', cloth: 0xc9ccd0, trim: 0xc8a040, skin: S.olive, hair: H.brown, style: 'curly', suit: 1, tall: 0.97, age: 0.15 } },
];
const BY_ID = new Map([...OWN_CREW, ...HIRES].map((h) => [h.id, h]));
export const handOf = (id: string): Hand | undefined => BY_ID.get(id);
/** What a member's trade gives, or `none`. */
export function tradeOf(id: string | undefined, trade: Trade, none: number): number {
  const h = id === undefined ? undefined : handOf(id);
  return h?.trade === trade ? TRADES[trade].by[(h.level ?? 1) - 1] : none;
}
