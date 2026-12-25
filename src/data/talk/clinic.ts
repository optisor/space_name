import type { PersonTalk, Topic } from './types';
import { m, n, r } from './write';

/** The clinic, and the watch, who is there when somebody needs one. */

const heal = (start: string, done: string, no: string, free: string): Topic => ({ id: 'heal', ask: 'Somebody is hurt: {hurt}.', if: 'now.hurt', again: 'always', nodes: {
  start: n([['noor.end=1', free], start], r('Please do. ({heal})', 'done', { do: 'heal' }), r('Not now.', 'no')), done: n(done), no: n(no),
} });

/** Noor gives orders because she is afraid for people. */
export const noor: PersonTalk = {
  scenes: [
    { id: 'first', nodes: {
      start: n('Sit. Breathe in. Out. Good. That was the examination. I am Dr Aziz. Newcomers wait until they are blue, so I look at everybody once. How long is the air in your suit good for?',
        r('Ten minutes or so.', 'ten'), r('I look at it when it beeps.', 'beeps'), r('Less than I would like.', 'less')),
      ten: n('Good. You know the number. Then turn back at half of it. The way home is as long as the way out. People forget that. It is written on many stones.', r('How many have you lost?', 'lost'), r('I will remember it.', 'remember', { set: 'noor.half' })),
      beeps: n('When it beeps the first time, you turn round. When it beeps the second time, you run. When it stops beeping, I get a new patient, or I don\'t. Turn back at half. Say it.', r('Turn back at half.', 'remember', { set: 'noor.half' }), r('How many have you lost?', 'lost')),
      less: n('An honest number. Buy a better pack before you buy a better laser. Rock can wait. And turn back at half of your air. Always.', r('I will remember it.', 'remember', { set: 'noor.half' }), r('How many have you lost?', 'lost')),
      lost: n('I know the number. I will not say it to somebody who goes down tomorrow. Turn back at half.', r('I will.', 'remember', { set: 'noor.half' })),
      remember: n('Good. If somebody is hurt, bring them here. They will carry less and use more air until they are mended. I don\'t ask how it happened. I can see how it happened.'),
    } },
    { id: 'death', on: 'did.death', nodes: {
      start: n([['noor.half', 'I read the report on {lost}. I am not going to say "half". You know it. You will hear it for the rest of your life, and you don\'t need my voice for that.'], 'I read the report on {lost}. I am sorry. I have a form for this. I am not going to use it.'],
        r('Could you have saved {lost}?', 'saved'), r('What do I do now?', 'now')),
      saved: n('Here? Perhaps. There? Nobody. That is the truth, and you asked. The hard part of my work is not the blood. It is the distance.'),
      now: n('You sleep. You eat. Tomorrow you check every suit twice. And in a week you come back and tell me how you are. That is an order.'),
    } },
    { id: 'hurt', on: 'did.hurt', if: 'now.hurt', nodes: { start: n([['now.bad', 'Stop there. You are holding your left side, and you think nobody sees it. Who else is hurt?'], 'You brought me somebody. Good. That is the right order: first the clinic, then the bar.'], r('{hurt}.', 'who')), who: n('I can mend that. It costs what the bandages cost. Say the word.') } },
    { id: 'big', if: 'on.giant', nodes: { start: n('You were on a giant. Your ankles are swollen. Don\'t argue, I can see them from here. Did you drink enough?', r('Yes.', 'yes'), r('Define "enough".', 'define')), yes: n('You blinked. Drink two glasses. I will wait.'), define: n('More than you did.') } },
  ],
  hellos: [
    ['noor.end=1', 'You look rested. So am I. Six hours, last night. Lena took my keys away. I have decided to allow it.'], ['noor.half did.land~0', 'You are back, and you are not blue. Half?'], ['now.hurt', 'Somebody of yours is hurt. I can wait, but it will not.'],
    'You are walking. That is a good start. What is it?', 'If it is a cold, drink something. If it is your heart, sit down. If it is a question, be quick.', 'Quiet morning. Please don\'t say it out loud. Lena believes that is what brings them in.', 'Somebody came with a splinter and left with a lecture. I feel better.',
  ],
  again: ['Did you forget to be ill?', 'Still walking. Good.', 'Yes? I had not even sat down.'],
  topics: [
    heal('I see. {heal} for all of it. I do not like asking for money. The people who sell me bandages don\'t have that problem.', 'Hold still. ... Hold still means still. ... There. Good as before. Not better than before, so don\'t behave as if it were.', 'Your choice. They will carry less, and their air will run out sooner. I have said it.', 'There is nothing to pay. Not for you. Sit, all of you, in a line.'),
    { id: 'air', ask: 'What kills people down there?', nodes: { start: n('In this order: air, landings, the sun, and being right. Most of those who die were sure of something.', r('The sun?', 'sun'), r('What helps?', 'helps')), sun: n('On a world without air, a solar storm goes through your suit like light through a curtain. You feel nothing. Then you feel ill. Then I get a letter. Get under rock or into the ship.'), helps: n('Rock over your head. A room with air. A friend who counts. And a shelter, where there is one. There are not many.') } },
    { id: 'why', ask: 'Why did you come here?', nodes: { start: n('I was a surgeon in a big hospital. Everything was close. Blood, machines, people to blame. Then I read how far the nearest doctor was from the mines. I could not stop reading it. So I came nearer.', r('Is it near enough?', 'near')), near: n('No.') } },
    { id: 'check', ask: 'You told me to come back.', if: 'did.death~1', nodes: { start: n('I did, and you came. So. Do you sleep?', r('Yes.', 'yes'), r('Not much.', 'little')), yes: n('Good. Don\'t feel guilty about it. The dead are not offended by sleep.'), little: n('Then talk to Ilse, not to me. I only have pills. She has a window.') } },
  ],
  news: { ask: 'Is there anything I should know before I go down?', none: 'Nothing special. Only the usual: it wants to kill you, and it is patient.', says: { solar: 'Yes. A solar storm over {world}, {when}. Be under rock by then. It is not an opinion.', storm: '{weather} on {world}, {when}, they say. In that you can\'t see your own ship. I have had three patients who were found ten metres from the door.', fair: 'Nothing over {world}. If you must go, go there.' } },
  bye: ['Half your air. Then home.', 'Don\'t come back too soon. I mean that kindly.', 'Drink water.'],
};

/** Lena works nights, whispers, and jokes about the dark things. */
export const lena: PersonTalk = {
  scenes: [
    { id: 'first', nodes: {
      start: n('Shh. Come in, but quietly. There is nobody asleep here. I am only used to it. I am Lena. Nights, mostly. Are you ill, lost, or can\'t you sleep?',
        r('I can\'t sleep.', 'sleep', { set: 'lena.sleep' }), r('Lost.', 'lost'), r('Just saying hello.', 'hello')),
      sleep: n('Then you are among friends. The trick is not to try. Count something boring. I count the cotton wool. I have never got past two hundred.', r('Do you like the nights?', 'nights')),
      lost: n('It is a ring, my dear. You can\'t be lost in a ring. You can only be early.', r('Do you like the nights?', 'nights')),
      hello: n('At a clinic? You are either very polite or very worried. Hello.', r('Do you like the nights?', 'nights')),
      nights: n('At night people tell you what is really wrong. By day it is the knee. At three o\'clock it is their mother. I hold a hand and I say "I see". That is half of medicine. Noor does the other half, with needles.'),
    } },
    { id: 'death', on: 'did.death', nodes: { start: n('I washed {lost}\'s cup. It was still here, from the last check. I did not know where to put it. Would you like to have it?', r('Yes. Please.', 'yes', { set: 'lena.cup' }), r('Keep it here. For somebody new.', 'keep', { set: 'lena.cupkept' })), yes: n('Here. It has a small ship on it. Most of the ship is gone. Too much washing. It is still a good cup.'), keep: n('Yes. That is better. Somebody will drink from it and not know. I like that.') } },
    { id: 'hurt', on: 'did.hurt', if: 'now.hurt', nodes: { start: n('Ooh. That is a colour I have not seen before. Does it hurt when you laugh?', r('Yes.', 'yes'), r('Try me.', 'try')), yes: n('Then I will be very serious until we have fixed it. It will be hard for me.'), try: n('A miner, a pilot and a doctor go into an airlock. The doctor says... no. I see it. It hurts. Let us mend you first.') } },
  ],
  hellos: [
    ['noor.end', 'Listen. Do you hear that? That is Dr Aziz, not walking up and down. She is asleep. I could dance.'], ['lena.sleep', 'My bad sleeper! Any better? I got to one hundred and eighty-one last night. New record.'], ['now.hour>=22', 'You again, at this hour. Come in. I have tea, and gossip, and both are warm.'], ['now.hour<5', 'Four beds, no patients, one nurse, and now you. It is practically a party.'],
    'Shh. ... Sorry. Habit. Hello!', 'The beds are empty. I made them anyway. Then I made them again, because I had time.', 'If you have come for a pill, no. If you have come for a chat, yes. If you have come for both, sit down.',
  ],
  again: ['Shh. Oh, it is you. Shh anyway.', 'Did you forget your coat? You had no coat. Did you forget to bring a coat?', 'I had only just stopped talking to myself about you.'],
  topics: [
    heal('Oh dear. {heal}, says the list on the wall. I would do it for a biscuit, but Noor counts the bandages.', 'There. And there. And this one is only a plaster with a star on it, because you were brave. ... Were you brave? Never mind. Good as new.', 'All right. But then no heroics. Sit more. Breathe less. No, wait. Breathe normally.', 'Not a credit. Doctor\'s orders. She wrote it on the wall, look, over my list. In red.'),
    { id: 'gossip', ask: 'What have you heard in the night?', again: 'visit', nodes: { start: n([['viktor.end=3', 'Viktor comes at two in the morning and asks for something to sleep. I give him sugar. He knows it is sugar. He says thank you anyway.'], ['oskar.o3|oskar.end', 'Oskar talks in his sleep. He says "the full one, take the full one". Do you know what it means? ... You do. Don\'t tell me. Or do.'], ['edda.end=3', 'The children have a tree in the school now. Three came with twigs in their hair. I love that tree.'], ['pip.p2', 'Pip came for a bandage and asked if pilots need good knees. I said, only for landing.'], ['now.visit>=4', 'Nia walks past at three every night. She stops at the window. She fixes her hair. Then she looks for criminals.'], 'Hal has a bad back from carrying melons, and tells everybody it is from wrestling. You did not hear it from me.']) } },
    { id: 'noor', ask: 'What is Dr Aziz like?', nodes: { start: n('Like a very good knife. Useful, and you are careful with her. She has a list in her desk. Names. She thinks I don\'t know. I dust that desk.', r('What kind of names?', 'names')), names: n('The ones who died on the way to us. She did not even know most of them. She learns them by heart. I wish she would learn a card game.') } },
    { id: 'fear', ask: 'Are you ever afraid here?', nodes: { start: n('Once the lights went out for a whole minute. Sixty seconds. I sang. It was a terrible song. When the lights came back, there were four people round me, and they had all been singing too.', r('Which song?', 'song')), song: n('The one from the toothpaste advert. We have never spoken of it again.') } },
  ],
  bye: ['Sleep well. Or at least lie down.', 'Shh. Bye.', 'Come back when you are better. Or when you are bored!'],
};

/** Nia is short with words and sees everything. */
export const nia: PersonTalk = {
  scenes: [
    { id: 'first', nodes: {
      start: n('Grant. Station watch. You came in on the yellow pad. Two crates, one mule, no permit for the mule. Relax. There are no permits for mules. I like to see who sweats.',
        r('I did not sweat.', 'no'), r('I sweated a little.', 'yes', { set: 'nia.honest' }), r('Do you do that to everybody?', 'all')),
      no: n('You did. Left eyebrow. It is fine. Honest people sweat too. More, if anything.', r('What should I know about this place?', 'rules')),
      yes: n('Good. I will remember that. I can do a lot for somebody who tells me the truth the first time.', r('What should I know about this place?', 'rules')),
      all: n('Only to people. Not to Viktor. He faints.', r('What should I know about this place?', 'rules')),
      rules: n('Three rules. No lasers on the street. No sleeping in the airlocks. And if something is wrong, you tell me before somebody else does. The third one is the one that matters.'),
    } },
    { id: 'wreck', on: 'did.wreck', nodes: { start: n('Your shuttle. I have to ask: did you hit something, or did something hit you?', r('I hit the ground.', 'ground'), r('The ground hit me.', 'hit')), ground: n('Cause: ground. I have a stamp for that. It saves time.'), hit: n('Then I should arrest it. Name: gravity. Address: everywhere. It has done it before.') } },
    { id: 'rich', if: 'now.money>=5000', nodes: { start: n('A word. You carry a lot of money. People have noticed. I noticed that they noticed.', r('Should I be worried?', 'worried'), r('Who noticed?', 'who')), worried: n('No. You should be polite. Rich and polite, nobody touches. Rich and loud, I get paperwork.'), who: n('Hal. He wants to sell you a melon. That is all, this time.') } },
  ],
  hellos: [
    ['nia.trust=2', 'You lied to me once, about a card. I have not forgotten it. I am not angry. I just stand a little further away. See?'], ['nia.trust=1', 'You. Good. When you say something, I don\'t have to check it. You have no idea how much walking that saves me.'], ['viktor.noodles', 'Hale asked me to have noodles with him. He had brought a list of things to talk about. We did seven of the nine.'],
    ['now.hour>=21', 'The bar round. Two arguments, one song, no blood. A good evening.'], 'All quiet. I don\'t trust it, but I enjoy it.', 'Somebody has drawn a moustache on the council\'s poster. I have a suspect. Seven years old. Good hands.', 'You walk on the left side of the street. Most people walk on the right. It is not a crime. I only say it.',
  ],
  again: ['Twice in one hour. I note it. I note everything.', 'Still me. Still quiet.', 'If you follow me, do it better.'],
  topics: [
    { id: 'crime', ask: 'What was your biggest case?', nodes: { start: n('Eighty metres of copper pipe. Gone in one night. I looked for a month. I looked in every room. Do you know where it was?', r('Where?', 'where')), where: n('In the wall. Where it belonged. Tomas had put it in and forgotten to tell anybody. I bought him a notebook.') } },
    { id: 'why', ask: 'Why do you do this job?', nodes: { start: n('Because in a ring, every trouble comes round again. If you stand still long enough, it walks past you. I am good at standing still.', r('And when it does not come round?', 'not')), not: n('Then somebody is hiding it. And most people hide badly. They bring me soup. They ask how I am. Watch out for people who suddenly bring soup.') } },
    { id: 'who', ask: 'Whom should I trust here?', if: 'now.visit>=2', nodes: { start: n([['nia.honest', 'You told me the truth once, so here is one for you. Bea, with your life. Hal, with nothing you want to keep. Oskar, with everything but the past.'], 'Everybody, a little. Nobody, all at once. That is not wisdom. It is on the back of my badge.']) } },
  ],
  news: { ask: 'What do the ships report?', none: 'Nothing on the radio. Only people who say they have nothing to say.', says: { bill: 'The council sits. {law}. Decided {when}. I will have to enforce it, so I have no opinion.', law: 'New law. {law}. I do not write them. I only stand behind people.', storm: 'The radio says {weather} on {world}, {when}. I have pulled people out of that. I would like not to.', solar: 'Radio warning. Solar storm, {world}, {when}. Under rock or inside. No third choice.', fair: '{world} is quiet. No warnings.', card: 'On the board: {work}, on {world}. {pay}. Somebody should do it. I am looking at you.' } },
  bye: ['Move along. That was a joke.', 'Keep it quiet.', 'I will see you. I see everybody.'],
};
