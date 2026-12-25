import { describe, expect, it } from 'vitest';
import { CHAPTERS, chapterOf, chaptersOn } from '../../src/books';
import { KEY } from '../../src/books/key';
import { SIGNS } from '../../src/data/clues';
import { COMMODITY_IDS } from '../../src/data/resources';
import { copperCore, copperGround } from '../../src/game/bookScreen';
import { ALTERED, BRICK, CUT_STONE, GLASS, ICE, material, MATERIALS, PROBE_ALLOY } from '../../src/geology/materials';
import { plan } from './crowdWorld';

const EXOTIC = ['moonglass', 'stormpearl', 'ionsalt', 'voidcrystal', 'corediamond', 'frostopal'] as const;

describe('the geology course', () => {
  it('has a chapter for every ore, and says of each exotic what is made up', () => {
    for (const o of COMMODITY_IDS) expect(chaptersOn(o).length, o).toBeGreaterThan(0);
    for (const o of EXOTIC) expect(chaptersOn(o).some((c) => c.made), o).toBe(true);
    // The index says that the first chapter is the one most about it.
    for (const [o, id] of [['iron', 'iron'], ['copper', 'copper'], ['nickel', 'nickel'], ['gold', 'gold'], ['tin', 'tin'], ['potash', 'salt'], ['uranium', 'uranium'], ['ree', 'ree']] as const) expect(chaptersOn(o)[0].id).toBe(id);
    expect(new Set(CHAPTERS.map((c) => c.id)).size).toBe(CHAPTERS.length);
  });
  it('has in each chapter a picture, the short part, the full one, both boxes and a source', () => {
    for (const c of CHAPTERS) {
      expect(c.picture, c.id).toMatch(/^<svg[\s\S]*<\/svg>$/);
      expect(c.picture + (c.exercise.picture ?? ''), c.id).not.toMatch(/NaN|undefined/);
      const words = c.short.join(' ').split(' ').length;
      expect(words, c.id).toBeGreaterThan(50);
      expect(words, c.id).toBeLessThan(170);
      expect(c.more.length, c.id).toBeGreaterThan(2);
      expect(c.earth.length * c.game.length, c.id).toBeGreaterThan(0);
      expect(c.sources.length, c.id).toBeGreaterThan(0);
      for (const [, u] of c.sources) expect(u).toMatch(/^https:\/\//);
    }
  });
  it('ends each chapter with an exercise that has right and wrong answers, each with a reason, on the picture', () => {
    for (const { id, exercise: e } of CHAPTERS) {
      if (e.walk) continue;
      expect(e.answers.some((a) => a.ok) && e.answers.some((a) => !a.ok), id).toBe(true);
      for (const a of e.answers) {
        expect(a.why.length, id).toBeGreaterThan(20);
        if (e.picture) expect(a.at && a.at[0] > 20 && a.at[0] < 980 && a.at[1] > 20 && a.at[1] < 400, `${id}: ${a.label}`).toBe(true);
      }
    }
  });
  it('lets you drill the copper hill: only the rust has the rich layer close to the surface', () => {
    for (let x = 20; x <= 980; x += 5) {
      const core = copperCore(x), first = core.findIndex((k) => k.ore), rust = copperGround(x) === 'rust';
      expect(first === 1 && core[0].h < 60).toBe(rust);
    }
  });
});

describe('the key to name a rock', () => {
  it('leads to every rock of the worlds, and always to a chapter', () => {
    const named = new Set<number>(), seen = new Set<string>(), go = (q: string) => {
      expect(KEY[q], q).toBeDefined();
      seen.add(q);
      for (const w of KEY[q].ways) if (typeof w.to === 'string') go(w.to);
      else for (const k of w.to) {
        named.add(k.rock);
        expect(chapterOf(k.chapter), k.chapter).toBeDefined();
      }
    };
    go('start');
    expect(seen.size).toBe(Object.keys(KEY).length);
    const not = new Set([ALTERED, BRICK, GLASS, CUT_STONE, PROBE_ALLOY, ICE]);
    for (const m of Object.values(MATERIALS)) if (m.solid && !not.has(m.id)) expect(named.has(m.id), m.name).toBe(true);
    for (const s of Object.values(SIGNS)) for (const [m] of s.rocks) expect(named.has(m), material(m).name).toBe(true);
  });
});

describe('the shelves', () => {
  it('can be reached in the library, and only there', () => {
    for (const z of Object.values(plan.zones)) {
      const n = z.targets.filter((t) => t.thing.kind === 'books').length;
      if (z.id === 'library') expect(n).toBeGreaterThan(0);
      else expect(n, z.id).toBe(0);
    }
  });
});
