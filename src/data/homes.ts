/** People's homes (station rooms design): eight doors along each hall, a named one's or a neighbour's nobody knows. */
export interface Home {
  /** Whose; null: somebody who never opens. */
  who: string | null;
  hall: 'homes1' | 'homes2';
  /** The colour of its door and bed, and of the rug. */
  door: number;
  rug: number;
  /** What stands on the table: its shape and colour, its name and what there is to say of it. */
  keep: { shape: 'ball' | 'box' | 'tall'; c: number; name: string; says: string };
}
const h = (hall: Home['hall'], who: string | null, door: number, rug: number, shape: Home['keep']['shape'], c: number, name: string, says: string): Home => ({ who, hall, door, rug, keep: { shape, c, name, says } });

export const HOMES: readonly Home[] = [
  h('homes1', 'mara', 0x8a4b32, 0x35597a, 'box', 0xc8a040, 'A pair of old brass scales', 'One pan is bent. A note under it says: “Never sell these.”'),
  h('homes1', 'ilse', 0x2a6a7a, 0x94464a, 'tall', 0x7fc8c0, 'A bottle with no label', 'It is still closed. The dust on it is older than the bar.'),
  h('homes1', 'pip', 0xc98a32, 0x3f6f68, 'box', 0x8fc4ff, 'A shuttle folded out of paper', 'The nose is worn flat from landings on this table.'),
  h('homes1', 'juno', 0x35597a, 0xb0803a, 'box', 0x94464a, 'A flight log', 'Every line is filled in, except the last one.'),
  h('homes1', 'oskar', 0x7a6a58, 0x6d5a80, 'ball', 0xc0704a, 'A lump of ore, worn smooth', 'Forty years in one pocket will do that.'),
  h('homes1', 'hal', 0x5d6b45, 0xc98a32, 'ball', 0xe0b050, 'A very small melon', 'It has a blanket. It has a name, too: “Number One”.'),
  h('homes1', 'amina', 0xb0803a, 0x6d5a80, 'box', 0xf0ead8, 'A pile of drawings', 'All of them are planets. In one, the planet waves back.'),
  h('homes1', 'edda', 0x4c8a4a, 0x8a5a3a, 'tall', 0x67a552, 'A bean in a glass', 'It has a stick to lean on, and a card with the date.'),
  h('homes2', 'tomas', 0xb8642c, 0x35597a, 'box', 0x8a929e, 'Half a music box', 'The other half lies beside it in a row of forty pieces, all in order.'),
  h('homes2', 'noor', 0x7fc8c0, 0x35597a, 'box', 0xe6edf3, 'A white cup', '“World’s second best doctor,” it says. There is no story to it that she will tell.'),
  h('homes2', 'lena', 0x94464a, 0x7fc8c0, 'ball', 0xf0a0d0, 'A ball of wool', 'A very long scarf hangs from it, over the chair and out of sight.'),
  h('homes2', 'viktor', 0x4a5a72, 0x3a414c, 'box', 0xe6edf3, 'A stamp that says PAID', 'It lies exactly in the middle of the table. You feel that you should not touch it.'),
  h('homes2', 'bea', 0x94464a, 0xc8a040, 'ball', 0xe8e0c0, 'Three onions on a plate', 'Real ones. She counts them every evening.'),
  h('homes2', 'rui', 0x3f6f68, 0x94464a, 'tall', 0x8a5a3a, 'An empty stand for a guitar', 'It has been dusted today.'),
  h('homes2', 'nia', 0x2f3f5c, 0x5d6b45, 'box', 0x2d333c, 'A second radio', 'It is switched on, very quietly. So she does not sleep all that much.'),
  h('homes2', null, 0x6b7480, 0x6b7480, 'box', 0x6b7480, 'Nothing', ''),
];

/** Of a hall: m between its middle and the homes' wall, from there to their back, and along the hall for each. */
export const HALLWAY = { half: 2.6, deep: 5, each: 5.2, start: 0.3, door: 1.3, d: 21.2, w: 15.4 } as const;
/** The middle of a home's door and of the home: along the street, and in from it; `q`: which side of the hall. */
export function homeAt(home: Home): { q: 1 | -1; v: number } {
  const i = HOMES.filter((k) => k.hall === home.hall).indexOf(home);
  return { q: i % 2 ? 1 : -1, v: HALLWAY.start + HALLWAY.each * (Math.floor(i / 2) + 0.5) };
}
