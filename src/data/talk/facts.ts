import type { NewsKind } from './types';

/** What the game itself remembers of you: set by session.ts and bay.ts as it happens. */
export const DID = {
  'did.land': 'landings on a world, wherever', 'did.worlds': 'different worlds landed on',
  'did.wreck': 'shuttles broken up', 'did.death': 'people of yours who died', 'did.hurt': 'times somebody of yours was hurt',
  'did.sold': 'cr all sales brought', 'did.sale': 'cr the best single sale brought',
  'did.done': 'work from the board handed over', 'did.late': 'of that, too late', 'did.dropped': 'work given up', 'did.rescue': 'stranded miners brought home by work from the board',
  'did.badge': 'the best badge from the simulator\'s levels, 1 to 4',
  'did.ship': 'shuttles bought', 'did.slept': 'nights slept in your room', 'did.hired': 'people hired', 'did.healed': 'people mended at the clinic',
  'did.food': 'baskets from the gardens', 'did.fixed': 'things brought to the machine deck', 'did.class': 'worlds the class heard about', 'did.vote': 'votes at the council', 'did.tax': 'cr of sales tax paid', 'did.deal': 'loads sold past the law', 'did.caught': 'times the watch caught you', 'did.show': 'evenings at the theatre', 'did.bath': 'hours at the baths',
  'on.moon': 'you landed on a calm moon', 'on.ice': 'on an ice moon', 'on.asteroid': 'on an asteroid', 'on.storm': 'on a storm world', 'on.giant': 'on a giant',
} as const;
/** Set when somebody you hired died: `lost.` and their id. */
export const LOST = 'lost.';
/** What is true of this moment. */
export const NOW = {
  'now.money': 'cr you have', 'now.stars': 'your stars', 'now.hour': 'the hour of the station\'s day, 0 to 23', 'now.visit': 'which visit to the station this is',
  'now.crew': 'how many of you live', 'now.room': 'places left in the crew', 'now.hurt': 'how many of you are hurt', 'now.bad': 'you yourself are hurt', 'now.jobs': 'work from the board taken on', 'now.shuttles': 'shuttles that fly',
} as const;
/** `job.` and a story's work: 1 taken on, 2 ready to hand over. `crew.` and an id: they are of your crew. `me.` and an id: they are you. `hurt.` and an id: they are of your crew and hurt. */
export const PREFIXES = ['job.', 'crew.', 'me.', 'hurt.'] as const;
export const WORDS = {
  you: 'your name: the one of the crew who goes down next', mate: 'the name of another of your crew', ship: 'the shuttle that flies next', lost: 'the one of yours who died last', lostworld: 'and the world it was on',
  world: 'the world you landed on last', money: 'what you have, with cr', heal: 'what the clinic asks for all who are hurt', hurt: 'the names of the hurt', crew: 'how many of you there are',
  wrecks: 'how many shuttles you broke, in words', stars: 'your stars, in words',
} as const;
export const NEWS: Readonly<Record<NewsKind, readonly string[]>> = {
  high: ['ore', 'price', 'pct'], low: ['ore', 'price', 'pct'], rise: ['ore', 'price'], fall: ['ore', 'price'], glut: ['ore', 'pct'],
  near: ['ore', 'world'], far: ['ore', 'world'], storm: ['weather', 'world', 'when'], solar: ['world', 'when'], fair: ['world'], card: ['work', 'world', 'pay'], bill: ['law', 'when'], law: ['law'],
};
