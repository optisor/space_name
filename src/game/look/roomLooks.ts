import type { RoomId } from '../../data/station';
import type { Mat } from './pieces';

/** How each room of the station looks (station graphics design): what it is made of, its ceiling, its lamps, and its neon by night. */
export interface RoomLook {
  floor: Mat; floorC: number;
  wall: Mat; wallC: number;
  /** The lower part of the walls. */
  low: 'wood' | 'panel' | 'tile' | 'paint'; lowC: number;
  ceil: Mat; ceilC: number;
  over: 'beams' | 'coffers' | 'truss' | 'slats' | 'bands' | 'glass';
  overC: number;
  lamp: 'pendant' | 'panel' | 'work' | 'globe' | 'ring' | 'lantern';
  lampC: number;
  /** Times the light a room usually has. */
  power: number;
  neon: readonly [number, number];
  wood: number; trim: number; seat: Mat; tops: number;
}
const WOOD = 0x806454, DARK = 0x4c3e36, BRASS = 0xe0ac4e, STEEL = 0xa9b2bd, SLATE = 0x35302e, WHITE = 0xe8ecef;
const PINK = 0xff2a8a, CYAN = 0x2ad0ff, VIOLET = 0x8a3aff, AMBER = 0xff9a2a, GREEN = 0x3aff9a, RED = 0xff3a3a, BLUE = 0x3a6aff;

const homes: RoomLook = { floor: 'plank', floorC: WOOD, wall: 'plaster', wallC: 0xb8a888, low: 'wood', lowC: 0x6a7a54, ceil: 'wood', ceilC: 0x86705e, over: 'beams', overC: DARK, lamp: 'lantern', lampC: 0xffddb0, power: 0.45, neon: [AMBER, VIOLET], wood: WOOD, trim: BRASS, seat: 'cloth', tops: SLATE };
export const ROOM_LOOKS: Readonly<Record<RoomId, RoomLook>> = {
  trade: { floor: 'plank', floorC: 0x7a6252, wall: 'brick', wallC: 0xa88070, low: 'wood', lowC: DARK, ceil: 'plaster', ceilC: 0x5a4a40, over: 'beams', overC: DARK, lamp: 'pendant', lampC: 0xffe2c0, power: 1.3, neon: [AMBER, CYAN], wood: WOOD, trim: BRASS, seat: 'leather', tops: SLATE },
  simulator: { floor: 'stone', floorC: 0x3a4656, wall: 'panel', wallC: 0x4a5a70, low: 'panel', lowC: 0x2a3646, ceil: 'panel', ceilC: 0x2a323e, over: 'bands', overC: 0x3a4656, lamp: 'ring', lampC: 0xd8ecff, power: 0.95, neon: [CYAN, BLUE], wood: WOOD, trim: STEEL, seat: 'leather', tops: 0x2a3646 },
  workshop: { floor: 'deck', floorC: 0x8f98a3, wall: 'brick', wallC: 0x9a8a78, low: 'panel', lowC: 0x8a7a3c, ceil: 'panel', ceilC: 0x4a4e54, over: 'truss', overC: 0x5a5444, lamp: 'work', lampC: 0xffecd0, power: 0.68, neon: [AMBER, RED], wood: 0x9a7048, trim: BRASS, seat: 'leather', tops: SLATE },
  bar: { floor: 'plank', floorC: 0x8c7262, wall: 'plaster', wallC: 0x1f5058, low: 'wood', lowC: DARK, ceil: 'plaster', ceilC: 0x4a4440, over: 'beams', overC: DARK, lamp: 'pendant', lampC: 0xffdcb8, power: 1.15, neon: [PINK, CYAN], wood: WOOD, trim: BRASS, seat: 'leather', tops: SLATE },
  clinic: { floor: 'stone', floorC: 0x9fb4b8, wall: 'plaster', wallC: 0xc2d2d0, low: 'tile', lowC: 0x4fa89e, ceil: 'panel', ceilC: 0xb4c0c4, over: 'bands', overC: 0x8a9ca0, lamp: 'panel', lampC: 0xf4fbff, power: 0.27, neon: [GREEN, CYAN], wood: 0xb89878, trim: STEEL, seat: 'leather', tops: 0xc8d2d2 },
  room: { floor: 'plank', floorC: 0x846a5a, wall: 'plaster', wallC: 0x7a6a8c, low: 'wood', lowC: WOOD, ceil: 'plaster', ceilC: 0x343048, over: 'slats', overC: WOOD, lamp: 'globe', lampC: 0xffe0bc, power: 1.5, neon: [VIOLET, AMBER], wood: WOOD, trim: BRASS, seat: 'leather', tops: SLATE },
  homes1: homes, homes2: { ...homes, lowC: 0x4a6a7a, neon: [CYAN, PINK] },
  gardens: { floor: 'stone', floorC: 0xb8b4a4, wall: 'brick', wallC: 0xc8b49c, low: 'wood', lowC: 0x6a8a54, ceil: 'panel', ceilC: 0x8a9a90, over: 'glass', overC: 0xd8dcd8, lamp: 'panel', lampC: 0xfff4dc, power: 0.42, neon: [VIOLET, GREEN], wood: 0x9a7048, trim: 0xc87038, seat: 'cloth', tops: 0x6a6a60 },
  store: { floor: 'deck', floorC: 0x9a9890, wall: 'panel', wallC: 0x8a8478, low: 'panel', lowC: 0xb8642c, ceil: 'panel', ceilC: 0x4a4844, over: 'truss', overC: 0xa85a2a, lamp: 'work', lampC: 0xffecd0, power: 0.6, neon: [AMBER, GREEN], wood: WOOD, trim: BRASS, seat: 'leather', tops: SLATE },
  school: { floor: 'plank', floorC: 0xa88e70, wall: 'plaster', wallC: 0xe6d4ac, low: 'paint', lowC: 0x3f7f8f, ceil: 'plaster', ceilC: 0x24344e, over: 'bands', overC: 0xc89a5a, lamp: 'globe', lampC: 0xfff0dc, power: 0.68, neon: [CYAN, AMBER], wood: 0xb08a5c, trim: BRASS, seat: 'paint', tops: SLATE },
  machine: { floor: 'deck', floorC: 0x8f98a3, wall: 'panel', wallC: 0x7a838f, low: 'panel', lowC: 0x5a636e, ceil: 'panel', ceilC: 0x3a4048, over: 'truss', overC: 0x5a636e, lamp: 'work', lampC: 0xffe8d0, power: 0.62, neon: [CYAN, AMBER], wood: WOOD, trim: BRASS, seat: 'leather', tops: 0x22272f },
  council: { floor: 'stone', floorC: 0x8a7a70, wall: 'plaster', wallC: 0xc8b8a0, low: 'wood', lowC: 0x5e4032, ceil: 'plaster', ceilC: 0x6a2f34, over: 'coffers', overC: 0x5e4032, lamp: 'panel', lampC: 0xffecd4, power: 0.6, neon: [RED, BLUE], wood: 0x74503c, trim: BRASS, seat: 'leather', tops: SLATE },
  library: { floor: 'plank', floorC: WOOD, wall: 'plaster', wallC: 0x3f6456, low: 'wood', lowC: WOOD, ceil: 'plaster', ceilC: 0x1c2436, over: 'coffers', overC: DARK, lamp: 'pendant', lampC: 0xffe0c0, power: 1.1, neon: [BLUE, VIOLET], wood: WOOD, trim: BRASS, seat: 'leather', tops: SLATE },
  theatre: { floor: 'plank', floorC: 0x5e4032, wall: 'plaster', wallC: 0x8a2f38, low: 'wood', lowC: DARK, ceil: 'plaster', ceilC: 0x3a1c22, over: 'coffers', overC: 0xa88848, lamp: 'globe', lampC: 0xffd8a8, power: 1.25, neon: [PINK, VIOLET], wood: 0x7a5038, trim: BRASS, seat: 'cloth', tops: SLATE },
  baths: { floor: 'tile', floorC: 0xb8d4d0, wall: 'tile', wallC: 0xd4e8e4, low: 'tile', lowC: 0x2f8a94, ceil: 'plaster', ceilC: 0x9ab8bc, over: 'slats', overC: 0xa8825c, lamp: 'globe', lampC: 0xf8f4ea, power: 0.42, neon: [CYAN, VIOLET], wood: 0xa8825c, trim: BRASS, seat: 'cloth', tops: WHITE },
};
