import type { RoomId } from './station';

/** The worlds the station's walls show, one after the other (station walls design). */
export const WORLD_IDS = ['reef', 'forest', 'sky'] as const;
export type WallWorld = (typeof WORLD_IDS)[number];
export const WALL_WORLDS: Readonly<Record<WallWorld, { name: string; about: string; /** What the night turns the station's own colours to. */ night: number }>> = {
  reef: { name: 'The reef', about: 'Coral and shoals of fish by day; the glowing deep by night', night: 0x5aa8ff },
  forest: { name: 'The forest', about: 'Birds and butterflies by day; fireflies and glowing mushrooms by night', night: 0x62c8c0 },
  sky: { name: 'The sky islands', about: 'A sea of clouds by day; northern lights and lanterns by night', night: 0x7a86ff },
};

/** A stretch of a room's wall where nothing hangs: along v on the left and right walls (as one comes in), along u on the front one. */
export interface WallPart { on: 'left' | 'right' | 'front'; from: number; to: number; y0: number; y1: number }
const side = (d: number, h: number, on: 'left' | 'right'): WallPart => ({ on, from: 0.4, to: d - 0.4, y0: 1.12, y1: h - 0.25 });
const sides = (d: number, h: number): WallPart[] => [side(d, h, 'left'), side(d, h, 'right')];
const fronts = (w: number, h: number): WallPart[] => [-1, 1].map((q) => ({ on: 'front', from: q < 0 ? -w / 2 + 0.3 : 1.6, to: q < 0 ? -1.6 : w / 2 - 0.3, y0: 1.12, y1: h - 0.25 }));
export const ROOM_WALLS: Readonly<Partial<Record<RoomId, readonly WallPart[]>>> = {
  trade: fronts(13, 4.7), simulator: fronts(13, 4.2),
  // Under the workshop's signs; over the shelves of the library and the school.
  workshop: sides(12, 4.6).map((p) => ({ ...p, y1: 2.8 })),
  bar: [side(12, 3.8, 'left')], clinic: sides(8, 3.6), room: [{ on: 'front', from: 1.6, to: 3.5, y0: 1.12, y1: 2.95 }],
  gardens: sides(17, 5.4), store: sides(15, 5.2), school: [side(11, 4.6, 'left'), { ...side(11, 4.6, 'right'), y0: 2.4 }],
  machine: sides(16, 6), council: sides(11, 4.8), library: [{ ...side(11, 4.4, 'left'), y0: 2.4 }, side(11, 4.4, 'right')],
  theatre: sides(14, 5.4).map((p) => ({ ...p, to: 10.2 })), baths: sides(13, 4.6),
};
/** The three pictures on the pub's right wall: where the middle of each is, and their size, m. */
export const PICTURES = { room: 'bar', v: [2.7, 5, 7.3], w: 2, y0: 1.3, y1: 2.7 } as const;
