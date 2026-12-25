import { describe, expect, it } from 'vitest';
import { HIRES, OWN_CREW } from '../../src/data/hands';
import { DEALER, NAMED, PUPILS } from '../../src/data/people';
import { Crowd } from '../../src/game/crowd';

// The crowd only looks at its plan once somebody walks.
const people = new Crowd(null as never, 11).people;

/** Seed 11 before there were bodies: the first ten people, then the first ten without a name. */
const BEFORE = [
  [9063218, 2962236, 14262910, 10504740, 'bun', 0.98, null, null],
  [12084268, 3813160, 6240808, 2825492, 'short', 1.05, null, null],
  [15130832, 2779770, 15780004, 13081162, 'long', 1, null, null],
  [15331058, 8374464, 11958864, 2825492, 'bun', 0.97, true, null],
  [8374464, 15134195, 15780004, 7027230, 'long', 0.95, null, null],
  [13208114, 4673114, 14262910, 13081162, 'cap', 0.96, null, 2],
  [4872818, 2503738, 15780004, 10132122, 'short', 1.02, true, null],
  [3496314, 14708778, 9263676, 2825492, 'curly', 1, null, 1],
  [8022616, 3813160, 15780004, 14211288, 'bald', 0.98, null, null],
  [9717322, 2962236, 15780004, 2825492, 'bun', 0.93, null, null],
  [13225168, 14708778, 15780004, 14211288, 'bun', 0.9936554565513507, false, 1],
  [13225168, 14708778, 9263676, 2825492, 'bun', 1.0088709668116644, false, 1],
  [13208114, 3813160, 11958864, 10504740, 'long', 0.9976714661438019, false, 2],
  [13225168, 14708778, 9263676, 13081162, 'short', 0.9716847124136985, false, 1],
  [8022616, 3813160, 11958864, 7027230, 'bun', 1.0432993070269003, true, null],
  [13225168, 14708778, 9263676, 13081162, 'bun', 0.9344707732042298, false, 1],
  [4157288, 3813160, 11958864, 2825492, 'curly', 1.0593590731639415, false, null],
  [11567162, 2503738, 14262910, 10504740, 'curly', 0.9601324149267748, true, null],
  [11567162, 2962236, 11958864, 10132122, 'short', 1.0509155388223008, false, null],
  [9717322, 3813160, 15780004, 10132122, 'bun', 1.0330280208261684, true, null],
];
/** And how those ten without a name walk: walked, pace, lane. */
const WALKS = [
  [0.2704307863023132, 1.3010042660869658, 1.3310651754029095],
  [0.984373239101842, 1.264095500879921, 1.009408016782254],
  [0.3478247048333287, 1.4712004919536412, 0.6422078995965421],
  [0.37761901575140655, 1.5186520461691544, 1.473496233858168],
  [0.3015959521289915, 1.2540707537671552, 0.598190656118095],
  [0.5596795326564461, 1.361019836110063, 1.511289901100099],
  [0.7105381146539003, 1.1175375151913614, 0.615010364446789],
  [0.6640119692310691, 1.2961905975360424, 1.2033551953732968],
  [0.7506056993734092, 1.052521072048694, 0.9696211807429791],
  [0.06369768991135061, 1.0923884752672166, 1.6470616799779236],
];

describe('bodies', () => {
  it('dresses the class and the dealer on purpose: nothing they wear is drawn by the seed', () => {
    for (const p of [...PUPILS, DEALER]) {
      const k = p.looks.parts ?? {};
      expect([k.head, k.top, k.legs, k.feet].every(Boolean), p.name).toBe(true);
      for (const part of [k.head, k.top, k.legs, k.feet]) expect(part!.startsWith(p.looks.body === 'man' ? 'm:' : 'w:'), p.name).toBe(true);
    }
  });

  it('gives everybody with a name one', () => {
    for (const w of [...NAMED, ...OWN_CREW, ...HIRES]) expect(['man', 'woman'], w.id).toContain(w.looks.body);
  });

  it('is about half and half in a crowd, the same each time', () => {
    for (const of of [people, people.filter((p) => !p.who)]) {
      const women = of.filter((p) => p.looks.body === 'woman').length / of.length;
      expect(women).toBeGreaterThan(0.35);
      expect(women).toBeLessThan(0.65);
    }
    expect(new Crowd(null as never, 11).people.map((p) => p.looks.body)).toEqual(people.map((p) => p.looks.body));
  });

  it('puts no beard on a woman', () => {
    for (const L of [...people.map((p) => p.looks), ...OWN_CREW.map((h) => h.looks), ...HIRES.map((h) => h.looks)]) if (L.body === 'woman') expect(L.beard).toBeUndefined();
  });

  it('leaves everything else about people as it was', () => {
    const nameless = people.filter((p) => !p.who).slice(0, 10);
    expect([...people.slice(0, 10), ...nameless].map(({ looks: L }) => [L.cloth, L.trim, L.skin, L.hair, L.style, L.tall, L.coat ?? null, L.suit ?? null])).toEqual(BEFORE);
    expect(nameless.map((p) => [p.walked, p.pace, p.lane])).toEqual(WALKS);
  });
});
