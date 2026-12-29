import { DESKS, SEATS, STREET, type RoomId, type Side } from './station';

/**
 * Who is on the station, and the places they keep (station design, "The crowd"). Talking, news and stories hang on a
 * person's `id`; nothing here knows of them.
 */
export type Doing = 'stand' | 'sit' | 'lean' | 'work' | 'look';
export interface Spot {
  id: string;
  zone: 'bay' | 'street' | RoomId;
  /** On the street: which wall v is measured from. */
  side?: Side;
  u: number;
  v: number;
  /** What they face, as u and v. */
  to: readonly [number, number];
  doing: Doing;
  /** How high the seat is, m. */
  seat?: number;
  /** Kept for one of the named, for your crew, or for those who look for work. */
  own?: string;
  /** Those with the same word here talk to each other. */
  talk?: string;
  /** Only from one hour to another. */
  hours?: readonly [number, number];
  /** Points to go by on the way in, from the open floor, where a straight way would lead through something. */
  via?: readonly (readonly [number, number])[];
}

export type Hair = 'short' | 'long' | 'bun' | 'bald' | 'cap' | 'curly';
export interface Looks { /** Which of the two bodies they are drawn from. */ body: 'man' | 'woman'; cloth: number; trim: number; skin: number; hair: number; style: Hair; /** Worn over it. */ apron?: number; coat?: boolean; suit?: 1 | 2; tall: number; /** Their parts by mesh name, where the seed is not to choose. */ parts?: { head?: string; top?: string; legs?: string; feet?: string }; /** For the face seen from near: how old, 0 to 1; a short or a long beard; glasses. */ age?: number; beard?: 1 | 2; glasses?: boolean }
export interface Named {
  id: string;
  name: string;
  /** What they are, under their name. */
  role: string;
  /** Said when you greet them, until there is more to say. */
  hello: string;
  home: 'homes1' | 'homes2';
  /** From which hour they are at which spot; before the first, where the last says. */
  day: readonly (readonly [number, string])[];
  looks: Looks;
}

const S = { light: 0xf0c8a4, tan: 0xd9a27e, olive: 0xb67a50, brown: 0x8d5a3c, dark: 0x5f3a28 }, H = { black: 0x2b1d14, brown: 0x6b3a1e, grey: 0x9a9a9a, fair: 0xc79a4a, red: 0xa04a24, white: 0xd8d8d8 };
export const SKINS = Object.values(S), HAIRS = Object.values(H), CLOTHES = [0x35597a, 0x8a4b32, 0x5d6b45, 0xb0803a, 0x6d5a80, 0xa8adb5, 0x3f6f68, 0x94464a, 0x4a6a94, 0x7a6a58] as const, TRIMS = [0x2d333c, 0x474e5a, 0x3a2f28, 0x26343a] as const;

export const NAMED: readonly Named[] = [
  { id: 'mara', name: 'Mara Voss', role: 'Trader', hello: 'Ore, glass, brick: put it on the scales and we will see.', home: 'homes1', day: [[6, 'trade-counter'], [20, 'bar-stool-2'], [23, 'home']], looks: { body: 'woman', cloth: 0x8a4b32, trim: 0x2d333c, skin: S.tan, hair: H.red, style: 'bun', apron: 0x474e5a, tall: 0.98, age: 0.55, parts: { head: 'w:Animated Woman 2:Head', top: 'w:Suit:Body', legs: 'w:Worker:Legs', feet: 'w:Adventurer:Feet' } } },
  { id: 'tomas', name: 'Tomas Okoro', role: 'Mechanic', hello: 'Bring her back in one piece and I will make her better.', home: 'homes2', day: [[7, 'shop-counter'], [19.5, 'bar-stool-4'], [22.5, 'home']], looks: { body: 'man', cloth: 0xb8642c, trim: 0x3a2f28, skin: S.dark, hair: H.black, style: 'short', apron: 0x474e5a, tall: 1.05, age: 0.5, beard: 1, parts: { head: 'm:Worker:Head', top: 'm:Worker:Body', legs: 'm:Worker:Legs', feet: 'm:Worker:Feet' } } },
  { id: 'ilse', name: 'Ilse Brandt', role: 'Keeps the bar', hello: 'Sit where you like. The window seats are free.', home: 'homes1', day: [[1.5, 'home'], [10, 'bar-keep']], looks: { body: 'woman', cloth: 0xe6e0d0, trim: 0x2a6a7a, skin: S.light, hair: H.fair, style: 'long', apron: 0x2a5a6a, tall: 1, age: 0.45, parts: { head: 'w:Suit:Head', top: 'w:Animated Woman:Body', legs: 'w:Animated Woman:Legs', feet: 'w:Suit:Feet' } } },
  { id: 'noor', name: 'Dr Noor Aziz', role: 'Doctor', hello: 'You are walking, so it can wait. Mind your air down there.', home: 'homes2', day: [[7.5, 'clinic-desk'], [18, 'noodles-2'], [19, 'bench--49'], [21, 'home']], looks: { body: 'woman', cloth: 0xe9eef2, trim: 0x7fc8c0, skin: S.olive, hair: H.black, style: 'bun', coat: true, tall: 0.97, age: 0.5, glasses: true, parts: { head: 'w:Adventurer:Head', top: 'w:Suit:Body', legs: 'w:Suit:Legs', feet: 'w:Suit:Feet' } } },
  { id: 'lena', name: 'Lena Fuchs', role: 'Nurse', hello: 'The beds are empty tonight. I like it that way.', home: 'homes2', day: [[5, 'home'], [13, 'clinic-beds']], looks: { body: 'woman', cloth: 0x7fc8c0, trim: 0xe6edf3, skin: S.light, hair: H.brown, style: 'long', tall: 0.95, age: 0.2, parts: { head: 'w:Soldier:Head', top: 'w:Animated Woman:Body', legs: 'w:Animated Woman:Legs', feet: 'w:Animated Woman:Feet' } } },
  { id: 'pip', name: 'Pip Larsen', role: 'Dock hand', hello: 'Yours is the one on the yellow pad. I kept the feet clean.', home: 'homes1', day: [[6, 'bay-hand'], [12, 'noodles-1'], [13, 'bay-hand'], [17, 'bar-chair-1'], [22, 'home']], looks: { body: 'man', cloth: 0xc98a32, trim: 0x474e5a, skin: S.tan, hair: H.fair, style: 'cap', suit: 2, tall: 0.96, age: 0, parts: { head: 'm:Farmer:Head', top: 'm:Worker:Body', legs: 'm:Worker:Legs', feet: 'm:Worker:Feet' } } },
  { id: 'viktor', name: 'Viktor Hale', role: 'Freight clerk', hello: 'Everything on the board is paid on delivery. Everything.', home: 'homes2', day: [[8, 'work-board'], [18, 'bench-49'], [20, 'home']], looks: { body: 'man', cloth: 0x4a5a72, trim: 0x26343a, skin: S.light, hair: H.grey, style: 'short', coat: true, tall: 1.02, age: 0.75, glasses: true, parts: { head: 'm:Business Man:Head', top: 'm:Business Man:Body', legs: 'm:Business Man:Legs', feet: 'm:Business Man:Feet' } } },
  { id: 'juno', name: 'Juno Reyes', role: 'Pilot, between ships', hello: 'I have flown worse than what you came in on. Not much worse.', home: 'homes1', day: [[2, 'home'], [11, 'bay-window'], [15, 'bar-stool-5']], looks: { body: 'woman', cloth: 0x35597a, trim: 0xe0702a, skin: S.brown, hair: H.black, style: 'curly', suit: 1, tall: 1, age: 0.3, parts: { head: 'w:Sci Fi Character:Head', top: 'w:Sci Fi Character:Body', legs: 'w:Sci Fi Character:Legs', feet: 'w:Sci Fi Character:Feet' } } },
  { id: 'oskar', name: 'Oskar Lindqvist', role: 'Miner, retired', hello: 'Forty years of digging, and the best thing I found was this chair.', home: 'homes1', day: [[0, 'home'], [9, 'bench-70'], [12, 'bar-chair-5']], looks: { body: 'man', cloth: 0x7a6a58, trim: 0x3a2f28, skin: S.light, hair: H.white, style: 'bald', tall: 0.98, age: 1, beard: 2, parts: { head: 'm:Bald Beard:Head', top: 'm:Farmer:Body', legs: 'm:Farmer:Legs', feet: 'm:Farmer:Feet' } } },
  { id: 'bea', name: 'Bea Tanaka', role: 'Noodles', hello: 'Hot, and with real onions. The gardens owe me.', home: 'homes2', day: [[8, 'noodle-cook'], [21.5, 'home']], looks: { body: 'woman', cloth: 0x94464a, trim: 0x2d333c, skin: S.light, hair: H.black, style: 'bun', apron: 0xf0ead8, tall: 0.93, age: 0.65, parts: { head: 'w:Animated Woman 2:Head', top: 'w:Animated Woman:Body', legs: 'w:Suit:Legs', feet: 'w:Worker:Feet' } } },
  { id: 'hal', name: 'Hal Moreau', role: 'Fruit', hello: 'Grown a hundred metres from here. Try finding that on a moon.', home: 'homes1', day: [[7, 'fruit-seller'], [18, 'bar-chair-3'], [21, 'home']], looks: { body: 'man', cloth: 0x5d6b45, trim: 0x474e5a, skin: S.brown, hair: H.grey, style: 'cap', apron: 0x8a5a3a, tall: 1.03, age: 0.7, beard: 1, parts: { head: 'm:Farmer:Head', top: 'm:Farmer:Body', legs: 'm:Farmer:Legs', feet: 'm:Adventurer:Feet' } } },
  { id: 'amina', name: 'Amina Diallo', role: 'Teacher', hello: 'They ask me what it is like down there. What should I tell them?', home: 'homes1', day: [[7, 'school-front'], [15.5, 'bench-90'], [17, 'fruit-1'], [18, 'home']], looks: { body: 'woman', cloth: 0x6d5a80, trim: 0xb0803a, skin: S.dark, hair: H.black, style: 'curly', coat: true, tall: 1, age: 0.35, glasses: true, parts: { head: 'w:Animated Woman:Head', top: 'w:Suit:Body', legs: 'w:Animated Woman 2:Legs', feet: 'w:Animated Woman 2:Feet' } } },
  { id: 'rui', name: 'Rui Castro', role: 'Plays for his supper', hello: 'I had a guitar. Now I have a rhythm and a hat.', home: 'homes2', day: [[1, 'home'], [11, 'bench--33'], [20, 'bar-sofa-2']], looks: { body: 'man', cloth: 0x3f6f68, trim: 0x8a4b32, skin: S.olive, hair: H.brown, style: 'long', tall: 1.01, age: 0.35, beard: 1, parts: { head: 'm:Adventurer:Head', top: 'm:Hoodie Character:Body', legs: 'm:Casual Character:Legs', feet: 'm:Casual Character:Feet' } } },
  { id: 'nia', name: 'Nia Grant', role: 'Station watch', hello: 'Quiet round so far. Keep it like that.', home: 'homes2', day: [[4, 'home'], [8, 'watch-bay'], [12, 'watch-council'], [16, 'watch-bay'], [20, 'watch-bar']], looks: { body: 'woman', cloth: 0x2f3f5c, trim: 0xc8a040, skin: S.brown, hair: H.black, style: 'cap', suit: 1, tall: 1.04, age: 0.35, parts: { head: 'w:Worker:Head', top: 'w:Soldier:Body', legs: 'w:Soldier:Legs', feet: 'w:Soldier:Feet' } } },
  { id: 'edda', name: 'Edda Moss', role: 'Gardener', hello: 'You may look. You may not touch, not until they are taller.', home: 'homes1', day: [[8, 'garden-beds'], [17, 'bench-27'], [19, 'home']], looks: { body: 'woman', cloth: 0x4c7a4a, trim: 0x3a2f28, skin: S.tan, hair: H.white, style: 'bun', apron: 0x8a5a3a, tall: 0.92, age: 0.95, parts: { head: 'w:Animated Woman 2:Head', top: 'w:Adventurer:Body', legs: 'w:Adventurer:Legs', feet: 'w:Adventurer:Feet' } } },
];

const owner = (id: string): string | undefined => NAMED.find((n) => n.day.some((d) => d[1] === id))?.id;
const pair = (name: string, side: Side, u: number, v = 1.25): Spot[] => [
  { id: `${name}-a`, zone: 'street', side, u: u - 0.45, v, to: [u + 0.45, v], doing: 'stand', talk: name }, { id: `${name}-b`, zone: 'street', side, u: u + 0.45, v, to: [u - 0.45, v], doing: 'stand', talk: name },
];
const all: Spot[] = [
  // The bay: u is its x, v from its street wall.
  { id: 'bay-hand', zone: 'bay', u: -13.5, v: 24.5, to: [-14.2, 26], doing: 'work' }, { id: 'bay-window', zone: 'bay', u: 13, v: 35.2, to: [13, 40], doing: 'look' },
  { id: 'bay-rack', zone: 'bay', u: -28.6, v: 9, to: [-32, 9], doing: 'look' }, { id: 'bay-crates', zone: 'bay', u: 28.2, v: 22, to: [32, 22], doing: 'work' },
  { id: 'bay-glass', zone: 'bay', u: -6, v: 35.2, to: [-5, 40], doing: 'look' }, { id: 'bay-talk-a', zone: 'bay', u: 18.5, v: 2.4, to: [19.4, 2.6], doing: 'stand', talk: 'bay' }, { id: 'bay-talk-b', zone: 'bay', u: 19.5, v: 2.6, to: [18.5, 2.4], doing: 'stand', talk: 'bay' },
  // Close behind the flight office's counter, facing the hall (flight office design). She stands: the lean's
  // forearms meet a counter higher than this one, and would hang in the air over it.
  { id: 'office-counter', zone: 'bay', u: -15.4, v: 35.3, to: [-15.4, 0], doing: 'stand', own: 'clerk' },
  // Your crew while you are docked, along the window.
  ...[16.5, 18.6, 20.7, 0, 6].map((u, i): Spot => ({ id: `crew-${i + 1}`, zone: 'bay', u, v: 35.2, to: [u, 40], doing: 'look', own: 'crew' })),
  // Trade. Nobody stands before the board of work: you must see it.
  { id: 'work-board', zone: 'trade', u: -5.5, v: 7.7, to: [0, 3], doing: 'stand' },
  { id: 'trade-counter', zone: 'trade', u: -0.4, v: 8.45, to: [-0.4, 0], doing: 'lean' }, { id: 'trade-1', zone: 'trade', u: 1.1, v: 6.5, to: [1.1, 9], doing: 'stand' }, { id: 'trade-2', zone: 'trade', u: 2.8, v: 6.55, to: [2.4, 9], doing: 'look' }, { id: 'trade-3', zone: 'trade', u: 3.4, v: 1.5, to: [0, 11], doing: 'look' },
  // Workshop.
  { id: 'shop-counter', zone: 'workshop', u: 0.2, v: 10.3, to: [0.2, 0], doing: 'work' }, { id: 'shop-1', zone: 'workshop', u: -1.3, v: 3.9, to: [0, 5.4], doing: 'look', talk: 'shop' }, { id: 'shop-2', zone: 'workshop', u: 1.4, v: 6.8, to: [0, 5.4], doing: 'look', talk: 'shop' }, { id: 'shop-3', zone: 'workshop', u: 5.2, v: 4.6, to: [7.2, 4.6], doing: 'look' },
  // Bar.
  { id: 'bar-corner', zone: 'bar', u: -8.3, v: 5.2, to: [0, 5.2], doing: 'stand', own: 'dealer' }, { id: 'bar-keep', zone: 'bar', u: -3, v: 9.05, to: [-3, 0], doing: 'work' },
  ...[-6.6, -5.2, -3.8, -2.4, -1].map((u, i): Spot => ({ id: `bar-stool-${i + 1}`, zone: 'bar', u, v: 7.05, to: [u, 9], doing: 'sit', seat: 0.79, talk: i < 4 ? `stools${i >> 1}` : undefined })),
  ...([[4.2, 2.9, 1], [6.6, 2.9, -1], [4.2, 6.3, 1], [6.6, 6.3, -1], [-6.8, 2.9, 1], [-4.4, 2.9, -1]] as const).map(([u, v, d], i): Spot => ({ id: `bar-chair-${i + 1}`, zone: 'bar', u, v, to: [u + d, v], doing: 'sit', seat: 0.47, talk: `table${i >> 1}` })),
  ...[4.1, 5.4, 6.7].map((u, i): Spot => ({ id: `bar-sofa-${i + 1}`, zone: 'bar', u, v: 11.05, to: [u, 0], doing: 'sit', seat: 0.44, talk: 'sofa' })),
  // Those who look for work sit here; the fifth is for whoever came home with you, the last for a quiet word.
  ...([[-6.6, 7.05, -6.6, 9, 0.79], [6.6, 2.9, 5.6, 2.9, 0.47], [6.6, 6.3, 5.6, 6.3, 0.47], [-4.4, 2.9, -5.4, 2.9, 0.47], [6.7, 11.05, 6.7, 0, 0.44], [-6.8, 2.9, -5.8, 2.9, 0.47]] as const).map(([u, v, tu, tv, seat], i): Spot => ({ id: `seek-${i + 1}`, zone: 'bar', u, v, to: [tu, tv], doing: 'sit', seat, own: 'seek' })),
  // Clinic.
  { id: 'clinic-desk', zone: 'clinic', u: -2.5, v: 6.05, to: [-2.6, 0], doing: 'work' }, { id: 'clinic-beds', zone: 'clinic', u: 4.3, v: 4.2, to: [4.3, 7], doing: 'work' }, { id: 'clinic-1', zone: 'clinic', u: -5.85, v: 1.7, to: [0, 1.7], doing: 'sit', seat: 0.47 }, { id: 'clinic-2', zone: 'clinic', u: -5.85, v: 2.7, to: [0, 2.7], doing: 'sit', seat: 0.47 },
  // Gardens, storehouse, school, machine deck, council, library, theatre, baths.
  { id: 'garden-beds', zone: 'gardens', u: -4.3, v: 6.6, to: [-7, 6.6], doing: 'work' }, { id: 'garden-1', zone: 'gardens', u: 4.3, v: 6.8, to: [8, 6.6], doing: 'work' }, { id: 'garden-2', zone: 'gardens', u: 3.6, v: 14.1, to: [8, 14.1], doing: 'sit', seat: 0.48, talk: 'garden' }, { id: 'garden-3', zone: 'gardens', u: 3.6, v: 15.1, to: [8, 15.1], doing: 'sit', seat: 0.48, talk: 'garden' },
  { id: 'store-desk', zone: 'store', u: -4.6, v: 5, to: [-4.6, 0], doing: 'work' }, { id: 'store-1', zone: 'store', u: 3.4, v: 8.6, to: [1.6, 8.6], doing: 'look' },
  { id: 'school-front', zone: 'school', u: 3.4, v: 9.9, to: [0, 4], doing: 'stand' }, ...DESKS.map(([u, v], i): Spot => ({ id: `desk-${i + 1}`, zone: 'school', u, v, to: [u, 11], doing: 'sit', seat: 0.47, own: 'class' })),
  { id: 'machine-1', zone: 'machine', u: -1.6, v: 5.6, to: [-1.6, 0], doing: 'work' }, { id: 'machine-2', zone: 'machine', u: 4.6, v: 6.2, to: [6.6, 5.4], doing: 'work' }, { id: 'machine-3', zone: 'machine', u: -5.6, v: 7.2, to: [-8, 7.2], doing: 'work' },
  { id: 'watch-council', zone: 'council', u: 5.8, v: 2.4, to: [0, 2], doing: 'stand' }, ...([[-3, 4.2], [-0.4, 7], [1, 4.2]] as const).map(([u, v], i): Spot => ({ id: `council-${i + 1}`, zone: 'council', u, v, to: [u, 5.6], doing: 'sit', seat: 0.47, talk: 'council' })),
  { id: 'library-1', zone: 'library', u: -2.8, v: 5.4, to: [-1, 5.4], doing: 'sit', seat: 0.47 }, { id: 'library-2', zone: 'library', u: 3.1, v: 5.4, to: [1, 5.4], doing: 'sit', seat: 0.47 }, { id: 'library-3', zone: 'library', u: -5.1, v: 5.4, to: [-7, 5.4], doing: 'look' },
  // The house is half full every evening.
  ...SEATS.flatMap(([u, v], i): Spot[] => ((i * 5) % 9 < 5 ? [{ id: `seat-${i + 1}`, zone: 'theatre', u, v, to: [0, 12], doing: 'sit', seat: 0.47, hours: [18, 23] }] : [])),
  ...[4.4, 8.4].map((v, i): Spot => ({ id: `baths-${i + 1}`, zone: 'baths', u: -6.1, v, to: [0, v], doing: 'sit', seat: 0.48 })),
  // The stalls: behind them by way of their ends.
  { id: 'fruit-seller', zone: 'street', side: 'near', u: 41, v: 0.55, to: [41, 4], doing: 'work', via: [[39, 1.9], [39, 0.55]] }, { id: 'fruit-1', zone: 'street', side: 'near', u: 40.3, v: 2.25, to: [40.3, 0], doing: 'look' }, { id: 'fruit-2', zone: 'street', side: 'near', u: 41.7, v: 2.25, to: [41.7, 0], doing: 'stand' },
  { id: 'noodle-cook', zone: 'street', side: 'far', u: -57, v: 0.55, to: [-57, 4], doing: 'work', via: [[-54.8, 1.9], [-54.8, 0.55]] }, { id: 'noodles-1', zone: 'street', side: 'far', u: -57.8, v: 2.2, to: [-57.6, 0], doing: 'lean' }, { id: 'noodles-2', zone: 'street', side: 'far', u: -56.4, v: 2.2, to: [-56.6, 0], doing: 'lean' },
  // Doors and corners.
  { id: 'watch-bay', zone: 'street', side: 'near', u: 2.6, v: 0.7, to: [1, 4], doing: 'stand' }, { id: 'watch-bar', zone: 'street', side: 'near', u: 59.4, v: 0.7, to: [61, 4], doing: 'stand' },
  { id: 'map-1', zone: 'street', side: 'far', u: -0.7, v: 1.5, to: [-0.5, 0], doing: 'look' }, { id: 'map-2', zone: 'street', side: 'far', u: 143, v: 1.5, to: [142, 0], doing: 'look' },
  ...([[18, 'near'], [-15, 'near'], [11, 'far'], [-30, 'far'], [-68, 'far'], [76, 'near'], [55.5, 'far'], [112, 'far'], [-98, 'near'], [133, 'near']] as const).flatMap(([u, side]) => pair(`talk${u}`, side, u)),
  // A seat at each end of every bench.
  ...STREET.flatMap((t): Spot[] => (t.kind !== 'bench' ? [] : [-0.55, 0.55].map((d, i) => ({ id: i ? `bench-${Math.trunc(t.u)}` : `bench-${Math.trunc(t.u)}-b`, zone: 'street' as const, side: t.side, u: t.u + d, v: 0.5, to: [t.u + d, 4] as const, doing: 'sit' as const, seat: 0.48, talk: `bench${t.u}` })))),
];
export const SPOTS: readonly Spot[] = all.map((s) => ({ ...s, own: s.own ?? owner(s.id) })).filter((s, _, all) => s.own === 'seek' || !all.some((o) => o.own === 'seek' && o.zone === s.zone && o.u === s.u && o.v === s.v));

/** What the class wears: whole, plain clothes, and heads without hats or beards. The parts are cut for grown-ups, so none of it is left to the seed. */
const CLASS_HEADS = { girl: ['w:Suit:Head', 'w:Animated Woman 2:Head', 'w:Adventurer:Head', 'w:Soldier:Head', 'w:Animated Woman:Head'], boy: ['m:Casual Character:Head', 'm:Business Man:Head'] } as const;
const classWear = (i: number): NonNullable<Looks['parts']> => (i % 2
  ? { head: CLASS_HEADS.girl[(i >> 1) % 5], top: i % 4 === 1 ? 'w:Adventurer:Body' : 'w:Animated Woman:Body', legs: 'w:Suit:Legs', feet: 'w:Worker:Feet' }
  : { head: CLASS_HEADS.boy[(i >> 1) % 2], top: 'm:Hoodie Character:Body', legs: 'm:Casual Character:Legs', feet: 'm:Casual Character:Feet' });
const pupil = (i: number, name: string, hello: string, cloth: number, skin: number, hair: number, style: Hair): Named => ({ id: `pupil-${i}`, name, role: 'In the class', hello, home: i % 2 ? 'homes1' : 'homes2', day: [[8, `desk-${i}`], [15, 'home']], looks: { body: i % 2 ? 'woman' : 'man', cloth, trim: TRIMS[i % 4], skin, hair, style, tall: 0.68, age: 0, parts: classWear(i) } });
/** The class: at their desks while there is school, at home after. */
export const PUPILS: readonly Named[] = [
  pupil(1, 'Sofie', 'I colour the maps. Yellow is gold and grey is everything else.', 0x94464a, S.light, H.fair, 'long'), pupil(2, 'Teo', 'The frog is not lost. We just do not know where it is.', 0x35597a, S.brown, H.black, 'short'), pupil(3, 'Mila', 'Shh. We are being quiet. It is a competition.', 0xb0803a, S.tan, H.red, 'bun'),
  pupil(4, 'Kofi', 'Is it true that you can jump over a house down there?', 0x5d6b45, S.dark, H.black, 'curly'), pupil(5, 'Anya', 'I am going to be a pilot. Or a tomato.', 0x6d5a80, S.light, H.brown, 'long'), pupil(6, 'Ravi', 'I know eleven planets. Two of them are mine.', 0x3f6f68, S.olive, H.black, 'short'),
  pupil(7, 'Lin', 'Can you bring a stone? A small one. For science.', 0xc79a4a, S.light, H.black, 'bun'), pupil(8, 'Jonas', 'Is it lunch yet?', 0x4a6a94, S.tan, H.fair, 'cap'), pupil(9, 'Zara', 'I asked first. Whatever it is, I asked first.', 0x7a6a58, S.brown, H.brown, 'curly'),
];

/** Buys in the bar what the law keeps from the trader. */
export const DEALER: Named = { id: 'dealer', name: 'Somebody in grey', role: 'Drinks tea', hello: 'I am not here.', home: 'homes2', day: [[0, 'bar-corner']], looks: { body: 'man', cloth: 0x6b7078, trim: 0x2d333c, skin: S.tan, hair: H.grey, style: 'short', coat: true, tall: 1, age: 0.6, parts: { head: 'm:Business Man:Head', top: 'm:Business Man:Body', legs: 'm:Business Man:Legs', feet: 'm:Business Man:Feet' } } };

/** Behind the flight office's counter, all day and all night: flights go at any hour. */
export const CLERK: Named = {
  id: 'clerk', name: 'Ada Kerr', role: 'Flight office', hello: 'Where to? Choose what flies, and we will have her ready.', home: 'homes1', day: [[0, 'office-counter']],
  looks: { body: 'woman', cloth: 0x2a5a8a, trim: 0xd8d8d8, skin: S.brown, hair: H.black, style: 'bun', tall: 0.97, age: 0.35, parts: { head: 'w:Suit:Head', top: 'w:Suit:Body', legs: 'w:Suit:Legs', feet: 'w:Suit:Feet' } },
};

/** Those with no name to you: how many there are, and how many people in all are about at an hour, the named ones too. */
export const OTHERS = 65;
export function peopleOut(hour: number): number {
  const night = 26, day = NAMED.length + OTHERS;
  if (hour >= 8 && hour < 21) return day;
  if (hour >= 23.5 || hour < 5) return night;
  return Math.round(hour < 8 ? night + ((day - night) * (hour - 5)) / 3 : day - ((day - night) * (hour - 21)) / 2.5);
}
/** What somebody without a name says to you. */
export const NODS = ['Morning. Or is it?', 'Mind the step up. There isn’t one, but it feels like it.', 'Safe flight.', 'After you.', 'New here? It only goes round.', 'Busy today.', 'Hello.', 'That your ship on the yellow pad?', 'Nice boots.', 'Good digging.'] as const;
