import type { Node, PersonTalk, Says } from '../../src/data/talk/types';
import { WORLDS } from '../../src/data/worlds';
import { newJourney } from '../../src/game/joinGames';
import { stationHour } from '../../src/game/stationPlan';
import { talkHost, type TalkGame } from '../../src/game/talkHost';
import type { JourneyRecord } from '../../src/game/journey';

export type Game = TalkGame & { j: JourneyRecord; at: number; changes: number };
/** A journey as those who talk see it, on its first visit; `at`: its clock. */
export function gameOf(j = newJourney(0.3), at = j.clock): Game {
  const g: Game = {
    j, at, changes: 0, memory: j.memory, crew: j.crew, market: j.market, contracts: j.contracts, fleet: j.fleet, stores: j.stores, station: j.station, worlds: WORLDS,
    clock: () => g.at, hour: () => stationHour(g.at), newPack: () => j.gear.newPack(), crewChanged: () => g.changes++,
  };
  j.memory.arrive();
  return g;
}
export const hostOf = (g: Game) => talkHost(g);

/** Every conversation of a person, by its name. */
export const partsOf = (p: PersonTalk): { id: string; nodes: Readonly<Record<string, Node>> }[] => [...p.scenes, ...p.topics];
export const textsOf = (s: Says): string[] => (typeof s === 'string' ? [s] : s.map((l) => (typeof l === 'string' ? l : l[1])));
export const needsOf = (s: Says): string[] => (typeof s === 'string' ? [] : s.flatMap((l) => (typeof l === 'string' ? [] : [l[0]])));
/** Every need written anywhere in a person's talk. */
export const allNeeds = (p: PersonTalk): string[] => [
  ...p.scenes.map((s) => s.if ?? ''), ...p.topics.map((t) => t.if ?? ''), ...needsOf(p.hellos), ...partsOf(p).flatMap((k) => Object.values(k.nodes).flatMap((n) => [...needsOf(n.says), ...(n.replies ?? []).map((r) => r.if ?? '')])),
].filter(Boolean);
export const allSets = (p: PersonTalk): string[] => partsOf(p).flatMap((k) => Object.values(k.nodes).flatMap((n) => [n.set ?? '', ...(n.replies ?? []).map((r) => r.set ?? '')])).filter(Boolean);
export const allTexts = (p: PersonTalk): string[] => [
  ...textsOf(p.hellos), ...p.again, ...p.bye, ...p.topics.map((t) => t.ask), ...partsOf(p).flatMap((k) => Object.values(k.nodes).flatMap((n) => [...textsOf(n.says), ...(n.replies ?? []).map((r) => r.say)])),
];
