import {
  BASALT, BIF, BRECCIA, CARBONACEOUS, CRYO_ICE, DOLERITE, GABBRO, GOSSAN, GRANITE, GRAVEL, ICE_CRUST, ICY_ROCK, IMPACT_MELT, INTRUSION, IRON_NICKEL, KIMBERLITE, LATERITE, LEUCOGRANITE, LIMESTONE,
  METHANE_ICE, PALLASITE, PERIDOTITE, PHYLLIC, POTASH, POTASSIC, PROPYLITIC, REGOLITH, SALT, SAND, SANDSTONE, SHALE, SILTSTONE, SKARN, STAINED_ICE, TALUS, VEIN_QUARTZ,
} from '../geology/materials';

/** Where the key ends: a rock, what else to look at, and the chapter to read on. */
export interface Named { rock: number; sure: string; chapter: string }
export interface Question { ask: string; how: string; ways: readonly { say: string; to: string | readonly Named[] }[] }
const n = (rock: number, sure: string, chapter: string): Named => ({ rock, sure, chapter });

/** The key at the front of the geology book: a few tests, one after the other, lead to a name (geology books design). */
export const KEY: Readonly<Record<string, Question>> = {
  start: {
    ask: 'What is it, roughly?', how: 'Break off a fresh piece first. Weathered skin lies.',
    ways: [{ say: 'Stone, all in one piece', to: 'nail' }, { say: 'Loose: grains, dust, pebbles', to: 'loose' }, { say: 'Ice', to: 'ice' }, { say: 'Metal, far too heavy', to: 'metal' }],
  },
  loose: {
    ask: 'What are the pieces like?', how: 'Rub some between your fingers, and look at the edges.',
    ways: [
      { say: 'Round pebbles', to: [n(GRAVEL, 'Water rounded them. A river was here, even if there is none now.', 'river')] }, { say: 'Even grains of sand', to: [n(SAND, 'Wind or water sorted them by size.', 'sands')] },
      { say: 'Sharp blocks below a cliff', to: [n(TALUS, 'They fell from above. Look at them: they show you what the cliff is made of.', 'signs')] }, { say: 'Fine grey dust with splinters of glass', to: [n(REGOLITH, 'Made by impacts, on a world without much air.', 'moon')] },
    ],
  },
  ice: {
    ask: 'What colour is the ice?', how: 'Look through a thin piece against the light.',
    ways: [
      { say: 'Clear, white or bluish', to: [n(ICE_CRUST, 'Clean water, frozen slowly.', 'ice')] }, { say: 'Grey and porous, it hisses as it thaws', to: [n(METHANE_ICE, 'Gas in cages of ice. Keep flames away.', 'ice')] },
      { say: 'Greenish, with a sharp smell', to: [n(CRYO_ICE, 'Ammonia. Do not breathe it in.', 'ice')] }, { say: 'Rust-brown', to: [n(STAINED_ICE, 'Sea water froze in a crack here and left its salt.', 'ice')] }, { say: 'Dirty, with stones in it', to: [n(ICY_ROCK, 'Rock and ice mixed. You are close to the rocky base.', 'ice')] },
    ],
  },
  metal: {
    ask: 'Is there anything in the metal?', how: 'File a corner until it shines. Hold a magnet to it.',
    ways: [{ say: 'Only metal', to: [n(IRON_NICKEL, 'Iron with nickel, from the heart of a broken world.', 'metal')] }, { say: 'Green crystals like glass', to: [n(PALLASITE, 'Olivine in metal.', 'metal')] }],
  },
  nail: {
    ask: 'What scratches it?', how: 'Try the softest first: your fingernail, then a knife. Wipe off the powder and look for a groove.',
    ways: [{ say: 'My fingernail does, or nearly', to: 'soft' }, { say: 'Only the knife does', to: 'knife' }, { say: 'Not even the knife', to: 'hard' }],
  },
  soft: {
    ask: 'What happens to a crumb in water?', how: 'Put a crumb into a cup of water and stir.',
    ways: [
      { say: 'It dissolves; white or clear', to: [n(SALT, 'Rock salt. Its pieces break into little cubes.', 'salt')] }, { say: 'It dissolves; pink or orange', to: [n(POTASH, 'Potash. It is bitter where salt is salty.', 'salt')] },
      { say: 'It turns to mud', to: [n(SHALE, 'Shale, when it splits into thin sheets.', 'layers'), n(SILTSTONE, 'Siltstone, when it does not split and feels a little gritty.', 'layers')] },
    ],
  },
  knife: {
    ask: 'What do you see?', how: 'Put a drop of weak acid on it as well. Limestone fizzes.',
    ways: [
      { say: 'Grey or cream, and it fizzes', to: [n(LIMESTONE, 'Limestone. If it sparkles like sugar, heat has made marble of it: a melt is near.', 'skarn')] }, { say: 'Dark, thin sheets', to: [n(SHALE, 'Shale: old mud. Water and gas cannot get through.', 'layers')] },
      { say: 'Rust-brown, light, full of holes', to: [n(GOSSAN, 'Gossan: what is left of sulfides. Look deeper.', 'rust')] }, { say: 'Brick-red crust, often like peas', to: [n(LATERITE, 'Laterite: rock that the rain has taken apart.', 'red')] },
      { say: 'Blue-grey, with bits of other rocks', to: [n(KIMBERLITE, 'Kimberlite, if you find red garnets in it.', 'diamond')] }, { say: 'Pale, greasy, with yellow metal specks', to: [n(PHYLLIC, 'Bleached rock with pyrite. Hot acid water was here.', 'water')] },
      { say: 'Black, crumbly, like soot', to: [n(CARBONACEOUS, 'Carbon-rich rock that never was hot. It can hold water.', 'metal')] },
    ],
  },
  hard: {
    ask: 'Can you see grains?', how: 'Turn it in the light. Crystal faces flash.',
    ways: [
      { say: 'Yes: crystals, locked together', to: 'crystals' }, { say: 'Yes: grains of sand, glued', to: [n(SANDSTONE, 'Sandstone. A few grains rub off. Is it red or grey? That can matter.', 'uranium')] }, { say: 'Sharp pieces of other rocks', to: [n(BRECCIA, 'Breccia: broken and glued again, here mostly by an impact.', 'impact')] },
      { say: 'Stripes, red and grey, heavy', to: [n(BIF, 'Banded iron. A magnet may pull on the grey stripes.', 'iron')] }, { say: 'No grains at all', to: 'fine' },
    ],
  },
  crystals: {
    ask: 'Which colour has the whole piece?', how: 'Step back and squint. It is the mixture that counts.',
    ways: [
      { say: 'Speckled grey and pink', to: [n(GRANITE, 'Granite. By itself mostly without ore.', 'magma')] }, { say: 'Nearly white, with silver mica', to: [n(LEUCOGRANITE, 'Leucogranite. Think of tin, tungsten and lithium.', 'tin')] },
      { say: 'Big crystals in a fine, reddish mass', to: [n(INTRUSION, 'Porphyry. It froze below a volcano. Think of copper.', 'copper')] }, { say: 'Dark grey to black, heavy', to: [n(GABBRO, 'Gabbro. Find its floor.', 'nickel')] },
      { say: 'Olive-green', to: [n(PERIDOTITE, 'Peridotite. Nickel, chromium and platinum come with it.', 'nickel')] }, { say: 'Salmon-pink, with veins and dark mica', to: [n(POTASSIC, 'Potassic rock: the hot heart of a copper deposit.', 'copper')] },
      { say: 'Red-brown garnets, very heavy', to: [n(SKARN, 'Skarn. Limestone met melt here.', 'skarn')] },
    ],
  },
  fine: {
    ask: 'And the colour?', how: 'Use a lens if you have one, and look at the edge of a splinter.',
    ways: [
      { say: 'Milk-white, like glass', to: [n(VEIN_QUARTZ, 'Vein quartz. It scratches your knife. Look for rust and grey bands in it.', 'gold')] }, { say: 'Green tint, once dark rock', to: [n(PROPYLITIC, 'Green altered rock: warm water was here. Something big may be near.', 'water')] },
      { say: 'Black or dark grey', to: [n(BASALT, 'Basalt, if it lies as a wide sheet: lava.', 'magma'), n(DOLERITE, 'Dolerite, if it stands like a wall through other rocks.', 'layers'), n(IMPACT_MELT, 'Impact melt, if it has bits of many rocks in it and lies in a crater.', 'impact')] },
    ],
  },
};
