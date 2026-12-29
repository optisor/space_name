import type { RoomKind } from '../../encounter/wreckPlan';

/** What is aboard the silent ships. Not to be told to whoever plays (special contracts design, "Secrets"). */
export interface WreckChoice { text: string; say: string; share?: number; /** The other one aboard is at peace after it. */ stills?: boolean; /** s of air it gives or takes. */ air?: number }
export interface WreckTale {
  id: string;
  enter: string;
  onPower: string;
  notes: readonly { room: RoomKind; title: string; text: string; name?: string; look?: string }[];
  things?: readonly { room: RoomKind; name: string; title: string; text: string; look: 'pod' | 'plant' | 'egg' | 'crate' | 'toy' | 'suit' | 'box'; choices?: readonly WreckChoice[] }[];
  recorder: string;
  choices: readonly WreckChoice[];
  /** Said when it is all over. */
  end: string;
  being?: { look: 'jelly' | 'shade' | 'robot' | 'moths' | 'cat' | 'suit'; speed: number; way: 'after' | 'near' | 'rounds'; light: 'stops' | 'flees' | 'none'; touch: 'tears' | 'gives' | 'none'; wakes: 'start' | 'power' | 'recorder'; says: string };
  /** The colour of what light is left. */
  glow?: number;
}

const GIVE = (say = 'The scientists will have it, all of it.'): WreckChoice => ({ text: 'Take it to the scientists as it is', say });

export const WRECK_TALES: readonly WreckTale[] = [
  {
    id: 'gardener', glow: 0x4a9a5a, enter: 'No sound. Leaves drift through the beam of your lamp. Green ones.', onPower: 'The lights come up. Far off, something begins to hum, a little flat. It might be a tune.',
    notes: [
      { room: 'galley', title: 'On the door of the cold store', text: 'Day 61. Do not eat the beans. They are not beans any more. They turn to look at the lamp.' },
      { room: 'quarters', title: 'A diary, last page', text: 'We voted. Four for leaving, one for staying. Aleksy stays with it. He says that somebody has to water it, and that it is the best listener he ever met.' },
      { room: 'lab', title: 'A label on an empty tray', text: 'Specimen 4. Grows towards light. Grows towards voices. Grows faster towards singing.' },
    ],
    things: [{ room: 'garden', name: 'the old man’s chair', title: 'A chair, grown over', text: 'A chair stands here, strapped to the wall. The stems have grown round it with great care, as one tucks in a child. A watering can is in it. It is full.', look: 'plant', choices: [{ text: 'Water it', say: 'The leaves turn to you, all together. The air in here is very good: your suit fills up.', air: 180, stills: true }, { text: 'Leave it be', say: 'You leave it be. The leaves turn after you.' }] }],
    recorder: 'The last hour is one man’s voice, very old, singing to somebody. Now and then he stops, and something sings the line back.',
    choices: [GIVE('The scientists play it eleven times. They ask who the second voice is.'), { text: 'Cut the singing out, and say the ship is empty', say: 'You cut it out. Nobody will come here with saws.', share: 0.8 }],
    end: 'The course of the ship has been changed since: a little nearer to the sun, where it is warm.', being: { look: 'jelly', speed: 0.7, way: 'near', light: 'none', touch: 'gives', wakes: 'power', says: 'It brushes your glove. Your air gauge goes up.' },
  },
  {
    id: 'shade', glow: 0x5a3a7a, enter: 'Every lamp in the lock was broken, from the inside.', onPower: 'Half the lights come up. Then one goes out again, in the passage. Then the one next to it.',
    notes: [
      { room: 'quarters', title: 'Scratched into a bunk', text: 'KEEP THE LAMP ON IT.\nKEEP THE LAMP ON IT.\nKEEP THE LAMP' },
      { room: 'medbay', title: 'A sick list', text: 'Six with torn suits. None of them outside when it happened. All six in the dark.' },
      { room: 'galley', title: 'On the back of a menu', text: 'It does not like to be seen. I think that it is shy. Benno says that it is not shy.' },
    ],
    recorder: '“It came with the ice we took on. It cannot stand to be looked at. So we take turns looking. I have been looking for thirty hours. I am going to blink n”',
    choices: [GIVE(), { text: 'Take it, and shut her lock for good behind you', say: 'You will weld the lock. Whatever is in here stays in here.', share: 0.9 }],
    end: 'When you are away, all her lights go out at once.', being: { look: 'shade', speed: 1.25, way: 'after', light: 'stops', touch: 'tears', wakes: 'power', says: 'Something cold goes through your sleeve. Air hisses. Turn round, and keep the lamp on it!' },
  },
  {
    id: 'steward', glow: 0xc8a050, enter: '“Welcome aboard,” says a loudspeaker. “You are two years, forty days and six hours early for dinner.”', onPower: '“Thank you,” says the ship. “It has been so dark. I will send the steward.”',
    notes: [
      { room: 'galley', title: 'Tonight’s menu', text: 'Soup. Soup. For the captain: soup.\nPlaces laid: 9.\nGuests who came: 0.\n(It is dated today.)' },
      { room: 'quarters', title: 'Nine beds', text: 'Nine beds, freshly made, each with a chocolate on the pillow. The chocolate is two years old. The sheets were ironed this morning.' },
      { room: 'store', title: 'A list of life boats', text: 'Boat 1: away. Boat 2: away. All nine safe, by order of the captain. Nobody told the ship.' },
    ],
    recorder: 'Two years of a kind voice, asking an empty ship whether everything is to its liking.',
    choices: [{ text: 'Tell her that they are safe, and are not coming back', say: '“I see,” says the ship after a while. “Thank you for telling me. Would you like a chocolate?”', share: 1.1, stills: true }, { text: 'Say nothing, and take it', say: '“Do come again,” says the ship. “Dinner is at eight.”' }, { text: 'Say that they are only late', say: '“I thought so!” says the ship. The lights grow a little brighter. You feel like a thief.' }],
    end: 'The scientists send somebody to talk to her. He has been there for a week now, and has put on weight.', being: { look: 'robot', speed: 1, way: 'near', light: 'none', touch: 'gives', wakes: 'power', says: 'The steward hands you a bottle of air on a small tray, and bows.' },
  },
  {
    id: 'sleeper', glow: 0x4a8ac8, enter: 'A red lamp blinks far down the passage: slow, slow, quick.', onPower: 'Heating pipes knock. In the sick bay something says “beep”, as if for the first time in years.',
    notes: [
      { room: 'bridge', title: 'The clock on the bridge', text: 'It stands still at the hour when the station says that this ship was built. It has not even left yet, by its own clock.' },
      { room: 'quarters', title: 'A child’s drawing', text: 'Four people hold hands, and a fifth lies in a box with a glass lid. Under it: MUM SLEEPS UNTIL IT GETS BETTER.', look: 'toy', name: 'a drawing' },
      { room: 'engine', title: 'A note by the switch', text: 'If you put the power back on, she wakes up. If you do not, the cold will have her by spring. We did not dare to choose. Forgive us.' },
    ],
    things: [{ room: 'medbay', name: 'the glass lid', title: 'Somebody sleeps here', text: 'A woman of about forty, with frost in her eyebrows. The lamp over her has just gone from blue to amber. A second bottle of air hangs beside her.', look: 'pod', choices: [{ text: 'Wake her, and share your air with her', say: 'She coughs. “Did it get better?” she asks. She holds on to your belt, all the way.', air: -120, share: 1.5 }, { text: 'Leave her asleep, and send the rescue service', say: 'You set the lamp back to blue. They will be here in two days, with a doctor.', share: 1.1 }] }],
    recorder: 'A family says goodbye to somebody asleep, one after another. The youngest tells her about a tooth.',
    choices: [GIVE(), { text: 'Keep it for her', say: 'That is hers, and nobody else’s.', share: 0.9 }], end: 'The station has found one of the four on the ice moon. The one with the tooth. It is a grown man by now.',
  },
  {
    id: 'moths', glow: 0x9a7a3a, enter: 'Fine silver dust hangs in the lock. It parts before your hand, before you touch it.', onPower: 'The lights come up, and the dust gets up too: all of it, at once, out of every corner.',
    notes: [
      { room: 'lab', title: 'A jar with holes in the lid', text: 'They live on light. A lamp lasts them a day. They are so happy when it is on that nobody had the heart to say what the batteries cost.' },
      { room: 'engine', title: 'A sum in chalk', text: 'reactor: 40 days\nlamps: 9\nmoths: 200\nmoths: 4,000\nmoths: DO NOT COUNT THE MOTHS' },
      { room: 'store', title: 'An empty shelf', text: 'Shelf for lamp batteries. Somebody has drawn a very small moth with a very full stomach.' },
    ],
    things: [{ room: 'garden', name: 'a jar', title: 'A jar with one moth in it', text: 'Only one. It flies against the glass on the side where your lamp is.', look: 'egg', choices: [{ text: 'Take it with you', say: 'It sits down on your sleeve. It weighs nothing at all.', share: 1.25 }, { text: 'Open the jar', say: 'It flies once round your helmet and joins the others.' }] }],
    recorder: 'It has been eaten. Not the case: the recording. On the empty tape somebody has written with a pin: SORRY. THEY WERE HUNGRY. ALL WELL. GONE BY BOAT.',
    choices: [GIVE('The scientists look at the empty tape for a long time. Then somebody notices that the tape is full of tiny feet.'), { text: 'Leave your spare lamp burning for them', say: 'You leave it on in the garden. The whole ship turns gold behind you.', share: 1.05, stills: true }],
    end: 'From outside she glitters now, from end to end.', being: { look: 'moths', speed: 1.5, way: 'near', light: 'none', touch: 'none', wakes: 'power', says: 'They settle on your lamp. For a moment it is dark, and very soft.' },
  },
  {
    id: 'twin', glow: 0x6a8a8a, enter: 'On a hook in the lock hangs a suit. It has your name on it.', onPower: 'The lights come up. The clock over the door shows a date eleven years from now.',
    notes: [
      { room: 'quarters', title: 'A diary in your own hand', text: 'I will not write what happens to us. I would only try to stop it, and then I would not have the scar, and I am fond of the scar. Buy the bigger tank, though.' },
      { room: 'galley', title: 'Your cup', text: 'It is your cup. The handle is glued. Yours, at home, is still whole. You decide to be careful with it.' },
      { room: 'medbay', title: 'A picture on the wall', text: 'You, older, with an arm round somebody whom you have not met yet. You look happy. You look tired. Mostly happy.' },
    ],
    things: [{ room: 'store', name: 'a parcel', title: 'A parcel with a bow', text: 'FOR ME. OPEN IT WHEN YOU FIND IT. It ticks. No: it is only a watch. It goes backwards, and it is quite exact.', look: 'box', choices: [{ text: 'Open it, and put it on', say: 'It fits. There is a worn place on the strap just where your wrist is.', share: 1.3 }, { text: 'Leave it closed', say: 'You put it back. “Yes,” says a slip of paper on the shelf under it. “I did that too.”' }] }],
    recorder: 'Your own voice says: “Hello. You will want to hand this in. I did. It makes no difference, but they are so pleased.” Then it laughs, just as you do.',
    choices: [GIVE('The scientists compare the voice with yours. They become very polite, and pay in cash.'), { text: 'Rub it out', say: 'You rub it out. In eleven years you will have to record it all again.', share: 0.75 }],
    end: 'When you look round once more she is not there. Tab does not find her, and it seems that it never did.',
  },
  {
    id: 'cat', glow: 0xc88a4a, enter: 'There are small round tracks in the dust on the wall. And on the ceiling. And on the other wall.', onPower: 'The heating starts. Something lands softly on it.',
    notes: [
      { room: 'galley', title: 'The feeding machine', text: 'Set to 900 days. 871 used. Somebody has drawn a heart on it, and under the heart: SHE BITES.' },
      { room: 'bridge', title: 'The captain’s chair', text: 'The chair is full of hair. The ship’s course is full of small corrections, all of them made with four toes.' },
      { room: 'quarters', title: 'A letter', text: 'They would not let us take her on the boat. We told them that she had died. We told her that we would be back. Please, whoever you are.' },
    ],
    recorder: 'Eight hundred days of purring, and once, on day 212, a very exact course change round a rock.',
    choices: [{ text: 'Hold your bag open, and wait', say: 'It takes four minutes. Then the bag is heavy, and warm, and annoyed.', share: 1.4, stills: true }, GIVE('The scientists ask whether you saw the pilot. You say: only from behind.')],
    end: 'The letter had an address. You send word.', being: { look: 'cat', speed: 1.7, way: 'near', light: 'flees', touch: 'none', wakes: 'power', says: 'Something bites your boot. The boot holds.' },
  },
  {
    id: 'warden', glow: 0xb04040, enter: 'The inner door has been welded, and cut open, and welded, and cut open again.', onPower: 'A bell rings in the hold, and goes on ringing.',
    notes: [
      { room: 'hold', title: 'Eleven cages', text: 'Iron cages, large enough for a person. Ten are locked, and empty. The eleventh stands open, and somebody sits there no longer.' },
      { room: 'store', title: 'The ship’s papers', text: 'Cargo: 11 workers, no names, for the deep mines. Paid in advance. The company’s seal is on it, and under that a signature you have seen on your own contracts.' },
      { room: 'engine', title: 'In oil, on the wall', text: 'WE TOOK THE BOATS. WE LEFT HIM THE KEYS.' },
    ],
    recorder: 'You hear the mutiny from its beginning to its end. Nobody dies in it. It ends with eleven people telling the recorder their names, slowly, one after another.',
    choices: [{ text: 'Give the names to the rescue service, and the papers too', say: 'By morning the whole station knows. The company says that it is surprised.', share: 1.2 }, { text: 'Sell the papers back to the company', say: 'They pay well, and at once, and do not look at you.', share: 1.7 }, { text: 'Give the recorder to the scientists, and forget the papers', say: 'You hand in the recorder. The papers stay in your bag. Your bag feels heavy.' }],
    end: 'One of the eleven works in the station’s gardens. Nobody knew. Everybody does now, and nobody says a word.', being: { look: 'suit', speed: 0.95, way: 'after', light: 'none', touch: 'tears', wakes: 'recorder', says: 'A hand in an old guard’s suit has your air pipe. There is nobody in the suit. Get away from it!' },
  },
  {
    id: 'egg', glow: 0x7a5ac8, enter: 'It is warm in here. It ought not to be warm in here.', onPower: 'The lights come up. Down the passage something answers them, in the same rhythm.',
    notes: [
      { room: 'lab', title: 'Day 1', text: 'A stone, 40 kg, warm. It ticks. Rosa says that stones do not tick. Rosa is right. That is what worries me.' },
      { room: 'quarters', title: 'Day 30', text: 'We all dream the same dream now. There is a very large mother in it, and she is not angry. She is only looking.' },
      { room: 'galley', title: 'Day 31', text: 'We are going. We leave the heating on. One does that for a guest.' },
    ],
    things: [{ room: 'hold', name: 'the warm stone', title: 'It is not a stone', text: 'It has a crack in it, as fine as a hair, and light comes out of the crack. When you hold your glove to it, it ticks faster.', look: 'egg', choices: [{ text: 'Push it out of the hatch, into space', say: 'It drifts off, glowing. For a while there is a shadow in front of the stars. Then both are gone. Your suit is full of air, and you do not know why.', air: 300, share: 1.2, stills: true }, { text: 'Bring it to the scientists', say: 'It ticks on your lap the whole way. That night the whole station dreams.', share: 1.5 }, { text: 'Leave it here, where it is warm', say: 'You turn the heating up one step.' }] }],
    recorder: 'Thirty-one days of ticking, a little faster every day. On the last day a second ticking, much deeper, far away, outside.',
    choices: [GIVE()], end: 'The scientists have asked every ship to report large shadows. There have been four reports.', being: { look: 'jelly', speed: 0.8, way: 'rounds', light: 'none', touch: 'none', wakes: 'start', says: 'It goes round you, once, and looks. It has a great many eyes. All of them are kind.' },
  },
  {
    id: 'hoax', glow: 0x7a8a9a, enter: 'Somebody has painted DO NOT ENTER on the inner door. The paint is still wet.', onPower: 'The lights come up. A radio plays dance music, stops, and somebody whispers “turn it OFF”.',
    notes: [
      { room: 'store', title: 'Forty new life jackets', text: 'All with the name of this ship on them. And forty with the name of another. And a pot of paint.' },
      { room: 'galley', title: 'A warm pan', text: 'Eggs. For three. The recorder says that everybody aboard has been dead for a year.' },
      { room: 'bridge', title: 'A letter from the insurance', text: '“...and are very sorry for the loss of your third ship this year. The money will be paid as soon as a wreck has been confirmed by an outside party.”' },
    ],
    things: [{ room: 'quarters', name: 'a wardrobe', title: 'A wardrobe that breathes', text: '“There is nobody in here,” says the wardrobe.', look: 'crate', choices: [{ text: '“Then I will report three nobodies”', say: 'Three people climb out, very red. One of them offers you eggs.', share: 1.35 }, { text: '“What is it worth to you?”', say: 'It is worth rather a lot to them.', share: 1.8 }, { text: 'Say nothing, and take an egg', say: 'It needs salt.', share: 1 }] }],
    recorder: 'Screams, a siren, an explosion. Then a voice: “Was that good? Let us do it once more, and Pieter, more fear.”',
    choices: [GIVE('The scientists laugh until one of them has to lie down.')], end: 'The insurance company has asked for your name and address, to thank you.',
  },
];
export const wreckTale = (n: number): WreckTale => WRECK_TALES[((n % WRECK_TALES.length) + WRECK_TALES.length) % WRECK_TALES.length];
