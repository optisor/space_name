import { describe, expect, it } from 'vitest';
import { shuttleLine, type ShuttleCard } from '../../src/game/mothership';

const card = (o: Partial<ShuttleCard>): ShuttleCard => ({ n: 1, name: 'Hauler', picture: '', holdKg: 40_000, seats: 1, wrecked: false, flies: false, rented: false, ...o });

describe('a shuttle’s card aboard her', () => {
  it('says its hold, or that the station mends a wreck of your own', () => {
    expect(shuttleLine(card({}))).toBe('40 t');
    expect(shuttleLine(card({ wrecked: true }))).toBe('Wrecked: the station mends it');
  });

  it('says a rented wreck goes back to the flight office at the dock', () => {
    expect(shuttleLine(card({ wrecked: true, rented: true }))).toBe('Goes back to the flight office at the dock');
    expect(shuttleLine(card({ rented: true }))).toBe('40 t');
  });
});
