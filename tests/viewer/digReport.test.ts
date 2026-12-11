import { describe, expect, it } from 'vitest';
import { GRANITE, REGOLITH, SANDSTONE } from '../../src/geology/materials';
import { editPoints, reportLines } from '../../src/viewer/digReport';
import { DigGrids } from '../../src/voxel/digGrid';
import type { DigReport } from '../../src/voxel/tools';

const report = (over: Partial<DigReport> = {}): DigReport => ({
  tool: 'laser', tier: 2, removed: { [REGOLITH]: 3.24, [SANDSTONE]: 1.1 }, ore: [0.4213, 0], gas: false, water: false, brine: false,
  fractured: false, blocked: 0, hardest: 0, changed: ['1,1,1'], remesh: ['1,1,1'], incomplete: false, ...over,
});

describe('dig report', () => {
  it('names the tool, the materials and the ore removed', () => {
    const lines = reportLines(report(), ['iron', 'copper']).map((l) => l.text);
    expect(lines[0]).toBe('Hand laser · tier 2');
    expect(lines[1]).toBe('Removed 4.3 m³: Regolith 3.2 m³, Sandstone 1.1 m³');
    expect(lines).toContain('Ore: Iron 0.42 t');
    expect(lines.some((l) => l.startsWith('Ore: Copper'))).toBe(false);
  });

  it('warns about gas, water, brine, fractured rock and rock too hard to cut', () => {
    const lines = reportLines(report({ gas: true, water: true, brine: true, fractured: true, blocked: 12, hardest: GRANITE, removed: {} }), ['iron', 'copper']);
    const warn = lines.filter((l) => l.warn).map((l) => l.text);
    expect(lines[1].text).toBe('Removed nothing');
    expect(warn).toContain('Broke into a gas pocket');
    expect(warn).toContain('Broke into water');
    expect(warn).toContain('Broke into brine');
    expect(warn).toContain('Dug in fractured rock');
    expect(warn).toContain('Granite needs tier 4: left standing');
  });

  it('says when part of a cut waited for the underground to load', () => {
    expect(reportLines(report({ incomplete: true }), []).some((l) => /still loading/.test(l.text))).toBe(true);
  });

  it('ends with the note on why the borer stopped', () => {
    const lines = reportLines(report({ tool: 'borer' }), [], { text: "Reached the bottom of the shaft's range" });
    expect(lines[0].text).toBe('Shaft borer · tier 2');
    expect(lines[lines.length - 1]).toEqual({ text: "Reached the bottom of the shaft's range" });
  });

  it('marks each dug column on the map at its centre', () => {
    const digs = new DigGrids();
    digs.raise(40, 50, 70, 255, 1);
    digs.raise(40, 10, 70, 255, 1);
    digs.raise(-3, 50, 5, 255, 1);
    expect(editPoints(digs).sort((a, b) => a.x - b.x)).toEqual([{ x: -16, z: 16 }, { x: 48, z: 80 }]);
  });
});
