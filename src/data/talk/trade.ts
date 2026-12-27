import type { PersonTalk } from './types';
import { m, n, r } from './write';

/** Those you do business with: the trader, the mechanic, the freight clerk. */

/** Mara counts everything and thanks nobody. */
export const mara: PersonTalk = {
  scenes: [
    { id: 'first', nodes: {
      start: n('You are new. You looked at the door before you looked at the prices. Mara Voss. I buy what you dig.',
        r('What do you buy?', 'what'), r('Do you always count people at the door?', 'count'), r('I only came to look.', 'look')),
      what: n('Ore. All of it. Glass, brick and cut stone too. Not plain rock. Everybody brings me plain rock once.',
        r('How do you set your prices?', 'price'), r('I may have some rock.', 'rock', { set: 'mara.rock' })),
      rock: n('Then you have a floor for your next house. The door is wide, take it with you.', r('How do you set your prices?', 'price')),
      count: n('Seventy-one today. Four bought something. One stole a lamp and brought it back. You learn a lot at a door.',
        r('Which one will I be?', 'which'), r('And what do you buy?', 'what')),
      which: n('Ask me in a month.', r('What do you buy?', 'what')),
      look: n('Looking is free. Leaning on the scales costs money, so please don\'t.', r('Fair enough. What do you buy?', 'what')),
      price: n('I don\'t. The market does. If you sell me a mountain of one thing, its price falls. Then it rests and comes back. So bring me different things, and we will get along.',
        r('Do people try to cheat you?', 'cheat'), r('And if I need a better price?', 'better')),
      cheat: n('Every week. Wet ore. Painted ore. Once a crate with a cousin in it, to make it heavier. Will you try it?',
        r('Never.', 'never', { set: 'mara.word' }), r('Only if I get very bored.', 'bored', { set: 'mara.joke' })),
      never: n('People say that word quickly. I will write it down, and we will see.'),
      bored: n('Good. An honest answer about being dishonest. I can work with that.'),
      better: n('Then you wait, or you dig something else. I have never seen a price go up because somebody was sad. Will you try to cheat me?',
        r('Never.', 'never', { set: 'mara.word' }), r('Only if I get very bored.', 'bored', { set: 'mara.joke' })),
    } },
    { id: 'death', on: 'did.death', nodes: {
      start: n('I heard about {lost}. I took a coin out of the till and put it on the shelf. I do that for each one. It is not much. It is what I do.',
        r('Thank you, Mara.', 'thanks'), r('How many coins are up there?', 'coins')),
      thanks: n('Don\'t thank me. Bring the others home.'),
      coins: n('More than I like. I count everything here. I don\'t count those.'),
    } },
    { id: 'wreck', on: 'did.wreck', nodes: {
      start: n([['did.wreck>=3', 'Another ship. That is {wrecks} now. You are the best customer the scrap dealer never met.'], 'They tell me your shuttle is now a lot of small shuttles.'],
        r('And its pilot is dead.', 'pilot'), r('The ground came up too fast.', 'ground')),
      pilot: n('I know. Ships have a price. I can look it up. For the other thing I have only the coins.'),
      ground: n('The ground does not move. I checked. It was you. Come down slower, and you will have more to sell me.'),
    } },
    { id: 'big', if: 'did.sale>=1500', nodes: {
      start: n('Your last big sale. I counted it twice, because I liked it. Do you know what most people do after a sale like that?',
        r('They buy a better ship?', 'ship', { set: 'mara.plan=1' }), r('They go to the bar?', 'bar', { set: 'mara.plan=2' }), r('They save it?', 'save', { set: 'mara.plan=3' })),
      ship: n('The clever ones. Then they come back with three times the ore, and I need a bigger shelf. Go and see Tomas.'),
      bar: n('Yes. And in the morning they sell me their boots. I have a whole box of boots.'),
      save: n('Nobody saves it. One person saved it, in twenty years. It was me.'),
    } },
    { id: 'rock', if: 'mara.rock did.sold>=300', nodes: {
      start: n('Real ore. And on your first day you wanted to sell me rock. You learn. That is rarer than gold, and gold is only number three on my list.',
        r('What is number one?', 'one'), r('I still have the rock.', 'still')),
      one: n('People who come back.'),
      still: n('Of course you do. Put a lamp on it and call it a table.'),
    } },
  ],
  hellos: [
    ['rui.end=1', 'Rui played until two last night. I closed late. The numbers do not mind, for once.'],
    ['now.money<100', 'Your purse is light today. Then let us make it heavier. What have you got?'],
    ['did.sale>=1500 mara.plan=1 did.ship', 'A new ship on the yellow pad. You listened to me. Nobody listens to me.'],
    'The scales are clean, the light is good, and I am in a fair mood. That is the best it gets.',
    'Sixty-four people so far today. Sixty-five with you.',
    'If it shines, I will look at it. If it does not shine, I will look at it for longer.',
    'Somebody offered me a star map for a sandwich this morning. I took it. It was wrong. The sandwich was old.',
  ],
  again: ['Did you forget something, or did you remember something?', 'The prices are the same as five minutes ago. I looked.', 'Sixty-five again. I don\'t count twice.'],
  topics: [
    { id: 'sell', ask: 'I have something to sell.', again: 'always', nodes: { start: n('Put it here.', r('Here it is.', 'end', { do: 'sell' }), r('No, I will keep it for now.', 'keep')), keep: n('Your ore, your choice. It does not go bad. Water does, a little.') } },
    { id: 'job', ask: 'How did you become a trader?', nodes: {
      start: n('My mother sold air. Real air, in bottles, to people who had plenty. She said: find what people are afraid to lose. I sell to people who are afraid to come home with nothing.',
        r('That sounds sad.', 'sad'), r('That sounds clever.', 'clever')),
      sad: n('It is only sad if you don\'t give a fair price. I do. So it is a service.'),
      clever: n('Clever would be to own the moon. I only own a counter. But nobody shoots rocks at a counter.'),
    } },
    { id: 'word', ask: 'You wrote my promise down?', if: 'mara.word did.sold>=1000', nodes: {
      start: n('Page forty. "Never", it says, with your name. Beside it there is a small tick. No wet ore, no cousins.', r('And what does that make me?', 'makes')),
      makes: n('A line I don\'t check any more. That saves me two minutes each time. I have worked it out. In ten years you will give me a whole day.'),
    } },
    { id: 'people', ask: 'What do you think of the others here?', if: 'now.visit>=2', nodes: {
      start: n('Tomas gives too much away. Bea charges too little. Viktor reads every paper but the one that matters. Rui owes me money.',
        r('How much does Rui owe you?', 'rui'), r('And Ilse?', 'ilse')),
      rui: n('Ninety credits. And four years. The credits I can count.'),
      ilse: n('Ilse knows everything about everybody and has never sold a word of it. It is a terrible waste of a business. I like her very much.'),
    } },
  ],
  news: { ask: 'What are prices doing?', none: 'Nothing worth your time. When it moves, I will know it before the market does.', says: { bill: 'They vote {when}. On this: {law}. If it touches what you carry, sell before. I would.', law: 'New law: {law}. I do not make them. I only have to explain them, forty times a day.',
    high: '{ore} stands at {price} a tonne. That is {pct} per cent more than usual. I would not sleep on that.', low: '{ore} is weak. {price} a tonne, {pct} per cent under its normal price. If you can keep it, keep it.',
    rise: '{ore}, {price} today. The people who buy it are getting nervous. I think it goes up.', fall: 'Sell {ore} soon if you have it. {price} now. I don\'t think that lasts.', glut: 'You have sold me so much {ore} that it is {pct} per cent cheaper. Give it a few hours to rest. Dig something else.',
  } },
  bye: ['Mind the step. It is not for sale.', 'Come back heavier.', 'Go. Dig. I will be here.'],
};

/** Tomas talks to machines, and to people as if they were machines he is fond of. */
export const tomas: PersonTalk = {
  scenes: [
    { id: 'first', nodes: {
      start: n('One moment. I am telling this pump that it is a good pump. There. You must be from the yellow pad. I am Tomas. I heard your landing legs before I saw you.',
        r('What did they say?', 'legs'), r('You talk to pumps?', 'pumps'), r('Can you make my shuttle better?', 'better')),
      legs: n('"Help", mostly. They will hold. But put her down softly, and they will thank you for years.', r('Can you make her better?', 'better')),
      pumps: n('Everybody talks to machines. I only say nice things. You would be surprised how much longer they last.', r('Can you make my shuttle better?', 'better')),
      better: n('Always. Engine, tank, legs, hold, steering. They lie there on the left, with the price on each. On the right are parts for your mothership. Take your time. What do you want from a ship?',
        r('That she is fast.', 'fast', { set: 'tomas.want=1' }), r('That she carries a lot.', 'lot', { set: 'tomas.want=2' }), r('That she brings us home.', 'home', { set: 'tomas.want=3' })),
      fast: n('Then the engine first. And please, the legs second. Fast people always forget that they also have to stop.'),
      lot: n('The hold, then. But a full ship is a slow ship. She needs more engine to stop, too. Heavy things have their own ideas.'),
      home: n('That is the right answer. I have asked that question for thirty years, and I like you a little better now. Look at the legs and the tank.'),
    } },
    { id: 'death', on: 'did.death', nodes: {
      start: n('Sit down a moment. I know about {lost}. I keep asking myself: was it a bolt? Was it one of mine?',
        r('It was not your fault.', 'fault'), r('I ask myself the same thing.', 'same')),
      fault: n('You are kind. I will check all the bolts again anyway. It is how I sleep.'),
      same: n('Then we are two. Here is what I learned: ask the question once, answer it honestly, and then fix something. Anything. A lamp. It helps.'),
    } },
    { id: 'wreck', on: 'did.wreck', nodes: {
      start: n([['did.wreck>=3', 'She is gone too? My friend. {wrecks} ships. I don\'t shout. I am only going to stand here and breathe for a bit.'], 'I saw the pictures of the wreck. Are you hurt? No, first you, then the ship.'],
        r('I am fine. She is not.', 'fine'), r('Can you bring her back?', 'back')),
      fine: n('Then it is a good day with a bad part in it. A wreck can be built again for a third of her price. She stands in the bay. Tell me when.'),
      back: n('For a third of what she cost, yes. Go to her in the bay and say the word. She will not even remember it. Ships are lucky like that.'),
    } },
    { id: 'ship', if: 'did.ship', nodes: {
      start: n('A new shuttle! I walked round her this morning before anybody was up. Lovely feet. Have you given her a name?',
        r('Not yet.', 'no'), r('Yes. Second Chance.', 'chance', { set: 'tomas.ship=1' }), r('Yes. The Turnip.', 'turnip', { set: 'tomas.ship=2' })),
      no: n('Don\'t wait too long. A ship without a name picks one herself, and you will not like it.'),
      chance: n('Good. I will paint it small, inside the door, where only the crew can see.'),
      turnip: n('The... yes. Well. A turnip is round, and strong, and nobody steals one. I will paint it small.'),
    } },
  ],
  hellos: [
    ['pip.end=1 !lost.pip', 'Pip wrote to me from your ship. Four pages, and three of them were about the engine. I am so proud I read it to the pump.'],
    ['tomas.ship=1', 'How is Second Chance? Tell her I asked.'], ['tomas.ship=2', 'How is the Turnip? I still laugh, but only when I am alone.'],
    ['did.wreck^1', 'You came on your own feet. That is the first thing I look at now.'],
    'I found a screw this morning. Nobody knows where it is from. Nothing has fallen off yet. I am worried.',
    'Come in. Don\'t touch the blue one, it is thinking.',
    'My daughter asked why I work with ships and not with people. I said that ships tell me where it hurts.',
    'Listen. Hear that? No? That is a good engine.',
  ],
  again: ['Back again! Did something fall off?', 'I am still here. So is the pump.', 'If you keep coming, I will give you a broom.'],
  topics: [
    { id: 'bench', ask: 'Which parts are on the benches?', again: 'always', nodes: { start: n('Those for the shuttle on the left, for your mothership on the right. With more than one shuttle, I can lay out the parts of the next one.', r('Do that, please.', 'end', { do: 'bench' }), r('Leave it as it is.', 'leave')), leave: n('Good. I had just put them straight.') } },
    { id: 'want', ask: 'You asked what I want from a ship. What do you want?', nodes: {
      start: n('Quiet. When she runs well, she is quiet, and when she is quiet, nobody is dying. That is all I want from anything.',
        r('Did you ever fly?', 'fly'), r('You have a daughter?', 'daughter')),
      fly: n('Once. I looked out of the window and saw a loose panel, and I was not able to think of anything else for six hours. Never again.'),
      daughter: n('Seven years old. She is in Amina\'s class. Last week she took the clock apart. She put it together again too, and now it is faster. I am a happy man.'),
    } },
    { id: 'tip', ask: 'Have you any advice for flying?', if: 'did.land', nodes: {
      start: n([['tomas.want=1', 'For somebody who likes it fast? Turn her tail down early. Brake early. Then you may be fast in between.'], 'Down slowly, and straight. Under three metres a second she will not even wake up. Over six, I will need a new ship and you will need a doctor.'],
        r('And if a leg bends?', 'leg')),
      leg: n('Then you hold on to it from outside and mend it. It takes twenty seconds with a kit. She will not lift off with a bent leg. She is cleverer than some pilots.'),
    } },
    { id: 'mara', ask: 'Mara says you give too much away.', if: 'now.visit>=3 mara.word|mara.joke', nodes: {
      start: n('She says it because it is true. She also comes down every spring and pays for the lamps I gave to the school. She thinks I don\'t know.', r('Will you tell her you know?', 'tell')),
      tell: n('Never. She would stop. You can\'t fix a thing that works.'),
    } },
  ],
  news: { ask: 'What do you hear?', none: 'Only the pump. It is happy. That is my news.', says: {
    near: 'People bring me parts full of dust, and I can tell where they were. There is {ore} on {world}, close under the ground. The dust does not lie.', storm: 'They say {weather} comes to {world} {when}. Dust in the bearings, water in the joints. Wait if you can. Forecasts are wrong sometimes. My knee is not.',
    solar: 'A solar storm, they say, over {world}, {when}. A ship keeps it out. A suit does not. Stay under something.', fair: 'It is quiet over {world}. Nothing is on its way. A good time to put a ship down.',
  } },
  bye: ['Softly down. That is all I ask.', 'Say hello to your engine from me.', 'Go well. Come back with all four legs.'],
};

/** Viktor is exact, and hides behind it. */
export const viktor: PersonTalk = {
  scenes: [
    { id: 'first', nodes: {
      start: n('Good day. Hale, freight. The board behind me is not decoration. Each card is a contract. I say this because on Monday somebody took one home as a picture.',
        r('How does the board work?', 'board'), r('Was it a nice picture?', 'picture')),
      picture: n('It was one load of iron. They hung it over their bed. We had to send a letter.', r('And how does it work?', 'board')),
      board: n('You take a card. You do what it says. Goods go by the load: one load is a mothership\'s hold, full. Nobody here opens the book for less. You hand it over here before the time is up. You are paid, and I fill in a part of your next star. The first star is quick. The fifth is not. With stars you may take better cards. Strictly speaking, it is very simple.',
        r('And if I am late?', 'late'), r('And if I give up?', 'giveup')),
      late: n('Then you are paid less, down to one half. And nothing goes on your star. I don\'t enjoy it. I also don\'t change it.', r('Do you read everything you sign?', 'read')),
      giveup: n('Then I rub out two parts of your star. If there are not two, I open the star before it. The people on the other end lose more than that. They were waiting for you. I ask you to think of them as people. It is not on the card, so I say it.', r('Do you read everything you sign?', 'read')),
      read: n('Naturally. ... Mostly. In my first year I read every word. That was a long time ago. Will you keep to your contracts?',
        r('Every one.', 'every', { set: 'viktor.word' }), r('I will try.', 'try')),
      every: n('I have noted it. In ink.'),
      try: n('That is what the honest ones say. Good.'),
    } },
    { id: 'dropped', if: 'did.dropped', nodes: {
      start: n([['viktor.word', 'You gave a contract back. You told me: every one. I wrote it in ink. I now have to write something beside it.'], 'You gave a contract back. I have rubbed out two parts of your star. I am sorry about it. It took me a while to find the right form.'],
        r('It was too hard for me.', 'hard'), r('Something came up.', 'came')),
      hard: n('Then say so before you take the card. I can help with that. I know what all of them mean, even the ones that lie a little.', r('Which ones lie?', 'lie')),
      came: n('Something always does. I have a drawer full of somethings.'),
      lie: n('"Easy ground." There is no easy ground. "A small crate." Bring the mule.'),
    } },
    { id: 'done', if: 'did.done>=1', nodes: {
      start: n('Your first delivery is in the book. Complete, and signed. I looked at the page for a while. There is something pleasant about a full line.',
        r('Do you ever leave this desk?', 'leave'), r('What happens to the things I bring?', 'happens')),
      leave: n('At six. I sit on a bench and watch people who are not in a line. Then I go home and put my shoes in a line.'),
      happens: n([['did.rescue', 'You brought a person, so: they sleep, they eat Bea\'s noodles, and they ask for your name. I am allowed to give it. I do.'], 'Iron becomes walls. Water becomes tea. Potash becomes tomatoes. Somewhere there is a tomato that is partly you.']),
    } },
    { id: 'late', if: 'did.late', nodes: {
      start: n('Late. I have paid you what the paper allows. Between us, the clerk on the other side also waited a long time once. It was me. I don\'t forget it, but I don\'t hold it against you.', r('What were you waiting for?', 'what')),
      what: n('A ship. It came. That is a short story, and I like it that way.'),
    } },
    { id: 'five', if: 'now.stars>=5', nodes: {
      start: n('Five stars. I had to order the fifth one. We did not have any. Strictly speaking, I may now call you "reliable". Congratulations.', r('Is there a sixth?', 'six'), r('I am honoured, Viktor.', 'honoured')),
      six: n('No. After five there is only work. But better work.'),
      honoured: n('So you should be. The last one who had five was a captain with one eye. She read every card twice, once for the missing eye.'),
    } },
  ],
  hellos: [
    ['viktor.end=1', 'Good day. All rescue cards are read aloud at noon now. You can hear me from here to the gardens. I am told I have a good voice.'],
    ['viktor.end=2', 'Good day. They let me keep the chair until they find a new clerk. I read everything now. Even the soup menu.'],
    ['viktor.end=3', 'Good day. ... Forgive me, I was counting the cards. All of them are there. I count them often now.'],
    ['now.jobs>=1', 'You have work open. I don\'t say this to press you. I say it because it is my job to say it.'],
    'Good day. The board is in order. I am in order. The coffee is not.',
    'Good day. Somebody asked me if "paid on delivery" means before or after. I am still tired.',
    'Good day. Strictly speaking I am on my break. I don\'t know what to do with it.',
  ],
  again: ['Good day. Again. Strictly speaking, it is still the first one.', 'You were here four minutes ago. I am not complaining. I am recording.', 'Yes? The board has not changed.'],
  topics: [
    { id: 'jobs', ask: 'Which cards are good for me?', again: 'visit', nodes: { start: n([['now.jobs>=3', 'None. You have three. Three is the limit. I did not make the limit, but I agree with it.'], ['now.stars<1', 'With no stars, take the first one in the top row. It is for people who begin. It is always there, and it is always real.'], 'For {stars}: the cards on one world together. One trip, two or three signatures. That is not a secret. It is arithmetic.']) } },
    { id: 'long', ask: 'How long have you done this?', nodes: {
      start: n('Nineteen years. Forty thousand cards. I remember perhaps thirty of them.', r('Which ones do you remember?', 'which'), r('Do you like it?', 'like')),
      which: n('The strange ones. A piano for the ice moon. Two hundred left boots. And the ones where nobody came to collect.'),
      like: n('I like it when a line is full. You go home and nothing is left open. Most people never have that. ... I had that, for a long time.'),
    } },
    { id: 'nia', ask: 'Do you know Nia from the watch?', if: 'now.visit>=2', nodes: {
      start: n('Of course. She asks questions for a living and I answer them for a living. We should be friends. We have said good morning to each other for eight years.', r('Invite her for noodles.', 'noodles', { set: 'viktor.noodles' }), r('Good morning is a start.', 'start2')),
      noodles: n('I would need a reason. ... Is hunger a reason? I will look it up.'),
      start2: n('Yes. A long start.'),
    } },
  ],
  news: { ask: 'Is anything good on the board?', none: 'Nothing for you today, to be honest. The board turns every hour. So look again.', says: { bill: 'The council votes {when}. The paper says: {law}. I have read all nine pages. You are welcome.', law: 'There is a new law: {law}. Everybody has complained to me already, so please don\'t.',
    card: 'There is a card for {work}. It pays {pay}. I read it. All of it.', near: 'The surveys are public, but nobody reads them. {ore} lies close under the ground on {world}. Page two.', far: 'For those who can dig deep: {ore}, on {world}. It is in the survey, page nine, small print.',
  } },
  bye: ['Good day.', 'Until next time. I will make a note of it.', 'Safe flight. Strictly speaking, all flights should be.'],
};
