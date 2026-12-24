import type { Node, Reply, Says } from './types';

/** What they say, and your replies. */
export const n = (says: Says, ...replies: Reply[]): Node => (replies.length ? { says, replies } : { says });
/** The same, and it sets facts when it is said. */
export const m = (set: string, says: Says, ...replies: Reply[]): Node => ({ ...n(says, ...replies), set });
/** A reply and the node it leads to; `more`: what it needs, sets and does. */
export const r = (say: string, to: string, more: Omit<Reply, 'say' | 'to'> = {}): Reply => ({ say, to, ...more });
