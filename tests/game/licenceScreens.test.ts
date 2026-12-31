// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DRILLS } from '../../src/data/drills';
import { EXAMS } from '../../src/data/exams';
import { HULL_IDS, SHIP_IDS } from '../../src/data/ships';
import { examCard, type Flown } from '../../src/game/examCard';
import { licenceFact, Licences } from '../../src/game/licences';
import { Memory } from '../../src/game/memory';
import { SeatScreen, type SeatHost } from '../../src/game/simulatorScreen';
import { arrowTurn, inRoom, wayTo } from '../../src/game/stationPlan';

const root = document.createElement('div');
const host = (m: Memory): SeatHost => ({ passed: () => false, diploma: () => false, licences: new Licences(() => m), best: () => null, earned: () => false, pictures: '', worlds: ['moon-1001'], picture: () => '', advice: true, voice: true, switched: () => {} });
beforeEach(() => root.replaceChildren());

describe('the licences at a seat of the simulator', () => {
  it('shows the ships of its kind; the chosen one has its drills and its exam, open from the start', () => {
    const s = new SeatScreen(root, 'lander', host(new Memory())), exam = vi.fn(), drill = vi.fn(), ships = () => [...root.querySelectorAll<HTMLElement>('[data-c]')];
    s.onExam = exam;
    s.onLesson = drill;
    expect(ships().map((b) => b.dataset.c)).toEqual([...SHIP_IDS]);
    // A beginner is at the first ship, and at its first drill.
    expect(root.querySelector<HTMLElement>('.sim-ship.on')!.dataset.c).toBe('basic');
    expect(root.querySelectorAll('.sim-school .next')).toHaveLength(1);
    root.querySelector<HTMLButtonElement>('[data-c="needle"]')!.click();
    const e = root.querySelector<HTMLButtonElement>('[data-exam]')!;
    expect(e.disabled).toBe(false);
    e.click();
    expect(exam).toHaveBeenCalledWith(EXAMS.needle);
    expect([...root.querySelectorAll<HTMLElement>('[data-l]')].map((b) => b.dataset.l)).toEqual(DRILLS.needle.map((l) => l.id));
    root.querySelector<HTMLButtonElement>('[data-l="fly.needle.d3"]')!.click();
    expect(drill).toHaveBeenCalledWith(DRILLS.needle[2]);
  });
  it('marks the licences you have, and begins at one you have not', () => {
    const m = new Memory();
    for (const id of ['standard', 'ox'] as const) m.set(licenceFact(id), 1, 0);
    new SeatScreen(root, 'her', host(m));
    expect(root.querySelectorAll('.sim-ship em')).toHaveLength(2);
    expect(root.querySelector<HTMLElement>('.sim-ship.on')!.dataset.c).toBe('clipper');
  });
  it('has the motherships at the other, all of them to fly freely', () => {
    const s = new SeatScreen(root, 'her', host(new Memory())), free = vi.fn();
    s.onFree = free;
    expect([...root.querySelectorAll<HTMLElement>('[data-c]')].map((b) => b.dataset.c)).toEqual([...HULL_IDS]);
    root.querySelector<HTMLButtonElement>('[data-s="ox"]')!.click();
    root.querySelector<HTMLButtonElement>('[data-free]')!.click();
    expect(free).toHaveBeenCalledWith(expect.objectContaining({ hull: 'ox' }));
  });
});

describe('the report after an exam', () => {
  const way = Array.from({ length: 40 }, (_, i) => ({ x: i * 4, y: 60 - i, z: 0, ground: 10 })), f: Flown = {
    ship: 'lander', passed: false, why: 'Four mistakes are one too many', way, marks: [{ kind: 'circle', name: '', x: 160, y: 10, z: 0, r: 8 }],
    mistakes: [{ text: 'Braked too late', drill: 0, t: 5, at: 10 }, { text: 'Drifted near the ground', drill: 2, t: 9, at: 30 }, { text: 'Landed outside the circle', drill: 2, t: 9, at: 30 }],
  };
  it('has every mistake on the drawn flight, and a button to its drill', () => {
    const fly = vi.fn(), again = vi.fn();
    examCard(root, EXAMS.crew, f, DRILLS.crew, fly, [{ name: 'Take it again', go: again }]);
    expect(root.querySelectorAll('.exam-dot')).toHaveLength(3);
    // No two lie on each other.
    expect(new Set([...root.querySelectorAll('.exam-dot circle')].map((c) => `${c.getAttribute('cx')} ${c.getAttribute('cy')}`)).size).toBe(3);
    expect(root.innerHTML).not.toContain('NaN');
    root.querySelectorAll<HTMLButtonElement>('li button')[1].click();
    expect(fly).toHaveBeenCalledWith(DRILLS.crew[2]);
    root.querySelector<HTMLButtonElement>('[data-i="0"]')!.click();
    expect(again).toHaveBeenCalled();
  });
  it('of a mothership is drawn from above, with the worlds named', () => {
    examCard(root, EXAMS.ox, { ...f, ship: 'her', passed: true, mistakes: [], marks: [{ kind: 'world', name: 'Calm moon', x: 100, y: 0, z: 40, r: 20 }] }, DRILLS.ox, () => {}, []);
    expect(root.querySelector('svg')!.textContent).toContain('Calm moon');
    expect(root.querySelector('h2')!.textContent).toContain('your licence');
    expect(root.innerHTML).not.toContain('NaN');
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
