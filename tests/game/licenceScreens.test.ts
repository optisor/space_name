// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LICENCE_FLIGHTS } from '../../src/data/licenceFlights';
import { HULL_IDS, SHIP_IDS } from '../../src/data/ships';
import { lessonFact, licenceFact, Licences } from '../../src/game/licences';
import { Memory } from '../../src/game/memory';
import { SeatScreen, type SeatHost } from '../../src/game/simulatorScreen';
import { arrowTurn, inRoom, wayTo } from '../../src/game/stationPlan';

const root = document.createElement('div');
const host = (m: Memory): SeatHost => ({ passed: () => false, diploma: () => false, licences: new Licences(() => m), best: () => null, earned: () => false, pictures: '', worlds: ['moon-1001'], picture: () => '', advice: true, voice: true, switched: () => {} });
beforeEach(() => root.replaceChildren());

describe('the licences at a seat of the simulator', () => {
  it('shows the ships of its kind; the exam opens with the lesson passed', () => {
    const m = new Memory();
    m.set(lessonFact('scout'), 1, 0);
    m.set(licenceFact('crew'), 1, 0);
    const s = new SeatScreen(root, 'lander', host(m)), flown = vi.fn(), exams = () => [...root.querySelectorAll<HTMLButtonElement>('[data-lic][data-exam="1"]')];
    s.onLicence = flown;
    expect(exams().map((b) => b.dataset.lic)).toEqual([...SHIP_IDS]);
    expect(exams().filter((b) => !b.disabled).map((b) => b.dataset.lic).sort()).toEqual(['crew', 'scout']);
    exams().find((b) => b.dataset.lic === 'scout')!.click();
    expect(flown).toHaveBeenCalledWith(LICENCE_FLIGHTS.scout[1]);
    root.querySelector<HTMLButtonElement>('[data-lic="needle"][data-exam="0"]')!.click();
    expect(flown).toHaveBeenLastCalledWith(LICENCE_FLIGHTS.needle[0]);
    // The first one is what a beginner goes to.
    expect(root.querySelectorAll('.sim-lic.next')).toHaveLength(1);
  });
  it('has the motherships at the other, all of them to fly freely', () => {
    const s = new SeatScreen(root, 'her', host(new Memory())), free = vi.fn();
    s.onFree = free;
    expect([...root.querySelectorAll<HTMLElement>('[data-lic][data-exam="0"]')].map((b) => b.dataset.lic)).toEqual([...HULL_IDS]);
    root.querySelector<HTMLButtonElement>('[data-s="ox"]')!.click();
    root.querySelector<HTMLButtonElement>('[data-free]')!.click();
    expect(free).toHaveBeenCalledWith(expect.objectContaining({ hull: 'ox' }));
  });
});

describe('the arrow to what comes next', () => {
  it('leads out of the bay, across the street and to the seat, and back to the door of the ship', () => {
    const at = { x: 0, z: 0 }, out = wayTo({ id: 'bay' }, 'lander');
    expect(out.z).toBeGreaterThan(at.z);
    expect(wayTo({ id: 'street' }, 'lander').z).toBeGreaterThan(out.z);
    expect(wayTo({ id: 'simulator' }, 'lander').x).not.toBe(wayTo({ id: 'simulator' }, 'her').x);
    expect(wayTo({ id: 'street' }, 'gate').z).toBeLessThan(out.z);
    expect(inRoom({ s: 0, side: 'far' }, 0, 0).z).toBeGreaterThan(out.z);
  });
  it('points up for what is ahead, right for what is right, down for what is behind', () => {
    const at = { x: 0, z: 0 }, turn = (yaw: number, x: number, z: number) => Math.round((Math.cos(arrowTurn(at, yaw, { x, z })) + Number.EPSILON) * 100) / 100, side = (yaw: number, x: number, z: number) => Math.sign(Math.round(Math.sin(arrowTurn(at, yaw, { x, z })) * 100));
    expect([turn(0, 0, -5), turn(0, 0, 5), side(0, 5, 0), side(0, -5, 0), turn(Math.PI, 0, 5)]).toEqual([1, -1, 1, -1, 1]);
  });
});
