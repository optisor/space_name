// @vitest-environment jsdom
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { NO_STEPS } from '../../src/data/prices';
import { HULL_IDS, HULLS, SHIPS, type HullId } from '../../src/data/ships';
import { TUNING as T } from '../../src/data/tuning';
import type { Desk } from '../../src/game/counter';
import { Fleet } from '../../src/game/fleet';
import { herPicture, Stage } from '../../src/game/itemIcons';
import { Market } from '../../src/game/market';
import { Office, packRent, TANK_KG } from '../../src/game/office';
import { OfficeScreen, type OfficeHost } from '../../src/game/officeScreen';
import { credits } from '../../src/game/trade';
import { allLicences } from './allLicences';

const open = (cr = 0) => {
  const m = new Market(0), office = Office.start(1);
  m.money = cr;
  office.backFromTrip();
  const d: Desk = { market: m, licences: allLicences(), fleet: Fleet.start(), office, her: NO_STEPS(), hull: 'standard' as HullId, shed: () => true };
  const her = { fuel: 700, tank: 700 };
  const host: OfficeHost = {
    desk: () => d, her: () => her, worth: vi.fn(() => 0), fuel: vi.fn(), buyFuel: vi.fn(() => ''), tanks: vi.fn((n: number) => void office.setTanks(n)), buyTanks: vi.fn(() => ''), changed: vi.fn(),
    pay: vi.fn(() => {
      office.pay(m, { hull: d.hull, fleet: d.fleet, her });
      return 'Paid';
    }),
    ship: (id) => `data:image/png;base64,${id}`, hull: (id) => `data:image/png;base64,${id}`,
  };
  const root = document.createElement('div');
  const s = new OfficeScreen(root, host);
  return { root, s, host, d };
};
const press = (root: HTMLElement, sel: string) => root.querySelector<HTMLButtonElement>(sel)!.click();

describe('the flight office’s screen (flight office design, "The office’s screen")', () => {
  it('shows every package, mothership and lander as a picture', () => {
    const { root } = open();
    expect(root.querySelectorAll('[data-pack] img').length).toBeGreaterThanOrEqual(4 + 5);
    expect(root.querySelectorAll('[data-hull] img').length).toBe(HULL_IDS.length);
    expect(root.querySelectorAll('[data-lander] img').length).toBe(1 + Object.keys(SHIPS).length);
    expect(root.querySelectorAll('.office-lines li svg').length).toBe(1);
  });

  it('rents a lander from its card and tells the session', () => {
    const { root, host, d } = open();
    press(root, '[data-do="rent:scout"]');
    expect(d.fleet.list.map((s) => s.id)).toEqual(['basic', 'scout']);
    expect(host.changed).toHaveBeenCalled();
    expect(root.querySelector('.office-sum')!.textContent).toContain(credits(packRent('start') + SHIPS.scout.rent));
  });

  it('says a rented lander bought outright is yours', () => {
    const { root, d } = open(1e5);
    press(root, '[data-do="own:1"]');
    expect(d.office.isRented(1)).toBe(false);
    expect(root.querySelector('[data-note]')!.textContent).toBe(`${SHIPS.basic.name} is yours`);
  });

  it('sells a tank for cash when the flight can ask for no more', () => {
    const { root, host, d } = open(T.office.tank);
    expect(d.office.tanks).toBe(d.office.mostTanks);
    press(root, '[data-do="tanks:1"]');
    expect(host.buyTanks).toHaveBeenCalledWith(1);
    expect(host.tanks).not.toHaveBeenCalled();
  });

  it('asks for no more tanks than the top-up leaves room for, after a choice that drains fuel into them', () => {
    const { root, host, d } = open();
    d.office.landerKg = 0;
    d.office.tanks = 3;
    // The session's redraw after a lander swap: the one put away drains into the tanks aboard.
    vi.mocked(host.changed).mockImplementation(() => void (d.office.landerKg += TANK_KG));
    press(root, '[data-do="rent:scout"]');
    expect(d.office.tanks).toBe(d.office.mostTanks);
    expect(root.querySelector('.office-lines')!.textContent).toContain('2 lander tanks');
    expect(root.querySelector('[data-is="tanks"]')!.textContent).toBe('1 aboard · 2 more with the flight → 3');
  });

  it('keeps the flight’s ask when a tank past the top-up is bought for cash', () => {
    const { root, host, d } = open(T.office.tank);
    d.office.landerKg = 0;
    d.office.tanks = 3;
    vi.mocked(host.buyTanks).mockImplementation((n) => {
      d.office.landerKg += n * TANK_KG;
      return 'Bought';
    });
    press(root, '[data-do="tanks:1"]');
    expect(host.buyTanks).toHaveBeenCalledTimes(1);
    expect(host.buyTanks).toHaveBeenCalledWith(1);
    expect(d.office.landerKg).toBe(TANK_KG);
    expect(d.office.tanks).toBe(3);
    expect(root.querySelector('.office-lines')!.textContent).toContain('3 lander tanks');
    expect(root.querySelector('[data-is="tanks"]')!.textContent).toBe('1 aboard · 3 more with the flight → 4');
  });

  it('lets you go only once the flight is paid', () => {
    const { root, s, host } = open(1e5);
    const go = vi.fn();
    s.onGo = go;
    const btn = root.querySelector<HTMLButtonElement>('[data-go]')!;
    expect(btn.disabled).toBe(true);
    expect(btn.textContent).toBe('Pay for the flight first');
    press(root, '[data-pay]');
    expect(host.pay).toHaveBeenCalledWith(false);
    expect(btn.disabled).toBe(false);
    btn.click();
    expect(go).toHaveBeenCalled();
  });

  it('says only the tanks aboard when the flight asks for none', () => {
    const { root, d, s } = open();
    d.office.landerKg = 3 * TANK_KG;
    d.office.setTanks(0);
    s.draw();
    expect(root.querySelector('[data-is="tanks"]')!.textContent).toBe('3 aboard');
  });

  it('says what the session did besides the choice, as with a smaller mothership’s cargo', () => {
    const { root, host } = open(1e6);
    vi.mocked(host.changed).mockImplementation(() => '200 t of her cargo went to the station’s storehouse');
    press(root, '[data-do="rent:scout"]');
    expect(root.querySelector('[data-note]')!.textContent).toMatch(/ · 200 t of her cargo went to the station’s storehouse$/);
  });

  it('selling cargo that ends the journey leaves the end screen as it is, and throws nothing', () => {
    const { root, host, d, s } = open();
    d.office.paid = false;
    vi.mocked(host.worth).mockReturnValue(5);
    vi.mocked(host.pay).mockImplementation(() => {
      // The session's end screen takes the screen's place, as `over()` does.
      root.innerHTML = '<div class="panel"><h1>This journey is over</h1><p>Out of money: no flight can be paid for.</p></div>';
      return 'Out of money: no flight can be paid for.';
    });
    s.draw();
    const sell = root.querySelector<HTMLButtonElement>('[data-sell]')!;
    expect(sell.disabled).toBe(false);
    expect(() => sell.onclick!(new MouseEvent('click') as PointerEvent)).not.toThrow();
    expect(host.pay).toHaveBeenCalledWith(true);
    expect(root.textContent).toBe('This journey is overOut of money: no flight can be paid for.');
  });

  it('has no way to go without paying', () => {
    const { root } = open();
    expect(root.textContent).not.toMatch(/without paying|debt/i);
  });
});

describe('the mothership’s picture', () => {
  // The stage's own framing, with no WebGL: how much of the picture her vertices cover, as each hull.
  const framed = (hull: HullId) => {
    const camera = new THREE.PerspectiveCamera(28, 1, 0.01, 50), seen = new THREE.Box3(), v = new THREE.Vector3();
    const stage = {
      camera, box: new THREE.Box3(), centre: new THREE.Vector3(), size: new THREE.Vector3(), shoot: Stage.prototype.shoot,
      canvas: () => ({ toDataURL: () => 'data:' }),
      render(obj: THREE.Object3D) {
        camera.updateMatrixWorld(true);
        obj.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          const at = (o.geometry as THREE.BufferGeometry).attributes.position;
          for (let i = 0; i < at.count; i++) seen.expandByPoint(v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld).project(camera));
        });
      },
    };
    herPicture(stage as unknown as Stage, hull, 100);
    expect(camera.far).toBe(50);
    return seen;
  };

  it('holds the whole of every hull, the carrier filling it and the others smaller', () => {
    const wide = HULL_IDS.map((id) => {
      const b = framed(id);
      for (const n of [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z]) expect(Math.abs(n)).toBeLessThanOrEqual(1);
      return b.max.x - b.min.x;
    });
    const big = wide[HULL_IDS.indexOf('carrier')];
    expect(big).toBeGreaterThan(1.3);
    expect(big).toBe(Math.max(...wide));
    expect(wide[0]).toBeLessThan(wide[HULL_IDS.indexOf('freighter')]);
  });
});
