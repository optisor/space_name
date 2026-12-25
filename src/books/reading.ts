import {
  DOLERITE, GABBRO, GOSSAN, GRANITE, GRAVEL, INTRUSION, LEUCOGRANITE, LIMESTONE, PERIDOTITE, PHYLLIC, PROPYLITIC, SANDSTONE, SHALE, SILTSTONE,
} from '../geology/materials';
import { arrow, below, between, drawing, flat, FLUID, GOLD, grains, hill, line, mirror, rock, shape, sky, stone, text } from './art';
import { COLLECT, LAWS, MAPS, MODELS, MOHS, OROGENIC, PORPHYRY, VICTORIA } from './sources';
import type { Part } from './types';

const put = (s: string, x: number, y: number, w: number) => s.replace(/^<svg [^>]*>/, `<g transform="translate(${x} ${y}) scale(${w / 122})">`).replace(/<\/svg>$/, '</g>');
const GRANITE_STONE = stone(0xc9a79c, 'grains', '#f3ece4', '#3a3433'), SANDSTONE_STONE = stone(0xd2a65e, 'sand', '#f1dcae'), MARBLE_STONE = stone(0xe9e6df, 'sugar', '#ffffff'), BASALT_STONE = stone(0x3d4350, 'fine');
const GABBRO_STONE = stone(0x3f4a44, 'grains', '#1f2623', '#77867c'), PALE_STONE = stone(0xe6ddd5, 'grains', '#ffffff', '#b9c4c8');

const LAYERS = [[LIMESTONE, 120], [SANDSTONE, 190], [SHALE, 250], [SILTSTONE, 320]] as const;
const folds = (quiz: boolean) => {
  const w = (y: number) => (x: number) => y - 58 * Math.cos((x - 250) / 82), at = (c: number) => `M${c - 50} 124Q${c} 44 ${c + 50} 124Q${c} 102 ${c - 50} 124Z`;
  return `${sky()}${below(flat(66), rock(SHALE), 0, quiz ? 1000 : 540)}${between(w(170), w(222), rock(SANDSTONE), 0, quiz ? 1000 : 540)}${between(w(286), w(338), rock(SANDSTONE), 0, quiz ? 1000 : 540)}${quiz ? '' : [0, 116].map((d) => shape(at(250), '#f2f0ea', `transform="translate(0 ${d})"`) + grains(250, 98 + d, 26, 8, 9, GOLD, 3.5)).join('')}`;
};
const system = `${sky()}${below(hill(110, 34, 500, 260), rock(SILTSTONE))}${shape('M250 424Q300 210 500 170Q700 210 760 424Z', rock(PROPYLITIC))}${shape('M350 424Q390 260 505 215Q620 260 650 424Z', rock(PHYLLIC))}${shape('M400 424Q420 340 510 330Q600 340 620 424Z', rock(INTRUSION))}
  ${line('M520 340Q500 260 530 190T548 84', '#111', 5)}${grains(518, 250, 26, 34, 30, '#ffb347', 5)}${arrow(505, 320, 500, 268, FLUID)}${arrow(540, 225, 545, 160, FLUID)}${arrow(470, 330, 430, 280, FLUID, 4)}${arrow(585, 335, 610, 290, FLUID, 4)}`;

export const READING: Part = {
  title: 'Reading the ground',
  chapters: [
    {
      id: 'rocks', title: 'Name a rock in one minute', about: 'Three families, a knife and a coin', ores: [],
      picture: drawing(`<rect width="1000" height="420" fill="#efe3c8"/>${[[GRANITE_STONE, 'granite'], [BASALT_STONE, 'basalt'], [SANDSTONE_STONE, 'sandstone'], [stone(0x5d6270, 'sheets'), 'shale'], [stone(0x8e8a92, 'bands', '#dcd8d4'), 'gneiss'], [MARBLE_STONE, 'marble']].map(([s, n], i) => `${put(s, 30 + i * 160, 120, 145)}${text(102 + i * 160, 282, n)}`).join('')}
        ${[['from melt', 182], ['from pieces', 502], ['changed by heat and pressure', 822]].map(([t, x]) => `${line(`M${Number(x) - 130} 86H${Number(x) + 130}`, '#94464a', 4)}${text(Number(x), 66, String(t))}`).join('')}${line('M60 350H940', '#2b241b', 3)}${[['fingernail', 2.5], ['copper coin', 3.5], ['knife, glass', 5.5], ['quartz', 7]].map(([t, h]) => `<circle cx="${60 + (Number(h) - 1) * 125}" cy="350" r="8" fill="#94464a"/>${text(60 + (Number(h) - 1) * 125, 392, `${t} ${h}`, h === 2.5 ? 'end' : 'start')}`).join('')}`),
      short: [
        'All rocks belong to one of three families. Some froze from <b>melt</b>: their crystals are locked into each other like a puzzle. Some are made of <b>pieces</b>: sand, mud or shells pressed together, mostly in layers. Some were <b>changed</b>, deep down, by heat and pressure: they show bands, or sparkle like sugar.',
        'Three tests tell you most. <b>Scratch it</b>: a fingernail (2.5), a copper coin (3.5) and a knife (5.5) sort the soft from the hard. <b>Look for grains</b>: big crystals cooled slowly and deep, none at all means it cooled fast. <b>Look for layers</b>.',
        'The page “Name a rock” at the front of this book leads you through these tests.',
      ],
      more: [
        { head: 'The scale of hardness', text: 'In 1812 Friedrich Mohs put ten minerals in a row, each of which scratches the one before: talc 1, gypsum 2, calcite 3, fluorite 4, apatite 5, orthoclase 6, quartz 7, topaz 8, corundum 9, diamond 10. The steps are not equal: diamond is many times as hard as corundum. Scratch a fresh face, not a weathered one, and wipe the powder off to see whether the rock was scratched or the knife left metal on it.' },
        { head: 'Fizz', text: 'A drop of weak acid, or strong vinegar on powder, makes limestone and marble fizz: they are calcite, and give off carbon dioxide. Sandstone fizzes only if calcite glues its grains. This is the quickest way to tell white marble from white quartz. The knife is the second: it scratches marble (3) and slides off quartz (7).' },
        { head: 'What crystals say', text: 'A crystal needs time. Granite and gabbro cooled kilometres down over a very long time, so you see each grain. Basalt ran out as lava and froze in days to years: you see none. Big crystals in a fine mass mean both: a slow start and a sudden end. That texture is called porphyry, and it is a word to remember.' },
        { head: 'What the name is good for', text: 'The name of a rock is not the goal. It tells you what happened here, and that tells you which metals could have come. Every later chapter begins with a rock you can name.' },
      ],
      mines: [],
      earth: 'Nearly every prospector carries a knife, a small lens and a bottle of weak acid. Break the rock first: weathered skin hides its true colour.',
      game: 'Rocks have the names and colours of real ones, and soft ones break faster than hard ones. You have no lens: go by colour, by the marks on the block, and by what lies next to it.',
      exercise: {
        ask: 'It is pale and sparkles like sugar. Your knife scratches it easily, and a drop of acid fizzes. What is it?',
        answers: [
          { label: 'Granite', stone: GRANITE_STONE, ok: false, why: 'No. A knife does not scratch the quartz and feldspar in granite, and granite never fizzes.' },
          { label: 'Marble', stone: MARBLE_STONE, ok: true, why: 'Yes. Soft and fizzing means calcite. The sugar look means heat made the crystals of an old limestone grow. So a hot body may be near: look for it.' },
          { label: 'Sandstone', stone: SANDSTONE_STONE, ok: false, why: 'No. Its grains are quartz, harder than your knife. They would rub off, not scratch.' },
          { label: 'Vein quartz', stone: stone(0xf2f0ea, 'glass'), ok: false, why: 'No. It is white too, but at hardness 7 it scratches your knife. It does not fizz.' },
        ],
      },
      sources: [MOHS, COLLECT],
    },
    {
      id: 'layers', title: 'Layers and time', about: 'What came first, and what cuts what', ores: [],
      picture: drawing(`${sky()}${below((x) => 120 + (x - 500) * 0.06, rock(LIMESTONE))}${LAYERS.slice(1).map(([m, y]) => below((x) => y + (x - 500) * 0.06, rock(m))).join('')}${shape('M600 424L632 196L680 199L652 424Z', rock(DOLERITE))}
        ${text(200, 145, '5 youngest: limestone')}${text(200, 216, '3 sandstone')}${text(200, 280, '2 shale')}${text(200, 356, '1 oldest: siltstone')}${text(770, 290, '4 the dike cut 1 to 3', 'start')}`),
      short: [
        'Mud and sand settle flat, one layer on the other. So <b>the lowest layer is the oldest</b>, as long as nothing has turned the pile over.',
        'What <b>cuts</b> is younger than what it cuts. A wall of dark rock through three layers (a dike) came after those three. If a fourth layer lies over its end, uncut, the dike is older than that one.',
        'With only these two rules you can put a whole hill in order. And ore has an age too: it can only be in rock that was already there when the metal came.',
      ],
      more: [
        { head: 'Layers go on', text: 'A layer you see on this side of a valley is most likely on the other side too, and goes on under the hill. That is why a small outcrop is worth so much: measure how steeply it dips and in which direction, and you can say where it is under your feet a hundred metres further.' },
        { head: 'The sum everybody uses', text: 'If a layer dips at an angle, its depth grows with the distance you walk in the direction it dips: depth = distance × tan(angle). At 45° you gain a metre for each metre you walk. At 27° it is half a metre, at 11° a fifth.' },
        { head: 'Marker beds', text: 'One layer with something special, a band of ash, a bed of shells, a red stripe, is worth more than ten plain ones. When you meet it in a second hole, you know exactly where you are in the pile, and whether something has moved.' },
        { head: 'A gap in time', text: 'Tilted layers that are cut off flat, with others lying level on top: the lower ones were tilted, worn down, and buried. The surface between is called an unconformity. Years are missing there, sometimes hundreds of millions. Water runs along such surfaces, and ore likes them.' },
        { head: 'Maps', text: 'A geologic map shows with colours which rock is at the surface, with thin lines where two of them touch, and with heavy lines the faults. A small T gives the dip: the long stroke runs along the layer, the short one points down it, with the angle beside it.' },
      ],
      mines: [],
      earth: 'Nicolas Steno wrote these rules down in 1669. Real layers can be overturned in mountain belts: ripple marks and mud cracks then show which side was up.',
      game: 'Each world has a pile of layers with an order and a history, and dikes that cut it. A layer you find in one hole is there in the next one too, unless a fault lies between.',
      exercise: {
        ask: 'Which of these is the youngest?',
        picture: drawing(`${mirror(`${sky()}${LAYERS.map(([m, y]) => below((x) => y - 20 - (x - 500) * 0.09, rock(m))).join('')}${shape('M300 424L322 118L372 114L352 424Z', rock(DOLERITE))}${shape('M150 134L560 97V86Q340 70 150 112Z', rock(DOLERITE))}`)}`),
        answers: [
          { label: 'The layer at the bottom', at: [200, 370], ok: false, why: 'It is the oldest. Everything else came to lie on it or to cut it.' },
          { label: 'The top layer', at: [180, 125], ok: false, why: 'Close. It is the youngest of the layers, but look at what goes through it.' },
          { label: 'The dark wall and the lava it fed', at: [655, 225], ok: true, why: 'Yes. It cuts all of the layers and runs out on top. What cuts is younger than what it cuts.' },
          { label: 'The dashed layer in the middle', at: [420, 262], ok: false, why: 'No. Two layers lie on it, so those are younger, and the dark wall cuts it.' },
        ],
      },
      sources: [LAWS, MAPS],
    },
    {
      id: 'faults', title: 'Folds and faults', about: 'Where the ground opens, metal can settle', ores: ['gold'],
      picture: drawing(`${folds(false)}<rect x="540" width="460" height="420" fill="#1b2740"/>${shape('M560 80H660L700 160L702 170H560Z', rock(SANDSTONE))}${shape('M560 170H702L716 260L790 424H560Z', rock(SHALE))}${shape('M685 130H1000V220H710L700 160Z', rock(SANDSTONE))}${shape('M710 220H1000V424H790L716 260Z', rock(SHALE))}
        ${line('M650 60L700 160L716 260L790 424', '#111', 4)}${shape('M700 158L716 264Q742 250 734 206Q726 166 700 158Z', '#f2f0ea')}${grains(720, 212, 9, 34, 14, GOLD, 3.5)}${arrow(800, 250, 830, 330, '#fff')}${text(250, 40, 'an arch: open at the top')}${text(790, 40, 'a fault: open where it bends')}`),
      short: [
        'Hot water carries metal, but it needs <b>room</b>. Solid rock gives none. The ground opens in two places above all: at the top of a <b>fold</b>, where stiff layers bend apart, and where a <b>fault</b> is not straight.',
        'A fault is a break along which the two sides have moved. Slide two rough boards along each other: they touch at some places and gape at others. The gaps fill with quartz, and sometimes with gold.',
        'So never look only for the fault. Look for its <b>bends, steps and crossings</b>.',
      ],
      more: [
        { head: 'Kinds of faults', text: 'The block that lies above a sloping fault is the hanging wall, the one below it the footwall: miners stood on the one and hung their lamps on the other. If the hanging wall went down, it is a normal fault, and the ground was pulled apart. If it went up, it is a reverse fault, and the ground was pushed together. If the sides slid past each other, it is a strike-slip fault.' },
        { head: 'Which bend opens', text: 'On a normal fault the steep pieces gape and the flat ones are squeezed. On a reverse fault it is the other way round: the flat pieces open. For a strike-slip fault you look from above, as on a map, and ask at each bend whether the sides move apart or together.' },
        { head: 'Saddles of gold', text: 'At Bendigo in Australia stiff sandstone and soft slate were folded together. At the crests of the arches the layers came apart, and quartz with gold filled the gaps: saddle reefs, one below the other. The field gave about 560 tonnes of gold from quartz veins. Most of it lay in the arches, only a small part in the troughs.' },
        { head: 'Small beside big', text: 'The biggest faults are the pipes that bring the water up, but much of the gold is in smaller faults beside them. The chapter on gold and quartz has more on that.' },
        { head: 'How to see a fault', text: 'You seldom see the break itself. You see layers that end where they should go on, a straight valley, a row of springs, crushed rock, polished faces with scratches on them. The scratches show the direction of the last movement.' },
      ],
      mines: [['Bendigo, Australia', 'gold in the crests of folds'], ['Golden Mile, Kalgoorlie, Australia', 'gold beside a great shear zone']],
      earth: 'A vein changes in width all the time, from a finger to metres and back. The rich parts, called shoots, are often a small part of its length.',
      game: 'Faults bend and break into pieces here too, and their veins are thickest at the bends that open. Between those, a vein can be too thin to be worth it.',
      exercise: {
        ask: 'These layers were pushed into folds. Where would you look for the thickest quartz?',
        picture: drawing(folds(true)),
        answers: [
          { label: 'At the top of the arch', at: [250, 100], ok: true, why: 'Yes. The stiff layer bent and came away from the soft one: a gap in the shape of a saddle. And there may be another below it, in the next arch down.' },
          { label: 'On the straight side of the fold', at: [385, 208], ok: false, why: 'No. Here the layers only slid along each other, pressed tight. There may be a thin vein, but no room for a thick one.' },
          { label: 'Inside the stiff layer', at: [560, 222], ok: false, why: 'No. It is one solid bed. It may have cracks, but the big gaps are at its upper and lower face.' },
          { label: 'In the soft rock far below', at: [900, 385], ok: false, why: 'No. Soft shale flows when it is squeezed, and closes every gap.' },
        ],
      },
      sources: [VICTORIA, MODELS, OROGENIC],
    },
    {
      id: 'magma', title: 'Pale melt, dark melt', about: 'Which hill can have which metal', ores: ['nickel', 'chromium', 'pgm', 'tin', 'tungsten', 'lithium', 'uranium', 'copper', 'molybdenum'],
      picture: drawing(`${sky()}${below(flat(86), rock(SILTSTONE))}${[[GRANITE, 'plain granite', 'mostly nothing'], [LEUCOGRANITE, 'very pale granite', 'tin, tungsten, lithium, uranium'], [INTRUSION, 'grey porphyry', 'copper, molybdenum, gold'], [GABBRO, 'dark gabbro', 'nickel, platinum, chromium']].map(([m, n, w], i) => {
        const x = 125 + i * 250;
        return `${shape(`M${x - 104} 424Q${x - 96} 150 ${x} 146Q${x + 96} 150 ${x + 104} 424Z`, rock(Number(m)))}${m === GABBRO ? shape(`M${x - 103} 424Q${x - 102} 380 ${x - 99} 344H${x + 99}Q${x + 102} 380 ${x + 103} 424Z`, rock(PERIDOTITE)) : ''}${text(x, 128, String(n))}${String(w).split(', ').map((t, k) => text(x, 240 + k * 32, t)).join('')}`;
      }).join('')}`),
      short: [
        'When a body of melt freezes, its colour tells you what it brought. <b>Dark</b> rock came from deep in a world, with iron and magnesium: look for nickel, chromium and platinum. <b>Very pale</b> rock is the last juice of melted old sediments: look for tin, tungsten and lithium.',
        '<b>Grey rock with big crystals in a fine mass</b> (porphyry) rose under volcanoes: look for copper.',
        'And <b>plain granite has mostly nothing</b>. Granite is not a sign of iron, whatever you have heard. Many people have dug many holes in it.',
      ],
      more: [
        { head: 'Why the metals part', text: 'A melt does not freeze at once. First the crystals with much magnesium and iron grow, and nickel and chromium go into them or sink with them. What stays melted becomes paler and paler. Atoms that fit in no common crystal, tin, tungsten, lithium, beryllium, uranium, stay to the end and collect in the last few percent of melt, with much water. That is the pale granite.' },
        { head: 'Dark is not enough', text: 'Most gabbro is barren too. Nickel needs sulfur: only when the melt takes up enough of it do drops of sulfide form and gather the metal. That often happened where the melt ate sulfur-rich rock on its way up.' },
        { head: 'Three pale signs', text: 'Silver-white mica, black needles of tourmaline, and patches where the granite has turned to a glittering mass of quartz and mica (greisen). One of them makes a pale granite interesting. All three make it a place to stay.' },
        { head: 'And iron?', text: 'Iron is made in other ways: from old seas (banded iron), where dark or grey melt met limestone (skarn), as layers of magnetite in the upper part of big dark bodies, and by weathering. Each has its chapter.' },
      ],
      mines: [['Bushveld, South Africa', 'platinum and chromium in layers of dark rock'], ['Cornwall, England', 'tin and copper around pale granite'], ['Chuquicamata, Chile', 'copper around porphyry']],
      earth: 'Granite makes up a great part of the continents. It is a good stone for building. For ore, it needs something more: a crack, a hot fluid, a strange composition.',
      game: 'The same rule holds block for block. Dark gabbro has olive-green peridotite at its foot, the porphyry is reddish, the tin granite almost white.',
      exercise: {
        ask: 'You are looking for nickel. For which of these stones do you stay?',
        answers: [
          { label: 'Pink and grey, all speckled', stone: GRANITE_STONE, ok: false, why: 'Plain granite. It has less nickel than almost any other rock. Walk on.' },
          { label: 'Nearly white, with silver mica', stone: PALE_STONE, ok: false, why: 'A pale granite. A good day for tin or lithium, but its melt had lost its nickel long before.' },
          { label: 'Heavy, dark, with big grains', stone: GABBRO_STONE, ok: true, why: 'Yes: gabbro. It came from deep down and brought nickel along. Now find the floor of the body, where heavy things sank.' },
          { label: 'Light brown grains, some rub off', stone: SANDSTONE_STONE, ok: false, why: 'Sandstone. It is made of what rivers could not break, mostly quartz. No nickel.' },
        ],
      },
      sources: [MODELS, COLLECT],
    },
    {
      id: 'water', title: 'What hot water does to rock', about: 'The colours around every ore', ores: ['copper', 'gold', 'silver', 'molybdenum', 'tin'],
      picture: drawing(`${system}${text(512, 398, 'source: heat and metal')}${text(604, 152, 'path: a crack', 'start')}${text(395, 236, 'trap', 'end')}${line('M400 232L492 246', '#fff', 2)}${text(292, 384, 'halo')}${text(80, 200, 'fresh rock', 'start')}`),
      short: [
        'Most metal ore was made by hot water. It needs three things: a <b>source</b> of heat and metal, a <b>path</b> to rise, and a <b>trap</b> that makes it drop its load: cold, sudden boiling, or a rock that reacts with it.',
        'On its way the water changes all of the rock it touches. This <b>halo</b> is ten to a hundred times bigger than the ore, so you find the halo first.',
        'Learn four colours. <b>Green</b>: warm water was here, far from the middle. <b>Pale, bleached</b>: hot acid water, you are close. <b>Pink</b>: the hottest part. <b>Rust</b>: sulfides have rotted at the surface. Walk from green to pale to rust.',
      ],
      more: [
        { head: 'What the colours are', text: 'Green rock (propylitic) has chlorite and epidote in place of its dark minerals. Bleached rock (phyllic) is white mica, quartz and pyrite. Pink rock (potassic) has new potassium feldspar and dark mica. Close to the surface, acid steam makes white clay (argillic).' },
        { head: 'Fool’s gold helps', text: 'Pyrite, iron sulfide, is brass-yellow, hard and brittle, and leaves a black powder. Gold is soft, bends, and leaves a yellow line. Pyrite is worth nothing, but it surrounds many deposits in a wide shell. Where it rusts, it leaves yellow, brown and red stains you can see from far away, even from orbit.' },
        { head: 'Halo without ore', text: 'Many halos have nothing in the middle that pays. The water was there, but it carried little metal, or found no trap. A halo is a reason to look, never a promise.' },
        { head: 'How far?', text: 'Around porphyry copper the green ring can reach several kilometres. Around a gold vein the bleached strip may be only metres wide, but kilometres long. The shape of the halo tells you the shape of the thing: a ring means a pipe or a dome, a strip means a fault.' },
      ],
      mines: [],
      earth: 'Satellites map these colours: clay, mica and iron rust each swallow light of their own kind. That is how large areas are searched today before anybody walks them.',
      game: 'The halos are there as rocks of their own, in these colours, and they stain the dust above them. They are smaller than on Earth: hundreds of metres to about two kilometres.',
      exercise: {
        ask: 'You see the ground from above, and the dust is thin. Where do you drill first?',
        picture: drawing(`<rect width="1000" height="420" fill="${rock(SILTSTONE)}"/><path d="M90 210Q120 40 400 50Q690 40 720 210Q700 390 400 384Q110 390 90 210Z" fill="${rock(PROPYLITIC)}"/><path d="M250 215Q270 110 430 112Q590 116 596 220Q580 318 430 320Q264 318 250 215Z" fill="${rock(PHYLLIC)}"/><path d="M370 214Q384 164 440 168Q506 168 504 222Q494 266 436 264Q376 262 370 214Z" fill="${rock(GOSSAN)}"/><path d="M742 424Q800 300 1000 250V300Q850 340 800 424Z" fill="${rock(GRAVEL)}"/>`),
        answers: [
          { label: 'In the rust', at: [440, 215], ok: true, why: 'Yes. Rust inside bleached rock inside green rock: that is a target. The rust is what is left of sulfides, and the ring shape says that a pipe or a dome is below.' },
          { label: 'In the green ring', at: [170, 215], ok: false, why: 'Too early. The green only says: something big is near. Walk towards the pale rock.' },
          { label: 'Outside, in the brown rock', at: [880, 110], ok: false, why: 'No. The hot water never came here.' },
          { label: 'In the old river gravel', at: [860, 330], ok: false, why: 'Not to find the source. But it is a clever place for a pan: a river that cuts such rings may have washed metal out of them.' },
        ],
      },
      sources: [PORPHYRY, MODELS],
    },
  ],
};
