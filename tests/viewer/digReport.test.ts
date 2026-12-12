import { describe, expect, it } from 'vitest';
import { GOSSAN, GRANITE, REGOLITH, SANDSTONE } from '../../src/geology/materials';
import { editPoints, reportLines } from '../../src/viewer/digReport';
import { BROKEN, BlockGrids } from '../../src/voxel/blocks';
import { newReport, type DigReport } from '../../src/voxel/tools';

const report = (over: Partial<DigReport> = {}): DigReport => ({
  ...newReport('laser', 2, 2), removed: { [REGOLITH]: 3, [SANDSTONE]: 1 }, ore: [0.4213, 0], changed: ['1,1,1'], remesh: ['1,1,1'], ...over,
});

describe('dig report', () => {
  it('names the tool, the blocks broken per material and the ore removed', () => {
    const lines = reportLines(report(), ['iron', 'copper']).map((l) => l.text);
    expect(lines[0]).toBe('Hand laser · tier 2');
    expect(lines[1]).toBe('Broke 4 blocks (4 m³): Regolith 3, Sandstone 1');
    expect(lines).toContain('Ore: Iron 0.42 t');
    expect(lines.some((l) => l.startsWith('Ore: Copper'))).toBe(false);
    expect(reportLines(report({ removed: { [GRANITE]: 1 } }), [])[1].text).toBe('Broke 1 block (1 m³): Granite 1');
  });

  it('warns about gas, water, brine and fractured rock', () => {
    const lines = reportLines(report({ gas: true, water: true, brine: true, fractured: true, removed: {} }), ['iron', 'copper']);
    const warn = lines.filter((l) => l.warn).map((l) => l.text);
    expect(lines[1].text).toBe('Broke nothing');
    expect(warn).toContain('Broke into a gas pocket');
    expect(warn).toContain('Broke into water');
    expect(warn).toContain('Broke into brine');
    expect(warn).toContain('Dug in fractured rock');
    expect(lines.some((l) => /needs tier|left standing/.test(l.text))).toBe(false);
  });

  it('says what a blast that broke nothing damaged, and how far the most damaged block has gone', () => {
    const lines = reportLines(report({ tool: 'charge', tier: 1, removed: {}, damaged: { [GOSSAN]: 7 }, worst: 0.2625 }), []).map((l) => l.text);
    expect(lines[1]).toBe('Damaged 7 blocks: Gossan 7, up to 26%');
    expect(lines).not.toContain('Broke nothing');
    const both = reportLines(report({ damaged: { [GRANITE]: 1, [GOSSAN]: 2 }, worst: 0.999 }), []).map((l) => l.text);
    expect(both[1]).toBe('Broke 4 blocks (4 m³): Regolith 3, Sandstone 1');
    expect(both[2]).toBe('Damaged 3 blocks: Gossan 2, Granite 1, up to 99%');
    expect(reportLines(report({ damaged: { [GRANITE]: 1 }, worst: 0.004, removed: {} }), [])[1].text).toBe('Damaged 1 block: Granite 1, up to 0%');
  });

  it('says when blocks waited for the underground to load', () => {
    expect(reportLines(report({ incomplete: true }), []).some((l) => /still loading/.test(l.text))).toBe(true);
  });

  it('ends with the note on why the borer stopped', () => {
    const lines = reportLines(report({ tool: 'borer' }), [], { text: "Reached the bottom of the shaft's range" });
    expect(lines[0].text).toBe('Shaft borer · tier 2');
    expect(lines[lines.length - 1]).toEqual({ text: "Reached the bottom of the shaft's range" });
  });

  it('marks each changed column on the map at its centre', () => {
    const b = new BlockGrids();
    b.set(40, 50, 70, BROKEN);
    b.set(40, 10, 70, BROKEN);
    b.set(-3, 50, 5, BROKEN);
    expect(editPoints(b).sort((p, q) => p.x - q.x)).toEqual([{ x: -16, z: 16 }, { x: 48, z: 80 }]);
  });
});
