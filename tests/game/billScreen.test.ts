// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TUNING as T } from '../../src/data/tuning';
import { billFirst, BillScreen, type BillHost } from '../../src/game/billScreen';
import { Lender, TANK_KG } from '../../src/game/lender';
import { Market } from '../../src/game/market';

describe('the bill screen', () => {
  let root: HTMLElement;
  beforeEach(() => {
    root = document.createElement('div');
    document.body.replaceChildren(root);
  });
  const open = (money: number, worth: number) => {
    const lender = new Lender(), market = new Market(0);
    lender.take({ kind: 'shuttle', n: 2 }, 'Hauler', 'rented', 300);
    lender.undock();
    lender.drawUp({ had: 700, room: 0, t: 0 }, 0);
    market.money = money;
    const host: BillHost = {
      lender, market, her: () => ({ fuel: 700, tank: 700 }), worth: () => worth,
      pay: vi.fn((sell: boolean) => {
        lender.pay(market);
        if (sell) lender.bill!.paid = lender.total;
        return 'paid';
      }),
      fuel: vi.fn(), buy: vi.fn(() => ''), tanks: vi.fn(), buyTanks: vi.fn(() => ''),
    };
    const s = new BillScreen(root, host), go = vi.fn(), back = vi.fn();
    s.onGo = go;
    s.onBack = back;
    const q = (sel: string) => root.querySelector<HTMLButtonElement>(sel)!;
    return { host, lender, go, back, q, s };
  };

  it('shows each line with its picture and the sum due', () => {
    const { q } = open(0, 0);
    expect(root.querySelectorAll('[data-lines] li svg')).toHaveLength(1);
    expect(root.querySelector('[data-lines]')!.textContent).toContain('Hauler, rented');
    expect(q('[data-is="due"]').textContent).toBe('Due: 300 cr');
  });

  it('pays from money, then from cargo; once paid the way out is plain undocking', () => {
    const { q, go, host } = open(100, 1000);
    expect(q('[data-go]').disabled).toBe(true);
    q('[data-pay]').click();
    expect(host.pay).toHaveBeenCalledWith(false);
    expect(q('[data-is="due"]').textContent).toBe('Due: 200 cr');
    q('[data-sell]').click();
    expect(host.pay).toHaveBeenCalledWith(true);
    expect(q('[data-is="due"]').textContent).toBe('Paid');
    expect(q('[data-go]').textContent).toBe('Undock and fly');
    expect(q('[data-go]').disabled).toBe(false);
    q('[data-go]').click();
    expect(go).toHaveBeenCalled();
  });

  it('while money and cargo cover the bill, you pay before you go: Go is shut and says why', () => {
    for (const [money, worth, why] of [[300, 0, 'Pay the bill first: you have the money'], [100, 200, 'Pay the bill first: your money and cargo cover it']] as const) {
      const { q, go } = open(money, worth);
      expect([q('[data-pay]').disabled, q('[data-go]').disabled]).toEqual([false, true]);
      expect(q('[data-go]').textContent).toBe(why);
      q('[data-go]').click();
      q('[data-go]').dispatchEvent(new MouseEvent('click'));
      expect(go).not.toHaveBeenCalled();
    }
  });

  it('when money and cargo cannot cover the bill, you may still go without paying', () => {
    const { q, go } = open(100, 199);
    expect([q('[data-pay]').disabled, q('[data-sell]').disabled, q('[data-go]').disabled]).toEqual([false, false, false]);
    expect(q('[data-go]').textContent).toContain('Go without paying: 300 cr becomes debt');
    q('[data-go]').click();
    expect(go).toHaveBeenCalled();
  });

  it('says the debt in all beside what is due', () => {
    const { q, lender, s } = open(0, 0);
    lender.debt = 1234;
    s.draw();
    expect(q('[data-is="debt"]').textContent).toBe('Debt in all: 1,234 cr');
  });

  it('with no money and no cargo you can still go: it says what becomes debt and how many misses are left', () => {
    const { q, go } = open(0, 0);
    expect([q('[data-pay]').disabled, q('[data-sell]').disabled, q('[data-go]').disabled]).toEqual([true, true, false]);
    expect(q('[data-go]').textContent).toContain('Go without paying: 300 cr becomes debt');
    expect(q('[data-go]').textContent).toContain('2 more and the lender takes her');
    q('[data-go]').click();
    expect(go).toHaveBeenCalled();
  });

  it('asks less or more of her fuel in tenths of the tank, before paying', () => {
    const lender = new Lender(), market = new Market(0), fuel = vi.fn((t: number) => lender.setFuel(t));
    lender.away = true;
    lender.drawUp({ had: 100, room: 600, t: 600 }, 0);
    const s = new BillScreen(root, { lender, market, her: () => ({ fuel: 700, tank: 700 }), worth: () => 0, pay: () => '', fuel, buy: vi.fn(() => ''), tanks: vi.fn(), buyTanks: vi.fn(() => '') });
    root.querySelector<HTMLButtonElement>('[data-fuel="-1"]')!.click();
    expect(fuel).toHaveBeenCalledWith(530);
    expect(root.querySelector('[data-is="fuel"]')!.textContent).toBe('530 t of 600');
    // A click beside the buttons asks for nothing.
    root.querySelector<HTMLElement>('[data-is="fuel"]')!.click();
    expect(fuel).toHaveBeenCalledTimes(1);
    root.querySelector<HTMLButtonElement>('[data-fuel="1"]')!.click();
    expect(fuel).toHaveBeenLastCalledWith(600);
    // Once anything is paid, the row sells for cash and takes nothing back.
    lender.bill!.paid = 1;
    s.draw();
    expect(root.querySelector<HTMLButtonElement>('[data-fuel="-1"]')!.hidden).toBe(true);
  });

  /** The row with no open bill: `room` t of her 700 t tank free, and `money` cr. */
  const cash = (room: number, money: number) => {
    const lender = new Lender(), market = new Market(0), her = { fuel: 700 - room, tank: 700 };
    market.money = money;
    const buy = vi.fn((t: number) => ((her.fuel += t), 'bought'));
    new BillScreen(root, { lender, market, her: () => her, worth: () => 0, pay: () => '', fuel: vi.fn(), buy, tanks: vi.fn(), buyTanks: vi.fn(() => '') });
    const q = (sel: string) => root.querySelector<HTMLButtonElement>(sel)!;
    return { buy, q };
  };

  it('with no bill, buys her fuel for cash at once, saying what the next buy is and costs', () => {
    const { buy, q } = cash(100, 1000);
    expect(q('[data-is="due"]').textContent).toBe('Nothing due');
    expect(q('.bill-ask').textContent).toContain('Buy her fuel, paid now');
    // Buying fuel for cash is no bill: it never stands in the way out.
    expect([q('[data-go]').disabled, q('[data-go]').textContent]).toEqual([false, 'Undock and fly']);
    expect(q('.bill-ask svg')).not.toBeNull();
    expect(q('[data-fuel="-1"]').hidden).toBe(true);
    expect([q('[data-is="fuel"]').textContent, q('[data-is="buys"]').textContent]).toEqual(['600 t of 700', `+70 t: ${Math.round(70 * T.lease.fuel)} cr`]);
    q('[data-fuel="1"]').click();
    expect(buy).toHaveBeenLastCalledWith(70);
    expect(q('[data-note]').textContent).toBe('bought');
    q('[data-fuel="1"]').click();
    expect(buy).toHaveBeenLastCalledWith(30);
    expect([q('[data-fuel="1"]').disabled, q('[data-is="buys"]').textContent]).toEqual([true, '']);
  });

  it('offers no more than your money pays for, and nothing with no money or no room', () => {
    expect(cash(700, 20 * T.lease.fuel).q('[data-is="buys"]').textContent).toBe(`+20 t: ${Math.round(20 * T.lease.fuel)} cr`);
    expect(cash(700, 0).q('[data-fuel="1"]').disabled).toBe(true);
    expect(cash(0, 1000).q('[data-fuel="1"]').disabled).toBe(true);
  });

  it('with an open bill and no room, neither button asks', () => {
    const { q } = open(0, 0);
    expect(q('.bill-ask').textContent).toContain('Her fuel, on the bill');
    expect([q('[data-fuel="-1"]').disabled, q('[data-fuel="1"]').disabled]).toEqual([true, true]);
  });

  it('asks more or fewer lander tanks, before paying', () => {
    const lender = new Lender(), market = new Market(0), tanks = vi.fn((n: number) => lender.setTanks(n));
    lender.landerKg = TANK_KG;
    lender.away = true;
    lender.drawUp({ had: 700, room: 0, t: 0 }, 1);
    new BillScreen(root, { lender, market, her: () => ({ fuel: 700, tank: 700 }), worth: () => 0, pay: () => '', fuel: vi.fn(), buy: vi.fn(() => ''), tanks, buyTanks: vi.fn(() => '') });
    expect(T.lease.keepTanks).toBe(3);
    expect(root.querySelector('[data-is="tanks"]')!.textContent).toBe('1 bought · 1 aboard before');
    root.querySelector<HTMLButtonElement>('[data-tanks="1"]')!.click();
    expect(tanks).toHaveBeenCalledWith(2);
    expect(root.querySelector('[data-is="tanks"]')!.textContent).toBe('2 bought · 1 aboard before');
    // The usual number aboard: the bill asks no more.
    expect(root.querySelector<HTMLButtonElement>('[data-tanks="1"]')!.disabled).toBe(true);
    root.querySelector<HTMLButtonElement>('[data-tanks="-1"]')!.click();
    expect(tanks).toHaveBeenLastCalledWith(1);
    expect(root.querySelector<HTMLButtonElement>('[data-tanks="1"]')!.disabled).toBe(false);
  });

  it('with money that covers the bill, asking for tanks over and over never opens the way out unpaid', () => {
    const lender = new Lender(), market = new Market(0), tanks = vi.fn((n: number) => lender.setTanks(n));
    lender.take({ kind: 'shuttle', n: 2 }, 'Hauler', 'rented', 300);
    lender.landerKg = 0;
    lender.away = true;
    lender.drawUp({ had: 700, room: 0, t: 0 }, 0);
    market.money = lender.due + T.lease.keepTanks * T.lease.tank;
    new BillScreen(root, { lender, market, her: () => ({ fuel: 700, tank: 700 }), worth: () => 0, pay: () => '', fuel: vi.fn(), buy: vi.fn(() => ''), tanks, buyTanks: vi.fn(() => '') });
    const plus = root.querySelector<HTMLButtonElement>('[data-tanks="1"]')!;
    for (let i = 0; i < 50; i++) plus.onclick!(new MouseEvent('click') as PointerEvent);
    expect(lender.bill!.tanks).toBe(T.lease.keepTanks);
    expect(lender.due).toBe(300 + T.lease.keepTanks * T.lease.tank);
    expect([plus.disabled, root.querySelector<HTMLButtonElement>('[data-go]')!.disabled]).toEqual([true, true]);
  });

  it('with no bill, buys lander tanks for cash at once, one a click', () => {
    const lender = new Lender(), market = new Market(0), tanks = vi.fn();
    lender.landerKg = 1.5 * TANK_KG;
    market.money = T.lease.tank;
    const buyTanks = vi.fn((n: number) => ((lender.landerKg += n * TANK_KG), (market.money -= n * T.lease.tank), 'bought'));
    new BillScreen(root, { lender, market, her: () => ({ fuel: 700, tank: 700 }), worth: () => 0, pay: () => '', fuel: vi.fn(), buy: vi.fn(() => ''), tanks, buyTanks });
    const q = (sel: string) => root.querySelector<HTMLButtonElement>(sel)!;
    expect(q('[data-asks]').textContent).toContain('Buy lander tanks, paid now');
    expect(root.querySelectorAll('.bill-ask svg')).toHaveLength(2);
    expect(q('[data-tanks="-1"]').hidden).toBe(true);
    expect([q('[data-is="tanks"]').textContent, q('[data-is="tank-buys"]').textContent]).toEqual(['1.5 aboard', `+1 tank: ${T.lease.tank} cr`]);
    q('[data-tanks="1"]').click();
    expect(buyTanks).toHaveBeenCalledWith(1);
    expect(tanks).not.toHaveBeenCalled();
    expect([q('[data-note]').textContent, q('[data-is="tanks"]').textContent]).toEqual(['bought', '2.5 aboard']);
    // No money for another.
    expect([q('[data-tanks="1"]').disabled, q('[data-is="tank-buys"]').textContent]).toEqual([true, '']);
  });

  it('comes before undocking when a bill is due or her tank has room', () => {
    const full = T.lease.keepTanks * TANK_KG;
    expect(billFirst(0, { fuel: 700, tank: 700 }, full)).toBe(false);
    expect(billFirst(0, { fuel: 699.8, tank: 700 }, full)).toBe(false);
    expect(billFirst(0, { fuel: 600, tank: 700 }, full)).toBe(true);
    expect(billFirst(5, { fuel: 700, tank: 700 }, full)).toBe(true);
  });

  it('comes before undocking when fewer lander tanks are aboard than usual', () => {
    const her = { fuel: 700, tank: 700 }, full = T.lease.keepTanks * TANK_KG;
    expect(billFirst(0, her, full - 1e-7)).toBe(false);
    expect(billFirst(0, her, full - TANK_KG / 2)).toBe(true);
    expect(billFirst(0, her, 0)).toBe(true);
  });

  it('Back goes back', () => {
    const { q, back } = open(0, 0);
    q('[data-back]').click();
    expect(back).toHaveBeenCalled();
  });
});
