import { BIF, GRANITE, GRAVEL, LATERITE, LIMESTONE, PERIDOTITE, POTASH, SALT, SANDSTONE, SHALE, SILTSTONE } from '../geology/materials';
import { arrow, below, between, COLD, drawing, flat, GOLD, grains, line, mirror, RIVER, rock, shape, sky, text } from './art';
import { BANDED, BANDED2, EVAPORITE, MODELS, NICKEL_LATERITE, PLACER, POTASH_WEB, PROSPECT, SANDS, URANIUM, WITS } from './sources';
import type { Part } from './types';

const T = (q: boolean, s: string) => (q ? '' : s), side = (q: boolean, s: string) => (q ? mirror(s) : s);
const river = `<rect width="1000" height="420" fill="#4b5a3c"/>${line('M20 390C120 320 220 380 330 320', '#b39b78', 44, 'opacity=".75"')}${line('M150 430C250 320 210 110 430 110C640 110 600 280 1010 210', '#b39b78', 104)}${line('M150 430C250 320 210 110 430 110C640 110 600 280 1010 210', RIVER, 66)}${shape('M322 290C330 215 370 170 430 166C400 205 360 240 322 290Z', '#b39b78')}${arrow(690, 228, 770, 214, '#d7f1ff')}`;
const bed = `${sky()}${below(flat(90), rock(SILTSTONE))}${shape('M200 90H880Q850 250 760 300L700 296L690 330L672 330L664 294L560 306L480 296L470 336L450 336L444 292Q300 270 200 90Z', rock(GRAVEL))}${shape('M330 90H860Q790 190 600 196Q400 190 330 90Z', RIVER)}${shape('M0 94V70H160L200 94Z', rock(SILTSTONE))}${shape('M16 70V34H146V70Z', rock(GRAVEL))}${grains(600, 288, 170, 10, 40, GOLD, 4.5)}${grains(680, 316, 6, 12, 9, GOLD, 4.5)}${grains(460, 318, 7, 14, 10, GOLD, 4.5)}${grains(82, 64, 56, 5, 14, GOLD, 4)}`;
const iron = (q: boolean) => side(q, `${sky()}${below((x) => 96 + 10 * Math.sin(x / 90), rock(SHALE))}${shape('M0 330C200 330 330 300 430 120L470 96L560 100C470 260 360 400 0 400Z', rock(BIF))}${shape('M424 130L470 96L560 100C536 150 512 190 486 224L386 204Q408 172 424 130Z', '#7a2620')}${grains(474, 150, 40, 40, 18, '#d8c9c6', 5)}${line('M560 40L470 424', '#14161c', 6)}${below((x) => 104 + 10 * Math.sin(x / 90), rock(GRANITE), 700)}`);
const salts = (q: boolean) => side(q, `${sky()}${[[LIMESTONE, 370, 450], [-1, 330, 370], [SALT, 240, 330], [POTASH, 214, 240], [SHALE, 190, 214], [-1, 170, 190], [SALT, 116, 170], [POTASH, 100, 116], [SHALE, 60, 100]].map(([m, a, b]) => between((x) => a + ((x - 500) / 500) ** 2 * -14, (x) => b + ((x - 500) / 500) ** 2 * -14, m < 0 ? '#ece7dc' : rock(m))).join('')}${T(q, '')}`);
const red = (q: boolean) => side(q, `${sky()}${below(flat(70), rock(GRANITE), 0, 500)}${below(flat(70), rock(PERIDOTITE), 500, 1000)}${between(flat(150), (x) => 236 + 16 * Math.sin(x / 31), '#e2d3bf', 0, 500)}${between(flat(150), (x) => 252 + 20 * Math.sin(x / 27), '#a9b56a', 500, 1000)}${between(flat(84), flat(156), rock(LATERITE), 0, 1000)}${between(flat(62), flat(86), '#6d2f1c')}${q ? '' : grains(750, 206, 220, 40, 60, '#56c26a', 5)}${line('M500 156V424', '#0006', 3)}${[90, 260, 430, 640, 810, 960].map((x) => `<circle cx="${x}" cy="30" r="22" fill="#2f7a4a"/>${line(`M${x} 48V64`, '#5a4030', 6)}`).join('')}`);
const front = (q: boolean) => side(q, `${sky()}${below(flat(60), rock(SHALE))}${between(flat(130), flat(330), '#9aa0a0')}${between(flat(130), flat(330), '#c9653a', 0, 420)}${shape('M420 130Q640 150 640 230Q640 312 420 330Z', '#c9653a')}${shape('M400 130Q700 140 700 230Q700 322 400 330Q640 306 640 230Q640 154 400 130Z', q ? '#8f9596' : '#e8d84a')}${between(flat(130), flat(330), rock(SANDSTONE)).replace('/>', ' opacity=".22"/>')}${arrow(80, 230, 220, 230, COLD)}${arrow(330, 180, 450, 180, COLD)}${arrow(330, 280, 450, 280, COLD)}`);
const beach = (q: boolean) => side(q, `${sky('#6fa6c9')}${shape('M0 424V250Q300 240 560 210Q640 200 700 150Q780 90 880 130Q950 150 1000 140V424Z', '#dcc48e')}${shape('M0 236Q160 226 330 244L300 262Q160 268 0 266Z', RIVER)}${shape('M0 262Q200 262 320 244L420 232L330 270Q160 300 0 300Z', '#d3b97f')}${shape('M470 222Q590 208 660 184L676 200Q600 236 476 240Z', q ? '#a5905f' : '#2a2627')}${T(q, '')}${shape('M0 350Q500 330 1000 350V424H0Z', '#8b7f6a')}${arrow(330, 200, 440, 190, '#fff')}${arrow(440, 216, 350, 226, '#ffffffaa', 3)}`);

export const WEATHER: Part = {
  title: 'Made by water and weather',
  chapters: [
    {
      id: 'river', title: 'Rivers that sort', about: 'Where a river puts what is heavy', ores: ['gold', 'tin', 'titanium', 'ree', 'pgm'],
      picture: drawing(`${bed}${text(600, 150, 'river')}${text(600, 244, 'gravel')}${text(612, 372, 'most of it lies on the hard rock, and in its cracks')}${text(160, 34, 'old river bed', 'start')}`),
      short: [
        'A river washes metal out of the hills and sorts it by weight. Sand is not three times as heavy as water, tin ore seven times, <b>gold nineteen times</b>. Wherever the water slows, the heavy grains fall first.',
        'Look on the <b>inside of bends</b>, below rapids, behind big stones. Then dig <b>down</b>: the heavy grains work their way through the gravel until something stops them. The best layer lies right <b>on the hard rock</b>, and in its cracks.',
        'And look for places where the river <b>used to be</b>: a strip of round stones, high and dry above the water of today.',
      ],
      more: [
        { head: 'The first metre is not a test', text: 'Many people wash gravel from the surface, find nothing, and go home. Most of the gold is in the lowest metre or so of the gravel and in the cracks of the top 30 cm of the rock below. A layer of tough clay does the same as hard rock: gold lies on top of it.' },
        { head: 'Streaks', text: 'The rich part is a narrow, winding streak, the pay streak. It does not follow the river of today, and it can stop suddenly. Test across the valley, not along it: five holes in a row across tell you more than fifty along one bank.' },
        { head: 'Using a pan', text: 'Fill it with gravel, hold it under water, break the lumps, throw out the stones. Shake it flat, so that the heavy grains sink. Then tilt it and let the water carry the light sand over the edge. Shake again and repeat. In the end there is a line of black sand, and behind it, if you are lucky, yellow grains.' },
        { head: 'Rough or round', text: 'Gold becomes flat and smooth as it travels. Rough grains, still with a bit of quartz, have not come far. Follow the river up: at the side valley where the gold ends, turn in.' },
        { head: 'The largest of all', text: 'Around a quarter of all gold ever mined, some say 40%, comes from one place, the Witwatersrand in South Africa: beds of round pebbles nearly three billion years old. Most geologists think that rivers brought the gold there. How much of it moved again later is still argued about.' },
      ],
      mines: [['Witwatersrand, South Africa', 'gold in ancient river gravel'], ['Klondike, Canada', 'gold, the great rush of 1897'], ['Victoria, Australia', 'gold in old buried rivers']],
      earth: 'Panning needs no more than a pan, a shovel and patience. Ask who owns the ground and what the law allows first. National parks are mostly closed.',
      game: 'Old channels are filled with gravel, and the bottom block, on the hard rock, is the richest. They hold gold if there are gold veins in that world, else tin if there is a tin granite, else titanium and rare earths.',
      exercise: {
        ask: 'Where does this river put its gold?',
        picture: drawing(river),
        answers: [
          { label: 'Inside of the bend, upstream end', at: [352, 252], ok: true, why: 'Yes. Water slows on the inside of a curve and drops what is heavy. Now dig down to the hard rock.' },
          { label: 'Outside of the bend', at: [452, 84], ok: false, why: 'No. The water is fastest here. It cuts the bank and carries even heavy grains away.' },
          { label: 'Middle of the straight', at: [880, 222], ok: false, why: 'Poor. Nothing slows the water here. Look for a bend, a wide place, or a big rock that breaks the current.' },
          { label: 'The old dry bed', at: [75, 362], ok: true, why: 'Yes, well seen. Rivers move, and the gold of an old bed stays where it was. Often nobody has looked there yet.' },
        ],
      },
      sources: [PLACER, PROSPECT, MODELS, WITS],
    },
    {
      id: 'sands', title: 'Black sand on the beach', about: 'Titanium, and the rare earths with it', ores: ['titanium', 'ree', 'iron'],
      picture: drawing(`${beach(false)}${text(170, 330, 'waves')}${text(575, 270, 'black sand')}${text(850, 190, 'dune')}${text(500, 396, 'older ground')}`),
      short: [
        'Waves sort like rivers do. Each wave throws sand up the beach. Running back it is weaker, and takes only the <b>light</b> grains along. The heavy, dark ones stay at the <b>top of the beach</b>.',
        'Black sand is ilmenite (iron and <b>titanium</b>), magnetite (iron), and with them zircon and monazite, which holds <b>rare earths</b>.',
        'The wind blows some of it into the dunes. So look at the foot of the dunes, and in old beaches that now lie inland.',
      ],
      more: [
        { head: 'How rich', text: 'Such a deposit has 2 to more than 10% heavy grains and holds ten million tonnes of sand or more. It is long and thin like a shoestring, because it was a shore. If you know the direction of the old coast, you know where to go on.' },
        { head: 'Time makes it better', text: 'Fresh ilmenite has about 35 to 40% titanium oxide. Lying in the sand, it loses its iron to the groundwater, and after a million years it may have 60 to 75%. Old, red, weathered dunes are therefore better than the beach of today.' },
        { head: 'A counter helps', text: 'Monazite holds thorium and gives off rays. An aeroplane or a person with a counter finds such sand under a thin cover. For the same reason it must be handled with care.' },
        { head: 'A quick test', text: 'Pull a magnet through the dry black sand. What jumps on it at once is magnetite. What is left, black and still heavy, is mostly ilmenite.' },
      ],
      mines: [['Trail Ridge, Florida, USA', 'titanium from old dunes'], ['Eneabba, Australia', 'titanium and zircon'], ['Richards Bay, South Africa', 'titanium and zircon']],
      earth: 'Most titanium does not become metal. It becomes white paint, paper and toothpaste.',
      game: 'There are no beaches with waves, but the same grains lie in old river gravel. On airless moons, dark lava dust is rich in ilmenite.',
      exercise: {
        ask: 'After a storm: where is the black sand?',
        picture: drawing(beach(true)),
        answers: [
          { label: 'In the shallow water', at: [860, 280], ok: false, why: 'Little. Here the sand is stirred all the time, and the light and the heavy grains are mixed.' },
          { label: 'At the top of the beach, below the dune', at: [430, 212], ok: true, why: 'Yes. The waves carried it here, and running back they were too weak to take the heavy grains.' },
          { label: 'On top of the dune', at: [190, 108], ok: false, why: 'Some, as the wind brings fine heavy grains. But the richest streak is lower.' },
          { label: 'In the older ground below', at: [500, 390], ok: false, why: 'No. Those waves never reached this ground. Look there only if it was a beach itself once.' },
        ],
      },
      sources: [SANDS, MODELS],
    },
    {
      id: 'iron', title: 'Iron from the first seas', about: 'Red and grey bands, older than fish', ores: ['iron'],
      picture: drawing(`${iron(false)}${text(170, 360, 'banded iron, as it settled')}${text(560, 80, 'enriched: rich iron ore', 'start')}${text(520, 390, 'fault', 'start')}${text(860, 270, 'granite')}`),
      short: [
        'The first seas had no oxygen, and iron was dissolved in them like salt. Then living things began to make oxygen, the iron <b>rusted in the water and sank</b>, layer on layer.',
        'What it left is <b>banded iron</b>: thin stripes of red, grey and black. As it settled it has about a third iron. Later, water washed the silica out in some places and left <b>rich ore</b>, over half iron.',
        'So: find the bands, follow them, and look where they come <b>to the surface at faults and folds</b>.',
      ],
      more: [
        { head: 'When', text: 'Most of it settled between 2.8 and 2.5 billion years ago, with a second peak near 1.85 billion. After that the seas had oxygen, and it almost stopped. In younger rock you need not look for it.' },
        { head: 'What you see', text: 'Stripes from a millimetre to some centimetres: grey, shining hematite or black magnetite, red jasper, white or grey chert. It is heavy in the hand. Rich ore is steel-blue or earthy red, softer, and has lost its stripes. All of it leaves a red-brown line on unglazed porcelain.' },
        { head: 'How the rich ore came', text: 'The bands are the raw material. Where faults and folds let water in, it took the silica away and left hematite with 56% iron and more. In the Hamersley Range in Australia this seems to have happened about a billion years after the bands were laid down.' },
        { head: 'From far away', text: 'Magnetite in the bands pulls on the magnet so strongly that compasses go wrong. Hard as they are, the bands stand up as ridges that run for tens of kilometres.' },
      ],
      mines: [['Hamersley Range, Australia', 'the thickest and widest banded iron there is'], ['Carajás, Brazil', 'iron'], ['Lake Superior, USA', 'iron from bands with a third of iron']],
      earth: 'Nearly all of the iron in your car, your house and your spoon came from such rock. It is also one of the best records of how air came to be breathable.',
      game: 'Old worlds that had seas can have a whole layer of it, deep in the pile. It is poor everywhere and rich within about 200 metres of the surface, near faults and folds.',
      exercise: {
        ask: 'You have found the bands. Where is the best ore?',
        picture: drawing(iron(true)),
        answers: [
          { label: 'Deep down, where the layer lies flat', at: [860, 366], ok: false, why: 'Here is much iron, but it is a third of the rock, as it settled. You would have to dig and grind three times as much.' },
          { label: 'Where it comes up beside the fault', at: [526, 150], ok: true, why: 'Yes. Air, water and a fault: the silica was washed out and nearly pure iron ore stayed.' },
          { label: 'In the dashed rock beside it', at: [660, 190], ok: false, why: 'No. This is shale, mud from the same sea, but without the iron.' },
          { label: 'In the granite', at: [150, 280], ok: false, why: 'No. And remember for the future: granite is no sign of iron.' },
        ],
      },
      sources: [BANDED, BANDED2, MODELS],
    },
    {
      id: 'salt', title: 'Seas that dried up', about: 'The last thing to fall out is the best', ores: ['potash', 'salts', 'ionsalt', 'lithium'],
      picture: drawing(`${salts(false)}${text(500, 404, '1 limestone')}${text(500, 358, '2 gypsum')}${text(500, 294, '3 salt')}${text(500, 236, '4 potash')}${text(500, 150, 'and the same again')}${text(500, 90, 'shale keeps the water out')}`),
      short: [
        'When a sea dries up in a closed bay, its salts fall out <b>in order</b>. First lime. Then gypsum, when about a quarter to a fifth of the water is left. Then common salt, when a tenth is left. The very last are the <b>potassium salts</b>, potash.',
        'So potash lies <b>at the top of a thick bed of salt</b>. Not below it, and not in the middle.',
        'It is pink to orange, and tastes bitter where salt tastes salty. Most often the sea came back and it began again, so there can be several layers.',
      ],
      more: [
        { head: 'Rare for a reason', text: 'Potassium begins to fall out only when about one part in ninety of the water is left. The smallest stream of fresh sea water or rain stops it. So most salt has no potash. A thin red seam at the top of a salt bed is what you look for.' },
        { head: 'It needs a lid', text: 'All of this dissolves in water. It has lasted only where a tight layer, shale or clay, lies over it. Where water did get in, the seam is missing, and the ground above has sunk.' },
        { head: 'Numbers', text: 'In Saskatchewan in Canada, potash from a sea of about 390 million years ago lies 900 to nearly 1,800 metres down. The mines dig ore with 22 to 24.5% potassium oxide. Where it is too deep to go down, they pump hot water in and salt water out.' },
        { head: 'Salt flows', text: 'Salt is light and soft. Under a thick cover it rises like a slow bubble and forms domes, kilometres high. They bend the layers around them, and oil and gas collect at their sides.' },
        { head: 'Lithium from a lake', text: 'In deserts high up between volcanoes, salt lakes gather lithium in the water below their crust. The other great source, besides pegmatite, is this brine.' },
      ],
      mines: [['Saskatchewan, Canada', 'potash'], ['Stassfurt, Germany', 'potash, the first mine of its kind, 1861'], ['Salar de Atacama, Chile', 'lithium and potash from brine']],
      earth: 'Nearly all potash becomes fertilizer. Plants need potassium as much as they need water.',
      game: 'If a world has a layer of salt, look at its top quarter. On worlds whose water is gone, the salt in the uppermost twenty metres can hold ion salt.',
      made: '“Ion salt” is our name. The thing is real: perchlorate, a salt that the Phoenix lander found in the soil of Mars.',
      exercise: {
        ask: 'White squares are salt. You have one drill hole. At which depth do you expect potash?',
        picture: drawing(salts(true).replaceAll(`url(#rk${POTASH})`, `url(#rk${SALT})`)),
        answers: [
          { label: 'At the bottom of the thick salt', at: [300, 322], ok: false, why: 'No. This salt fell first, when there was still far too much water for potassium.' },
          { label: 'At the top of the thick salt', at: [430, 226], ok: true, why: 'Yes. The last drops of the sea dried here. Look for a pink seam just under the shale.' },
          { label: 'In the pale gypsum', at: [640, 350], ok: false, why: 'No. Gypsum came long before the salt. It only tells you that salt may follow above.' },
          { label: 'In the shale', at: [800, 78], ok: false, why: 'No. This is mud that came later. But be glad of it: it kept the water out.' },
        ],
      },
      sources: [EVAPORITE, POTASH_WEB],
    },
    {
      id: 'red', title: 'Red earth', about: 'Rain takes everything but the metal', ores: ['aluminium', 'nickel', 'iron'],
      picture: drawing(`${red(false)}${text(250, 120, 'bauxite: aluminium')}${text(750, 120, 'red earth')}${text(750, 212, 'rotten rock: nickel')}${text(250, 340, 'granite')}${text(750, 340, 'peridotite')}`),
      short: [
        'In hot, wet country rain works on the rock for a million years and more. It takes away nearly everything: sodium, calcium, magnesium, even silica. What does not dissolve <b>stays and piles up</b>: iron and aluminium, as a red crust, <b>laterite</b>.',
        'What stays depends on the <b>rock below</b>. Over most rocks it is <b>bauxite</b>, the ore of aluminium. Over olive-green peridotite it is <b>nickel</b>.',
        'The nickel is washed down a little and collects <b>below the red earth</b>, in the rotten green rock.',
      ],
      more: [
        { head: 'From top to bottom', text: 'A hard crust of iron. Red and yellow earth, over peridotite with 0.5 to 2% nickel. Then saprolite, rock so rotten that you can cut it with a spade but still see its old crystals: here 2 to 4% nickel, in apple-green veins. Then fresh rock.' },
        { head: 'Where on Earth', text: 'Most nickel laterites lie within 26 degrees of the equator. The others are signs of an old climate: land that once was in the tropics, or was warmer. A profile can form in as little as a million years, if the ground is not washed away meanwhile. So look on flat hilltops, not on steep slopes.' },
        { head: 'More than half', text: 'About 72% of the nickel that is known lies in such earth, but only half of the nickel produced came from it when that was counted. It is harder to melt than the sulfide ore of the deep.' },
        { head: 'Bauxite', text: 'It often looks like a heap of red-brown peas. It lies within a few metres to twenty metres of the surface and is scraped off in wide, shallow pits. It needs good drainage: on hills it becomes bauxite, in wet hollows clay.' },
      ],
      mines: [['New Caledonia', 'nickel over peridotite'], ['Weipa, Australia', 'bauxite'], ['Guinea', 'bauxite, the largest reserves known']],
      earth: 'Bricks of laterite harden in the air. The temples of Angkor stand on them.',
      game: 'Worlds that once were warm and wet have it as a red crust at the surface. Aluminium lies under the iron crust; for nickel, look for red earth over peridotite.',
      exercise: {
        ask: 'The rock is granite on one side and peridotite, with its v marks, on the other. You want nickel.',
        picture: drawing(red(true)),
        answers: [
          { label: 'The hard crust on top', at: [140, 74], ok: false, why: 'No. That is mostly iron. The nickel was washed down from here.' },
          { label: 'The rotten rock over the peridotite', at: [270, 206], ok: true, why: 'Yes. The right rock below, and the depth where the washed-down nickel stops.' },
          { label: 'The rotten rock over the granite', at: [760, 196], ok: false, why: 'The right depth, the wrong rock. Granite has hardly any nickel to give. The red earth above it may be bauxite.' },
          { label: 'The fresh peridotite', at: [260, 370], ok: false, why: 'It has nickel, but far too thin. The rain has not worked here.' },
        ],
      },
      sources: [NICKEL_LATERITE, MODELS],
    },
    {
      id: 'uranium', title: 'Where red turns grey', about: 'Uranium at the end of the rust', ores: ['uranium', 'stormpearl'],
      picture: drawing(`${front(false)}${text(210, 318, 'red: water with air')}${text(850, 240, 'grey: no air')}${text(716, 160, 'uranium', 'start')}${text(500, 100, 'shale')}${text(500, 380, 'shale')}`),
      short: [
        'Uranium dissolves in water with air in it, and falls out where the air is used up. So rain can carry it out of granite or ash and far into a layer of <b>sandstone</b>.',
        'Where the water has passed, the sandstone is <b>red or yellow</b>, rusted. Where it has not, it is <b>grey</b>, with bits of old wood and pyrite. The uranium lies in a thin, curved front <b>exactly between them</b>.',
        'If your hole is red, go on in the direction the water flowed. If it is grey, go back.',
      ],
      more: [
        { head: 'The shape', text: 'Cut through, the front looks like a letter C, open towards the side the water came from. On a map it winds like a river, for kilometres. It is only metres wide, so you must close in on it: red, grey, then a hole in the middle between the two, and again.' },
        { head: 'It moves', text: 'As long as water flows, the front creeps on, dissolving behind and settling ahead, and gathers more on its way. Selenium often sits at its back edge and molybdenum in front of it: signs that you are close.' },
        { head: 'What it needs', text: 'Sandstone that lets water through, between two layers that do not. Something that eats the air: wood, pyrite, gas. And a source: granite, or volcanic ash with much glass.' },
        { head: 'Mining without a mine', text: 'Today most such uranium is not dug. Water with a little oxygen is pumped in through one well and out through another. It does the same as the rain did, only faster.' },
        { head: 'Safety', text: 'Weak ore is not dangerous to hold for a short time. The danger is in the dust and in the gas radon, which gathers in closed rooms and tunnels. Air them, wash your hands, keep no such stones in a bedroom.' },
      ],
      mines: [['Shirley Basin, Wyoming, USA', 'uranium; here the front was understood'], ['Gas Hills, Wyoming, USA', 'uranium'], ['Inkai, Kazakhstan', 'uranium by wells']],
      earth: 'A counter in the drill hole sees the front at once. Even behind it, a trace of rays remains in the red sand and tells that it once passed.',
      game: 'The front winds through sandstone on worlds that had water. The sandstone does not change its colour for you, so trust the counter in your survey, and close in with holes.',
      made: 'Storm pearls are our name for round balls of iron oxide that grow on the red side. The rover Opportunity found such “blueberries” on Mars. As jewels they are made up.',
      exercise: {
        ask: 'The water flowed along the arrows. Where do you put the next hole?',
        picture: drawing(front(true)),
        answers: [
          { label: 'In the red sandstone', at: [760, 230], ok: false, why: 'Too late. The front has passed here and taken its uranium along.' },
          { label: 'Where the red ends', at: [330, 230], ok: true, why: 'Yes. Here the water lost its air, and the uranium fell out.' },
          { label: 'Far away in the grey', at: [90, 230], ok: false, why: 'Too early. The water has not come this far. Go back towards the red.' },
          { label: 'In the shale above', at: [500, 96], ok: false, why: 'No. Water does not get through here. It only keeps the stream in the sandstone.' },
        ],
      },
      sources: [URANIUM, MODELS],
    },
  ],
};
