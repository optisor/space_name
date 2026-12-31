/** What follows the sealed box. Not to be told to whoever plays (special contracts design, "Secrets"). */
export interface WatchAnswer { key: string; say: string; caught?: boolean }
/** The station watch calls while the box is aboard. Neither key is always the right one. */
export interface WatchCall { id: string; says: string; yes: WatchAnswer; no: WatchAnswer }
export const WATCH_CALLS: readonly WatchCall[] = [
  { id: 'scale', says: 'You are eleven kilos heavier than your papers. Do you want to tell me something?', yes: { key: 'I have eaten well', say: '“… Fair,” says the watch. “It was dumpling day. Good flight.”' }, no: { key: 'It is the box', say: 'A long silence. “What box?” says the watch. You hear a pencil being sharpened.', caught: true } },
  { id: 'dog', says: 'We have a dog now. The dog says that you smell of something. Will you turn back and let him look?', yes: { key: 'He may look', say: 'The dog comes over in a small suit. He sits down on the box, and will not get up again. The watch looks at him, then at you.', caught: true }, no: { key: 'Tell him I have a cat', say: 'You hear barking, then something falling over. “He is gone,” says the watch. “He never liked cats. Fly on, please.”' } },
  { id: 'form', says: 'Form 12: do you carry anything that you do not know what it is?', yes: { key: 'Yes', say: '“Nobody has ever said yes,” says the watch. “There is no box to tick.” He thinks about it for a time. “I will put down no.”' }, no: { key: 'No', say: '“Then what is in the box?” says the watch. You say that you do not know. There is a silence, in which both of you hear it.', caught: true } },
  { id: 'song', says: 'This is a check. Say after me: I carry nothing, I hide nothing, I have nothing to declare.', yes: { key: 'Say it', say: 'You say it. Behind you, clearly, the box says it too.', caught: true }, no: { key: 'Sing it', say: 'You sing it, with a second verse. The watch gives you a six for it. He forgets why he called.' } },
  { id: 'lost', says: 'Did you see a box? About so big. It is not for a report. It is mine. I would rather not say how I know that it is gone.', yes: { key: 'It is here', say: '“Then bring it where it should go,” says the watch, very quietly. “And you never spoke to me.”' }, no: { key: 'What box?', say: '“The one that I can see through your window,” says the watch. He sounds hurt. Now it has to be a report.', caught: true } },
  { id: 'nap', says: 'Mm? Oh. Watch here. Stop, or … what was it. Do I know you?', yes: { key: 'No. Sleep well', say: '“Thank you,” says the watch, warmly. You hear a blanket.' }, no: { key: 'Is this a check?', say: '“It is now,” says the watch, awake at once, and pleased with you.', caught: true } },
  { id: 'twins', says: 'My brother says that you have nothing aboard. I say that you do. One of us has to do the dishes for a month.', yes: { key: 'Your brother is right', say: 'You hear someone cheer, and someone sigh. “Fly on,” says the sigh.' }, no: { key: 'You are right', say: 'You hear a cheer, and then: “… So now I have to write this down.” “Yes,” says the other one, happily.', caught: true } },
  { id: 'poem', says: 'We search every ship today. But the captain has his birthday, and nobody has written him a poem.', yes: { key: 'Write one', say: '“O captain, wide as any door” is how it begins. It is read aloud, twice. Nobody searches anything today.' }, no: { key: 'Let them search', say: 'They are thorough. They even find your spare socks. After those they find the box.', caught: true } },
];
/** What waits at the dock when it was found. */
export const CAUGHT = (fine: string, ship: string, hours: number): string =>
  `The watch waits at the dock. The box is gone, there is a fine of ${fine}, and they keep your licence for the ${ship} for ${hours} hours. Somebody in the bar looked up when they said it`;

/** The way out: somebody in the bar who can have a licence back. What it costs is asked for later. */
export const WAY_OUT = {
  hello: 'You look like somebody who is missing a small card with a photograph on it.',
  ask: 'What do you know about that?',
  says: '“It lies in a drawer. The drawer sticks. I know how to lift it.” They turn their cup round, once. “You would owe me one favour. A small one. I don\'t know yet what it is, and that is the truth.”',
  yes: 'All right. One favour', done: '“Look in your left pocket.” It is there. It is even cleaner than before.', no: 'I will wait for it', left: '“That is also a way to live,” they say, and mean it.',
} as const;
/** The favour is called in: another box, and nobody pays. */
export interface Favour { id: string; hello: string; says: string; yes: string; done: string; no: string; left: string }
export const FAVOURS: readonly Favour[] = [
  { id: 'aunt', hello: 'Do you remember your left pocket?', says: '“My aunt makes jam. She may not send it, for reasons that the jam knows. You take it where the cross is. You are not paid. She will be very pleased.”', yes: 'For your aunt, then', done: '“She will make you a jar,” they say. “Do not open it indoors.”', no: 'I don\'t carry jam', left: '“She will be so sad,” they say, and look at your pocket. It feels lighter.' },
  { id: 'chess', hello: 'It is your move, I think. I have waited since you left.', says: '“I play chess with somebody out there. We send the pieces. This is a bishop. It is quite a large bishop.” The box stands under the table, and it is.', yes: 'I will take the bishop', done: '“Tell them it is check,” they say, and for the first time they smile.', no: 'Find somebody else', left: '“Then I lose,” they say. “And you too, a little.” Your pocket feels lighter.' },
  { id: 'self', hello: 'Good. You are on time. You said that you would be.', says: '“It is for you,” they say. “You asked me to have you bring it there. You also said that you would ask, and that I was to say: not yet.” It is your handwriting on the label.', yes: 'Then I had better', done: '“You said that you would say that, too.”', no: 'I never wrote that', left: '“You said that you might not,” they say, and cross something out. Your pocket feels lighter.' },
];
/** Whoever has a quiet job in the bar: how they begin, and how they end. */
export const QUIET = {
  hello: ['Don\'t look at me. Look at the bottles. You fly, don\'t you?', 'Is this seat taken? It is. By me. Sit in the other one.', 'I have asked four pilots. You are the fifth. I like five.', 'You have an honest face. I am sorry. We could still work together.', 'Somebody told me about you. I told them that I would tell nobody who.'],
  ask: 'What is the work?', yes: 'I will do it', no: 'No, thank you', later: 'Let me think',
  took: '“I knew it. No, I hoped it. That is nearly the same.”', refused: '“Then I was never here,” they say, and stay.', after: ['We have never met. It was nice, though.', 'You are still looking at me. Look at the bottles.'],
  bye: ['You did not see me.', 'Go first. I will count to a hundred.'],
} as const;
