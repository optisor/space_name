import {
  GABBRO, GOSSAN, GRANITE, INTRUSION, LEUCOGRANITE, LIMESTONE, PERIDOTITE, PHYLLIC, POTASSIC, PROPYLITIC, SHALE, SILTSTONE, SKARN,
} from '../geology/materials';
import { arrow, below, between, COLD, drawing, flat, FLUID, GOLD, grains, hill, line, mirror, ORE, rock, shape, sky, text } from './art';
import { EPITHERMAL, HISHIKARI, MODELS, NICKEL, OROGENIC, PEGMATITE, PLATINUM, PORPHYRY, SKARN_WEB, SUPERGENE, VICTORIA } from './sources';
import type { Part } from './types';

export const BLANKET = '#4b5f8f';
const up = hill(150, 62), T = (q: boolean, s: string) => (q ? '' : s), side = (q: boolean, s: string) => (q ? mirror(s) : s);
const shell = (r: number, h: number, m: number) => `<polygon points="${500 - r},424 ${Array.from({ length: 31 }, (_, i) => 500 - r * h + (2 * r * h * i) / 30).map((x) => `${x.toFixed(0)},${up(x).toFixed(0)}`).join(' ')} ${500 + r},424" fill="${rock(m)}"/>`;
/** The hill of the copper chapter; its screen walks and drills it too. */
export const COPPER_HILL = `${sky()}${below(up, rock(SILTSTONE))}${shell(455, 0.87, PROPYLITIC)}${shell(290, 0.81, PHYLLIC)}${shape('M385 424L410 245Q500 150 590 245L615 424Z', rock(POTASSIC))}${between(up, flat(197), rock(GOSSAN), 384, 616)}${shape('M382 190Q500 200 618 190L612 216Q500 226 388 216Z', BLANKET)}${line('M0 204H1000', '#9fdcff', 2, 'stroke-dasharray="9 7" opacity=".75"')}`;
export const copperTop = up;

const rust = (q: boolean) => side(q, `${sky()}${below(hill(90, 26, 430, 260), rock(PHYLLIC))}${between(hill(90, 26, 430, 260), flat(205), rock(GOSSAN), 190, 690)}${shape('M205 205H672L650 262Q430 280 232 262Z', BLANKET)}${shape('M232 262Q430 280 650 262L690 424H190Z', rock(POTASSIC))}${line('M0 210H1000', '#9fdcff', 3, 'stroke-dasharray="10 8"')}
  ${T(q, [300, 420, 540].map((x) => arrow(x, 40, x, 60, COLD, 4) + arrow(x, 110, x, 190, '#fff', 4)).join(''))}`);
const skarn = (q: boolean) => side(q, `${sky()}${below(flat(70), rock(LIMESTONE), 0, 520)}${below(flat(70), rock(SHALE), 500, 1000)}${shape('M230 424Q250 150 500 140Q760 150 780 424Z', rock(INTRUSION))}${q ? '' : `${shape('M230 424Q250 150 500 140V104Q200 116 176 424Z', rock(SKARN))}${grains(290, 202, 14, 22, 10, ORE, 5)}${grains(231, 296, 12, 34, 14, ORE, 5)}${grains(380, 140, 70, 14, 16, ORE, 6)}`}`);
const tin = (q: boolean) => side(q, `${sky()}${below(flat(70), rock(SHALE))}${shape('M210 424Q240 200 470 180Q720 200 750 424Z', rock(LEUCOGRANITE))}${q ? '' : `${shape('M372 204Q470 160 580 206Q470 238 372 204Z', '#cfd6b4')}${grains(476, 204, 80, 14, 24, '#3a2a20', 5)}`}${[430, 452, 474, 496, 518].map((x) => line(`M${x} ${q ? 176 : 184}L${x + 14} 96`, '#f2f0ea', 4)).join('')}${line('M720 330Q800 300 880 250', '#f3dfe4', 13)}${line('M240 300Q170 270 110 200', '#f3dfe4', 11)}`);
const nickel = (q: boolean) => side(q, `${sky()}${below(flat(60), rock(GRANITE))}${shape('M80 90H930Q900 250 800 290Q740 316 690 372Q650 398 600 350Q520 280 420 300Q380 330 330 300Q200 270 80 90Z', rock(GABBRO))}${shape('M140 186H890Q860 264 800 290Q740 316 690 372Q650 398 600 350Q520 280 420 300Q380 330 330 300Q210 280 140 186Z', rock(PERIDOTITE))}${line('M170 222Q500 236 866 222', '#15171a', 9)}${q ? '' : `${shape('M612 356Q650 398 690 372L716 340Q650 346 596 344Z', ORE)}${shape('M336 303Q380 330 420 300Q380 300 336 303Z', ORE)}${line('M650 390L640 418M672 384L690 418', '#dfe6ef', 4)}`}`);
const veins = (q: boolean) => side(q, `<rect width="1000" height="420" fill="${rock(SHALE)}"/>${shape('M0 300Q300 250 560 330T1000 300V424H0Z', rock(PROPYLITIC))}${line('M-10 330C260 270 420 250 1010 90', '#14161c', 13)}${line('M330 262C360 190 420 170 440 100S500 30 520 -10', '#14161c', 5)}${line('M610 208C660 290 720 300 750 430', '#14161c', 5)}${line('M345 236C365 186 418 168 438 104', '#efe6cf', 22, 'opacity=".55"')}${line('M352 224C368 186 420 166 436 112', '#f7f5ee', 9)}${q ? '' : grains(402, 164, 26, 30, 16, GOLD, 5)}${line('M640 246C680 292 716 304 738 372', '#efe6cf', 18, 'opacity=".55"')}${line('M650 256C684 292 716 304 734 356', '#f7f5ee', 6)}`);
const spring = (q: boolean) => side(q, `${sky()}${below(flat(80), rock(SILTSTONE))}${shape('M360 80Q470 190 488 424H532Q540 190 660 80Z', rock(PHYLLIC))}${line('M510 78Q500 200 512 424', '#f7f5ee', 16)}${shape('M440 80Q510 52 590 80Z', '#d8d0bc')}${q ? '' : `${grains(508, 196, 9, 34, 18, GOLD, 4.5)}${grains(510, 298, 9, 40, 18, '#e9eef5', 4.5)}${grains(505, 94, 60, 9, 20, '#f3e04a', 5)}`}${line('M0 196H1000', '#9fdcff', 2, 'stroke-dasharray="9 7" opacity=".7"')}${[470, 515, 560].map((x) => line(`M${x} 48q8 -12 0 -22t0 -20`, '#ffffff99', 5)).join('')}`);

export const HEAT: Part = {
  title: 'Made by heat',
  chapters: [
    {
      id: 'copper', title: 'Copper under old volcanoes', about: 'Green, pale, rust, and then a drill', ores: ['copper', 'molybdenum', 'gold'],
      picture: drawing(`${COPPER_HILL}${text(500, 320, 'pink: copper')}${text(292, 320, 'bleached')}${text(150, 320, 'green')}${text(938, 196, 'old water level', 'end')}`),
      short: [
        'Under a volcano a stock of grey melt gets stuck a few kilometres down. Its water bursts out, cracks the rock into a million pieces and fills each crack with quartz and copper. The volcano is worn away later, and what was deep lies at the surface. This is a <b>porphyry copper</b> deposit.',
        'From outside to inside you cross rings: <b>green</b>, then <b>bleached</b> with much pyrite, then <b>pink</b> with the copper. On top there is often a <b>rusty cap</b>.',
        'Molybdenum, grey and soft like pencil lead, sits in a shell just outside the best copper. Gold, if there is any, sits in the core.',
      ],
      more: [
        { head: 'Big and poor', text: 'About 60 of every 100 tonnes of copper mined come from such deposits, and nearly two thirds of all known copper is in them. But the average ore had only 0.44% copper in 2008: four and a half kilos in a tonne of rock. They pay because a single one can hold billions of tonnes, close to the surface, in one pit.' },
        { head: 'Reading the cracks', text: 'The best sign besides the colours is the <b>stockwork</b>: thin quartz veins in all directions, crossing each other. Count how many you cross in a metre. The more there are, the closer you are to the middle.' },
        { head: 'How deep the world was cut', text: 'If little has been worn away, you stand on the bleached top and the copper is hundreds of metres below. If more is gone, the pink core is at the surface. If too much is gone, only the barren roots are left. The colour under your feet tells you which it is.' },
        { head: 'Neighbours', text: 'Porphyry stocks come in groups, often along a line. Next to them, where their fluids met limestone, there may be skarn, and above them veins with gold and silver. When you have found one, look around before you leave.' },
      ],
      mines: [['Bingham Canyon, USA', 'copper, molybdenum and gold from one of the largest pits there are'], ['Chuquicamata, Chile', 'copper'], ['Grasberg, Indonesia', 'copper with much gold']],
      earth: 'They lie along chains of volcanoes, where one plate dives under another: the Andes, the west of North America, the islands of the western Pacific. The green ring can reach some kilometres from the middle.',
      game: 'Same rings, same colours, only smaller: the green one is up to about two kilometres across. On young worlds the copper is deep, on old ones close to the surface.',
      exercise: { ask: 'Walk over the hill, look at the rock, and drill where you think the copper is closest to the surface.', walk: true, answers: [] },
      sources: [PORPHYRY, MODELS],
    },
    {
      id: 'rust', title: 'The rust on top', about: 'Why a poor surface can hide the best ore', ores: ['copper', 'gold', 'nickel'],
      picture: drawing(`${rust(false)}${text(430, 164, 'rust: the copper is washed out')}${text(436, 244, 'dark blanket: the richest')}${text(436, 350, 'ore as it was made')}${text(985, 200, 'old water level', 'end')}`),
      short: [
        'Rain and air rot sulfide ore. The iron stays behind as a red-brown, spongy crust, a <b>gossan</b>. The copper dissolves and sinks with the water.',
        'At the old <b>water level</b> it stops: no more air. There it settles on the ore that is already there and makes it several times richer. This dark blanket is often the first thing a copper mine digs.',
        'So if you test the rust and find almost no copper, <b>do not walk away</b>. The copper went down.',
      ],
      more: [
        { head: 'Four floors', text: 'From the top: the leached cap, rusty and nearly empty. Then, in some places, green and blue copper minerals such as malachite, still above the water. Then the blanket just under the old water level, with dark chalcocite. Below it the first ore, brassy chalcopyrite, as it was made.' },
        { head: 'A good rust and a bad one', text: 'Not all rust covers ore. Look for a crust with small square holes where pyrite cubes sat, with quartz in a net, with many colours: maroon, orange, yellow. Even, dull brown rust that follows a layer is often only iron from the soil.' },
        { head: 'Gold stays', text: 'Gold hardly dissolves. While everything around it is washed away, it stays in the rust and becomes richer. Many old gold mines began in a gossan and ended when they reached the fresh sulfide below.' },
        { head: 'The water level moves', text: 'The level that counts is the old one. Climate changes, valleys cut down, and the blanket may now lie far above the water of today, or in several steps.' },
      ],
      mines: [['Morenci, USA', 'copper from a thick blanket'], ['Escondida, Chile', 'copper from a blanket under a leached cap'], ['Voisey’s Bay, Canada', 'nickel; its rust can be seen from the air, but had been mapped as worthless']],
      earth: 'It needs air, water and time, so it is best in places that were wet and later dry, where little was worn away.',
      game: 'Only worlds that once had water have it. The rust shows at the surface; the blanket is a layer about twelve metres thick just under the old water level, and holds the best copper there is.',
      exercise: {
        ask: 'A test of the rust shows almost no copper. You have one hole. How deep do you go for the best ore?',
        picture: drawing(rust(true)),
        answers: [
          { label: 'Stay in the rust', at: [570, 140], ok: false, why: 'No. It has been washed out. It shows you where to dig, not what to dig.' },
          { label: 'Just under the old water level', at: [560, 240], ok: true, why: 'Yes. Everything that is missing above has settled here.' },
          { label: 'Far below, in the pink rock', at: [560, 370], ok: false, why: 'There is copper here, as much as the rock was born with. But you drilled through the better part on your way.' },
          { label: 'Beside it, in the bleached rock', at: [160, 250], ok: false, why: 'No. Here was pyrite but little copper, so there was nothing to wash down.' },
        ],
      },
      sources: [SUPERGENE, MODELS, NICKEL],
    },
    {
      id: 'skarn', title: 'Where melt meets limestone', about: 'Red garnet at the contact', ores: ['tungsten', 'copper', 'iron', 'tin'],
      picture: drawing(`${skarn(false)}${text(505, 310, 'melt')}${text(100, 200, 'limestone')}${text(850, 200, 'shale')}${text(306, 98, 'skarn with ore')}`),
      short: [
        'Limestone cannot stand hot, acid water. It fizzes away and takes silica, iron and metals in exchange. What grows in its place is <b>skarn</b>: heavy rock full of red-brown garnet and green pyroxene.',
        'The ore sits in a shell around the melt, only <b>on the side of the limestone</b>. On the side of the shale there is almost nothing.',
        'The melt decides the metal. Dark melt gives <b>iron</b>, porphyry gives <b>copper</b>, pale granite gives <b>tungsten and tin</b>.',
      ],
      more: [
        { head: 'Order from the melt outwards', text: 'Next to the melt there is mostly garnet, further out more pyroxene, and at the front, towards the marble, pale wollastonite and similar minerals. Garnet that turns from dark red to light, and then to pyroxene, tells you that you are walking away from the heat.' },
        { head: 'Marble shows the way', text: 'Before you see skarn, you see marble: limestone that was only heated. Marble in the middle of plain limestone means that there is a melt below or beside it.' },
        { head: 'Iron you can feel', text: 'Iron skarn is mostly magnetite. It is heavy, black, and pulls on a compass. Magnetite hardly weathers: it sticks out of the ground or lies about in blocks. Seen from the air with a magnetometer it is a strong, sharp spot.' },
        { head: 'Tungsten you cannot see', text: 'Scheelite, the tungsten ore of skarns, is white and looks like nothing. At night, under short ultraviolet light, it shines bright blue-white. Prospectors walk in the dark with a lamp.' },
      ],
      mines: [['Pine Creek, USA', 'tungsten'], ['Mactung, Canada', 'tungsten'], ['Iron Springs, USA', 'iron'], ['Cornwall, Pennsylvania, USA', 'iron, from 1742 to 1973']],
      earth: 'The word is an old one of Swedish miners, for the waste rock around the iron ore at Persberg. Skarns can be small, from metres to hundreds of metres, but rich.',
      game: 'Any body of melt that touches limestone can have a skirt of skarn. Which metal it holds follows the same rule. If a world has no limestone, look for none.',
      exercise: {
        ask: 'Bricks are limestone, dashes are shale. Where is the skarn?',
        picture: drawing(skarn(true)),
        answers: [
          { label: 'At the edge towards the dashes', at: [250, 290], ok: false, why: 'No. Shale does not react much. It is only baked hard here.' },
          { label: 'At the edge towards the bricks', at: [768, 290], ok: true, why: 'Yes. Hot fluid from the melt and limestone to react with: here grows garnet, and with it the ore.' },
          { label: 'In the middle of the melt', at: [500, 330], ok: false, why: 'No. The fluid came from here, but it dropped its metal where it met the limestone.' },
          { label: 'In the limestone, far away', at: [930, 160], ok: false, why: 'No. Too cold. Only fresh limestone. If you find marble, turn around: you have come closer to the melt.' },
        ],
      },
      sources: [SKARN_WEB, MODELS],
    },
    {
      id: 'tin', title: 'The last juice of pale granite', about: 'Tin and tungsten on top, lithium around', ores: ['tin', 'tungsten', 'lithium', 'uranium'],
      picture: drawing(`${tin(false)}${text(476, 320, 'pale granite')}${text(664, 128, 'white veins: tungsten, tin', 'start')}${text(476, 262, 'tin in the roof')}${text(870, 300, 'pegmatite: lithium')}`),
      short: [
        'When old mud and sand melt, they make a very pale granite with silver mica. As it freezes, water and all the atoms that fit nowhere gather <b>at the top of the dome</b>.',
        'There the granite is turned into glittering quartz and mica, <b>greisen</b>, with <b>tin</b> in it. White quartz veins shoot up into the roof, with <b>tungsten</b> and more tin.',
        'Some of the juice runs off into cracks, up to ten kilometres away, and grows giant crystals: <b>pegmatite</b>. The furthest ones have the <b>lithium</b>.',
      ],
      more: [
        { head: 'Giants', text: 'Pegmatite has the largest crystals on Earth. One spodumene, the main ore of lithium, was 14 metres long, one beryl 18 metres. The melt was so watery that atoms could travel far and find their crystal.' },
        { head: 'Walk outwards for lithium', text: 'Pegmatites lie in belts around their granite. The near ones have only quartz, feldspar and mica. Further out comes beryl, then tantalum, then lithium and cesium. If you find beryl, you are on the right road: go on, away from the granite. They are known as far as 10 km from it.' },
        { head: 'What the ores look like', text: 'Cassiterite, the tin ore, is brown to black, very heavy and hard. Wolframite, for tungsten, is black, heavy, in flat blades in white quartz. Spodumene is pale, in long flat laths, easily taken for feldspar. Lepidolite is a lilac mica, and nobody overlooks it.' },
        { head: 'Uranium', text: 'The same granites are rich in uranium. By itself it is too thin to dig. Where faults cut the granite, water has gathered it into veins.' },
        { head: 'Follow the river', text: 'Cassiterite is so hard and heavy that it collects in river gravel below such a granite. Much of the world’s tin has come from there, not from the rock.' },
      ],
      mines: [['Cornwall, England', 'tin and copper for thousands of years'], ['Greenbushes, Australia', 'lithium, tantalum and tin; about 70 million tonnes with 2.6% lithium oxide'], ['Tanco, Canada', 'lithium, cesium and tantalum; 105 kinds of minerals in one pegmatite']],
      earth: 'A middling lithium pegmatite has about 21 million tonnes of ore with 1.1% lithium oxide. Greenbushes is so well known because it has twice that grade.',
      game: 'Look for almost white granite. Tin lies in the bleached cap of its dome, tungsten in veins above it, lithium in pale walls that go off to the side. Uranium lies where faults pass close by.',
      exercise: {
        ask: 'You want tin. Where in and around this pale granite?',
        picture: drawing(tin(true)),
        answers: [
          { label: 'Deep in the middle', at: [520, 380], ok: false, why: 'No. This part froze first, and had not enough of anything. The good things went up.' },
          { label: 'At the top of the dome', at: [530, 200], ok: true, why: 'Yes. Water and rare metals gather under the roof. The white veins above it are the sign that something was under pressure here.' },
          { label: 'In the pale wall far to the side', at: [885, 246], ok: false, why: 'This is a pegmatite. Good for lithium and tantalum, seldom the best place for tin.' },
          { label: 'In the shale beside it', at: [100, 160], ok: false, why: 'No. Without a crack from the granite, nothing reached it.' },
        ],
      },
      sources: [PEGMATITE, MODELS],
    },
    {
      id: 'nickel', title: 'Heavy drops in dark melt', about: 'Look at the floor, and in its hollows', ores: ['nickel', 'pgm', 'chromium', 'iron', 'copper'],
      picture: drawing(`${nickel(false)}${text(480, 150, 'gabbro')}${text(300, 212, 'black seam: chromium')}${text(420, 272, 'peridotite')}${text(744, 402, 'nickel in the hollow', 'start')}`),
      short: [
        'Dark melt can hold only a little sulfur. If it takes up more, drops of <b>sulfide</b> form in it, like oil in water. They pull nickel, copper and platinum out of the melt, and they are heavy. They <b>sink</b>.',
        'So the ore lies on the <b>floor</b> of the body, and best where the floor has a <b>hollow</b>. The top is empty.',
        'Chromium and platinum come in thin layers that go on for kilometres. In the upper part of big bodies there are black layers of iron ore, magnetite.',
      ],
      more: [
        { head: 'Three textures', text: 'In the hollow itself the ore is massive: solid, bronze-coloured metal sulfide. Above it, crystals float in a net of sulfide. Further up only specks are left. If you drill down and the specks become more, go on.' },
        { head: 'What you see', text: 'Pyrrhotite is bronze and pulls weakly on a magnet, pentlandite is the nickel ore, chalcopyrite is brass-yellow copper ore. Typical grades are 0.5 to 3% nickel and 0.2 to 2% copper.' },
        { head: 'Below the floor', text: 'The last drops stayed liquid longest. Rich in copper, platinum and palladium, they were pressed into cracks of the rock below. When you reach the end of the dark rock, do not stop at the first metre of granite.' },
        { head: 'Platinum in a carpet', text: 'In the Bushveld in South Africa two layers, the Merensky Reef and the UG2, hold most of the platinum known. They are less than a metre or so thick, and run for a hundred kilometres and more. You can stand on such a layer and not see it: only tests of many samples show it.' },
        { head: 'Nickel at the surface', text: 'Old dark rock in the tropics gives nickel in another way. See the chapter on red earth.' },
      ],
      mines: [['Norilsk, Russia', 'nickel, copper and much of the world’s palladium'], ['Voisey’s Bay, Canada', 'nickel, found by two people who were looking for diamonds'], ['Bushveld, South Africa', 'platinum, chromium']],
      earth: 'The rule “look at the floor” came from Sudbury in Canada, where it was seen before 1900 that the ore lies in hollows below the dark rock. It has found mines on several continents.',
      game: 'Dark gabbro, olive peridotite in its lowest quarter, nickel in pools on the floor with one always in the deepest place. Platinum is in cracks below, chromium in a seam in the peridotite, iron in black layers in the upper gabbro.',
      exercise: {
        ask: 'Where do you drill to for nickel?',
        picture: drawing(nickel(true)),
        answers: [
          { label: 'The upper part of the dark rock', at: [500, 130], ok: false, why: 'No. Heavy drops sink. Up here you may find layers of iron, but no nickel worth it.' },
          { label: 'The high part of the floor', at: [520, 292], ok: false, why: 'You are on the floor, that is right. But the heavy liquid ran down from this rise.' },
          { label: 'The deepest hollow of the floor', at: [345, 362], ok: true, why: 'Yes. Everything heavy ended here. And look a little below it too, for platinum.' },
          { label: 'The granite outside', at: [900, 330], ok: false, why: 'No. The dark melt never was here. Only close under its floor can there be something in cracks.' },
        ],
      },
      sources: [NICKEL, PLATINUM, MODELS],
    },
    {
      id: 'gold', title: 'Gold, quartz and faults', about: 'Not the big fault, the small one beside it', ores: ['gold'],
      picture: drawing(`${veins(false)}${text(800, 196, 'the big fault')}${text(486, 60, 'side fault', 'start')}${text(464, 176, 'quartz and gold', 'start')}`),
      short: [
        'When mountains are pushed up, water is squeezed out of rock many kilometres down. It rises along <b>big faults</b> and carries a little gold.',
        'But the big fault is full of ground-up rock and lets everything pass. The gold is in the <b>smaller faults beside it</b>, up to a few kilometres away, in white <b>quartz veins</b>.',
        'Not all quartz has gold. Look for rusty holes in it, for grey or bluish bands, and for bleached rock at its side. Most of the gold is in short rich parts, the <b>shoots</b>.',
      ],
      more: [
        { head: 'Good quartz, bad quartz', text: 'Big, clean, milky quartz is mostly barren. Better is quartz in ribbons, with thin dark lines of the wall rock, with a greyish or bluish tint from very fine sulfides, with rust where these rotted out. The rock beside it has a pale strip with brown spots: iron carbonate that has rusted.' },
        { head: 'Arsenic shows the way', text: 'Gold is so rare that a sample may miss it. Arsenic comes with it, far more of it, and is easily measured. In these veins it is the best pathfinder. Handle such rock with care: arsenopyrite smells of garlic when struck, and it is poisonous.' },
        { head: 'Which rock?', text: 'Stiff rock breaks and makes room. Soft rock bends. So veins are best where a fault crosses from one into the other, and in rock with much iron, because iron takes the sulfur out of the water and the gold falls out with it.' },
        { head: 'Deep roots', text: 'These veins form from close to the surface down to 15 or 20 km. That is why some mines go down for kilometres and the ore does not end. Most formed in the middle, at 6 to 12 km. So you find them only where much has been worn away since: in old, deeply cut mountains.' },
        { head: 'By hand', text: 'Break a piece of quartz to powder and wash it in a pan. One bright yellow line at the edge, and you have a reason to look upslope. Look at the soil too: quartz chips on the ground mark a vein below.' },
      ],
      mines: [['Golden Mile, Kalgoorlie, Australia', 'gold beside a great shear zone'], ['Mother Lode, California, USA', 'veins along a belt nearly 200 km long'], ['Ballarat and Bendigo, Australia', 'gold in folded slate and sandstone']],
      earth: 'Gold ore is measured in grams for each tonne. A few grams pay in a large mine. You could walk past ten tonnes of good ore and not see a speck.',
      game: 'Old worlds with strong faults have these veins, on the smaller faults within about one and a half kilometres of a big one. The bleached strip beside them can be followed over the surface, and it rusts where there once was water.',
      exercise: {
        ask: 'This is a map. The thick line is a great fault, the thin ones are its side faults. Where do you sample first?',
        picture: drawing(veins(true)),
        answers: [
          { label: 'On the great fault', at: [270, 158], ok: false, why: 'The usual mistake. It was the pipe, not the trap. Ground-up rock, water, and mostly no gold.' },
          { label: 'On the side fault where it bends and turns white', at: [596, 160], ok: true, why: 'Yes. A side fault, a bend, thick quartz and a bleached strip: everything you want in one place.' },
          { label: 'In the green rock below', at: [900, 390], ok: false, why: 'No. There is no crack that leads here.' },
          { label: 'In the wide field between the faults', at: [140, 330], ok: false, why: 'No. Solid rock. Water could not come in.' },
        ],
      },
      sources: [OROGENIC, MODELS, VICTORIA],
    },
    {
      id: 'springs', title: 'Under old hot springs', about: 'Gold where the water boiled, silver below', ores: ['gold', 'silver', 'sulfur'],
      picture: drawing(`${spring(false)}${text(690, 74, 'old hot spring, sulfur', 'start')}${text(560, 186, 'gold: here it boiled', 'start')}${text(560, 304, 'silver', 'start')}${line('M352 122L430 122', '#fff', 2)}${text(344, 129, 'bleached by acid', 'end')}`),
      short: [
        'Beside volcanoes hot water rises through cracks and comes out as springs and geysers. On its way the pressure falls, and at a certain depth it <b>boils</b>.',
        'Boiling makes gold fall out at once. So the gold is in a <b>flat band</b> at that depth, along the crack, and seldom above or below. <b>Silver</b> lies deeper, then lead and zinc.',
        'At the surface you see bleached, crumbly rock, crusts of fine silica, and yellow <b>sulfur</b>.',
      ],
      more: [
        { head: 'How deep', text: 'These deposits form between the surface and about 1,500 metres below the water table, at 100 to 300 °C. The rich band is often only 200 to 500 metres high. If the ground has been worn down by more than that, the gold is gone, and you stand on silver, or on nothing.' },
        { head: 'Signs of boiling', text: 'Look for thin plates of calcite standing in all directions, or their shapes in quartz: they grow where water boils. Look for quartz in fine bands like an agate, and for rock broken to pieces and glued again: small steam explosions.' },
        { head: 'What stands above it', text: 'High in the system there is arsenic, antimony and mercury, and hardly any gold. If your samples from the surface are full of these three, you may be standing right above the rich band. Drill deeper before you give up.' },
        { head: 'Rich and small', text: 'Hishikari in Japan has more than 20 grams of gold in each tonne, where 3 grams is enough for many mines elsewhere. It was found by drilling below old veins that everybody thought were finished.' },
      ],
      mines: [['Hishikari, Japan', 'gold'], ['Comstock Lode, USA', 'silver and gold'], ['Guanajuato, Mexico', 'silver']],
      earth: 'They are near the surface and wear away quickly, so most are young: less than about 40 million years. Around living hot springs, gold is being laid down today.',
      game: 'Only young, volcanic worlds still have them. The gold lies within some fifty metres of the old boiling level, one to two and a half hundred metres down, at the same height all over the world. Silver is below it, sulfur in the bleached rock near the surface.',
      exercise: {
        ask: 'Little has been worn away here: the crust of the old spring is still there. Where is the gold?',
        picture: drawing(spring(true)),
        answers: [
          { label: 'In the crust of the spring', at: [492, 72], ok: false, why: 'Mostly not. You find silica, sulfur, arsenic and mercury here. They are the sign, not the ore.' },
          { label: 'In the vein, at the dashed line', at: [496, 196], ok: true, why: 'Yes. Here the water boiled and dropped its gold. A flat band: when you have found it in one vein, look at the same depth in the next.' },
          { label: 'In the vein, much deeper', at: [490, 370], ok: false, why: 'Too deep. There can be silver here, and below that lead and zinc.' },
          { label: 'In the fresh rock beside it', at: [800, 250], ok: false, why: 'No. Without a crack no water came through.' },
        ],
      },
      sources: [EPITHERMAL, HISHIKARI, MODELS],
    },
  ],
};
