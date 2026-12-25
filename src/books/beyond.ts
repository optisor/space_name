import {
  BASALT, BRECCIA, CRYO_ICE, GABBRO, GRANITE, GRAVEL, ICE_CRUST, ICY_ROCK, IMPACT_MELT, IRON_NICKEL, KIMBERLITE, METHANE_ICE, PALLASITE, PERIDOTITE, REGOLITH, SANDSTONE, SHALE, SILTSTONE, STAINED_ICE,
} from '../geology/materials';
import { arrow, below, between, COLD, drawing, flat, grains, line, mirror, ORE, RIVER, rock, shape, sky, SPACE, stone, text } from './art';
import {
  AMMONIA, EKATI, ENCELADUS, HELIUM, HYDRATE, HYDRATE2, IRONS, KIMBERLITE_WEB, MODELS, MOON_RARE, MOON_WATER, NICKEL, ODDS, PALLASITES, PALLASITES2, PEGMATITE, PORPHYRY, PROSPECT, PSYCHE, RARE_EARTH, RARE_EARTH2, SUDBURY, SUDBURY2,
} from './sources';
import type { Part } from './types';

const side = (q: boolean, s: string) => (q ? mirror(s) : s);
const pipe = `${sky()}${below(flat(80), rock(GRANITE))}${shape('M330 80H670Q600 200 560 424H450Q410 200 330 80Z', rock(KIMBERLITE))}${shape('M340 80Q500 122 660 80Z', RIVER)}${grains(500, 250, 70, 130, 34, '#b3202c', 5)}${grains(505, 260, 60, 120, 12, '#3fae5a', 5)}${grains(500, 240, 60, 120, 5, '#ffffff', 5)}${line('M676 74H980', '#a39477', 10)}${grains(820, 72, 140, 4, 24, '#b3202c', 4)}${arrow(700, 46, 860, 46, COLD)}`;
const trail = (() => {
  const pts: [number, number, number][] = [[90, 240, 1], [180, 180, 2], [190, 300, 2], [300, 235, 5], [410, 190, 9], [420, 285, 8], [540, 236, 17], [650, 215, 31], [660, 262, 26], [860, 170, 0], [870, 310, 0], [930, 240, 0], [330, 70, 0], [560, 80, 0], [560, 370, 0], [330, 380, 0]];
  return `<rect width="1000" height="420" fill="#5d6b4e"/>${shape('M700 200Q740 180 790 196Q820 230 790 262Q740 280 704 262Q686 230 700 200Z', RIVER)}${shape('M250 60Q300 30 340 60Q330 96 280 96Z', RIVER)}${shape('M820 350Q880 330 940 360Q900 392 840 384Z', RIVER)}${pts.map(([x, y, n]) => `<circle cx="${x}" cy="${y}" r="${n ? 13 + n * 0.5 : 11}" fill="${n ? '#b3202c' : '#2b2f27'}"/><text x="${x}" y="${y + 7}" text-anchor="middle" class="sm">${n}</text>`).join('')}${arrow(700, 392, 520, 392, '#d7f1ff')}`;
})();
const impact = (q: boolean) => side(q, `${sky()}${below(flat(110), rock(GRANITE))}${shape('M60 110Q160 330 320 332L352 372L396 334Q520 344 610 336L650 398L700 330Q880 300 940 110Z', rock(BRECCIA))}${shape('M130 120Q220 292 320 300L352 344L396 304Q520 314 610 306L650 372L700 300Q840 270 870 120Z', rock(IMPACT_MELT))}${shape('M130 120Q138 138 148 152H854Q866 134 870 120Z', '#1d1f24')}${q ? '' : `${shape('M324 306L352 344L392 308L352 318Z', ORE)}${shape('M616 316L650 372L692 312L650 334Z', ORE)}${line('M650 376L642 416M664 366L690 410M352 346L346 392', '#dfe6ef', 4)}`}`);
const moon = (q: boolean) => side(q, `<rect width="1000" height="420" fill="${SPACE}"/>${shape('M0 150H330Q350 150 360 132Q400 230 460 230Q520 230 560 132Q570 150 590 150H700L740 70Q770 250 840 250Q910 250 950 60L1000 90V424H0Z', rock(BASALT))}${shape('M0 150H330L330 176H0Z', '#4d5058')}${shape('M590 150H700L712 128L718 156L702 176H590Z', '#7b7d84')}${shape('M330 150Q350 150 360 132Q400 230 460 230Q520 230 560 132Q570 150 590 150V176Q570 172 560 160Q520 254 460 254Q400 254 360 160Q350 172 330 176Z', '#d8d6d0')}${shape('M772 200Q800 250 840 250Q884 250 912 194Q880 226 840 226Q800 226 772 200Z', '#8fb9cf')}<circle cx="70" cy="52" r="26" fill="#fff3c4"/>${[0, 1, 2].map((i) => arrow(120, 62 + i * 16, 210, 86 + i * 22, '#fff3c4', 3)).join('')}`);
const metal = `<rect width="1000" height="420" fill="${SPACE}"/><path d="M120 424Q150 60 500 40Q850 60 880 424Z" fill="${rock(BRECCIA)}"/><path d="M200 424Q240 130 500 116Q760 130 800 424Z" fill="${rock(PERIDOTITE)}"/><path d="M280 424Q320 210 500 200Q680 210 720 424Z" fill="${rock(PALLASITE)}"/><path d="M350 424Q380 274 500 266Q620 274 650 424Z" fill="${rock(IRON_NICKEL)}"/>`;
const ice = (q: boolean) => side(q, `<rect width="1000" height="420" fill="${SPACE}"/>${between(flat(70), flat(270), rock(ICE_CRUST))}${between(flat(170), flat(214), rock(METHANE_ICE), 0, 1000)}${between(flat(270), flat(352), '#1f5a86')}${below((x) => 340 + 8 * Math.sin(x / 60), rock(ICY_ROCK))}${shape('M236 70L262 270H300L268 70Z', rock(STAINED_ICE))}${line('M252 70L281 270', '#5a3a26', 6)}${shape('M640 340L652 90Q672 70 690 90L700 340Z', rock(CRYO_ICE))}${q ? '' : `${arrow(660, 330, 668, 210, '#e9fff8', 4)}${grains(672, 352, 50, 12, 12, '#ffffff', 5)}`}`);
const slope = `${sky()}${shape('M0 330Q240 300 420 190Q560 90 760 80Q900 84 1000 120V424H0Z', rock(SHALE))}${shape('M590 96L560 424H604L628 88Z', '#f2f0ea')}${shape('M0 314Q240 286 410 178Q500 108 588 86L592 98Q500 124 420 194Q250 304 0 334Z', '#8a7a5c')}${grains(520, 126, 40, 14, 14, '#f7f5ee', 7)}${grains(420, 184, 50, 16, 11, '#f7f5ee', 6)}${grains(290, 256, 70, 14, 7, '#f7f5ee', 5)}${shape('M0 330Q60 326 120 320L130 350Q60 356 0 356Z', RIVER)}`;
const streams = (() => {
  const L = (d: string, w: number) => line(d, RIVER, w), n = (x: number, y: number, v: number) => `<circle cx="${x}" cy="${y}" r="21" fill="#10151c" stroke="#fff" stroke-width="2"/><text x="${x}" y="${y + 6}" text-anchor="middle" class="sm">${v}</text>`;
  return `<rect width="1000" height="420" fill="#5d6b4e"/>${shape('M640 30Q800 10 960 60Q980 170 860 190Q700 190 640 30Z', '#6f7d5c')}${L('M30 220H330Q420 220 520 160T760 100T960 70', 13)}${L('M330 220Q450 270 560 330T900 380', 11)}${L('M560 330Q640 270 760 250T960 250', 8)}${L('M520 160Q560 90 600 20', 8)}${n(180, 220, 40)}${n(430, 200, 8)}${n(440, 262, 75)}${n(690, 116, 6)}${n(574, 78, 7)}${n(690, 356, 5)}${n(650, 268, 160)}${n(850, 248, 190)}${arrow(120, 182, 50, 182, '#d7f1ff')}`;
})();
const drill = (q: boolean) => side(q, `${sky()}${below(flat(90), rock(SILTSTONE))}${shape('M560 90L300 424H346L606 90Z', '#f2f0ea')}${q ? '' : `${line('M330 90L520 218', '#fff', 5)}${line('M452 90V260', '#ffd27a', 5)}${line('M640 90L420 372', '#ff9a8a', 5)}`}`);

export const RARE: Part = {
  title: 'Rare and strange',
  chapters: [
    {
      id: 'diamond', title: 'Pipes from the deep', about: 'Follow the red grains to a round lake', ores: ['corediamond'],
      picture: drawing(`${pipe}${text(500, 58, 'a lake')}${text(500, 330, 'blue ground')}${text(180, 260, 'old, cold granite')}${text(850, 116, 'red grains, carried away')}`),
      short: [
        'Diamond forms more than a hundred kilometres down, under very old land. Now and then a gassy melt shoots up from there and tears a pipe through the ground, shaped like a <b>carrot</b>. The rock in it is <b>kimberlite</b>, the “blue ground”.',
        'It is soft and rots, so at the surface you often find only a round hollow or a <b>lake</b>.',
        'Diamonds are far too rare to look for directly. Look for what comes along: <b>red garnet</b> and <b>bright green</b> diopside. Water and ice carry them away. Follow them back until they stop.',
      ],
      more: [
        { head: 'How rare', text: 'Between five and eight thousand such pipes and dikes are known. Only a small part has diamonds at all, and about one in a hundred is worth a mine. Even in a good one there is one part of diamond in several million parts of rock.' },
        { head: 'The great hunt', text: 'In the 1980s Chuck Fipke and Stewart Blusson followed such grains across northern Canada for about ten years, over 1,200 kilometres, against the direction in which the glaciers had carried them. In 1990 Fipke picked up a green diopside on a ridge at a round lake. Green diopside breaks quickly on a journey, so the pipe had to be close. The mine there, Ekati, opened in 1998.' },
        { head: 'Not every garnet', text: 'Red garnet comes from many rocks. The right one is chromium-rich, purplish red pyrope. In a laboratory its chemistry even tells whether the melt came through the depth where diamond is stable.' },
        { head: 'Old land', text: 'Good pipes stand in the oldest, thickest, coldest parts of continents, which have been quiet for more than a billion and a half years. In young mountains you need not look.' },
      ],
      mines: [['Kimberley, South Africa', 'diamonds; the rock has its name from here'], ['Ekati and Diavik, Canada', 'diamonds under round lakes'], ['Mir, Russia', 'diamonds']],
      earth: 'Most diamonds are one to three billion years old, much older than the pipe that brought them up.',
      game: 'Old, volcanic, rocky worlds can have one to three such pipes. The rock is blue-grey, and the pipe goes straight down, so if you hit it, dig along its middle.',
      made: 'Core diamonds are real diamonds in a real place. Only their size is made up.',
      exercise: {
        ask: 'A map. The numbers are red garnets found in each sample, the arrow shows how the old ice moved. Where is the pipe?',
        picture: drawing(trail),
        answers: [
          { label: 'Where the first grain was found', at: [90, 300], ok: false, why: 'No. This is the far end of the trail. Ice carried this one furthest.' },
          { label: 'In the middle of the trail', at: [480, 130], ok: false, why: 'No. The numbers still grow towards the right. Go on.' },
          { label: 'The lake where the grains stop', at: [748, 228], ok: true, why: 'Yes. On this side of the lake most grains, on the other side none. The source is where the trail begins, and a round lake fits a soft pipe.' },
          { label: 'The lake at the bottom right', at: [880, 350], ok: false, why: 'No. Also a round lake, but no grain ever came from it. Not every lake is a pipe.' },
        ],
      },
      sources: [KIMBERLITE_WEB, EKATI, MODELS],
    },
    {
      id: 'ree', title: 'Rare earths', about: 'Not so rare, but seldom gathered', ores: ['ree', 'titanium'],
      picture: drawing(`${sky()}${below(flat(120), rock(GRANITE))}${shape('M150 120Q250 60 330 120L306 424H200Z', rock(GABBRO))}${shape('M216 98Q246 84 276 100L266 424H232Z', '#e6d9b8')}${grains(250, 260, 14, 140, 26, '#c97b2a', 5)}${between(flat(98), flat(190), '#c98a62', 460, 700)}${grains(580, 160, 110, 22, 40, '#7a3f8f', 4)}${shape('M780 120Q860 170 960 120L960 150Q870 200 780 150Z', rock(GRAVEL))}${grains(870, 162, 70, 8, 22, '#2a2627', 5)}${text(250, 52, 'carbonatite')}${text(580, 84, 'rotten granite')}${text(870, 104, 'black sand')}`),
      short: [
        'Seventeen metals, all so alike that nature seldom keeps them apart. They are in your telephone, in strong magnets and in lamps. In plain rock there is as much of some of them as of copper. But they are seldom <b>gathered</b> in one place.',
        'Three places gather them: <b>carbonatite</b>, a strange melt that is mostly lime; <b>rotten granite</b> in hot, wet country; and <b>black sand</b> with monazite.',
        'They come with a little <b>thorium</b>. So a counter for rays finds them.',
      ],
      more: [
        { head: 'Melted lime', text: 'More than 500 bodies of carbonatite are known, and only four were being mined for rare earths when the US Geological Survey counted: Bayan Obo, Maoniuping and Dalucao in China, and Mountain Pass in California. The ore is bastnäsite, a honey-brown mineral that is three quarters rare-earth oxide.' },
        { head: 'How to know it', text: 'Carbonatite looks like marble and fizzes like marble. But it stands as a pipe or in walls inside old, hard land, there is no limestone around, and the rock beside it has been changed to blue-green and pink. Marble with black mica, magnetite and apatite in the wrong place: take a sample.' },
        { head: 'Clay that holds on', text: 'In the south of China rain has rotted granite, and its clay holds the rare earths so loosely that salty water washes them out. The grade is tiny, but it is easy, and it is the world’s chief source of the heavy ones, which are the most wanted.' },
        { head: 'On the Moon', text: 'The last melt of the young Moon took all that fitted nowhere: potassium (K), rare earths (REE), phosphorus (P). It is called KREEP. The chapter on the Moon tells where it is.' },
      ],
      mines: [['Bayan Obo, China', 'the largest known'], ['Mountain Pass, USA', 'rare earths from carbonatite']],
      earth: 'Their name is old and wrong: they are neither rare nor earths. What is hard is parting them from each other, cleanly.',
      game: 'There are no carbonatites. You find rare earths in old river gravel, and on dry, old worlds without water in one layer of old lava or broken rock.',
      exercise: {
        ask: 'Your counter clicks in four places. Which one is worth a closer look for rare earths?',
        answers: [
          { label: 'Plain granite, evenly a little', stone: stone(0xc9a79c, 'grains', '#f3ece4', '#3a3433'), ok: false, why: 'Normal. All granite gives off a few rays, from potassium, uranium and thorium.' },
          { label: '“Marble” with black mica, a pipe in old granite', stone: stone(0xe6d9b8, 'grains', '#f7f0dc', '#2a2627'), ok: true, why: 'Yes. Lime where no limestone belongs, shaped like a pipe, and it clicks: this may be carbonatite.' },
          { label: 'Black shale, thin layers', stone: stone(0x34363c, 'sheets'), ok: false, why: 'Black shale holds some uranium, that is what clicks. Rare earths are not gathered here.' },
          { label: 'White salt', stone: stone(0xefeae6, 'glass'), ok: false, why: 'If salt clicks, it is potassium: potash! A good find, but another chapter.' },
        ],
      },
      sources: [RARE_EARTH, RARE_EARTH2, MODELS],
    },
    {
      id: 'impact', title: 'Struck from above', about: 'Ore in the floor of a giant crater', ores: ['nickel', 'pgm', 'copper', 'moonglass'],
      picture: drawing(`${impact(false)}${text(500, 100, 'glass on top')}${text(500, 230, 'a sea of melted rock')}${text(150, 330, 'broken rock', 'middle')}${text(724, 392, 'nickel in a hollow', 'start')}`),
      short: [
        'A rock some ten kilometres wide falls from the sky. In a moment it digs a hole as wide as a small country and <b>melts</b> thousands of cubic kilometres of ground.',
        'The melt lies in the crater like a lake and cools for a very long time. As in every dark melt, heavy drops of <b>sulfide sink</b>. They gather in the <b>hollows of the floor</b>, with nickel, copper and platinum.',
        'On top, where it cooled fast, the melt became <b>glass</b>.',
      ],
      more: [
        { head: 'Sudbury', text: 'This happened in Canada 1.85 billion years ago. The crater was about 200 kilometres wide or more. What is left of the melt sheet is 1.5 to 5 kilometres thick, and at its base, in funnels of the old crater floor, lies one of the largest nickel fields there are.' },
        { head: 'Veins and dikes', text: 'From some hollows, dikes of melt lead outwards through the broken rock, for kilometres. There is ore in them too, where they become wider. And the copper-rich last liquid was pressed into cracks below: thin veins, very rich in copper, platinum and palladium.' },
        { head: 'How to know a crater', text: 'Round shape alone proves nothing. Shatter cones do: rock split into cones with lines like a horse’s tail, all pointing to the middle. So do rocks made of sharp pieces of everything, and quartz with fine crossing lines under a microscope.' },
        { head: 'It was not the visitor', text: 'The metal did not fall from the sky. It came almost all from the ground that was melted.' },
      ],
      mines: [['Sudbury, Canada', 'nickel, copper, platinum metals']],
      earth: 'Nearly two hundred impact craters are known on Earth. Weather and moving plates have wiped out the rest.',
      game: 'Old, dry worlds with many craters can have a buried sheet of melt. Nickel lies only in the hollows of its base, platinum in veins below them.',
      made: 'Moon glass as a precious thing is made up. Glass from impacts is real, and there are beads of it in every handful of lunar soil.',
      exercise: {
        ask: 'The dark mass is frozen impact melt. Where is the nickel?',
        picture: drawing(impact(true)),
        answers: [
          { label: 'In the glass on top', at: [500, 136], ok: false, why: 'No. It froze first, before anything could sink.' },
          { label: 'On the smooth floor', at: [480, 312], ok: false, why: 'There may be a little everywhere at the base. But the liquid ran on, to the lowest places.' },
          { label: 'In the deep hollow', at: [350, 352], ok: true, why: 'Yes. The deeper hollow gathers more. Afterwards look in the cracks below it, for platinum.' },
          { label: 'In the granite outside', at: [950, 380], ok: false, why: 'No, unless a dike of melt leads there from the crater.' },
        ],
      },
      sources: [SUDBURY, SUDBURY2, NICKEL],
    },
  ],
};

export const WORLDS: Part = {
  title: 'Other worlds',
  chapters: [
    {
      id: 'moon', title: 'The Moon and dry worlds', about: 'Dust that has soaked up the Sun', ores: ['helium3', 'titanium', 'iron', 'water', 'ree'],
      picture: drawing(`${moon(false)}${text(160, 212, 'old dark dust')}${text(460, 292, 'young crater')}${text(842, 300, 'never any sun: ice')}${text(230, 60, 'solar wind', 'start')}`),
      short: [
        'No water, no air, no moving plates: most of the chapters before this one do not apply. There are no quartz veins and no river gold here. What there is came from <b>lava, impacts and the Sun</b>.',
        'The <b>dark plains</b> are lava, and their dust is rich in ilmenite: titanium and iron. The Sun has blown gas into this dust for billions of years. The older the dust and the more ilmenite, the more <b>helium-3</b> it holds.',
        '<b>Water ice</b> can lie where the Sun never shines, in deep craters at the poles.',
      ],
      more: [
        { head: 'How little helium', text: 'On average there are about 4 parts of helium-3 in a billion parts of dust, 10 to 20 in the best places. For one kilogram you would have to heat more than a hundred thousand tonnes of dust. Nobody has a use for it yet that would pay for that.' },
        { head: 'Old dust, young dust', text: 'Small impacts turn the dust over again and again. Old dust is dark, fine and full of tiny glass. A young crater throws up fresh, bright rock from below: it has not been in the Sun for long, and holds little gas. So avoid bright rays and rims.' },
        { head: 'The ice was found', text: 'In 2009 NASA let a spent rocket stage fall into the crater Cabeus near the south pole and flew through the cloud. The dust there was about 5.6% water ice, give or take 3.' },
        { head: 'KREEP', text: 'The Moon was molten once. The last bit of melt, with all that fitted nowhere, was left between crust and mantle: potassium, rare earths, phosphorus, and also uranium and thorium. Most of it lies under the western part of the near side. Orbiters find it by the rays of thorium.' },
        { head: 'Iron for nothing', text: 'Impacts leave tiny grains of metallic iron in the dust. A magnet picks them up. Not much, but it is there without a furnace.' },
      ],
      mines: [],
      earth: 'People have brought back 382 kilograms of the Moon with Apollo. Much of what is known about the Moon comes from those stones.',
      game: 'The dust holds helium-3 only in its uppermost four metres, less in young craters. Titanium is in dust over dark lava, iron grains elsewhere, rare earths in one layer below.',
      exercise: {
        ask: 'You are here for helium-3. Where do you scrape?',
        picture: drawing(moon(true)),
        answers: [
          { label: 'The young bright crater', at: [540, 226], ok: false, why: 'No. This rock came up from below not long ago. The Sun has hardly touched it.' },
          { label: 'The old dark plain', at: [840, 142], ok: true, why: 'Yes. Dark means ilmenite, which holds the gas best, and it has lain in the Sun for a very long time. Only the top metres.' },
          { label: 'The dark crater at the pole', at: [160, 214], ok: false, why: 'Here you may find water ice, which can be worth more. But nobody has measured helium in such a place, and the solar wind blows past above it.' },
          { label: 'Deep in the solid lava', at: [780, 360], ok: false, why: 'No. The gas went only as far as the dust was turned over.' },
        ],
      },
      sources: [HELIUM, MOON_WATER, MOON_RARE],
    },
    {
      id: 'metal', title: 'The heart of a broken world', about: 'Metal asteroids, and gems in metal', ores: ['nickel', 'pgm', 'iron', 'water', 'voidcrystal', 'chromium'],
      picture: drawing(`${metal}${text(500, 340, 'metal core')}${text(500, 246, 'metal and olivine')}${text(500, 166, 'olive-green rock')}${text(500, 88, 'broken rock')}`),
      short: [
        'When a small world melts, the metal <b>sinks to the middle</b>. Later a collision may break it apart, and pieces of its heart fly around the Sun for ever. Some fall on us: <b>iron meteorites</b>.',
        'They are iron with 5% to more than 20% <b>nickel</b>, and with more <b>platinum metals</b> than nearly any rock on Earth. All these metals love iron, and went down with it.',
        'In some, green <b>olivine</b> crystals sit in the metal like raisins in a cake. They are called pallasites.',
      ],
      more: [
        { head: 'A pattern no one can fake', text: 'Cut an iron meteorite, polish it, put acid on it: long crossing bands appear. They are two kinds of metal, one poor in nickel (kamacite) and one rich in it (taenite). They part only if the metal cools by a few degrees to some thousands of degrees in a million years, deep inside a body. No furnace can wait that long.' },
        { head: 'Where do pallasites come from?', text: 'Long it was taught that they are the border between the metal core and the olivine rock above. It is a good first picture. But some have a magnetic memory that could not form so hot and deep, and now many researchers think that a collision pressed liquid metal into the rock. It is not settled.' },
        { head: 'Why the Earth is poor in gold', text: 'The Earth did the same. Nearly all of its gold and platinum sank to the core, where nobody can reach it. What we dig is a small rest.' },
        { head: 'Soon we will know more', text: 'The probe Psyche is on its way to an asteroid of the same name, which seems to have much metal. It should arrive in 2029.' },
      ],
      mines: [],
      earth: 'A stone that is much too heavy, has a dark thin crust and pulls on a magnet may be a meteorite. Most such stones are slag or magnetite, though. File a corner: shining metal inside is a good sign.',
      game: 'A metal asteroid has a coat of broken rock with some ice in it, then the zone with olivine, then the metal. Nickel is in bands of the metal, platinum metals from about 250 metres down.',
      made: 'Void crystal is made up as a jewel. It stands for large, clear olivine from the zone where metal and rock meet. Olivine of that quality is real and is called peridot.',
      exercise: {
        ask: 'Four pieces of one broken world. Which tells you that its metal core is close?',
        answers: [
          { label: 'Black, crumbly, rich in carbon', stone: stone(0x2f2a28, 'pebbles', '#5a5450', '#1b1817'), ok: false, why: 'No. Such stone never melted. It is from a cold outer part, or from another body. But it may hold water.' },
          { label: 'Dark, fine lava', stone: stone(0x3d4350, 'fine'), ok: false, why: 'No. That is from the crust, the furthest from the core.' },
          { label: 'Green crystals in metal', stone: stone(0x9a9ca0, 'gems', '#a3b83c'), ok: true, why: 'Yes. Rock from above the core and metal from the core in one piece.' },
          { label: 'Sharp pieces of many rocks', stone: stone(0x7d7468, 'bits', '#a59a8a', '#4a443c'), ok: false, why: 'No. Rubble from the surface, glued together by impacts.' },
        ],
      },
      sources: [IRONS, PALLASITES, PALLASITES2, PSYCHE],
    },
    {
      id: 'ice', title: 'Worlds of ice', about: 'Colours in the ice are the ore', ores: ['water', 'methane', 'salts', 'ammonia', 'frostopal'],
      picture: drawing(`${ice(false)}${text(270, 54, 'brown line: salt')}${text(480, 120, 'clean ice: water')}${text(480, 200, 'methane in ice')}${text(670, 54, 'green: ammonia')}${text(480, 312, 'the sea below')}${text(480, 392, 'rock')}`),
      short: [
        'On some moons ice is the rock, and water is the lava. Under kilometres of ice there is a sea, warm enough to stay liquid.',
        'Where the ice cracks, sea water rises and freezes. It leaves <b>salts</b>, seen from space as <b>rust-brown lines</b>. So for salt, follow the cracks. For clean water, stay away from them.',
        '<b>Methane</b> hides in the ice itself: each litre of such ice holds a great deal of gas. <b>Ammonia</b> keeps water liquid down to about minus 97 °C, so it rises furthest.',
      ],
      more: [
        { head: 'Ice that burns', text: 'In a gas hydrate, or clathrate, water has frozen into tiny cages, each with a molecule of gas inside. One cubic metre gives off about 164 cubic metres of gas. It forms where it is cold and the pressure is high. On Earth it lies below the sea floor, mostly in water deeper than 300 to 500 metres, and under frozen ground in the Arctic. If the pressure falls, it falls apart. So do not store it warm.' },
        { head: 'Brown lines', text: 'Europa, a moon of Jupiter, is crossed by thousands of kilometres of double ridges with brown edges. The colour is thought to be salt from the sea below, changed by radiation.' },
        { head: 'Warm springs under the ice', text: 'The moon Enceladus sprays its sea into space through cracks at its south pole. The probe Cassini flew through and found ice, salts, methane, ammonia, and tiny grains of silica. Such grains form when water of about 90 °C or more has touched rock, and then cools. So there may be hot springs on its sea floor.' },
        { head: 'Antifreeze', text: 'A third of ammonia in water lowers the freezing point to about 176 kelvin, minus 97 °C. Such a melt is thick, and creeps up through cracks like a slow lava. That is called cryovolcanism.' },
      ],
      mines: [],
      earth: 'Gas hydrate has been test-drilled in Japan, China, Canada and Alaska. Nobody has made it pay for long yet.',
      game: 'Clean water is in the bands of clear crust, methane in the grey porous layers, salt within a few metres of cracks, ammonia in greenish walls.',
      made: 'Frost opal is made up as a jewel. It stands for silica, the stuff of real opal, which warm water leaves where it touches the rock below the ice.',
      exercise: {
        ask: 'You need salt. Where do you cut into the ice?',
        picture: drawing(ice(true)),
        answers: [
          { label: 'In the clear ice', at: [470, 116], ok: false, why: 'No. When water freezes slowly, it pushes the salt out. This is the purest water you can find.' },
          { label: 'Along the brown line', at: [736, 130], ok: true, why: 'Yes. Sea water froze in this crack, and its salt stayed.' },
          { label: 'In the greenish wall', at: [332, 160], ok: false, why: 'That is ammonia. Useful for fertilizer and as antifreeze, but not salt.' },
          { label: 'In the grey layer', at: [560, 192], ok: false, why: 'That is methane hydrate. Fuel, if you keep it cold until you need it.' },
        ],
      },
      sources: [HYDRATE, HYDRATE2, ENCELADUS, AMMONIA],
    },
  ],
};

export const FIELD: Part = {
  title: 'In the field',
  chapters: [
    {
      id: 'signs', title: 'Follow the signs', about: 'From a pebble in a stream to the vein', ores: ['gold', 'tin', 'copper', 'corediamond'],
      picture: drawing(`${slope}${text(700, 60, 'the vein is here')}${text(520, 190, 'much quartz', 'start')}${text(330, 300, 'less', 'start')}${text(170, 384, 'one pebble in the stream')}${arrow(170, 292, 330, 210, '#7ff3ff')}`),
      short: [
        'Ore is small, and the land is large. But everything falls <b>downhill</b>. A vein sheds pieces, the pieces roll into the stream, the stream carries them to the river. So a sign can be a hundred times bigger than the ore.',
        'Go backwards. Test the <b>stream</b>: one sample speaks for all of the land above it. At each fork test <b>both arms</b> and follow the better one. Where the sign suddenly ends, you have passed it: leave the water and search the <b>slope above</b>.',
        'Then test the soil along a line, every few steps, until you stand on it.',
      ],
      more: [
        { head: 'Float', text: 'Loose pieces of ore are called float. Sharp edges mean that it comes from close by, round ones that it has travelled. On a slope the pieces lie in a fan, whose tip points up to the source.' },
        { head: 'Pathfinders', text: 'Some elements travel further, or are easier to find, than the metal you want. Arsenic for gold in quartz. Arsenic, antimony and mercury over old hot springs. Molybdenum around copper. Tin, boron and fluorine around tin granite. Red garnet for diamond.' },
        { head: 'What is much?', text: 'A number alone says nothing. Take many samples and learn what is normal here. What counts is a value several times higher than its neighbours, and best of all several such values side by side. One single high value is often a mistake. Go back and take it again.' },
        { head: 'Write it down', text: 'Number every bag at the place where you fill it. Note where, what rock, which colour, how steep. Note also where you found nothing: next year you will be glad of it. Most mistakes in prospecting are made with a pencil, not with a hammer.' },
        { head: 'Plants and animals', text: 'Bare spots in a forest, or one kind of flower where nothing else grows, can mean metal in the soil. Termites and burrowing animals bring up samples from below for nothing.' },
        { head: 'Three rules', text: 'Ask for permission. Never enter old mines: bad air, rotten wood and water kill. Tell somebody where you go and when you will be back.' },
      ],
      mines: [['Ekati, Canada', 'found by following grains for ten years']],
      earth: 'All of this you can do yourself with a pan, a hammer, a notebook and a map. The geologic maps of many countries are free on the web, and they save you years.',
      game: 'Bleached, green and rusty strips in the ground are your float. Gravel in old channels tells which veins a world has. A survey gives the suspects; the signs tell you which one is right.',
      exercise: {
        ask: 'Numbers are arsenic in the mud of streams, and the water flows to the left. Where do you go next?',
        picture: drawing(streams),
        answers: [
          { label: 'Up the main river', at: [780, 56], ok: false, why: 'No. 8, 7 and 6 are normal here. The sign does not come from this side.' },
          { label: 'Up the lower arm to the right', at: [840, 330], ok: false, why: 'Right at the first fork, wrong at the second: this arm has only 5.' },
          { label: 'Up the middle arm', at: [940, 210], ok: true, why: 'Yes. 40, then 75, then 160, then 190: at each fork the larger number, and it still grows. Go on until it drops, then search the slope.' },
          { label: 'Dig here, where the rivers meet', at: [300, 150], ok: false, why: 'No. Here all waters are mixed. The 40 only says that something is somewhere above.' },
        ],
      },
      sources: [PROSPECT, MODELS, EKATI],
    },
    {
      id: 'drill', title: 'Where to drill, and what it is worth', about: 'Angles, tonnes and grades', ores: ['iron', 'aluminium', 'copper', 'gold'],
      picture: drawing(`${drill(false)}${text(250, 74, 'across: good', 'middle')}${text(470, 74, 'down: misleading')}${text(700, 74, 'along: useless')}${text(270, 400, 'the vein', 'end')}`),
      short: [
        'A hole is dear, so think first. Never drill straight down because it is easy. Drill <b>across</b> the thing: start on the side towards which it leans, and slant back to meet it.',
        'The length of ore in the core is not its thickness. A hole that runs <b>along</b> a vein shows ten metres of ore where there is one.',
        'Then count: <b>volume × weight × grade</b>. Poor ore in great mass, close to the surface, beats rich ore in small crumbs. Two holes are not a mine. The third often shows that the first was luck.',
      ],
      more: [
        { head: 'True thickness', text: 'True thickness = length in the core × sine of the angle between hole and vein. Square to it, sine is 1 and you see the truth. At 30° the core shows twice what is there, at 10° nearly six times.' },
        { head: 'What is a usual grade?', text: 'Iron: 56 to 65% in rich ore. Bauxite: about 30 to 54% alumina. Nickel: 0.5 to 3%. Lithium: 1.1% oxide in a middling pegmatite. Copper: 0.44% in the average porphyry. Gold: around 3 grams in a tonne can be enough. Diamond: a tenth to six tenths of a gram in a tonne. The rarer the metal, the less you need.' },
        { head: 'A sum', text: 'A vein 200 metres long, 100 deep and 2 thick is 40,000 cubic metres. Rock of this kind weighs about 2.7 tonnes for each of them: 108,000 tonnes. With 5 grams of gold in each, that is 540 kilograms of gold. Not all of it can be won.' },
        { head: 'The line that decides', text: 'Cut-off grade is what the ore must hold to pay for digging, carrying and melting it. When the price rises, the cut-off falls, and yesterday’s waste becomes ore. So the size of a deposit is partly geology and partly the price.' },
        { head: 'Be ready to be wrong', text: 'As a rule of thumb, of a thousand projects one becomes a mine, and of the first ideas far fewer. Good prospectors are not always right. They find out cheaply that they are wrong, and go on to the next place.' },
      ],
      mines: [],
      earth: 'Drill cores are kept for decades, in long boxes. Many mines were found by somebody who looked again at old core with a new idea.',
      game: 'Your holes show each block they pass, with its ore. Put a second hole beside the first to learn which way a vein leans, before you bring the big machines.',
      exercise: {
        ask: 'The white vein dips steeply. From which place, and in which direction, do you drill?',
        picture: drawing(`${drill(true)}${arrow(300, 60, 392, 122, '#9aa7bd')}${arrow(700, 60, 610, 122, '#7ff3ff')}${arrow(420, 40, 420, 108, '#9aa7bd')}`),
        answers: [
          { label: 'From the left, slanting right', at: [286, 40], ok: false, why: 'No. The vein leans the same way as this hole. You would run beside it or along it, and learn nothing about its thickness.' },
          { label: 'Straight down on the outcrop', at: [420, 26], ok: false, why: 'No. You are in the vein for a few metres and then below it, in plain rock.' },
          { label: 'From the right, slanting left', at: [716, 40], ok: true, why: 'Yes. The vein comes towards you underground, and the hole meets it nearly square. The length in the core is nearly the true thickness.' },
        ],
      },
      sources: [ODDS, PORPHYRY, PEGMATITE, NICKEL, MODELS],
    },
  ],
};
