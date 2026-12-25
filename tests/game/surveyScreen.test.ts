// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GROUND } from '../../src/data/ground';
import { decodeJourney, encodeJourney } from '../../src/game/journey';
import { newJourney } from '../../src/game/joinGames';
import { surveyed, Surveys } from '../../src/game/groundSurvey';
import { DESK_AT, HALL, lookedAt, planBay, stepIn, SURVEY_AT } from '../../src/game/bayPlan';
import { cutPicture, placeSpots, SurveyScreen, type SurveyHost } from '../../src/game/surveyScreen';

const pictures = { blocks: {}, ores: {}, items: {} } as unknown as SurveyHost['pictures'];

describe('the survey screen', () => {
  let root: HTMLElement;
  beforeEach(() => {
    root = document.createElement('div');
    document.body.replaceChildren(root);
  });
  const shop = (money: number) => {
    const surveys = new Surveys(77), till = { money };
    const buy = vi.fn((w: string, d: 0 | 1 | 2) => {
      const cr = surveys.price(w, d)!;
      if (cr > till.money) return 'too dear';
      till.money -= cr;
      surveys.take(w, d);
      return null;
    });
    const s = new SurveyScreen(root, { surveys, worlds: GROUND.map((g) => g.id), buy, money: () => till.money, open: () => new Promise(() => {}), pictures });
    return { s, surveys, till, buy };
  };
  const kinds = () => [...root.querySelectorAll<HTMLButtonElement>('[data-buy]')];

  it('sells three kinds of each world, then the difference, and shows the report at once', () => {
    const { till, buy } = shop(1000);
    expect(root.querySelectorAll('[data-world]')).toHaveLength(GROUND.length);
    expect(kinds().map((b) => b.querySelector('em')!.textContent)).toEqual(['Buy for 250 cr', 'Buy for 1,200 cr', 'Buy for 5,000 cr']);
    expect(root.querySelectorAll('.survey-list [data-ore]')).toHaveLength(0);
    kinds()[1].click();
    expect(root.querySelector('[data-note]')!.textContent).toBe('too dear');
    kinds()[0].click();
    expect(buy).toHaveBeenCalledTimes(2);
    expect(till.money).toBe(750);
    expect(root.querySelectorAll('.survey-list [data-ore]').length).toBeGreaterThan(0);
    expect(kinds()[0].disabled).toBe(true);
    expect(kinds()[1].textContent).toContain('Buy for 950 cr, the difference');
    expect(root.querySelector('[data-tab]')).toBeNull();
  });

  it('chooses an ore in the list or in the picture, and only the deep one has a map', () => {
    shop(9000);
    kinds()[2].click();
    const rows = () => [...root.querySelectorAll<HTMLButtonElement>('.survey-list [data-ore]')], ore = rows()[1].dataset.ore!;
    rows()[1].click();
    expect(rows()[1].classList.contains('on')).toBe(true);
    root.querySelector(`.spot[data-ore="${ore}"]`)!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(rows()[1].classList.contains('on')).toBe(false);
    root.querySelector<HTMLButtonElement>('[data-tab="map"]')!.click();
    expect(root.querySelector('.survey-view canvas')).not.toBeNull();
  });

  it('only reads away from the station', () => {
    const surveys = new Surveys(5), back = vi.fn();
    surveys.take('moon-1001', 0);
    new SurveyScreen(root, { surveys, worlds: ['moon-1001'], money: () => 0, open: () => new Promise(() => {}), pictures }, 'moon-1001').onBack = back;
    expect(kinds()).toHaveLength(0);
    root.querySelector<HTMLButtonElement>('[data-back]')!.click();
    expect(back).toHaveBeenCalledOnce();
  });

  it('draws every report with its spots apart', () => {
    for (const g of GROUND) for (const d of [0, 1, 2] as const) for (let seed = 0; seed < 30; seed++) {
      const r = { ...surveyed(g.id, d, seed)!, missed: [] }, at = placeSpots(r.list), pic = cutPicture(g.id, r, null);
      expect(pic).not.toContain('NaN');
      expect(pic.match(/class="spot"/g)).toHaveLength(r.list.length);
      // No two names on top of each other.
      for (let i = 0; i < at.length; i++) for (let k = 0; k < i; k++) expect(Math.abs(at[i].x - at[k].x) > 85 || Math.abs(at[i].name - at[k].name) > 40, `${g.id} ${d} ${seed}`).toBe(true);
    }
  });
});

describe('the survey desk', () => {
  it('stands apart from the other desk, is walked up to and found by looking at it', () => {
    const plan = planBay([]);
    expect(SURVEY_AT.x - DESK_AT.x).toBeGreaterThan(4.5);
    const at = { x: SURVEY_AT.x, z: 8 };
    stepIn(plan, at, 0, 10);
    expect(at.x).toBeCloseTo(SURVEY_AT.x, 1);
    expect(at.z).toBeLessThan(SURVEY_AT.z - 0.6);
    expect(at.z).toBeGreaterThan(SURVEY_AT.z - 2.5);
    expect(lookedAt(plan.targets, [at.x, 1.65, at.z], [0, 0, 1])?.thing.kind).toBe('survey');
    expect(SURVEY_AT.z + 0.6).toBeLessThan(HALL.z1);
  });
});

describe('a new journey', () => {
  it('begins with 1,000 cr and no surveys, and keeps those it buys', () => {
    const j = newJourney(0.3);
    expect(j.market.money).toBe(1000);
    j.surveys.take('ice-1005', 1);
    const back = decodeJourney(encodeJourney(j));
    expect(back.market.money).toBe(1000);
    expect(back.surveys.report('ice-1005')).toEqual(j.surveys.report('ice-1005'));
  });

  it('one from before there were surveys has none, and keeps its money', () => {
    const j = newJourney(0.3), o = JSON.parse(new TextDecoder().decode(encodeJourney(j)));
    o.market.money = 42;
    delete o.surveys;
    const bytes = new TextEncoder().encode(JSON.stringify(o)), old = decodeJourney(bytes);
    expect(old.market.money).toBe(42);
    expect(old.surveys.grade('ice-1005')).toBeNull();
    expect(decodeJourney(bytes).surveys.seed).toBe(old.surveys.seed);
  });
});
