/** Small drawings of what each drill and each exam asks for: 160 × 96. */

type Look = readonly [sx: number, sy: number, colour: string];
const LANDERS: Readonly<Record<string, Look>> = { basic: [1, 1, '#c8a040'], scout: [0.8, 0.8, '#4fb4e0'], needle: [0.62, 1.3, '#d8574a'], crew: [1.15, 1, '#5cc08a'], bulldog: [1.35, 0.85, '#d98a2e'], hauler: [1.5, 1.1, '#8b7bd0'] };
const HERS: Readonly<Record<string, Look>> = { standard: [1, 1, '#35a0c0'], ox: [0.95, 1.35, '#d98a2e'], clipper: [1.25, 0.65, '#d8574a'], freighter: [1.15, 1.1, '#8b7bd0'], carrier: [1.1, 1.5, '#5cc08a'] };
/** The ships about their middle; `turn`: degrees. */
const lander = (x: number, y: number, k = 1, turn = 0, id = 'basic') => {
  const [sx, sy, c] = LANDERS[id];
  return `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k * sx} ${k * sy})"><path d="M-9 -4L-6 -15H6L9 -4V4H-9Z" fill="#dfe5ec"/><path d="M-9 -4H9V4H-9Z" fill="${c}"/><path d="M-8 4L-13 13M8 4L13 13M-16 13H-10M10 13H16" stroke="#8a929e" stroke-width="2.4" fill="none"/></g>`;
};
const her = (x: number, y: number, k = 1, turn = 0, id = 'standard') => {
  const [sx, sy, c] = HERS[id];
  return `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k * sx} ${k * sy})"><path d="M24 0L14 -5H-14V5H14Z" fill="#dfe5ec"/><path d="M-10 -9H6V-5H-10ZM-10 5H6V9H-10Z" fill="${c}"/><path d="M-14 -4L-20 -7V7L-14 4Z" fill="#8a929e"/></g>`;
};
const ground = (c: string, y = 78) => `<path d="M0 ${y}Q30 ${y - 7} 60 ${y}T120 ${y}T160 ${y - 3}V96H0Z" fill="${c}"/>`;
const flame = (x: number, y: number, turn = 0, l = 16) => `<path d="M-4 0L0 ${l}L4 0Z" transform="translate(${x} ${y}) rotate(${turn})" fill="#ffb060"/>`;
const arrow = (d: string, c = '#7ff3ff') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="3" stroke-dasharray="5 5"/>`;
const ball = (x: number, y: number, r: number, c: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const MOON = '#8f8a7e', ICE = '#9cc3d8', STORM = '#7a5a94', GIANT = '#c0703a', ROCK = '#9a7b5e', GREEN = '#4fd27a', WARM = '#ffb060', RED = '#ff5a4f';
const station = (x: number, y = 46, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})" fill="none" stroke="#dfe5ec" stroke-width="4"><circle r="17"/><path d="M0 -17V17M-17 0H17" stroke-width="2"/></g>`;
const cross = (x: number, y: number) => `<g fill="none" stroke="#7ff3ff" stroke-width="2.5"><circle cx="${x}" cy="${y}" r="9"/><path d="M${x - 17} ${y}h6M${x + 11} ${y}h6M${x} ${y - 17}v6M${x} ${y + 11}v6"/></g>`;
const pad = (x: number, y = 77, w = 18) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="4" fill="none" stroke="${GREEN}" stroke-width="3"/>`;
const light = (x: number, h = 76) => `<path d="M${x} 6V${h}" stroke="#7ff3ff" stroke-width="5" opacity=".8"/>`;
const gate = (x: number, y: number) => `<ellipse cx="${x}" cy="${y}" rx="6" ry="14" fill="none" stroke="#59d8ff" stroke-width="3"/>`;
const band = (a: number, b: number) => `<path d="M14 ${a}H146M14 ${b}H146" stroke="${GREEN}" stroke-width="2" stroke-dasharray="6 5"/>`;
const wind = (x: number, y: number) => `<path d="M${x} ${y}h40M${x + 8} ${y + 11}h44M${x - 2} ${y + 22}h34" stroke="#c79aff" stroke-width="3" stroke-linecap="round"/>`;
const walls = `<path d="M0 22L44 28L56 88H104L114 26L160 20V96H0Z" fill="${STORM}"/>`;
const slope = (y: number) => `<path d="M0 ${y + 24}L70 ${y + 14}L160 ${y - 16}V96H0Z" fill="${GIANT}"/>`;
const load = (x: number, y: number, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="M0 0V9" stroke="#cfd8e3" stroke-width="2"/><rect x="-9" y="9" width="18" height="10" rx="2" fill="#d9b45a"/></g>`;
const gauge = (share: number, c: string) => `<rect x="12" y="11" width="66" height="12" rx="4" fill="#2b3442"/><rect x="12" y="11" width="${66 * share}" height="12" rx="4" fill="${c}"/>`;
const clock = (x: number, y: number) => `<g fill="none" stroke="${WARM}" stroke-width="3"><circle cx="${x}" cy="${y}" r="11"/><path d="M${x} ${y - 6}V${y}L${x + 5} ${y + 3}"/></g>`;
const turnRound = (x: number, y: number) => `<path d="M${x - 22} ${y}A22 22 0 0 1 ${x + 22} ${y}M${x + 15} ${y - 6}L${x + 22} ${y + 1}L${x + 27} ${y - 8}" fill="none" stroke="#7ff3ff" stroke-width="3"/>`;
/** The tail with its holds, hanging behind the Freighter. */
const tail = (x: number, y: number, bend: number) => `<path d="M${x} ${y}q-16 ${bend * 0.3} -30 ${bend}" fill="none" stroke="#cfd8e3" stroke-width="3"/><rect x="${x - 42}" y="${y + bend - 7}" width="14" height="14" rx="3" fill="#d9b45a"/>`;

const PICTURE: Readonly<Record<string, string>> = {
  l1: `${ground(MOON)}<path d="M20 56H140M20 26H140" stroke="${GREEN}" stroke-width="2" stroke-dasharray="6 5"/>${flame(80, 48)}${lander(80, 42, 0.9)}`,
  l2: `${ground(MOON)}${light(124)}${arrow('M50 40Q84 22 112 40')}${flame(33, 53, 18)}${lander(36, 44, 0.9, 16)}`,
  l3: `${ground(MOON)}${arrow('M80 6V34')}${flame(80, 66, 0, 11)}${lander(80, 58, 0.95)}`,
  l4: `${ground(MOON, 86)}${her(80, 14, 0.9)}${arrow('M80 48V28')}${flame(80, 72)}${lander(80, 64, 0.8)}`,
  l5: `${ground(STORM, 80)}<path d="M80 96V74Q110 68 160 78V96Z" fill="${GIANT}"/>${wind(6, 24)}${lander(48, 62, 0.8, -14)}${lander(122, 60, 1.05)}`,
  h1: `${station(126)}${cross(92, 46)}<path d="M4 46L18 42V50Z" fill="${WARM}"/>${her(40, 46, 0.95)}`,
  h2: `${ball(30, 26, 9, ICE)}${ball(128, 34, 15, MOON)}${ball(66, 18, 6, ROCK)}<path d="M128 27l7 7-7 7-7-7z" fill="none" stroke="#7ff3ff" stroke-width="3"/>${arrow('M52 70Q90 66 112 44')}${her(32, 74, 0.85, -8)}`,
  h3: `${ball(134, 48, 20, MOON)}${flame(82, 48, -90, 22)}${her(56, 48, 0.95, 180)}<path d="M6 38l20 20M26 38l-20 20" stroke="${WARM}" stroke-width="3"/>`,
  h4: `${station(126)}${arrow('M66 46H104', GREEN)}${her(38, 46, 0.95)}`,
  h5: `${ball(136, 28, 15, MOON)}${arrow('M44 68Q90 66 120 40')}${her(28, 72, 0.7, -10)}${gauge(0.85, GREEN)}`,

  'fly.scout.d1': `${ground(ICE)}${lander(44, 42, 1, 28, 'scout')}${arrow('M64 42H98')}${lander(118, 42, 1, 0, 'scout')}`,
  'fly.scout.d2': `${ground(MOON)}${light(128)}<path d="M10 34h26M6 44h20M12 54h22" stroke="#cfd8e3" stroke-width="3" stroke-linecap="round"/>${arrow('M62 44H88')}${flame(108, 53, -24)}${lander(104, 44, 1, -26, 'scout')}`,
  'fly.scout.d3': `${ground(ICE)}${arrow('M26 40L62 40L98 54L142 30')}${gate(62, 40)}${gate(98, 54)}${gate(134, 34)}${lander(26, 40, 1, 18, 'scout')}`,
  'fly.needle.d1': `${ground(MOON, 84)}${band(30, 66)}${arrow('M80 2V20')}${flame(80, 62, 0, 14)}${lander(80, 46, 0.95, 0, 'needle')}`,
  'fly.needle.d2': `${ground(ICE, 84)}${band(18, 40)}${arrow('M80 74V52')}${lander(80, 29, 0.8, 0, 'needle')}<path d="M112 30l10 10 18 -22" fill="none" stroke="${GREEN}" stroke-width="4" transform="translate(4 42) scale(.7)"/>`,
  'fly.needle.d3': `${walls}${light(80, 86)}${flame(80, 70, 0, 12)}${lander(80, 54, 0.95, 0, 'needle')}`,
  'fly.crew.d1': `${ground(MOON)}${lander(40, 40, 0.95, 24, 'crew')}<path d="M62 26A26 26 0 0 1 98 26M91 18L99 27L88 31" fill="none" stroke="#7ff3ff" stroke-width="3"/>${lander(118, 40, 0.95, 0, 'crew')}`,
  'fly.crew.d2': `${ground(ICE)}${light(136)}<path d="M84 8V74" stroke="${WARM}" stroke-width="3" stroke-dasharray="4 5"/>${lander(38, 44, 0.9, 20, 'crew')}${flame(90, 54, -20)}${lander(86, 44, 0.9, -20, 'crew')}`,
  'fly.crew.d3': `${ground(STORM)}${wind(6, 18)}${pad(104)}${flame(108, 56, 14, 14)}${lander(104, 46, 0.95, -16, 'crew')}`,
  'fly.bulldog.d1': `${ground(MOON, 86)}${flame(80, 50, 0, 10)}<g fill="${WARM}"><circle cx="80" cy="68" r="4"/><circle cx="80" cy="77" r="3"/></g>${lander(80, 38, 0.95, 0, 'bulldog')}<rect x="110" y="34" width="36" height="13" rx="4" fill="#262d38" stroke="#7ff3ff" stroke-width="2"/><rect x="116" y="39" width="24" height="3" fill="#7ff3ff"/>`,
  'fly.bulldog.d2': `${ground(ICE)}${light(140)}${lander(32, 42, 0.85, 22, 'bulldog')}${arrow('M56 42H72')}${lander(98, 42, 0.85, 0, 'bulldog')}`,
  'fly.bulldog.d3': `${slope(66)}<ellipse cx="92" cy="73" rx="20" ry="5" transform="rotate(-17 92 73)" fill="none" stroke="${GREEN}" stroke-width="3"/>${flame(92, 58, 0, 10)}${lander(92, 48, 0.9, 0, 'bulldog')}`,
  'fly.hauler.d1': `${ground(ICE)}${light(132)}${arrow('M66 40H112')}${lander(38, 42, 0.95, 12, 'hauler')}`,
  'fly.hauler.d2': `${ground(ICE, 86)}${light(136, 84)}${lander(66, 36, 0.95, -12, 'hauler')}${load(68, 48, -34)}${arrow('M86 74A34 34 0 0 1 58 78')}`,
  'fly.hauler.d3': `${ground(MOON, 84)}${pad(80, 83, 24)}${arrow('M80 2V12')}${lander(80, 34, 0.95, 0, 'hauler')}${load(80, 46)}`,

  'fly.ox.d1': `${ball(138, 48, 18, MOON)}${flame(76, 42, -90, 18)}${flame(76, 54, -90, 18)}${her(46, 48, 1, 0, 'ox')}<path d="M34 22H12M20 15L12 22L20 29" fill="none" stroke="${WARM}" stroke-width="3"/>`,
  'fly.ox.d2': `${ball(142, 48, 16, MOON)}<path d="M92 14V82" stroke="${WARM}" stroke-width="3" stroke-dasharray="5 5"/>${arrow('M66 48H118')}${her(36, 48, 1, 0, 'ox')}<path d="M92 90l-6 -8h12z" fill="${WARM}"/>`,
  'fly.ox.d3': `${station(132)}${flame(80, 41, -90, 13)}${flame(80, 51, -90, 13)}${her(50, 46, 1, 0, 'ox')}<rect x="12" y="74" width="16" height="12" rx="2" fill="#d9b45a"/><rect x="31" y="74" width="16" height="12" rx="2" fill="#d9b45a"/>`,
  'fly.clipper.d1': `${ball(146, 48, 12, MOON)}<g fill="${WARM}"><path d="M44 45L30 48L44 51Z"/><path d="M26 46L16 48L26 50Z"/><path d="M12 47L5 48L12 49Z"/></g>${her(74, 48, 1, 0, 'clipper')}${gauge(0.45, WARM)}`,
  'fly.clipper.d2': `${ball(140, 56, 14, ROCK)}${turnRound(66, 46)}${her(66, 60, 0.95, 180, 'clipper')}<path d="M118 10v20M109 15l18 10M127 15l-18 10" stroke="${ICE}" stroke-width="3"/>`,
  'fly.clipper.d3': `${ball(140, 48, 18, MOON)}<g fill="${WARM}"><path d="M82 45L94 48L82 51Z"/><path d="M98 46L108 48L98 50Z"/></g>${her(52, 48, 0.95, 180, 'clipper')}${gauge(0.7, WARM)}`,
  'fly.freighter.d1': `${cross(138, 40)}${tail(66, 50, 22)}${her(88, 48, 0.9, -8, 'freighter')}<path d="M22 40Q14 56 22 78" fill="none" stroke="#7ff3ff" stroke-width="3" stroke-dasharray="4 4"/>`,
  'fly.freighter.d2': `${ball(146, 48, 12, ICE)}${flame(68, 48, 90, 14)}${tail(66, 58, 0)}${her(94, 48, 0.9, 0, 'freighter')}${arrow('M12 70H58', GREEN)}`,
  'fly.freighter.d3': `${station(134)}${tail(48, 48, 0)}${her(74, 48, 0.9, 0, 'freighter')}<g fill="#d9b45a"><rect x="12" y="74" width="14" height="11" rx="2"/><rect x="29" y="74" width="14" height="11" rx="2"/><rect x="46" y="74" width="14" height="11" rx="2"/><rect x="63" y="74" width="14" height="11" rx="2"/></g>`,
  'fly.carrier.d1': `${cross(136, 46)}${her(60, 46, 0.95, 0, 'carrier')}<path d="M60 70V88M53 81L60 89L67 81" fill="none" stroke="${RED}" stroke-width="3"/><path d="M60 24V8M53 15L60 7L67 15" fill="none" stroke="${GREEN}" stroke-width="3"/>`,
  'fly.carrier.d2': `${ball(142, 48, 15, ICE)}${arrow('M90 48H122', GREEN)}${flame(34, 48, 90, 20)}${her(60, 48, 0.95, 0, 'carrier')}`,
  'fly.carrier.d3': `${ball(138, 48, 19, MOON)}${flame(84, 48, -90, 20)}${her(58, 48, 0.95, 180, 'carrier')}<path d="M20 26V70" stroke="${GREEN}" stroke-width="3"/><path d="M14 48H26" stroke="${GREEN}" stroke-width="3"/>`,

  basic: `${ground(MOON, 82)}${arrow('M28 66Q50 10 88 60')}${arrow('M106 60Q118 40 118 10', GREEN)}${pad(98, 82)}${lander(24, 66, 0.75)}${lander(98, 66, 0.75)}`,
  scout: `${ground(ICE, 84)}${arrow('M18 34L46 32L74 50L102 34L134 72')}${gate(46, 32)}${gate(74, 50)}${gate(102, 34)}${pad(136, 83, 14)}${lander(18, 34, 0.9, 20, 'scout')}${clock(142, 18)}`,
  needle: `${walls}${arrow('M66 4V66')}${arrow('M94 66V4', GREEN)}${pad(80, 87, 16)}${lander(80, 68, 0.8, 0, 'needle')}`,
  crew: `${ground(STORM, 84)}${wind(6, 14)}${arrow('M44 54Q74 34 104 60')}${pad(120, 83)}${lander(34, 58, 0.8, -12, 'crew')}<g fill="#f2d2a4"><circle cx="112" cy="58" r="4"/><circle cx="122" cy="58" r="4"/><circle cx="132" cy="58" r="4"/><circle cx="142" cy="58" r="4"/></g><path d="M108 72V66h8v6M118 72V66h8v6M128 72V66h8v6M138 72V66h8v6" fill="#5cc08a"/>`,
  bulldog: `${slope(62)}<path d="M18 80l7 -9 8 8zM130 48l6 -8 7 5z" fill="#7a4420"/><ellipse cx="86" cy="72" rx="15" ry="4" transform="rotate(-17 86 72)" fill="none" stroke="${GREEN}" stroke-width="3"/>${arrow('M52 8Q80 12 86 28')}${lander(86, 48, 0.9, 0, 'bulldog')}`,
  hauler: `${ground(MOON, 84)}${pad(30, 83, 16)}${pad(132, 83, 16)}<rect x="22" y="70" width="17" height="11" rx="2" fill="#d9b45a"/>${arrow('M34 54Q60 14 108 34')}${lander(122, 38, 0.8, 10, 'hauler')}${load(122, 48, 20)}`,
  standard: `${station(24, 68, 0.75)}${ball(84, 28, 13, MOON)}${ball(142, 66, 12, ICE)}${arrow('M36 58L70 34')}${arrow('M98 34L130 60', GREEN)}${her(54, 74, 0.7, -30)}`,
  ox: `${ball(94, 26, 14, MOON)}${station(140, 72, 0.7)}<path d="M4 34h16M2 44h12M4 54h16" stroke="${RED}" stroke-width="3" stroke-linecap="round"/>${flame(70, 44, -90, 13)}${her(44, 44, 0.9, 0, 'ox')}${arrow('M104 40L128 62', GREEN)}`,
  clipper: `${station(18, 74, 0.7)}${ball(138, 24, 12, ROCK)}${arrow('M34 66L122 30')}${her(76, 54, 0.9, -23, 'clipper')}${clock(24, 22)}`,
  freighter: `${ball(16, 40, 22, MOON)}${station(138, 46, 0.85)}${tail(64, 48, 6)}${her(88, 46, 0.85, 0, 'freighter')}<text x="80" y="86" text-anchor="middle" fill="#d9b45a" font-size="16" font-weight="800" font-family="Work Sans, sans-serif">800 t</text>`,
  carrier: `${station(16, 26, 0.6)}${ball(76, 74, 13, ICE)}${ball(142, 26, 14, MOON)}${arrow('M26 38L62 66')}${arrow('M90 66L128 36', GREEN)}${her(104, 78, 0.7, -38, 'carrier')}`,
};
/** Of a drill by its id, or of a ship's exam by the ship's. */
export const drillPicture = (id: string): string => `<svg viewBox="0 0 160 96" aria-hidden="true"><rect width="160" height="96" fill="#070b16"/><g fill="#fff" opacity=".7"><circle cx="18" cy="14" r="1"/><circle cx="60" cy="8" r="1"/><circle cx="104" cy="16" r="1"/><circle cx="148" cy="66" r="1"/><circle cx="12" cy="58" r="1"/></g>${PICTURE[id] ?? ''}</svg>`;
export const hasPicture = (id: string): boolean => id in PICTURE;
