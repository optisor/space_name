import { describe, expect, it } from 'vitest';
import { SIGNS } from '../../src/data/clues';
import { GROUND, groundOf } from '../../src/data/ground';
import { WORLDS } from '../../src/data/worlds';
import { SURVEY_DEPTHS, type Grade } from '../../src/data/surveyKinds';
import { GRANITE, PROPYLITIC } from '../../src/geology/materials';
import { surveyed, Surveys } from '../../src/game/groundSurvey';

const GRADES: Grade[] = [0, 1, 2], SEEDS = Array.from({ length: 300 }, (_, i) => i * 7919 + 3);
const truly = (world: string, ore: string, d: Grade) => (groundOf(world)!.ores.find((o) => o.id === ore)?.share[d] ?? 0) > 0;
/** Every ore on every report there could be. */
const all = GRADES.flatMap((d) => GROUND.flatMap((g) => SEEDS.flatMap((seed) => surveyed(g.id, d, seed)!.list.map((s) => ({ d, world: g.id, seed, s, there: truly(g.id, s.ore, d) })))));

describe('a ground survey', () => {
  it('can be had of every world there is work on', () => {
    for (const w of WORLDS) expect(groundOf(w.id), w.id).toBeDefined();
    expect(surveyed('moon-999999', 0, 1)).toBeNull();
  });

  it('means what its chances say', () => {
    for (const d of GRADES) for (let lo = 5; lo < 95; lo += 15) {
      const some = all.filter((x) => x.d === d && x.s.chance >= lo && x.s.chance < lo + 15);
      if (some.length < 200) continue;
      const said = some.reduce((n, x) => n + x.s.chance, 0) / some.length, is = (100 * some.filter((x) => x.there).length) / some.length;
      expect(Math.abs(said - is), `kind ${d}, ${lo} to ${lo + 15}%: said ${said.toFixed(0)}, is ${is.toFixed(0)}`).toBeLessThan(9);
    }
  });

  it('misses less the deeper it looks, and suspects what is not there', () => {
    const missed = GRADES.map((d) => {
      let real = 0, seen = 0;
      for (const g of GROUND) for (const seed of SEEDS) {
        const r = surveyed(g.id, d, seed)!;
        for (const o of g.ores) if (o.share[d] > 0) {
          real++;
          if (r.list.some((s) => s.ore === o.id)) seen++;
        }
      }
      return 1 - seen / real;
    });
    expect(missed[0]).toBeGreaterThan(0.18);
    expect(missed[1]).toBeLessThan(missed[0]);
    expect(missed[2]).toBeLessThan(0.12);
    expect(missed[2]).toBeGreaterThan(0.03);
    for (const d of GRADES) expect(all.filter((x) => x.d === d && !x.there).length / all.filter((x) => x.d === d).length).toBeGreaterThan(0.2);
  });

  it('never says certain, and names only depths it looked at and rocks that are there', () => {
    for (const { d, world, s } of all) {
      expect(s.chance).toBeGreaterThanOrEqual(5);
      expect(s.chance).toBeLessThanOrEqual(95);
      expect(s.depth[0]).toBeLessThan(s.depth[1]);
      expect(s.depth[1]).toBeLessThanOrEqual(SURVEY_DEPTHS[d]);
      expect(s.clues.length).toBeGreaterThan(0);
      for (const c of s.clues) if (c.material !== null) expect(groundOf(world)!.rocks.find((r) => r[0] === c.material)![d + 1]).toBeGreaterThan(0);
    }
  });

  it('marks areas only when deep and full: round where the ore is, never on the point', () => {
    for (const { d, world, s, there } of all) {
      if (d < 2) expect(s.areas).toEqual([]);
      else expect(s.everywhere ? s.areas.length : -s.areas.length).toBeLessThanOrEqual(0);
      const spots = groundOf(world)!.ores.find((o) => o.id === s.ore)?.spots ?? [];
      if (there) s.areas.forEach((a, i) => expect(Math.hypot(a.x - spots[i][0], a.z - spots[i][1])).toBeLessThan(a.r));
      for (const a of s.areas) expect(a.r).toBeGreaterThanOrEqual(350);
    }
  });

  it('reads the same every time, and differs between journeys', () => {
    expect(surveyed('storm-8', 1, 5)).toEqual(surveyed('storm-8', 1, 5));
    expect(new Set(SEEDS.slice(0, 20).map((s) => JSON.stringify(surveyed('storm-8', 1, s)))).size).toBe(20);
  });

  it('still sees with a better one what a cheaper one rightly saw', () => {
    for (const g of GROUND) for (const seed of SEEDS.slice(0, 60)) for (const d of [0, 1] as Grade[]) {
      const next = surveyed(g.id, (d + 1) as Grade, seed)!.list.map((s) => s.ore);
      for (const s of surveyed(g.id, d, seed)!.list) if (truly(g.id, s.ore, d)) expect(next).toContain(s.ore);
    }
  });
});

describe('the surveys of a journey', () => {
  it('cost the difference when a cheaper one was bought', () => {
    const s = new Surveys(1);
    expect([0, 1, 2].map((d) => s.price('moon-1001', d as Grade))).toEqual([250, 1200, 5000]);
    s.take('moon-1001', 1);
    expect([0, 1, 2].map((d) => s.price('moon-1001', d as Grade))).toEqual([null, null, 3800]);
    expect(s.price('ice-1005', 0)).toBe(250);
    expect(s.price('moon-999999', 0)).toBeNull();
  });

  /** A report with an ore whose first clue is a rock, at an uncertain chance. */
  const pick = (rock: number, there?: boolean) => {
    for (const { d, world, seed, s, there: t } of all) if (d === 2 && s.clues[0].material === rock && s.bought >= 30 && s.bought <= 60 && (there === undefined || t === there)) {
      const j = new Surveys(seed);
      j.take(world, 2);
      return { j, world, ore: s.ore, bought: s.bought, depth: s.depth };
    }
    throw new Error('none');
  };
  const now = (p: ReturnType<typeof pick>) => p.j.report(p.world)!.list.find((s) => s.ore === p.ore)!;

  it('rise when its clue rock is dug, once', () => {
    const p = pick(PROPYLITIC), rock = { material: PROPYLITIC, ore: null, depth: 3 };
    const said = p.j.dig(p.world, [rock]);
    expect(now(p).chance).toBeGreaterThan(p.bought);
    expect(now(p).clues[0].dug).toBe(true);
    expect(said.some((t) => t.includes(`→ ${now(p).chance}%, you dug green altered rock`))).toBe(true);
    const once = now(p).chance;
    expect(p.j.dig(p.world, [rock])).toEqual([]);
    expect(now(p).chance).toBe(once);
  });

  it('fall when much of the right rock is dug where it should be, and none is found; not anywhere else', () => {
    const p = pick(PROPYLITIC), deep = (p.depth[0] + p.depth[1]) / 2;
    p.j.dig(p.world, [{ material: PROPYLITIC, ore: null, depth: 0 }]);
    const risen = now(p).chance;
    p.j.dig(p.world, Array.from({ length: 1000 }, () => ({ material: GRANITE, ore: null, depth: deep })));
    expect(now(p).chance).toBe(risen);
    const said = p.j.dig(p.world, Array.from({ length: 1000 }, () => ({ material: PROPYLITIC, ore: null, depth: deep })));
    expect(now(p).chance).toBeLessThan(risen - 10);
    expect(said.some((t) => t.includes('much dug and none found'))).toBe(true);
    p.j.dig(p.world, Array.from({ length: 30000 }, () => ({ material: PROPYLITIC, ore: null, depth: deep })));
    expect(now(p).chance).toBeGreaterThanOrEqual(5);
  });

  it('say found for ore dug, and tell of ore nobody saw', () => {
    const p = pick(PROPYLITIC, true);
    expect(p.j.dig(p.world, [{ material: GRANITE, ore: p.ore, depth: 212.4 }])[0]).toMatch(/found: the survey gave it \d+%$/);
    expect(now(p)).toMatchObject({ found: 212, chance: 100 });
    expect(p.j.report(p.world)!.list[0].ore).toBe(p.ore);
    const miss = all.map(({ world, seed, d }) => ({ world, seed, d })).find(({ world, seed, d }) => d === 0 && world === 'moon-1001' && !surveyed(world, 0, seed)!.list.some((s) => s.ore === 'iron'))!;
    const j = new Surveys(miss.seed);
    j.take(miss.world, 0);
    expect(j.dig(miss.world, [{ material: GRANITE, ore: 'iron', depth: 5 }])).toContain('Iron found: the survey had not seen it');
    expect(j.report(miss.world)!.missed).toEqual([{ ore: 'iron', depth: 5 }]);
  });

  it('keep what was dug before one was bought, and say nothing then', () => {
    const j = new Surveys(4);
    expect(j.dig('moon-1001', [{ material: GRANITE, ore: 'iron', depth: 5 }])).toEqual([]);
    expect(j.report('moon-1001')).toBeNull();
    j.take('moon-1001', 0);
    const r = j.report('moon-1001')!;
    expect(r.list.some((s) => s.ore === 'iron' && s.found === 5) || r.missed.some((m) => m.ore === 'iron')).toBe(true);
  });

  it('are saved with the journey, and an old journey has none', () => {
    const p = pick(PROPYLITIC);
    p.j.dig(p.world, [{ material: PROPYLITIC, ore: 'gold', depth: 30 }]);
    const back = Surveys.fromJSON(JSON.parse(JSON.stringify(p.j)));
    expect(back.report(p.world)).toEqual(p.j.report(p.world));
    expect(Surveys.fromJSON(undefined, 9).seed).toBe(9);
    expect(Surveys.fromJSON(undefined).report('moon-1001')).toBeNull();
    for (const wrong of [null, {}, { seed: 1 }, { seed: 1, worlds: [{ id: 'moon-1001', grade: 3, found: [], dug: [] }] }, { seed: 1, worlds: [{ id: 'moon-1001', grade: 0, found: [['cheese', 1]], dug: [] }] }]) expect(() => Surveys.fromJSON(wrong)).toThrow('Surveys are corrupt');
  });
});

it('every ore has a rock and a reading that speak for it', () => {
  for (const s of Object.values(SIGNS)) {
    expect(s.rocks.length).toBeGreaterThan(0);
    expect(s.reading).toMatch(/^[a-z]/);
    expect(s.depth[0]).toBeLessThan(s.depth[1]);
  }
});
