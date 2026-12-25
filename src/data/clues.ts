import {
  BASALT, BIF, BRECCIA, CRYO_ICE, GABBRO, GOSSAN, GRAVEL, ICE_CRUST, ICY_ROCK, IMPACT_MELT, IRON_NICKEL, KIMBERLITE, LATERITE,
  LEUCOGRANITE, METHANE_ICE, PALLASITE, PERIDOTITE, PHYLLIC, POTASH, POTASSIC, PROPYLITIC, REGOLITH, SALT, SANDSTONE, SKARN, STAINED_ICE,
  VEIN_QUARTZ, GRANITE, SHALE,
} from '../geology/materials';
import type { PlanetTypeId } from './planetTypes';
import type { CommodityId } from './resources';

/** What makes a geologist suspect an ore (survey design): rocks that go with it, best first, and what instruments read. */
export interface OreSigns {
  rocks: readonly (readonly [material: number, words: string])[];
  /** Said after "faint", "clear" or "strong". */
  reading: string;
  /** m down it is usually looked for in, where it is suspected but not there. */
  depth: readonly [number, number];
  /** Worlds on which one could expect it. */
  worlds: readonly PlanetTypeId[];
  /** Where it occurs it is in all of the ground, so it is no use to mark places. */
  wide?: true;
}

export const SIGNS: Readonly<Record<CommodityId, OreSigns>> = {
  iron: { rocks: [[BIF, 'Banded red and grey rock'], [LATERITE, 'Red crust'], [SKARN, 'Skarn, baked limestone'], [GABBRO, 'Dark gabbro'], [REGOLITH, 'Dark grains in the dust']], reading: 'pull on the magnet', depth: [5, 40], worlds: ['moon', 'storm', 'giant'] },
  aluminium: { rocks: [[LATERITE, 'Red crust of rotted rock']], reading: 'reddish colour from orbit', depth: [0, 20], worlds: ['storm', 'giant'] },
  potash: { rocks: [[POTASH, 'Pink bitter salt'], [SALT, 'Salt of an old sea']], reading: 'potassium rays', depth: [10, 120], worlds: ['storm', 'ice'] },
  sulfur: { rocks: [[PHYLLIC, 'Bleached rock'], [GOSSAN, 'Rusty cap'], [BASALT, 'Young lava'], [STAINED_ICE, 'Stained ice']], reading: 'yellow tint from orbit', depth: [5, 60], worlds: ['storm', 'giant', 'ice', 'moon'] },
  water: { rocks: [[ICE_CRUST, 'Crust of ice'], [BRECCIA, 'Broken rock that can hold ice'], [REGOLITH, 'Cold dust in the shade'], [SANDSTONE, 'Porous sandstone']], reading: 'echo of hydrogen', depth: [0, 45], worlds: ['moon', 'storm', 'asteroid', 'ice'] },
  salts: { rocks: [[STAINED_ICE, 'Rust-brown ice'], [SALT, 'Salt of an old sea']], reading: 'trace of sodium', depth: [5, 180], worlds: ['ice', 'storm'] },
  copper: { rocks: [[PROPYLITIC, 'Green altered rock'], [PHYLLIC, 'Bleached rock'], [POTASSIC, 'Pink baked rock'], [GOSSAN, 'Rusty cap'], [SKARN, 'Skarn, baked limestone']], reading: 'pull of something heavy', depth: [120, 420], worlds: ['storm', 'giant'] },
  molybdenum: { rocks: [[POTASSIC, 'Pink baked rock'], [PHYLLIC, 'Bleached rock'], [PROPYLITIC, 'Green altered rock']], reading: 'sign of a buried stock', depth: [200, 480], worlds: ['storm', 'giant'] },
  nickel: { rocks: [[IRON_NICKEL, 'Bare metal'], [PERIDOTITE, 'Olive-green peridotite'], [GABBRO, 'Dark gabbro'], [IMPACT_MELT, 'Rock melted by an impact'], [LATERITE, 'Red crust']], reading: 'pull of something heavy', depth: [130, 320], worlds: ['moon', 'storm', 'giant', 'asteroid'] },
  chromium: { rocks: [[PERIDOTITE, 'Olive-green peridotite'], [GABBRO, 'Dark gabbro'], [PALLASITE, 'Metal with olive crystals'], [IMPACT_MELT, 'Rock melted by an impact']], reading: 'dark seam in the echoes', depth: [180, 380], worlds: ['storm', 'moon', 'asteroid', 'giant'] },
  tin: { rocks: [[LEUCOGRANITE, 'Pale granite'], [PHYLLIC, 'Bleached rock'], [GRAVEL, 'Heavy grains in river gravel']], reading: 'sign of a buried granite', depth: [60, 260], worlds: ['storm', 'giant'] },
  tungsten: { rocks: [[LEUCOGRANITE, 'Pale granite'], [SKARN, 'Skarn, baked limestone'], [VEIN_QUARTZ, 'White quartz']], reading: 'sign of a buried granite', depth: [80, 300], worlds: ['storm', 'giant'] },
  lithium: { rocks: [[LEUCOGRANITE, 'Pale granite'], [GRANITE, 'Coarse granite'], [SALT, 'Salt of an old sea']], reading: 'trace of light metals', depth: [30, 220], worlds: ['storm', 'giant'] },
  uranium: { rocks: [[SANDSTONE, 'Sandstone, red to grey'], [LEUCOGRANITE, 'Pale granite'], [GRANITE, 'Warm granite']], reading: 'count of rays', depth: [20, 160], worlds: ['storm', 'giant'] },
  ree: { rocks: [[BRECCIA, 'Rock broken by impacts'], [GRAVEL, 'Heavy grains in river gravel'], [BASALT, 'Old lava']], reading: 'thorium rays', depth: [0, 60], worlds: ['moon', 'storm'] },
  titanium: { rocks: [[REGOLITH, 'Dark grains in the dust'], [GRAVEL, 'Heavy grains in river gravel'], [GABBRO, 'Dark gabbro'], [BASALT, 'Dark lava']], reading: 'blue tint from orbit', depth: [0, 30], worlds: ['moon', 'storm', 'giant'], wide: true },
  silver: { rocks: [[VEIN_QUARTZ, 'White quartz on a fault'], [PHYLLIC, 'Bleached rock']], reading: 'line of old hot springs', depth: [180, 460], worlds: ['storm', 'giant'] },
  methane: { rocks: [[METHANE_ICE, 'Grey porous ice'], [SHALE, 'Black shale']], reading: 'whiff of gas over the ground', depth: [20, 260], worlds: ['ice', 'storm'], wide: true },
  ammonia: { rocks: [[CRYO_ICE, 'Greenish ice in cracks'], [STAINED_ICE, 'Rust-brown ice'], [ICY_ROCK, 'Icy rock']], reading: 'trace of nitrogen', depth: [100, 460], worlds: ['ice'] },
  gold: { rocks: [[VEIN_QUARTZ, 'White quartz on a fault'], [GOSSAN, 'Rusty cap'], [GRAVEL, 'Heavy grains in river gravel'], [PHYLLIC, 'Bleached rock'], [PROPYLITIC, 'Green altered rock'], [PALLASITE, 'Metal with olive crystals']], reading: 'line of a big fault', depth: [30, 320], worlds: ['storm', 'giant', 'asteroid'] },
  pgm: { rocks: [[PERIDOTITE, 'Olive-green peridotite'], [IRON_NICKEL, 'Bare metal'], [IMPACT_MELT, 'Rock melted by an impact'], [GABBRO, 'Dark gabbro']], reading: 'trace of iridium', depth: [180, 420], worlds: ['moon', 'storm', 'asteroid'] },
  helium3: { rocks: [[REGOLITH, 'Old dust, long in the sun']], reading: 'glow of soaked-in gas', depth: [0, 5], worlds: ['moon', 'asteroid', 'ice'], wide: true },
  moonglass: { rocks: [[IMPACT_MELT, 'Rock melted by an impact']], reading: 'glint from orbit', depth: [30, 160], worlds: ['moon'] },
  stormpearl: { rocks: [[SANDSTONE, 'Sandstone, red to grey']], reading: 'patter of small round echoes', depth: [5, 110], worlds: ['storm'] },
  ionsalt: { rocks: [[SALT, 'Dry salt crust']], reading: 'trace of chlorine', depth: [0, 20], worlds: ['storm'] },
  voidcrystal: { rocks: [[PALLASITE, 'Metal with olive crystals'], [BRECCIA, 'Hollows in broken rock']], reading: 'ringing echo of hollows', depth: [0, 50], worlds: ['asteroid', 'moon'] },
  corediamond: { rocks: [[KIMBERLITE, 'Blue ground of a pipe'], [PALLASITE, 'Metal with olive crystals'], [GRAVEL, 'Garnets in river gravel']], reading: 'round spot on the magnet', depth: [5, 420], worlds: ['giant', 'storm', 'asteroid'] },
  frostopal: { rocks: [[CRYO_ICE, 'Greenish ice in cracks'], [ICY_ROCK, 'Icy rock'], [STAINED_ICE, 'Rust-brown ice']], reading: 'trace of silica', depth: [180, 480], worlds: ['ice'] },
};
