import { describe, expect, it } from 'vitest';
import { decorHint, type HintCtx } from '../../src/decor/hint';
import { KIND, KINDS } from '../../src/decor/kinds';
import type { Deposit } from '../../src/geology/systems/types';

const dep = (o: Partial<Deposit>): Deposit => ({ kind: 'nicu', id: 0, x: 0, z: 0, reach: 300, host: -1, y: 0, size: 10, seed: 1, ores: [], slots: [], data: [], ...o });
const ctx = (o: Partial<HintCtx> = {}): HintCtx => ({ typeId: 'moon', deposits: [], palette: [], survey: false, searched: false, ...o });

describe('reading decor (surface decor design, 6)', () => {
  it('says a meteorite means metal nearby, and the survey helmet says where', () => {
    const near = [dep({ x: 1240, z: 1000, ores: ['nickel', 'copper'] })];
    expect(decorHint(KIND.meteorite, 0.8, 1000, 1000, ctx({ deposits: near }))).toBe('Meteorite: iron-nickel. Metal nearby: Nickel');
    expect(decorHint(KIND.meteorite, 0.8, 1000, 1000, ctx({ deposits: near, survey: true })))
      .toBe('Meteorite: iron-nickel. Metal nearby: Nickel, about 240 m to the east');
    expect(decorHint(KIND.meteorite, 0.8, 1000, 1000, ctx())).toBe('Meteorite: iron-nickel. No metal ore within 600 m: it fell alone');
  });

  it('says what a vent\'s gas comes from', () => {
    expect(decorHint(KIND.vent, 0.6, 0, 0, ctx({ typeId: 'ice', deposits: [dep({ kind: 'cryoDikes', reach: 0 })] })))
      .toBe('Gas vent: water vapour and ammonia from a cryovolcanic dike below. A vent tap collects its water. A broken vent grows back in time');
    expect(decorHint(KIND.vent, 0.6, 0, 0, ctx({ typeId: 'giant' })))
      .toBe('Gas vent: steam and sulfur gases from hot rock below. A vent tap collects its water. A broken vent grows back in time');
  });

  it('reads crags and lava bombs (mountain decor design, 4)', () => {
    expect(decorHint(KIND.crag, 3, 0, 0, ctx())).toBe('Crag: impact breccia harder than the slope round it, left standing as the slope wore back');
    expect(decorHint(KIND.bomb, 0.4, 0, 0, ctx({ typeId: 'giant' }))).toBe('Lava bomb: a blob of lava the volcano threw, cooled in the air. Basalt');
    expect(decorHint(KIND.stainedIce, 1, 0, 0, ctx({ typeId: 'ice' }))).toBe('Salt-stained ice: brine welled up through the chaos here and froze');
  });

  it('says whether a wreck was searched', () => {
    expect(decorHint(KIND.wreck, 1.1, 0, 0, ctx())).toBe('Old probe: crashed long ago. E to search it');
    expect(decorHint(KIND.wreck, 1.1, 0, 0, ctx({ searched: true }))).toBe('Old probe: searched. Break it for probe alloy');
  });

  it('names a rock by its size and its world\'s rock', () => {
    expect(decorHint(KIND.rock, 1.5, 0, 0, ctx())).toBe('Boulder: impact breccia, broken from the ground here');
    expect(decorHint(KIND.rock, 0.3, 0, 0, ctx({ typeId: 'giant' }))).toBe('Rock: basalt, broken from the ground here');
  });

  it('has a line for every kind', () => {
    for (let k = 0; k < KINDS.length; k++) expect(decorHint(k, 1, 0, 0, ctx()).length).toBeGreaterThan(10);
  });
});
