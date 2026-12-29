import type { PersonTalk } from './types';
import { hire, part } from './crew';
import { n, r } from './write';

/** The young, the old and those between: the dock hand, the pilot, the old miner, the teacher, the gardener. */

/** Pip is quick, eager, and out of breath. */
export const pip: PersonTalk = {
  scenes: [
    { id: 'first', nodes: {
      start: n('Oh! You are the one from the yellow pad! I washed her feet. The ship\'s feet. Not yours. I am Pip. Was it a hard landing? There was sand in places where sand can\'t go.',
        r('It was a perfect landing.', 'perfect', { set: 'pip.told=1' }), r('It was terrible.', 'terrible', { set: 'pip.told=2' }), r('Thank you for cleaning her.', 'thanks')),
      perfect: n('Really? Because the left leg says... no, no. Perfect! Yes. Perfect.', r('Do you know a lot about ships?', 'ships')),
      terrible: n('Thank you! Nobody ever says that! They all say "perfect", and then I pull half a hill out of the engine.', r('Do you know a lot about ships?', 'ships')),
      thanks: n('You are welcome! Nobody thanks me. Well, Tomas does. And one captain, but I think that captain wanted my sandwich.', r('Do you know a lot about ships?', 'ships')),
      ships: n('Every one that ever docked here! Names, engines, which side they leak on. I have a book. I have never flown one. Yet. I say "yet" a lot.'),
    } },
    { id: 'wreck', on: 'did.wreck', nodes: {
      start: n('You came back! I counted the lights. There was one light too few, and then I ran, and then it was you in the hatch. Don\'t do that. I mean: hello. I am glad.',
        r('What happens to the wreck?', 'wreck'), r('I am glad too, Pip.', 'glad')),
      wreck: n('She is in the bay. I put a sheet over her. Tomas says ships don\'t feel anything. But he brought the sheet.'), glad: n('Good! That is all. I have to go and polish something now. Very hard.'),
    } },
    { id: 'death', on: 'did.death', nodes: { start: n('I kept the locker. For {lost}. I have not opened it. I did not know if I should clean it, or if you leave it like that. How do you do it right?', r('Leave it for a while.', 'leave'), r('We will do it together.', 'together')), leave: n('Yes. All right. I will put a small lamp there. Lockers are so dark.'), together: n('Thank you. I did not want to do it alone. ... There is a drawing in here. It is your ship. All of you are waving.') } },
    { id: 'ship', if: 'did.ship', nodes: { start: n('A new one! A new one! I was there when they put her down. Can I sit in her? Only sit! I will not touch the red one. Is there a red one?', r('Go on. Sit.', 'sit', { set: 'pip.sat' }), r('Not with those hands.', 'hands')), sit: n('... It is so quiet in there. You can hear yourself being brave.'), hands: n('What is... oh. Right. Oil. I will be back in one minute. Two! There is a lot of oil.') } },
    { id: 'worlds', if: 'did.worlds>=4', nodes: { start: n('Four worlds! I have a list on the wall. I put a pin in for each one of yours. I only have four pins. Please stop for a week.', r('I will bring you a pin.', 'pin'), r('Which one would you see first?', 'which')), pin: n('From where? No, don\'t tell me! From a place without a name!'), which: n('The storm one! No. The ice one! No. ... The one where the others are.') } },
  ],
  hellos: [
    ['hurt.pip', 'It is only a small one! Look, I can still wave! Ow. With this one, I can still wave.'], ['crew.pip', 'I checked her legs. All four! I check them every hour. It is not that I am worried. I just like the number.'], ['crew.pip', 'I can see the yellow pad from up here. Somebody new is scrubbing it. In CIRCLES. Nobody scrubs in circles!'], ['left.pip !crew.pip', 'I tell everybody about our ship. They hide now when they see the hat.'],
    ['pip.end=2', 'Station tug, Pilot Larsen speaking! ... I know that you are standing in front of me. I like saying it.'], ['pip.end=3', 'Three hundred and something days to go. I have a new book. It is about patience. It is very long.'],
    ['pip.told=2 did.land~0', 'And? Terrible again? I have the brush ready!'], ['now.hour>=17', 'I am off work, and I still came past the bay twice. Is that sad? Don\'t say.'],
    'Do you know that your engine makes a small "tok" when it cools down? I sit there and wait for it.', 'The yellow pad is clean. The blue pad is clean. I cleaned the paint off the red pad. It is a grey pad now. Don\'t tell anyone.', 'A freighter came in backwards this morning. On purpose! It was the best day of my life.', 'I have a question about landing legs, but it has eleven parts.',
  ],
  again: ['Hello again! I was just going to clean that!', 'Did you forget something? I can run and get it. I am fast.', 'Two times in one day! Best day. Second best.'],
  topics: [
    { id: 'book', ask: 'What is in your book of ships?', nodes: { start: n('Yours is on page nine! "Yellow pad. Four legs. Crew: tired, nice." I write down one true thing for each.', r('Which one is the best?', 'best')), best: n('A tug called Little Sister. Forty years old. She pulled a whole freighter out of the ring\'s way, all alone. She is still here, behind the grey crates. Nobody looks at her. I do.') } },
    { id: 'tomas', ask: 'Did you learn all this from Tomas?', if: 'now.visit>=2', nodes: { start: n('Everything! He says I have good hands and a loud mouth. He says one of them can be mended.', r('And who taught you to fly?', 'fly')), fly: n('Nobody. Books. And I sit in the seats when I clean them. I know where every switch is, in the dark. I just don\'t know what happens when you push them. In real life, I mean.') } },
    { id: 'land', ask: 'Do you want to hear about the last landing?', again: 'visit', if: 'did.land', nodes: { start: n('Yes! Yes. Wait. Let me put down the bucket. ... Now.', r('It was {world}. It was beautiful.', 'nice'), r('We came down much too fast.', 'fast', { if: 'did.wreck' }), r('I closed my eyes.', 'eyes')), nice: n('I can see it. I can really see it. Say it again tomorrow, please. Slower.'), fast: n('How fast? No! Don\'t say it. Say it. ... Oh. That is a number for the book.'), eyes: n('You did NOT. ... Did you? Is that how it is done?') } },
  ],
  news: { ask: 'What is new in the bay?', none: 'Nothing today. I dropped a wrench. It was loud. That is everything.', says: { card: 'There is a card on the board: {work}! {pay}! I read them all. I am not allowed to take one. I asked.', near: 'I found {ore} dust in a landing leg! The pilot said they had been on {world}. You could look there!', storm: 'Everybody is running because of {world}! It is {weather}, {when}. Will you wait? You could wait here. We could look at the tug!', fair: 'The pilots say {world} is quiet right now. "A child could land there." I am not a child, but still!' } },
  bye: ['Fly well! Land... well!', 'I will keep the pad clean!', 'Bye! Bring sand! No. Don\'t. Well. A little.'],
};

/** Juno: few words, all of them sure. */
export const juno: PersonTalk = {
  scenes: [
    { id: 'first', nodes: {
      start: n('Yellow pad. You. I watched you come in.', r('And?', 'and'), r('Did you like it?', 'like'), r('Who are you?', 'who')),
      and: n('You brake late. You are lucky, or you are good. It looks the same from a window.', r('And who are you?', 'who')), like: n('I liked the part where it was over.', r('And who are you?', 'who')),
      who: n('Juno Reyes. Eleven years, six ships, all of them still in one piece. I am between ships. That is what you say when a captain is an idiot, and you told him so.', r('What did he do?', 'did'), r('Are you looking for work?', 'work')),
      did: n('Fuel for a landing, and none for the way up. "We will find some there." I left at the last station. He is probably still looking.', r('Are you looking for work?', 'work')), work: n('I am looking at who asks. Come to the bar in the afternoon. And bring your numbers: fuel, crew, how many came home.'),
    } },
    { id: 'crew', if: 'crew.juno', nodes: { start: n('Checked your ship. Seat was too low. Somebody short, or somebody careful?', r('Me.', 'me'), r('What do you think of her?', 'her')), me: n('Careful, then. I will put it back when you fly.'), her: n('She pulls left when she is tired. So do I. We will get along.') } },
    { id: 'wreck', on: 'did.wreck', nodes: { start: n('Heard about it. Tell me your speed, one second before.', r('Seven, eight metres a second.', 'seven'), r('I was not looking.', 'look')), seven: n('Legs fold at six. You knew it. So you lost those two higher up. Next time, brake where it feels silly to brake.'), look: n('That is the honest answer, and it is the worst one. Three numbers. Height, speed, fuel. Nothing else exists. Sing them if you must.') } },
    { id: 'death', on: 'did.death', nodes: { start: n('{lost}. I drank one. Did not finish it. You don\'t finish that one.', r('How do you get back into the seat?', 'seat')), seat: n('You sit down. Your hands remember. The head comes later. Sometimes a long time later.') } },
    { id: 'badge', on: 'did.badge', nodes: { start: n([
      ['did.badge=4', 'Red. Expert. I have seen four of those in eleven years. One of them is mine. Sit down, I am buying.'], ['did.badge=3', 'Orange. You landed that thing blind, then. Good. Now do it when it costs something.'],
      ['did.badge=2', 'Blue badge. So the canyon did not eat you. It ate me, the first time.'], 'New badge. Green. Everybody starts with green. Not everybody gets it.'], r('It was only the simulator.', 'only'), r('Thank you.', 'thanks')),
    only: n('The ground is not real in there. Your hands are.'), thanks: n('Don\'t thank me. Go and get the next one.') } },
  ],
  hellos: [
    ['pip.end=1 !lost.pip', 'The kid flies clean. Don\'t say that I said it.'], ['pip.end=2', 'That tug did a roll yesterday. A tug. I saw nothing.'], ['crew.juno', 'You feed your people well. The last one gave us paste.'], ['did.land^1 did.wreck<1', 'Watched you again. Better.'],
    'Window is free. Talk is cheap. Both have limits.', 'A freighter came in at two degrees off. I had to look away.', 'You are walking like somebody with a full tank.',
  ],
  again: ['Still here.', 'Say it.', 'You again. Good.'],
  topics: [
    hire('juno', '1,200. For that, she stands up straight again when you let go. Properly, not just a bit. And I say no when you are about to do something stupid.', 'Good. One rule. Nobody touches my seat.', 'Sure. Others are thinking, too. They think slower.'),
    { id: 'land', ask: 'How do you land well?', nodes: { start: n('Engine toward where you are going, not where you are. Kill the sideways first. Then the down. Then wait. Most people can\'t wait.', r('And with wind?', 'wind')), wind: n('Lean into it. A little. If you can see that you lean, it is too much. And a giant is not a place. Bring fuel for two.') } },
    { id: 'fear', ask: 'Were you ever afraid up there?', nodes: { start: n('Once. Everything worked. For nine hours, everything worked. I could not sleep for a week.', r('That makes no sense.', 'sense')), sense: n('Fly for eleven years. Then say that again.') } },
    { id: 'best', ask: 'What is the best thing you have seen?', if: 'now.visit>=2', nodes: { start: n('Ring shadow on a gas giant. Sun behind it. The whole crew stopped talking. Even the captain. That is how I know that it was beautiful.') } },
    part('juno', 'Did I say no once too often?', 'Fine. No hard feelings. You brake better than you did.', 'Then why are we standing here?'),
  ],
  news: { ask: 'How is it out there?', none: 'Quiet. Go and enjoy it.', says: { storm: '{weather}, {world}, {when}. You can land in it. You just can\'t choose where.', solar: 'Sun is going to spit at {world}, {when}. Stay in the hull.', fair: '{world}. Clear. If you want to practise, that is the place.' } },
  bye: ['Height, speed, fuel.', 'Fly it like you own it. Even if you don\'t.', 'Later.'],
};

/** Oskar's numbers are never the same twice, and he never hurries. */
export const oskar: PersonTalk = {
  scenes: [
    { id: 'first', nodes: {
      start: n('Sit, sit. I will move my leg. It is a good leg, but it does not listen. Lindqvist. Oskar. I dug for forty years. Did you see the hole at Lund? Two hundred metres. That was me.',
        r('With a laser?', 'laser'), r('Alone?', 'alone'), r('What did you find?', 'find')),
      laser: n('With a laser! With a laser, they say. With a hammer! ... Well. There was a laser too. But I held it like a hammer.', r('What did you find?', 'find')),
      alone: n('There were twelve of us. No, nine. There is always somebody who says there were twelve.', r('What did you find?', 'find')),
      find: n('Iron. Then more iron. Then a small thing that shone, and I thought: now I am rich. It was my own lamp. I had dug in a circle. Remember that, young one. In the dark, always leave a mark.', r('I will leave marks.', 'marks', { set: 'oskar.marks' }), r('You made that up.', 'made', { set: 'oskar.doubt' })),
      marks: n('Good. Then this leg was good for something.'), made: n('Ha! Half of it. But I will never tell you which half. It would spoil the other one.'),
    } },
    { id: 'death', on: 'did.death', nodes: { start: n('I heard. ... You know, they always tell you that it gets easier. It does not. You get bigger around it. Like a tree around a nail.', r('How many did you lose, Oskar?', 'many'), r('Thank you.', 'thanks')), many: n('Four. That number I never get wrong.'), thanks: n('Hm. Finish the day. Then finish the next one.') } },
    { id: 'deep', if: 'did.worlds>=2', nodes: { start: n('You have been on two worlds now, they say. I was on eleven. Or seven. Which rock was the hardest?', r('The one that I landed on too fast.', 'fast'), r('They all give way in the end.', 'giving')), fast: n('Ha! Yes. That one is hard everywhere.'), giving: n('So do we, young one. The question is who gives way first. Eat something, dig in the mornings, and it is the rock.') } },
  ],
  hellos: [
    ['oskar.end=1', 'She laughs when I lose. Just like Jonas. It is worth losing for.'], ['oskar.end=2', 'I sit on the bench now. The bar has too many chairs. ... It is all right. She knows. That is what I carried it for.'], ['oskar.end=3', 'She brought me a cushion yesterday. For the chair. I could not look at her.'],
    ['oskar.doubt', 'Here is one who doesn\'t believe me! Sit down. I have a new one. This one is nearly true.'], ['oskar.marks', 'Do you still leave marks? Good. Good. I tell everybody that I taught you.'],
    'Did I tell you about the two hundred metres? It was three hundred.', 'I found a coin in this chair today. I have sat in it for nine years. You see? You never stop being a miner.', 'My leg says that there is a storm somewhere. My leg is always right. It is just never exact.', 'In my day, a day was longer. We used it twice.',
  ],
  again: ['Back already? I had only got to the second hour of it.', 'Where was I? It does not matter. Sit.', 'You have good timing. I was about to be quiet.'],
  topics: [
    { id: 'dig', ask: 'Tell me something about digging.', again: 'visit', nodes: { start: n([['now.visit>=7', 'Every tunnel is two tunnels, young one. The one in, and the one out. People only plan the first one.'], ['now.visit>=5', 'A full bag is a slow bag. I knew a man who died with ninety kilos of silver on his back and an empty bottle of air. Eighty kilos. He could have put down two stones. Only two.'], ['now.visit>=3', 'Dig where it changes. Where one stone meets another, there the good things sit. Like people at a door at a party.'], 'Go down in steps. Steps! A straight hole is a grave that you have not paid for yet. With steps you can walk home when the mule dies.']) } },
    { id: 'leg', ask: 'What happened to your leg?', nodes: { start: n('A door fell on it. On Tuesday it was a rock. On Fridays I say that it was a woman. The rock was real.', r('And what really happened?', 'real')), real: n([['oskar.o4', 'You know now. You are one of three who do.'], ['oskar.o2', 'You know now. That makes two of us.'], '... It was a long day, a long way from here. Ask me about something else. Ask me about the hammer.']) } },
    { id: 'miss', ask: 'Do you miss it?', if: 'now.visit>=2', nodes: { start: n('I miss switching off the lamp. You are far down. You switch it off. And you hear nothing, and it is not empty. It is full of nothing. You can\'t explain it to people who live beside a noodle stall.', r('I know what you mean.', 'know', { if: 'did.land' }), r('It sounds lonely.', 'lonely')), know: n('Yes. I saw that you did. That is why I moved my leg.'), lonely: n('Never. That came later. Up here.') } },
  ],
  news: { ask: 'What does your leg say today?', none: 'My leg says nothing. It is asleep. Lucky leg.', says: { far: 'Listen. {ore}. On {world}, but far from the usual places. You have to walk or fly for it. Nobody does. That is why it is still there.', near: '{ore}? {world}! I would go there with my eyes shut. Close to the landing place, too. I should charge money for this.', storm: 'It hurts on the left. That means {weather} on {world}, {when}. Or that I sat wrong.' } },
  bye: ['Leave a mark!', 'Go on, go on. I have the chair.', 'Come back, and I will tell you how it ends. I don\'t know yet either.'],
};

/** Amina asks what her pupils ask, and brings the answers back to them. */
export const amina: PersonTalk = {
  scenes: [
    { id: 'first', nodes: {
      start: n('Excuse me. You go down there, don\'t you? I am Amina. I teach twenty-two children who have never stood on a planet. May I ask you something for them? They want to know: which way does it go when you drop a thing?',
        r('Down. Slower than here, mostly.', 'down', { set: 'amina.kids+1' }), r('It depends where you drop it.', 'depends', { set: 'amina.kids+1' }), r('Straight onto my foot.', 'foot', { set: 'amina.kids+1 amina.funny' })),
      down: n('"Slower than here." They will drop everything tomorrow, to check. I will need more chalk.', r('Are they really never on a planet?', 'never')), depends: n('Oh, they will love that. And they will hate it. It is a real answer.', r('Are they really never on a planet?', 'never')), foot: n('I will tell them exactly that. You have just become the most important scientist in class two.', r('Are they really never on a planet?', 'never')),
      never: n('Born here. For them, the floor goes up on both sides, and that is how a floor is. One of them asked me what holds the sky on, if there is no roof. I did not have a good answer. I will ask you more, if I may.'),
    } },
    { id: 'q2', if: 'amina.kids~1', nodes: {
      start: n([['amina.funny', 'The foot was a great success. Three children have limped all week. Now they ask: are you afraid of the dark, when you are under the ground?'], 'They wrote down your answer. It hangs on the wall, with a drawing of you. You have very long arms. Now they ask: are you afraid of the dark, when you are under the ground?'],
        r('Yes. That is why I carry a lamp.', 'yes', { set: 'amina.kids+1 amina.dark=1' }), r('No. The dark is only the light resting.', 'no', { set: 'amina.kids+1 amina.dark=2' }), r('I sing.', 'sing', { set: 'amina.kids+1 amina.dark=3' })),
      yes: n('Thank you. There is one boy who will sleep better because a miner is afraid too.'), no: n('Did you just make that up? I am going to steal it. I am a teacher. We are allowed.'), sing: n('What do you... no. I will let them guess. We will have a whole lesson out of it.'),
    } },
    { id: 'q3', if: 'amina.dark~1', nodes: {
      start: n([['amina.dark=3', 'They decided that you sing the counting song. They sing it for you now, on Mondays. The last question for this week is from Sofie, who is Tomas\'s: "Does the planet mind when you dig?"'], ['amina.dark=1', 'Eleven children have drawn you with a lamp. In one of them, you are a lamp. The last question for this week is from Sofie, who is Tomas\'s: "Does the planet mind when you dig?"'], 'It hangs over the light switch now: "The dark is only the light resting." The last question for this week is from Sofie, who is Tomas\'s: "Does the planet mind when you dig?"'],
        r('I hope not. I try to dig carefully.', 'hope', { set: 'amina.kids+1 amina.mind=1' }), r('It is a rock, Sofie. It has patience.', 'rock', { set: 'amina.kids+1 amina.mind=2' }), r('Sometimes I think that it does.', 'think', { set: 'amina.kids+1 amina.mind=3' })),
      hope: n('Then she will tell her father to be careful with his screws. This is how the world gets better. By screws.'), rock: n('She will not accept that. She will want to ask the rock. ... Could you bring one? A small one?', r('I have plenty.', 'plenty')), think: n('So does she. She asked if anybody says thank you to it. I had to go and look at the board for a while.'), plenty: n('Not too big. The last visitor brought one that needed a trolley. We call it the headmaster.'),
    } },
    { id: 'death', on: 'did.death', nodes: { start: n('The children know. Children always know. They asked me if {lost} is on a star now. I said that I would ask you.', r('Tell them yes.', 'yes'), r('Tell them: on {lostworld}. That is far enough.', 'world'), r('I don\'t know, Amina.', 'dont')), yes: n('I will. And I will show them which one.'), world: n('Then I will show them where it is. They can wave from the window. It goes past twice a day.'), dont: n('Then I will tell them that nobody knows, and that we can still wave. They are good at waving.') } },
  ],
  hellos: [
    ['edda.end=3', 'We have a tree in the classroom! They have given it a name. It is called Mister Leaf. I had no vote.'], ['noor.end=1', 'The children drew the shelter on the ice. There is a doctor standing on the roof with a cape.'], ['amina.mind=2', 'The rock lies on Sofie\'s desk. She says that it has not answered yet, but it is thinking.'], ['amina.kids>=2', 'Your drawing is still on the wall. Somebody has given you a dog.'],
    'Twenty-two children, one of them with a frog. There are no frogs on this station. I have stopped asking.', 'I have corrected nineteen tests. "What is a horizon?" Eleven wrote: "A mistake."', 'Good day! Quiet, isn\'t it? They are painting. Quiet is never free.',
  ],
  again: ['You have a face like somebody who forgot a question.', 'Yes? You may speak without raising your hand.', 'Still painting. Still quiet. I am worried.'],
  topics: [
    { id: 'learn', ask: 'What do you teach them?', nodes: { start: n('To count, to read, and to put on a mask in four seconds. The last one is not in the book. I put it there.', r('In four seconds?', 'four')), four: n('The best one does it in three. She is five years old. I am proud of it, and I wish that I did not have to be.') } },
    { id: 'pip', ask: 'Was Pip in your class?', nodes: { start: n('In my first year here. Pip answered every question before I had finished asking it. Half of the answers were wonderful, and half were for a different question.', r('And today?', 'today')), today: n('Today Pip runs past the school, and all of them press their noses on the glass. You don\'t need to be a captain to be somebody\'s hero.') } },
    { id: 'home', ask: 'Do you want them to go down one day?', if: 'now.visit>=3', nodes: { start: n('I want them to be able to choose. That is all that a school is: more doors. What they do with the doors is not my business. ... I would like them to write, though.') } },
  ],
  news: { ask: 'What do they talk about at the school?', none: 'Only the frog.', says: { card: 'The big ones play "contract" in the break. One of them wanted to do the real one: {work}. I said, after maths.', fair: 'We looked through the telescope. {world} is clear today. They say that they saw your footprints. I did not correct them.', near: 'We made a map of ores. {world} has {ore}, close to the landing place. Sofie coloured it. It is right, I checked.' } },
  bye: ['Come back with an answer. Or with a question. We take both.', 'Go carefully. You are on our wall.', 'Goodbye! I hear glass. Excuse me.'],
};

/** Edda speaks of plants as of children, and of people as of weather. */
export const edda: PersonTalk = {
  scenes: [
    { id: 'first', nodes: {
      start: n('Stop there. Your boots. What is on them?', r('Moon dust.', 'dust', { if: 'on.moon', set: 'edda.boots=1' }), r('Only the street.', 'street', { set: 'edda.boots=2' }), r('I would rather not say.', 'say', { set: 'edda.boots=3' })),
      dust: n('Sharp as glass, that. My ferns would never forgive you. Stay on the path, and we can be polite with each other.', r('What do you grow in here?', 'grow')), street: n('The street is the worst. Everybody walks on it. Stay on the path, and we can be polite with each other.', r('What do you grow in here?', 'grow')), say: n('Hm. Honest, at least. Stay on the path.', r('What do you grow in here?', 'grow')),
      grow: n('Half of what you breathe. Nobody thinks of that. They come and say "pretty". It is not pretty. It is work. Forty beds, two thousand children, and every one of them wants something different.', r('It is a little pretty.', 'pretty', { set: 'edda.pretty' }), r('What do they want?', 'want')),
      pretty: n('... In the mornings. When the lamps come up. Yes. A little.'), want: n('Light, water, potash and peace. I can give them three. The potash comes when it comes, and Hal wants it for his melons.'),
    } },
    { id: 'death', on: 'did.death', nodes: { start: n('I planted something for {lost}. It is a bean. I know. But beans come up quickly, and I thought you would want to see something come up.', r('Thank you, Edda.', 'thanks'), r('A bean is perfect.', 'bean')), thanks: n('Don\'t thank me. Thank the bean. It has to do it.'), bean: n('It is. Everybody plants a rose. You can\'t eat a rose.') } },
    { id: 'ice', if: 'on.ice', nodes: { start: n('You were on the ice. I can smell it on your coat. Clean. My children drink that, you know. Every drop in there was ice once, and it was asleep for a very long time.', r('And now it is a tomato.', 'tomato'), r('Did it sleep well?', 'sleep')), tomato: n('Now it is a tomato. You understand more than you show. Come again.'), sleep: n('Better than I do. I hear every pump.') } },
  ],
  hellos: [
    ['edda.end=1', 'One apple. One. She is ninety-one centimetres taller than I am, and it took her nineteen years. You may look. You may look for one minute.'], ['edda.end=2', 'They are nice people, in the new rooms. They water the window boxes too much. I have written them a letter. ... And how is my small one?'], ['edda.end=3', 'Mister Leaf. She is a "she", and she is an apple tree, and she is called Mister Leaf. I go there on Wednesdays.'],
    ['edda.boots=3', 'You. With the boots. Did you wipe them? ... You did. Hm.'], ['now.hour>=17', 'I am sitting. It is allowed. The lamps go down now, and they like to be alone.'],
    'The beans are fighting with the peas again. I have put a string between them.', 'Somebody knocked on the glass. The lettuce has not been the same since.', 'You breathe out. They breathe in. It is the only honest trade on this station.', 'Nine days without a new spot on a leaf. I have not told them that I am pleased. They would stop.',
  ],
  again: ['Did you wipe them again?', 'One doesn\'t visit plants twice a day. It makes them nervous.', 'Hm. You. Still.'],
  topics: [
    { id: 'long', ask: 'How long have you been here?', nodes: { start: n('Longer than the door. They built the station round four big lamps and a box of earth. I was holding the box.', r('Where was the earth from?', 'earth')), earth: n('From my mother\'s garden. Eleven kilos. They asked if I had any personal luggage. I said: yes, this.') } },
    { id: 'hal', ask: 'What do you think of Hal?', nodes: { start: n('He sells my children on the street. To people with spoons. ... But he never wastes one. I looked in his bin once. It was empty. So I let him talk.') } },
    { id: 'quick', ask: 'Could you grow something on a moon?', if: 'did.land', nodes: { start: n('You could. Put a box round it, and light, and air, and water, and somebody who gets up at five for thirty years. It is never the moon that is the problem. It is the somebody.', r('Would you do it?', 'would')), would: n('Ask me when I was sixty.') } },
  ],
  bye: ['Wipe them next time, too.', 'Close the draught behind you.', 'Go. You are standing in their light.'],
};
