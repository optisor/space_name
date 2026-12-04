/** Index of the first differing byte, -1 when identical, -2 when the lengths differ. Much faster than toEqual on big arrays. */
export const firstDiff = (x: ArrayLike<number>, y: ArrayLike<number>): number =>
  x.length !== y.length ? -2 : Array.prototype.findIndex.call(x, (v: number, i: number) => v !== y[i]);
