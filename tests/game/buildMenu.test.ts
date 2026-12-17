import { describe, expect, it } from 'vitest';
import { BuildMenu } from '../../src/game/buildMenu';

const opened = (): BuildMenu => {
  const m = new BuildMenu();
  m.open();
  return m;
};

describe('BuildMenu', () => {
  it('opens in the groups phase with no kind and no ghost', () => {
    const m = opened();
    expect(m.phase).toBe('groups');
    expect(m.group).toBe(0);
    expect(m.kind).toBeNull();
    expect(m.ghost).toBe(false);
  });

  it('slides the groups row, wrapping both ways', () => {
    const m = opened();
    expect(m.slide(-1)).toBe(true);
    expect(m.group).toBe(3);
    m.slide(1);
    expect(m.group).toBe(0);
    m.slide(1);
    expect(m.group).toBe(1);
  });

  it('does nothing for a zero step', () => {
    const m = opened();
    expect(m.slide(0)).toBe(true);
    expect(m.group).toBe(0);
  });

  it('goes into a group on its first piece, then slides the pieces, wrapping', () => {
    const m = opened();
    m.slide(1);
    m.slide(1);
    expect(m.click()).toBe(true);
    expect(m.phase).toBe('pieces');
    expect(m.piece).toBe(0);
    expect(m.kind).toBe('belt');
    expect(m.ghost).toBe(true);
    m.slide(-1);
    expect(m.kind).toBe('lift');
    m.slide(1);
    expect(m.kind).toBe('belt');
  });

  it('chooses the piece under the selector and places from there', () => {
    const m = opened();
    m.slide(1);
    m.slide(1);
    m.click();
    m.slide(1);
    expect(m.click()).toBe(true);
    expect(m.phase).toBe('placing');
    expect(m.kind).toBe('upbelt');
    expect(m.ghost).toBe(true);
    expect(m.click()).toBe(false);
  });

  it('does not slide in placing', () => {
    const m = opened();
    m.enterGroup(2);
    m.pickPiece(1);
    expect(m.slide(1)).toBe(false);
    expect(m.piece).toBe(1);
    expect(m.group).toBe(2);
    expect(m.phase).toBe('placing');
  });

  it('goes back one phase at a time and closes from the groups', () => {
    const m = opened();
    m.enterGroup(2);
    m.pickPiece(2);
    expect(m.back()).toBeNull();
    expect(m.phase).toBe('pieces');
    expect(m.piece).toBe(2);
    expect(m.back()).toBeNull();
    expect(m.phase).toBe('groups');
    expect(m.kind).toBeNull();
    expect(m.back()).toBe('close');
  });

  it('remembers the last piece chosen in each group, not the one slid over', () => {
    const m = opened();
    m.enterGroup(2);
    m.pickPiece(2);
    m.back();
    m.back();
    m.slide(-1);
    m.click();
    expect(m.group).toBe(1);
    expect(m.piece).toBe(0);
    m.slide(1);
    m.back();
    m.enterGroup(2);
    expect(m.piece).toBe(2);
    m.slide(1);
    m.back();
    m.enterGroup(2);
    expect(m.piece).toBe(2);
  });

  it('opens again on the last group gone into', () => {
    const m = opened();
    m.enterGroup(3);
    m.back();
    m.slide(1);
    m.open();
    expect(m.phase).toBe('groups');
    expect(m.group).toBe(3);
  });

  it('enters a group and picks a piece by click, ignoring bad indices', () => {
    const m = opened();
    m.enterGroup(9);
    m.enterGroup(-1);
    m.enterGroup(1.5);
    expect(m.phase).toBe('groups');
    m.enterGroup(1);
    expect(m.phase).toBe('pieces');
    expect(m.group).toBe(1);
    m.pickPiece(3);
    m.pickPiece(-1);
    expect(m.phase).toBe('pieces');
    m.pickPiece(2);
    expect(m.phase).toBe('placing');
    expect(m.kind).toBe('storage');
  });
});
