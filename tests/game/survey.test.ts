import { describe, expect, it } from 'vitest';
import { UNKNOWN, surveyColumn, surveyText } from '../../src/game/survey';

describe('survey visor', () => {
  it('reads the aimed block and what lies behind it, deeper along the aim', () => {
    // Looking along −x at a face whose normal is +x: behind is x − 1, x − 2, x − 3.
    const world = (b: { x: number }) => (b.x === 7 ? null : { exists: b.x !== 8, material: b.x === 10 ? 25 : 27 });
    expect(surveyColumn({ x: 10, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, 3, world)).toEqual([25, 27, 0, UNKNOWN]);
    expect(surveyColumn({ x: 10, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, 0, world)).toEqual([25]);
  });

  it('words it for the visor', () => {
    const name = (id: number) => (id === 25 ? 'Granite' : 'Iron-nickel');
    expect(surveyText([25, 27, 0, UNKNOWN], name)).toBe('Granite · behind: Iron-nickel, open, ?');
    expect(surveyText([25], name)).toBe('Granite');
  });
});
