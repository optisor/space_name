import { callerLooks } from '../data/callers';
import type { Named } from '../data/people';
import { FAVOURS, QUIET, WAY_OUT } from '../data/secrets/watch';
import { SPECIAL } from '../data/special';
import type { PersonTalk, Reply } from '../data/talk/types';
import { timeText } from './contracts';
import type { SpecialOffer } from './special';
import { credits } from './trade';
import { theWorld } from './workCards';

/** Who sits in the bar with something to say, and why: a job, a way out, a favour called in, or nothing any more. */
export type QuietWhy = { kind: 'job'; offer: SpecialOffer } | { kind: 'out' } | { kind: 'favour'; offer: SpecialOffer; n: number } | { kind: 'done' };
/** What a reply to them does. */
export const QUIET_DEEDS = ['quiet:take', 'quiet:pass', 'quiet:owe', 'quiet:refuse'] as const;
export type QuietDeed = (typeof QUIET_DEEDS)[number];
export const isQuiet = (id: string): boolean => id.startsWith('quiet-');

/** Somebody new on every visit. */
export function quietOne(seed: number): { who: Named; day: Named['day'] } {
  const day: Named['day'] = [[0, 'seek-6']];
  return { who: { id: `quiet-${seed}`, name: 'Somebody', role: 'Waits for a pilot', hello: QUIET.after[0], home: 'homes2', day, looks: callerLooks(seed) }, day };
}
/** What they say. It is made for the visit, for the work is another each time. */
export function quietTalk(why: QuietWhy, seed: number): PersonTalk {
  const one = (hello: string, ask: string, says: string, replies: Reply[], ends: Record<string, string>): PersonTalk => ({
    scenes: [], hellos: [hello], again: [hello], bye: QUIET.bye,
    topics: [{ id: `work-${why.kind}`, ask, again: 'always', nodes: { start: { says, replies }, ...Object.fromEntries(Object.entries(ends).map(([k, t]) => [k, { says: t, replies: [{ say: 'Goodbye', to: 'end' }] }])) } }],
  });
  if (why.kind === 'done') return { scenes: [], hellos: QUIET.after, again: QUIET.after, bye: QUIET.bye, topics: [] };
  if (why.kind === 'out') return one(WAY_OUT.hello, WAY_OUT.ask, WAY_OUT.says, [{ say: WAY_OUT.yes, to: 'yes', do: 'quiet:owe' }, { say: WAY_OUT.no, to: 'no' }], { yes: WAY_OUT.done, no: WAY_OUT.left });
  if (why.kind === 'favour') {
    const f = FAVOURS[why.n % FAVOURS.length];
    return one(f.hello, 'What is the favour?', f.says, [{ say: f.yes, to: 'yes', do: 'quiet:take' }, { say: f.no, to: 'no', do: 'quiet:refuse' }, { say: QUIET.later, to: 'end' }], { yes: f.done, no: f.left });
  }
  const o = why.offer, s = SPECIAL[o.kind], where = o.world ? ` It is on ${theWorld(o.world)}.` : '', time = o.time === null ? '' : ` You have ${timeText(o.time)}.`;
  return one(QUIET.hello[seed % QUIET.hello.length], QUIET.ask, `“${s.says}” ${s.how}${where}${time} ${credits(o.cr)}, and no paper.`, [{ say: QUIET.yes, to: 'yes', do: 'quiet:take' }, { say: QUIET.no, to: 'no', do: 'quiet:pass' }, { say: QUIET.later, to: 'end' }], { yes: QUIET.took, no: QUIET.refused });
}
