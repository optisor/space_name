/** Who rides with you (special contracts design). */
export interface PassengerTale {
  id: string;
  who: string;
  first: string;
  /** Said on the way when it goes well, and when it does not. */
  calm: readonly string[];
  scared: readonly string[];
  /** At the place: what they do there, and what may be asked of you. */
  there: string;
  choices: readonly { text: string; say: string; share?: number; stays?: boolean }[];
  /** When things are not as the paper said, this instead. */
  twist: { there: string; choices: PassengerTale['choices'] };
}
const THANKS = { text: 'Take all the time you need', say: 'They nod, and take it.', share: 0.1 };
const HURRY = { text: 'We have to go soon', say: '“Of course. Sorry.”' };
export const PASSENGERS: readonly PassengerTale[] = [
  { id: 'widow', who: 'Marta Oyelaran', first: '“My husband surveyed this place. He always said that I should see it.”', calm: ['“He said it was quiet. He was right.”', '“You fly like he drove: slowly. I like it.”'], scared: ['“Is it meant to lean like that?”', '“He never told me about this part!”'],
    there: 'She opens a small tin, and lets the dust out of it. It falls very slowly here. “There,” she says. “Now you are on your map.”', choices: [THANKS, HURRY],
    twist: { there: 'She opens the tin. There is a chart in it, not ashes. “He found something here, and told nobody but me. I want to know if I may tell you.”', choices: [{ text: 'It is yours. Tell nobody', say: 'She smiles, and closes the tin. “He would have liked you.”', share: 0.3 }, { text: 'I would like to know', say: 'It is a drawing of her, as a girl, done from memory on survey paper. She laughs until she has to sit down.', share: 0.15 }] } },
  { id: 'painter', who: 'Teo Brandt', first: '“I paint skies. Yours is the first real one I will have seen.”', calm: ['“Hold it like this. Just like this. The light!”', '“Black is never black, do you see?”'], scared: ['“My paints! My PAINTS!”', '“I have changed my mind about skies.”'],
    there: 'He paints for a while with great speed. The picture is mostly of the shuttle, and of you, standing about.', choices: [{ text: 'Stand still for him', say: 'He gets your better side. There is a better side, it turns out.', share: 0.15 }, HURRY],
    twist: { there: 'He has not unpacked his paints. “I cannot see well any more,” he says. “Tell me what is here, and I will paint that.”', choices: [{ text: 'Tell him everything you see', say: 'You talk for a long time. He writes down the names of colours. “Nobody has ever looked for me before.”', share: 0.4 }, { text: 'Tell him that it is mostly grey', say: '“Which grey?” he asks, and waits.', share: 0.1 }] } },
  { id: 'inspector', who: 'Inspector Hale', first: '“Fly as if I was not here. I will be writing.”', calm: ['The pencil has stopped. “Hm. Good.”', '“I have nothing to write down. That is unusual.”'], scared: ['The pencil goes very fast.', '“How do you spell ‘reckless’?”'],
    there: 'The inspector measures a stone, writes, measures it again. “It is a stone,” the report says.', choices: [{ text: 'Hold the other end of the tape', say: '“Thank you. That is a first.”', share: 0.1 }, HURRY],
    twist: { there: 'The inspector puts the pencil away. “I have been sent to close the mine that was here. There never was a mine here. I have been closing it for eleven years. It is very peaceful.”', choices: [{ text: 'Nobody will hear it from me', say: 'You sit on a stone together. It is, in fact, very peaceful.', share: 0.35 }, { text: 'Then write that it is closed', say: '“Closed,” writes the inspector, a little sadly.' }] } },
  { id: 'boy', who: 'Milo, eleven', first: '“Is that the engine? What is that? Can I press it?”', calm: ['“Can I tell everyone that I flew it?”', '“I am not even scared. Are you?”'], scared: ['“I want to go home. No I don’t. Yes I do.”', '“Is that sound normal? It is normal, right?”'],
    there: 'He jumps. He comes down after a long while. He jumps again. This goes on for some time.', choices: [{ text: 'Jump too', say: 'You are, he says, quite good for someone old.', share: 0.2 }, HURRY],
    twist: { there: 'He does not jump. “My mother works on this one,” he says. “They said she was too busy to come home. I thought I would come here.” A lamp is coming over the hill, running.', choices: [{ text: 'Wait with him', say: 'It is a long hug. In suits it sounds like two pots.', share: 0.5 }, { text: 'Tell him that he should have said so', say: '“You would have said no.” You would have.', share: 0.1 }] } },
  { id: 'singer', who: 'Alma Reyes', first: '“They pay me to sing at the theatre. I would like to hear a place with no sound at all.”', calm: ['She hums, a very low note. The panel hums it back.', '“This engine is in G. Did you know?”'], scared: ['That was a very high note.', '“I need this throat! And the rest of me!”'],
    there: 'She shuts off her radio, and stands there. You see her sing. You hear nothing whatever.', choices: [{ text: 'Clap, without a sound', say: 'She bows. It is the best evening the place has ever had.', share: 0.15 }, HURRY],
    twist: { there: 'She stands and listens. “I am going deaf,” she says at last. “I wanted to find out whether I would mind.” She thinks about it. “Not as much as I thought.”', choices: [{ text: 'Ask her to sing anyway', say: 'You put your helmet against hers. It comes through the glass, small and quite clear.', share: 0.4 }, { text: 'Say nothing', say: 'It is the right thing. She takes your arm on the way back.', share: 0.25 }] } },
  { id: 'gambler', who: 'Jonas Quill', first: '“I have a bet on that you will crash. Do not take it badly. The odds were very good.”', calm: ['“You are costing me a lot of money.”', '“Nobody at the bar will believe this.”'], scared: ['“Go on! Go on! No, stop!”', '“I would like to change my bet.”'],
    there: 'He picks up a stone, and looks at it. “I bet that I could find one that looks like my brother.” It does look like somebody.', choices: [{ text: 'Bet him that you find a better one', say: 'You win. He pays, for once in his life, at once.', share: 0.2 }, HURRY],
    twist: { there: '“This is where I get off,” he says. “There are three people at the station whom I owe money. They cannot find me here.” He has brought a tent.', choices: [{ text: 'Bring him home, and lend him an ear', say: 'It is a long talk. At the end of it he folds up the tent.', share: 0.3 }, { text: 'Let him stay', say: '“Tell them that you crashed,” he says. “I have good odds on it.” He waves for as long as you can see him.', share: 0.1, stays: true }] } },
];
