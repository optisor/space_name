// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BillScreen, type BillHost } from '../../src/game/billScreen';
import { Lender } from '../../src/game/lender';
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
      fuel: vi.fn(), tanks: vi.fn(),
    };
    const s = new BillScreen(root, host), go = vi.fn(), back = vi.fn();
    s.onGo = go;
    s.onBack = back;
    const q = (sel: string) => root.querySelector<HTMLButtonElement>(sel)!;
    return { host, lender, go, back, q };
  };

  it('shows each line with its picture and the sum due', () => {
    const { q } = open(0, 0);
    expect(root.querySelectorAll('[data-lines] li svg')).toHaveLength(1);
    expect(root.querySelector('[data-lines]')!.textContent).toContain('Hauler, rented');
    expect(q('[data-is="due"]').textContent).toBe('Due: 300 cr');
  });

  it('pays from money, then from cargo; once paid the way out is plain undocking', () => {
    const { q, go, host } = open(100, 1000);
    q('[data-pay]').click();
    expect(host.pay).toHaveBeenCalledWith(false);
    expect(q('[data-is="due"]').textContent).toBe('Due: 200 cr');
    q('[data-sell]').click();
    expect(host.pay).toHaveBeenCalledWith(true);
    expect(q('[data-is="due"]').textContent).toBe('Paid');
    expect(q('[data-go]').textContent).toBe('Undock and fly');
    q('[data-go]').click();
    expect(go).toHaveBeenCalled();
  });

  it('with no money and no cargo you can still go: it says what becomes debt and how many misses are left', () => {
    const { q, go } = open(0, 0);
    expect([q('[data-pay]').disabled, q('[data-sell]').disabled, q('[data-go]').disabled]).toEqual([true, true, false]);
    expect(q('[data-go]').textContent).toContain('Go without paying: 300 cr becomes debt');
    expect(q('[data-go]').textContent).toContain('2 more and the lender takes her');
    q('[data-go]').click();
    expect(go).toHaveBeenCalled();
  });

  it('Back goes back', () => {
    const { q, back } = open(0, 0);
    q('[data-back]').click();
    expect(back).toHaveBeenCalled();
  });
});
