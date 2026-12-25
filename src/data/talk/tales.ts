import type { StoryId } from '../stories';
import type { Nodes, Reply, Scene, Topic } from './types';
import { m, n, r } from './write';

/**
 * The six stories (station design, "Talking"), apart from what else their people say: `index.ts` puts them together.
 * A story goes from meeting to meeting by facts of its own, `oskar.o1`, `oskar.o2` and so on, a visit or more between
 * two, and is over when `oskar.end` is 1, 2 or 3. A no is never the end of one: what was refused can be asked for again.
 */
interface Part { scenes: readonly Scene[]; topics?: readonly Topic[] }

/** What you can say while a story's work is not done: that it is not, or that you give it back. */
const under = (story: StoryId, ask: string, start: string, still: string, back: string, set: string, give = 'I can\'t do it now. Somebody else should.'): Topic => ({
  id: 'work', ask, if: `job.${story}=1`, again: 'always', nodes: { start: n(start, r('Not yet.', 'still'), r(give, 'back', { do: `drop:${story}`, set })), still: n(still), back: n(back) },
});
/** Taking up what you said no to. */
const after = (need: string, ask: string, start: string, yes: readonly Reply[], no: string, more: Nodes): Topic => ({ id: need.split('=')[0], ask, if: need, again: 'always', nodes: { start: n(start, ...yes, r('Another time.', 'not')), not: n(no), ...more } });

// ---------- Oskar and the tin box ----------

const oskar: Part = {
  scenes: [
    { id: 'o1', if: 'did.land now.visit>=2', nodes: {
      start: n('Young one. Is anybody listening? ... Good. You fly to the calm moon, don\'t you? There is an old lander up there. She has been lying there for twenty-six years. I know where. I always knew.',
        r('Whose lander is it?', 'whose'), r('Why did nobody look for her?', 'why')),
      whose: n('She belonged to Jonas Brandt. You know his daughter, she pours your drinks. He and I flew that lander together. I flew badly.', r('What is in her?', 'what')),
      why: n('Nobody asked, and I did not say. You can do that for a very long time. It is like holding your breath. She was Jonas Brandt\'s. Ilse\'s father.', r('What is in her?', 'what')),
      what: n('Silver. Two hundred kilos. And between the silver there is a tin box, with his name scratched into it. The silver is not mine. The box is not mine. Bring them to me anyway. I will do the rest. ... I think.',
        r('I will bring them.', 'yes', { do: 'job:oskar', set: 'oskar.o1=1' }), r('Not now, Oskar.', 'no', { set: 'oskar.o1=2' })),
      yes: n('Good. Take the mule, silver is heavy. And leave marks. ... No. This time I am not saying it for fun.'),
      no: n('No. No, of course. It has waited for twenty-six years. It is better at waiting than I am.'),
    } },
    { id: 'o2', if: 'job.oskar=2', nodes: {
      start: n('You walk like somebody who has silver aboard. I know that walk. ... Is it there? The box?',
        r('Here it is. I did not open it.', 'shut', { do: 'hand:oskar', set: 'oskar.box=1' }), r('Here it is. I read what is in it.', 'read', { do: 'hand:oskar', set: 'oskar.box=2' })),
      shut: n('No. I can see that. ... It is a letter, I think. To her. He wrote every evening, with one glove off, and complained about his fingers. You could have looked. I would have.', r('What happened up there?', 'truth')),
      read: n('Then you know. He wrote to a child of six, about a rabbit on the moon. There is nothing about me in it. He did not know yet what I would do. So I will have to tell you that part.', r('Tell me.', 'truth')),
      truth: m('oskar.o2', 'The lander came down hard, and she did not get up again. We had two bottles of air. One full, one half. A rock came down on my leg, because I went back for one more load. My leg, my silver, my fault. Jonas put the full bottle on my back. I said no. He said: "The full one, take the full one. I walk faster than you." And he went to get help, with the half one.',
        r('And he did not make it.', 'made')),
      made: n('They found me first. ... I told everybody that it was quick. Sometimes I tell them about a man who died with silver on his back. People like that one. It has a lesson in it. The real one only has Jonas in it.',
        r('You should tell Ilse.', 'tell'), r('You were hurt, Oskar. He chose.', 'chose')),
      tell: n('Yes. I have known that since Tuesday. It was a Tuesday, twenty-six years ago. Come back another day. Let me have the box here for a night.'),
      chose: n('He did. And I let him. Both are true, and I can only ever hold one of them at a time. Come back another day. Let me have the box here for a night.'),
    } },
    { id: 'o3', if: 'oskar.o2~1', nodes: {
      start: n('I did not sleep. I put the box on the table, and it looked at me. She must have it. But who puts it into her hands? I can talk for three hours about a hammer. I can\'t say this one sentence.',
        r('We go to her together.', 'together', { set: 'oskar.o3=1' }), r('I will tell her for you.', 'me', { set: 'oskar.o3=2' }), r('Maybe she doesn\'t need to know.', 'quiet', { set: 'oskar.o3=3' })),
      together: n('Together. ... Yes. You stand on my left. That is the bad side. Go and tell her that we are coming. I will put on the other shirt.'),
      me: n('You would do that? ... Here. Take the box. Say it gently. No. Say it straight. She is like him. She can hear it when somebody packs a thing in cotton.'),
      quiet: n('Doesn\'t need to. Hm. Then I give her the silver, and I say that I won a bet. ... She will ask you, you know. She asks everybody. It is how she thinks.'),
    } },
    { id: 'o5a', if: 'oskar.o4=1 oskar.o4~1', nodes: {
      start: m('oskar.end=1', 'She read the letter to me. The whole letter, aloud. The rabbit on the moon has a name. It is called Oskar. For twenty-six years I was the rabbit, and I did not know it.', r('What happens now?', 'now'), r('How is the leg?', 'leg')),
      now: n('Now I teach her his card game. It has eleven rules, and he cheated with all of them. She put out a plate for me. A plate! I did not know what to do with my hands.', r('Enjoy it, Oskar.', 'silver')),
      leg: n('It hurts. ... But you know, it is only a leg now.', r('I am glad, Oskar.', 'silver')),
      silver: n('Wait. Ilse has weighed the silver. She says that nobody on this station carries for nothing, and that I am not allowed to argue. This is for you.', r('Thank you both. (300 cr)', 'bye', { do: 'get:300' }), r('Buy cards for it. New ones.', 'cards')),
      bye: n('Good. Now go. I have to lose a game.'), cards: n('Ha! New cards! He would turn over in his... no. He would laugh. He would mark them.'),
    } },
    { id: 'o5b', if: 'oskar.o4=2 oskar.o4~1', nodes: {
      start: m('oskar.end=2', 'She knows it now. She asked me not to come in the evenings. Not for ever, she said. For now. ... It is right. I have had twenty-six years of evenings that were not mine.', r('Was it wrong to tell her?', 'wrong'), r('Give it time.', 'time')),
      wrong: n('No. No, young one. A stone in your boot does not get better because you have walked far with it. I walk easier now. I only walk alone.'), time: n('Time. Yes. I still have some. I used to think that this was the bad part.'),
    } },
    { id: 'o5c', if: 'oskar.o4=3 oskar.o4~1', nodes: {
      start: n('She thanked me for the silver. "You are a good friend, Oskar," she said. I told her that I had to go. Then I sat on the stairs for an hour.', r('You can still tell her.', 'still'), r('Let it rest now.', 'rest')),
      still: m('oskar.end=1', 'Today? ... Yes. Today. Now, before I start to think. Walk with me as far as the door. If I stop, push.'),
      rest: m('oskar.end=3', 'It does not rest. It is only quiet when I am. The box lies under my bed. When I am gone, you give it to her. Will you do that?', r('I promise.', 'promise')),
      promise: n('Good. ... Did I ever tell you about the two hundred metres?'),
    } },
  ],
  topics: [
    after('oskar.o1=2', 'I will find your old lander now.', 'You will? ... Give me a moment. I had got used to the no.', [r('Where is she?', 'go', { do: 'job:oskar', set: 'oskar.o1=1' })], 'Yes. Another time is a good time, too.', { go: n('On the calm moon. There will be a mark on your map. I told them that it is for an old lamp.') }),
    under('oskar', 'About the old lander ...', 'Did you find her? No. I can see it. You still look at me straight.', 'She is not going to fly away. That was always the trouble with her.', 'Hm. It is a long way, for an old man\'s box. I understand. I will still be sitting here if you change your mind.', 'oskar.o1=2'),
  ],
};
const ilse: Part = { scenes: [
  { id: 'box1', if: 'oskar.o3=1', nodes: {
    start: n('Oskar came in today with a clean shirt on, and ordered water. Water! Nobody has died, I hope. What is it?', r('He has something that was your father\'s.', 'has')),
    has: n('(Oskar puts a tin box on the bar, and then he says it. The rock, the two bottles, the full one and the half one. It takes four minutes. Nobody in the room moves a glass.) ... The full one. He gave you the full one.',
      r('(Say nothing.)', 'silent', { set: 'oskar.o4=1' }), r('Oskar has carried it for twenty-six years.', 'carried', { set: 'oskar.o4=1' }), r('He could have told you long ago.', 'long', { set: 'oskar.o4=2' })),
    silent: n('Of course he did. He gave half of everything to everybody. In my first winter I had one glove, because a boy across the street had none. ... Sit down, Oskar. Not in the corner. Here.'),
    carried: n('Twenty-six years. And every evening you sat over there, and paid too much, and told me about hammers. ... Sit down, you old fool. Not in the corner. Here.'),
    long: n('Yes. He could have. On any evening. I was here on all of them. ... Thank you for the box, Oskar. I think I will close early today.'),
  } },
  { id: 'box2', if: 'oskar.o3=2', nodes: {
    start: n('You hold that box as if it could break. What is it?', r('Your father\'s. Oskar is afraid to bring it himself.', 'afraid'), r('Your father\'s. He died because Oskar went back for silver.', 'silver', { set: 'oskar.o4=2' })),
    afraid: n('Tell me. All of it. ... (You tell it. The rock, the two bottles, the full one and the half one.) ... And where is he now? Out there on a bench, in the draught, with that leg?', r('Shall I bring him?', 'bring', { set: 'oskar.o4=1' }), r('Leave him there for tonight.', 'leave', { set: 'oskar.o4=2' })),
    bring: n('No. I will go myself. Hold this cloth. If somebody wants a beer, say that we are closed. No. Say that today it is on my father.'),
    leave: n('Yes. For tonight, yes. I want to read it alone first. After that I will see which door I can open.'),
    silver: n('Silver. ... So it was for silver. Thank you. That was straight. I need a minute now. And then I need a lot more of them.'),
  } },
  { id: 'box3', if: 'oskar.o3=3', nodes: {
    start: n('Something strange. Oskar gave me two hundred kilos of silver. He won it in a bet, he says. Oskar has never won anything in his life. You were on the moon. Do you know something about it?',
      r('Ask him about two bottles of air.', 'ask', { set: 'oskar.o4=2' }), r('Maybe he was lucky for once.', 'lucky', { set: 'oskar.o4=3' })),
    ask: n('Two bottles. ... My father had two bottles. It says so in the report. They never found the second one. ... I see. Yes. I will ask him. Go home, you look tired.'),
    lucky: n('Lucky. Yes. Maybe. ... I have put the silver in the cellar. I don\'t want to sell it, and I don\'t know why.'),
  } },
] };

// ---------- Pip's wings ----------

const sign: readonly Reply[] = [r('I will sign, and I will pay the fee. (120 cr)', 'paid', { do: 'pay:120', set: 'pip.p1=1' }), r('I will sign. The fee is yours to earn.', 'earn', { set: 'pip.p1=2' })];
const tug: readonly Reply[] = [r('We go to Nia and say it. Both of us.', 'truth', { set: 'pip.p4=1' }), r('I will say that it was me.', 'me', { set: 'pip.p4=2' }), r('Say nothing. It is only a scratch.', 'quiet', { set: 'pip.p4=3' })];
const pip: Part = {
  scenes: [
    { id: 'p1', if: 'now.visit>=2', nodes: {
      start: n('Can I ask you something? It is big. I have written it down, because I forget words when it is big.', r('Go on, Pip.', 'go')),
      go: n('"Pilot\'s exam of the station. Fee: 120 credits. Needed: the signature of one person who flies." I have thirty-one credits. And I know one person who flies. You! It was a very short list.', ...sign, r('Are you sure about this?', 'sure')),
      sure: n('I have been sure since I was four! I was sure at school, and I am sure when I scrub. The only time I am not sure is right now, because you are looking at me like that.', ...sign, r('Ask me again later.', 'later', { set: 'pip.p1=3' })),
      paid: n('You ... all of it? I will pay it back! In eleven years! Or I will clean your ship for ever. Both! ... You have signed on the wrong line. It doesn\'t matter. It is the most beautiful wrong line.'),
      earn: n('Yes! Good! That is fair. Tomas will let me do the nights. I will smell of oil until spring, but it will be MY oil.'), later: n('Later. Yes. I am good at later. I say "yet" a lot, remember?'),
    } },
    { id: 'p2', if: 'pip.p1<3 pip.p1~1', nodes: {
      start: n('I know the book now. All of it! Ask me anything! ... But the exam has a landing in it. A real one. And I have only ever landed a chair.', r('What do you need?', 'need')),
      need: n('Practice! The watch lends me the training boat. She nearly flies by herself, so nobody can die. I asked. Twice. But I need a place to come down on, flat, with lamps. Or somebody who sits beside me and shouts.',
        r('I will build you a pad on the calm moon.', 'pad', { do: 'job:pip', set: 'pip.p2=1' }), r('I will ask Juno to teach you.', 'juno', { if: '!lost.juno', set: 'pip.p2=2' }), r('I can shout. I will teach you myself.', 'shout', { set: 'pip.p2=3' })),
      pad: n('A pad. For me. With LAMPS! Six by six metres is enough. Four lamps, one for each leg. I have to tell the pump. Tomas says that it is good to tell the pump.'),
      juno: n('Juno? JUNO? Juno said five words to me once. "You are in the way." I was so happy. ... All right. I will bring my own chair.'),
      shout: n('You? But you are busy! But you ... yes! Quick, before you think about it! What is the first rule?', r('Brake early.', 'brake'), r('Don\'t close your eyes.', 'eyes')),
      brake: n('Brake early. Brake EARLY. I am going to write it on my hand. Left hand. The right one is for braking.'), eyes: n('Both of them? ... All right. Both. I will practise it on the stairs.'),
    } },
    { id: 'p3a', if: 'job.pip=2', nodes: {
      start: n('I saw it! Through the telescope at the school! Four lights in a square, on the MOON! Is that mine?', r('It is yours. Go and land on it.', 'go', { do: 'hand:pip', set: 'pip.p3=1' })),
      go: n('Nineteen times. I am going to land on it nineteen times, once for every year of me. Don\'t watch. ... Please watch.'),
    } },
    { id: 'p3b', if: 'pip.p2>=2 pip.p2~1 !pip.p3', nodes: {
      start: n([['pip.p2=2', 'Juno said a whole sentence today! "You don\'t fly like an idiot." There was a "today" at the end, but still! Can I show you with my hands?'], 'I did everything you said! I braked early, and I kept both eyes open. The training boat has only one dent, and it had one before. Nearly in the same place. Can I show you with my hands?'], r('Show me.', 'show', { set: 'pip.p3=2' })),
      show: n('Here is the ground. Here is me. The wind comes from the left. So I lean, and I wait, and I WAIT ... and down. Did you hear that? No? That is right! That is how it sounds!'),
    } },
    { id: 'p4', if: 'pip.p3~1', nodes: {
      start: n('I have done something. I have to say it fast. I took Little Sister out last night. The old tug. Nobody said I could. She flew! She really flew! And then I came home, and I touched the door. The door is fine. She has a scratch as long as my arm.', r('Are you hurt?', 'hurt'), r('Why did you do it?', 'why')),
      hurt: n('No. Only inside, here. Nia is asking everybody who it was. And the exam is in a few days. If they find out, I will never sit in anything again.', ...tug), why: n('Because I wanted to know if it is true. All that is in the books. And it is TRUE. ... Now Nia is asking everybody who it was. And the exam is in a few days.', ...tug),
      truth: n('Both of us. ... Can I hold your sleeve? Only as far as the corner. From there I walk by myself.'), me: n('You can\'t! ... Would you? No! ... Yes? I feel happy and terrible at the same time. It is like a stomach ache, but in the head.'), quiet: n('Only a scratch. Yes. ... I have painted over it. It is nearly the same yellow. Nearly.'),
    } },
    { id: 'p5a', if: 'pip.p4<3 pip.p4~1', nodes: {
      start: n('I PASSED! I passed, I passed! The examiner shook my hand, and then shook it again, because I didn\'t let go. I have a hat! Look! A real one! It is too big!', r('I knew it, Pilot Larsen.', 'knew')),
      knew: n([['pip.p1=1', 'Say that again. "Pilot Larsen." ... I have put the first four credits into the tin in your ship. A hundred and sixteen to go!'], 'Say that again. "Pilot Larsen." ... I paid for every bit of it myself. I counted it out in front of them. It took a while. It was all coins.'], r('And now?', 'now')),
      now: n('Now I can choose! The station needs somebody for the tug. And I thought ... if you have a bed free ... I can also sleep standing up. What would you do?',
        r('Come and fly with us.', 'us', { do: 'hire:pip', set: 'pip.end=1' }), r('Take the tug. She has waited for you.', 'tug', { set: 'pip.end=2' }), r('Learn from Tomas for one more year. Then choose.', 'year', { set: 'pip.end=3' })),
      us: n('YES! I mean: yes, captain. I will get my book. And my brush. And the hat. I am going to cry now, but it is only the oil.'), tug: n('Little Sister! She did wait, didn\'t she? Behind the crates, all that time. We will come past your window and wave. Upside down!'),
      year: n('A year? ... A year. All right. The hat will fit me by then. I will go on cleaning feet. But I will do it with the hat on.'),
    } },
    { id: 'p5b', if: 'pip.p4=3 pip.p4~1', nodes: {
      start: n('They found out. There was yellow paint on my sleeve. I said "what paint?", and I was still holding the brush.', r('What did they say?', 'what')),
      what: n('No exam. Not for a year. It is not because of the scratch, says Nia. It is because I looked them in the face and said that I knew nothing.', r('It was my bad advice. I am sorry, Pip.', 'sorry', { set: 'pip.end=3' }), r('Wait here. I am going to talk to them.', 'speak', { set: 'pip.end=2' })),
      sorry: n('But it was my mouth that said it. ... A year is not so long. I have done fifteen of them already, if you start counting at four.'),
      speak: n('(You are gone for an hour. You talk more than you have talked all month.) ... They said WHAT? The old tug needs a pilot anyway? And if I must fly her at night, then please with a licence? The exam is on Monday! On MONDAY!'),
    } },
    { id: 'aboard', if: 'crew.pip', nodes: {
      start: n('I slept in the ship! On purpose! I have a bed, and the bed has a number, and the number is mine. Did you know that she hums at night?', r('What does she hum?', 'hum'), r('Are you homesick?', 'home')),
      hum: n('One note. A low one. I hummed the second one, and then it was music.'), home: n('A bit. Tomas gave me a screw to take with me. I don\'t know what it is from. He doesn\'t either. I sleep with it under the pillow.'),
    } },
  ],
  topics: [
    { id: 'back', ask: 'Do you want to fly with us again?', if: 'pip.end=1 !crew.pip', again: 'always', nodes: { start: n('Always! I never put the hat away. Look, it is under the cap.', r('Then come aboard, pilot.', 'yes', { do: 'hire:pip' }), r('I only wanted to know.', 'no')), yes: n('I am already packed! I have been packed since the day I left!'), no: n('Oh. Good to know, though! I mean, good that you know!') } },
    after('pip.p1=3', 'Show me that exam paper again.', 'Here! It was in my boot. It is a bit warm.', sign, 'All right! It goes back into the boot.', { paid: n('You are paying it? All of it? Then you never have to clean anything again! Never! Give me your cup!'), earn: n('Your name! On my paper! I will earn the rest. I will scrub this whole ring, twice round!') }),
    under('pip', 'About your pad, Pip ...', 'Is it flat? Are the lamps on? Did you see any footprints that were not yours?', 'Good things take long! Tomas says that about soup and about engines.', 'Oh. No, that is fine! It is a lot of stones. Could you ... would you shout at me instead? In the evenings?', 'pip.p2=3', 'I can\'t build it. We will find another way.'),
    { id: 'part', ask: 'I think you should fly for somebody else.', if: 'crew.pip now.crew>=2', again: 'visit', nodes: { start: n('Did I do something? Was it the humming?', r('No. You are ready for a ship of your own.', 'gone', { do: 'leave:pip' }), r('Forget it. Stay, Pip.', 'stay')), gone: n('Oh. ... Oh! Then I go home, and I tell everybody! And I will still clean your feet. The ship\'s feet!'), stay: n('Good! Because I have already painted my name inside the locker. Small. Quite small.') } },
  ],
};
const juno: Part = { scenes: [{ id: 'kid', if: 'pip.p2=2 !pip.end', nodes: {
  start: n('The kid came with a chair. "I was sent." By you, it turns out. The chair, too.', r('Be kind to Pip.', 'kind', { set: 'juno.kid=1' }), r('Don\'t make it easy.', 'hard', { set: 'juno.kid=2' })),
  kind: n('The ground isn\'t kind. ... I will say "good" once. When it is.'), hard: n('I put the seat right, and I switch off the help. The kid does the rest. ... Good hands. Don\'t pass that on.'),
} }] };

// ---------- Noor's shelter ----------

const shelter: readonly Reply[] = [r('I will build it.', 'yes', { do: 'job:noor', set: 'noor.n1=1' }), r('I will pay somebody to build it. (400 cr)', 'pay', { do: 'pay:400', set: 'noor.n1=2' })];
const naming: Nodes = {
  name: n('It needs a name for the maps. There is one line for it on the form. I have had this form for nine years, and I never got as far as that line.', r('"Half". You know why.', 'half', { set: 'noor.name=1' }), r('Take the first name from your list.', 'first', { set: 'noor.name=2' }), r('"The Door". Nothing else.', 'thedoor', { set: 'noor.name=3' })),
  half: m('noor.n2', '"Half". So that they read it, and look at their air. ... I would like to be angry with you for that. It is too good.'), first: m('noor.n2', 'Marit. Twenty years old, with a drawing of a boat inside the glove. "Marit\'s". Yes. People will ask who Marit was. Good. They should.'),
  thedoor: m('noor.n2', '"The Door". You can say it into a radio with your last bit of breath. That is practical. I like practical.'),
};
const noor: Part = {
  scenes: [
    { id: 'n1', if: 'did.land now.visit>=3', nodes: {
      start: n('Close the door. I want to show you a piece of paper. Six names. All of them died on the ice moon. Do you see the numbers beside them?', r('What are the numbers?', 'numbers')),
      numbers: n('Metres. That is how far apart they were found. Three hundred at most. Not on one day. In nine years. Six people died in the same small place, one after the other, because there was no door there.', r('You want to build a door.', 'door'), r('What does the council say?', 'council')),
      council: n('That nobody lives there. That is correct. I told them why nobody lives there.', r('So you want to build something.', 'door')),
      door: n('A shelter. One room with air, and a red lamp over it. The room I have. It lies folded in my cellar, and it is paid for. It needs two solar panels, a battery, and somebody with a mule.', ...shelter, r('Not now.', 'no', { set: 'noor.n1=3' })),
      yes: n('Good. Wire the panels and the battery together. Then check it. Then check it again. And turn back at half your air, even for this. Above all for this.'),
      pay: n('... I don\'t say thank you easily. I wanted to sell my piano for it. Now I can keep the piano. Nobody here can play it.'), no: n('Then not now. The paper stays on this desk. I look at it every evening. You may look at it, too.'),
    } },
    { id: 'n2a', if: 'job.noor=2', nodes: { start: n('There is a green light on my desk. It came on in the middle of a bad day. It comes from the ice. ... It stands.', r('It stands, Doctor.', 'name', { do: 'hand:noor' })), ...naming } },
    { id: 'n2b', if: 'noor.n1=2 noor.n1~1 !noor.n2', nodes: { start: n('The haulers are back. They complained the whole time, and they built it straight. There is a green light on my desk now. It comes from the ice. ... It stands.', r('Good. Then six is the last number.', 'name')), ...naming } },
    { id: 'n3', if: 'noor.n2~1', nodes: {
      start: n('The council has written to me. Nobody may put a building on a moon without a licence. A licence takes two years. They offer me three ways out, and I don\'t like any of them.', r('Which three?', 'which')),
      which: n('I pay a fine of four hundred, and it is forgotten. Or I sign that I was wrong, and pay nothing. Or I go in there and tell them what I think. I am not good at that. I shout.',
        r('Go in. I will stand beside you.', 'fight'), r('I will pay the fine. (400 cr)', 'fine', { do: 'pay:400', set: 'noor.n3=2' }), r('Sign it. It stands. That is what counts.', 'sign', { set: 'noor.n3=3' })),
      fight: n('(The council\'s room is cold. Seven people, one long table. Dr Aziz looks at the paper, then at you, and for once has no words.) ... What do I say?',
        r('Read them the six names.', 'names', { set: 'noor.n3=1' }), r('Tell them what a search costs, and what a door costs.', 'cost', { set: 'noor.n3=1' }), r('Shout.', 'shout', { set: 'noor.n3=2' })),
      names: n('I read them. Six names. Then I read them again, slower. The second time, the old man at the end took off his glasses. ... They want to think until tomorrow. Nobody looked at the form any more.'),
      cost: n('You put two numbers on the table, and then you said nothing. I did not know that one can do that. They are still counting. Let them count.'),
      shout: n('We shouted. Both of us. It was wonderful, and it was not clever. They cut the fine in half and threw us out. I have paid it. ... I feel ten years younger.'),
      fine: n('Four hundred credits, for a door. ... I don\'t like to owe people. I will think of something. Now go, before I become polite.'), sign: n('Signed. "I was wrong." Three words. My hand did not want to. ... The light is still green. I look at the light, and not at the hand.'),
    } },
    { id: 'n5', if: 'noor.n3~1', nodes: {
      start: n([['noor.n4=1', 'Lena ran in with a letter, so loud that I took the big bag. I thought that somebody was dying. Two people were not dying. I have read it eleven times.'], ['noor.n4=2', 'There was a letter under my cup this morning. My coffee went cold. I have read it eleven times.'], 'I had a letter from two miners. They sat in the shelter for nine hours and played cards. I have read it eleven times.'], r('What does it say?', 'letter')),
      letter: n([['noor.name=1', '"Dear Doctor. We read the name on the door, and then we looked at our air. It was less than half. Thank you for the red lamp. Erik cheats at cards." ... I never get letters from those who live.'], ['noor.name=2', '"Dear Doctor. We asked each other all night who Marit was. Now we know. Thank you for the red lamp. Erik cheats at cards." ... I never get letters from those who live.'], '"Dear Doctor. It was the best door of our lives. Thank you for the red lamp. Erik cheats at cards." ... I never get letters from those who live.'],
        r('And the council?', 'won', { if: 'noor.n3=1' }), r('And the council?', 'half2', { if: 'noor.n3=2' }), r('And the council?', 'signed', { if: 'noor.n3=3' })),
      won: m('noor.end=1', 'It wants four more of them. One for every moon. With a licence, with money, and with my name on it, spelled wrong. And from now on it pays for this clinic. So you and yours never pay here again. That is an order.'),
      half2: m('noor.end=2', 'It has its money and is quiet. I may ask again next year. I will. ... You pay half here from now on. I would take nothing, but the people who sell me bandages would notice.'),
      signed: m('noor.end=3', 'It may stand there "until somebody needs the ground". It is ice. Nobody needs the ground. ... I signed that I was wrong, and two people sat in it and played cards. I can live with being wrong like that.'),
    } },
  ],
  topics: [
    after('noor.n1=3', 'About the six names ...', 'I still have the paper. It is still six. I would like it to stay six.', shelter, 'As you like. It is a patient piece of paper. I am not.', { yes: n('Two panels, one battery, all wired together. There is a mark on your map, exactly in the middle of the six. Half your air, then home.'), pay: n('Then I will call the haulers today, before you change your mind. ... Thank you. There. I have said it.') }),
    under('noor', 'About the shelter ...', 'Does it stand? My desk is still dark.', 'Then I will go on looking at the desk.', 'I see. No, I am not angry. I was angry before you came. The paper goes back into its place, and you know where it is.', 'noor.n1=3'),
  ],
};
const lena: Part = { scenes: [{ id: 'letter', if: 'noor.n3 !noor.end', nodes: {
  start: n('Psst. Come here. There is a letter for Noor, from two ice miners. Their mule broke down, their air was nearly gone, and then they saw a red lamp. They sat in there for nine hours and played cards!', r('Does she know?', 'knows')),
  knows: n('Not yet! And tonight, for the first time in weeks, she wants to go to bed early. If I show it to her now, she will be happy, and then she will be awake until Thursday. What do I do?', r('Show it to her now. She has waited nine years.', 'wake', { set: 'noor.n4=1' }), r('Let her sleep first. Put it under her cup.', 'cup', { set: 'noor.n4=2' })),
  wake: n('You are right. Nine years is enough. ... If you hear a scream, it was your idea.'), cup: n('Under the cup! Then it is the first thing she sees, before anybody bleeds. You would make a good nurse. Your shoes are too loud, though.'),
} }] };

// ---------- Rui's six strings ----------

const strings: readonly Reply[] = [r('I will bring the nickel.', 'nickel', { do: 'job:rui', set: 'rui.r3=1' }), r('Order a set by freight. I will pay. (150 cr)', 'order', { do: 'pay:150', set: 'rui.r3=2' })];
const song: Nodes = {
  song: n('... There. E. A. D. Oh, listen to her. She is out of tune, and she is perfect. I play tonight, at Ilse\'s. One new song. What should it be about?', r('About us, out there.', 'us', { set: 'rui.song=1' }), r('About those who did not come back.', 'lost', { set: 'rui.song=2' }), r('About somebody who counts.', 'counts', { set: 'rui.song=3' })),
  us: m('rui.r4', '"Down in the dust with a lamp and a mule ..." Yes! They will stamp their feet. You are going to be famous, from here to the noodles.'), lost: m('rui.r4', 'A quiet one, then. I will put the hat away for it. One doesn\'t pass a hat round after a song like that.'),
  counts: m('rui.r4', '... You have been talking to somebody. "One, two, three, and she never looked up ..." I have had that line for four years. I can\'t sing that. ... Can I?'),
};
const rui: Part = {
  scenes: [
    { id: 'r1', if: 'now.visit>=2', nodes: {
      start: n('Stop. Listen. Do you hear that? That is me, not playing a guitar. I do it all day. I am getting very good at it.', r('Where is your guitar, Rui?', 'where')),
      where: n('In Mara\'s back room, behind the lamps. I owed her ninety credits. I said: keep the guitar, I will be back on Thursday. That was four years ago. I never said which Thursday.', r('Why don\'t you just go and ask?', 'ask')),
      ask: n('Because Mara would look at me. Has Mara ever looked at you? It is like being weighed. ... Would you go? Only ask if it is still there. Don\'t say that it was me. Say that the bench wants to know.', r('I will ask Mara.', 'yes', { set: 'rui.r1=1' }), r('That is between you and Mara.', 'no', { set: 'rui.r1=2' })),
      yes: n('You are a good person with terrible boots. Thank you.'), no: n('You are right. People are always right. It is very hard to make a song out of that.'),
    } },
    { id: 'r3', if: 'rui.r2 rui.r2=1|rui.r2~1', nodes: {
      start: n([['rui.r2=1', 'That is my blanket! You paid it? All of it? I was going to do that! On Thursday! ... Hello, old girl. What have they done with your strings?'], 'I went in. Alone. I said: "Hello, Mara." Mara said: "You are four years late." Then we both looked at the scales for a while, and I paid, in very small money. And look who is here! ... But she has no strings.'], r('Can you get new ones?', 'new')),
      new: n('Not here. Tomas can pull the wire, but his machine eats half a tonne of nickel at a time. For six strings! I told him that it is art. He said: then it is art, and half a tonne.', ...strings, r('Then you will have to wait.', 'wait', { set: 'rui.r3=3' })),
      nickel: n('Half a tonne of love! It lies about on the asteroid, they say. Bring it, and I will play until your ears want their money back.'), order: n('By freight! Like a king! They will come in a box with my name on it. I have never had a box with my name on it.'), wait: n('I can wait. I am a musician. It is mostly waiting, with a little noise in between.'),
    } },
    { id: 'r4a', if: 'job.rui=2', nodes: { start: n('Tomas says that somebody has nickel aboard. A lot of nickel. He says it without blinking. Is it ...?', r('Half a tonne. For six strings.', 'song', { do: 'hand:rui' })), ...song } },
    { id: 'r4b', if: 'rui.r3=2 rui.r3~1 !rui.r4', nodes: { start: n('A box! With my name on it! They wrote "Ruy", but I forgive them. Wait. Don\'t breathe. This is the hard one ...', r('(Don\'t breathe.)', 'song')), ...song } },
    { id: 'r5a', if: 'rui.song=3 rui.r4~1', nodes: {
      start: m('rui.end=1', 'She came. In the middle of it. She stood at the door with her coat on, and two of her fingers moved. One, two, three. I played four wrong notes, because I was looking at the fingers. "Four," she said afterwards. Nobody else here would know that.', r('And then?', 'then')),
      then: n('Then she asked if I knew what became of her drum. It is under my bed. I had told everybody that I sold it. ... We play on Thursdays now. And this time I say which ones. All of them.'),
    } },
    { id: 'r5b', if: 'rui.song=2 rui.mara rui.r4~1', nodes: {
      start: m('rui.end=1', 'It was so quiet that I could hear the pumps. And then there was a second voice. Low, and exactly on the beat. Mara. She looked into her glass the whole time, but she sang.', r('What did she say?', 'say')),
      say: n('Nothing. We walked round the whole ring, and neither of us said a word. At my door she said: "Four wrong notes." I have never been so happy about a bill.'),
    } },
    { id: 'r5c', if: 'rui.song=1 rui.r4~1', nodes: {
      start: m('rui.end=2', 'They sang it! In the second verse they all sang it! Hal stood on a chair! The hat was so full that I had to hold it with both hands!', r('Was Mara there?', 'there')),
      there: n('I kept a chair free, in the first row. I put my coat on it, so that nobody would sit there. ... At the end I took my coat. It is all right. It is cold on that street at night.'),
    } },
    { id: 'r5d', if: 'rui.song=2 !rui.mara rui.r4~1', nodes: {
      start: m('rui.end=3', 'Nobody clapped. They stood up, one after the other, and they stayed like that for a while. Then they sat down again. Ilse had turned down the lamps. It was the best evening of my life, and I would not like to have it twice.', r('Did Mara come?', 'came')),
      came: n('Her door was open. I could see the light from it on the street. She didn\'t come out. ... But she didn\'t close it, either.'),
    } },
  ],
  topics: [
    after('rui.r1=2', 'I will talk to Mara for you.', 'You will? Go quickly, before I become honest and do it myself.', [r('I am going.', 'go', { set: 'rui.r1=1' })], 'You see? It is not so easy, to walk through that door.', { go: n('Say that it is for the bench! ... Say nothing about Thursday!') }),
    after('rui.r3=3', 'About those strings ...', 'Yes? I have tried it with noodles. It works for one song. Then somebody eats it.', strings, 'The noodles and I will be here.', { nickel: n('To the asteroid! For music! Nobody has ever said that sentence before.'), order: n('A set of strings, with a stamp, from a real shop. I am going to frame the bill. ... Your bill.') }),
    under('rui', 'About the nickel ...', 'Do you have it? No. You have the face of somebody who is about to say "soon".', '"Soon"! I knew it. It is in F.', 'Ah. Well. It is a lot of metal for a small sound. We will think of something else, you and I and the bench.', 'rui.r3=3'),
  ],
};
const mara: Part = { scenes: [{ id: 'guitar', if: 'rui.r1=1', nodes: {
  start: n('Let me guess. The bench wants to know. ... Last year it was a child with a drawing. Rui sends everybody but Rui.', r('Is the guitar still here?', 'here')),
  here: n('Third shelf, in a blanket. I dust it on Mondays. I took off the strings. They hummed whenever the pumps ran, and then I could not count.', r('You could have sold it.', 'sold'), r('What does Rui owe you?', 'owes')),
  sold: n('Eleven people wanted it. I told them that it was broken. ... We were four, in that band. I had the drum. Somebody has to count. When I stopped, it was not because of the ninety credits. And you did not hear that from me.', r('I heard nothing.', 'owes', { set: 'rui.mara' })),
  owes: n('Ninety. Pay it, and take the thing with you. Or go back and say that this door is open until eight, and that I have not bitten anybody since the spring.', r('Here are the ninety. (90 cr)', 'paid', { do: 'pay:90', set: 'rui.r2=1' }), r('Rui should come himself.', 'himself', { set: 'rui.r2=2' })),
  paid: n('Ninety. That closes page twelve. ... It was a good page to have open. Take the blanket, too.'), himself: n('Yes. That is what I would have said. I like it better when somebody else says it.'),
} }] };

// ---------- Edda's tree ----------

const corner: readonly Reply[] = [r('The tree stays. We will fight for her.', 'fight', { set: 'edda.e3=1' }), r('People need walls, Edda.', 'homes', { set: 'edda.e3=2' }), r('Is there no other place for her?', 'place', { set: 'edda.e3=3' })];
const edda: Part = {
  scenes: [
    { id: 'e1', if: 'did.land now.visit>=3', nodes: {
      start: n('You. Come closer. Yes, closer. Wipe your boots. Slower. ... I want you to meet somebody.', r('Somebody?', 'who')),
      who: n('Behind the beans. They all walk past, and nobody asks what she is. An apple tree. I put the seed in when my hair was brown. She is nineteen now, and she has never had one apple.', r('She is beautiful.', 'ill'), r('Her leaves are yellow.', 'ill')),
      ill: n('Yellow at the edges. She is hungry. She needs potash. I get a spoonful a month, for the whole garden, and Hal cries when his melons go without. She needs a tonne. It lies about on the storm world. Somebody only has to go there.', r('I will bring it.', 'yes', { do: 'job:edda', set: 'edda.e1=1' }), r('A storm world, for one tree?', 'one')),
      one: n('It sounds silly when you say it like that. Say it again. But look at her while you say it.', r('... I will bring it.', 'yes', { do: 'job:edda', set: 'edda.e1=1' }), r('I can\'t promise that.', 'no', { set: 'edda.e1=2' })),
      yes: n('Hm. Good. She heard you, so now you can\'t change your mind.'), no: n('No. One doesn\'t promise a thing in front of children if one doesn\'t mean it. That was right.'),
    } },
    { id: 'e2', if: 'job.edda=2', nodes: {
      start: n('I can smell it from here. A whole tonne. ... Don\'t let Hal see it.', r('It is for her.', 'here', { do: 'hand:edda' })),
      here: n('(Somebody coughs behind the beans. It is Hal, with his cap in his hand.) ... How long have you been standing there?', r('What do you want, Hal?', 'want')),
      want: n('Half, he says. For the fruit. He says that people eat fruit, and that nobody can eat a tree. The worst thing is that he is not even wrong. It is your potash. You decide.', r('All of it for the tree.', 'all', { set: 'edda.hal=1 edda.e2' }), r('Share it.', 'share', { set: 'edda.hal=2 edda.e2' })),
      all: n('There. You heard it. Go away, Hal. Go and polish something.'), share: n('Share. Hm. ... Stop smiling, Hal. Half. And you carry it yourself. My half first.'),
    } },
    { id: 'e3', if: 'edda.e2~1', nodes: {
      start: n('Three new leaves. Green ones! I counted them twice. And on the same morning, this comes. A paper from the council. They want my back corner. For homes.', r('Homes for whom?', 'whom'), r('They can\'t do that!', 'cant')),
      whom: n('Two families. Five children. They live in one room behind the pumps, for a year now. I went there to look. I did not want to like them.', ...corner), cant: n('They can. Two families live in one room behind the pumps. I went there to shout at them. Then a small one gave me a biscuit.', ...corner),
      fight: n('Fight. With what? I have a spade. ... The teacher has twenty-two children who can write. And Hal has a mouth. Perhaps that is something.'), homes: n('... Yes. I know. I knew it when I ate their biscuit. I only wanted somebody else to say it.'),
      place: n('She needs light, and a high ceiling, and people who don\'t pick at her. ... The school has a high ceiling. It also has children. Hm.'),
    } },
    { id: 'e5a', if: 'edda.e3=1 edda.e3~1 edda.hal=2|edda.kids=1', nodes: {
      start: m('edda.end=1', [['edda.kids=1', 'They came to look. The whole council, seven people, seven pairs of dirty boots. One of them had a letter in his hand, with a frog on it. And then the old one looked up and said: "There is a flower." There was. One. She had waited for visitors.'], 'They came to look. The whole council, seven pairs of dirty boots, and behind them forty-one people with plums in their hands. And then the old one looked up and said: "There is a flower." There was. One. She had waited for visitors.'], r('And the families?', 'families')),
      families: n('They get the council\'s meeting room. It has two windows. Nobody ever needed such a long table. ... I sent them tomatoes. And you may come and look at her. When you have wiped your boots.'),
    } },
    { id: 'e5b', if: 'edda.e3=1 edda.e3~1 !edda.hal=2 !edda.kids=1', nodes: {
      start: n('I stood there with my spade. Alone. They were polite. That was the worst part. The corner must be empty by Friday. They ask me what will become of her. ... I don\'t know. You say something.', r('Give her to the school.', 'school', { set: 'edda.end=3' }), r('Let her go. Keep one small piece of her.', 'cut', { set: 'edda.end=2' })),
      school: n('To the children. With their hands. And their glue. ... She has lived with me for nineteen years. She will survive children.'),
      cut: n('Yes. ... Here. I had already cut it. One twig, in a pot. It goes to your room, by the window. Turn it a little every day. The rest will be beds, for the five small ones. It is good wood.'),
    } },
    { id: 'e5c', if: 'edda.e3=2 edda.e3~1', nodes: {
      start: n('It is done. I did it myself. Nobody else touches her. The wood will be beds, for the five small ones. It is good wood. It smells of apples that never were.', r('I am sorry, Edda.', 'sorry')),
      sorry: m('edda.end=2', 'Don\'t be. They have a door now, and a window box. And this is for you. One twig, in a pot. It goes to your room, by the window. Turn it a little every day, and don\'t talk to it about storms.'),
    } },
    { id: 'e5d', if: 'edda.e3=3 edda.e3~1', nodes: {
      start: m('edda.end=3', 'Eleven people carried her. Down the whole street, lying on her side, like a queen. Everybody stood still. Nia stopped the traffic. There is no traffic. She stopped it anyway.', r('How does she like it at the school?', 'like')),
      like: n('On the first morning they asked her what her name was. And then they waited, all twenty-two of them, until she answered. ... I have never waited that long. I think that she likes it.'),
    } },
  ],
  topics: [
    after('edda.e1=2', 'I will get the potash for your tree.', 'Say it to her, not to me.', [r('I will bring you a tonne of potash.', 'said', { do: 'job:edda', set: 'edda.e1=1' })], 'Hm. Then don\'t stand so close to her.', { said: n('Look at that. She moved a leaf. ... It was the air pump. But let us say that it was her.') }),
    under('edda', 'About the potash ...', 'Have you got it? She asks. I don\'t ask. She asks.', 'She can wait. She has had practice. I have had less.', 'I will tell her. Not today. In the mornings she is stronger. ... Come back if you find that you can.', 'edda.e1=2'),
  ],
};
const amina: Part = { scenes: [{ id: 'tree', if: 'edda.e3=1|edda.e3=3 !edda.end', nodes: {
  start: n([['edda.e3=3', 'Edda was at the school today. With a measuring tape! First the ceiling, and then the children. Did you have something to do with that?'], 'Is it true? The big one behind the beans is an apple tree? For nineteen years, and nobody told us? And now they want to cut her down?'],
    r('Could the children write to the council?', 'write', { if: 'edda.e3=1', set: 'edda.kids=1' }), r('It is true. But keep the children out of it.', 'out', { if: 'edda.e3=1', set: 'edda.kids=2' }), r('Would you take in a tree?', 'take', { if: 'edda.e3=3', set: 'edda.kids=1' }), r('No. She measures everybody.', 'no', { if: 'edda.e3=3' })),
  write: n('Twenty-two letters. By tomorrow. And I will not correct the spelling. It is hard to say no to "Deer Counsil".'), out: n('Perhaps you are right. ... They will hear about it anyway. They hear everything. It is the frog, I think. The frog tells them.'),
  take: n('Somebody quiet, who stands by the window and drops things? She will fit in very well.'), no: n('She wrote "too loud" in her notebook. And then she wrote "but good light". I am hopeful.'),
} }] };
const hal: Part = { scenes: [{ id: 'tree', if: 'edda.e3=1 edda.hal=2 !edda.end', nodes: {
  start: n('My friend! I tell everybody who comes: no signature for the tree, no plum! It is not logical. But I have forty-one names already!', r('Since when do you love trees?', 'since')),
  since: n('She gave me half, my friend. Edda! Half! In eleven years she has not given me the time of day. For that I would sign my own cap.'),
} }] };

// ---------- Viktor and card 1184 ----------

const viktor: Part = {
  scenes: [
    { id: 'v1', if: 'did.done now.visit>=3', nodes: {
      start: n('Good ... day. Could you stand so that nobody sees the desk? Thank you. I have made a mistake. I have never said that sentence before. It is shorter than I thought.', r('What kind of mistake?', 'what')),
      what: n('Card 1184. "One crate, on the asteroid, no hurry." I hung it up. Nobody took it. When its time was over, I took it down. Yesterday I turned it round. On the back it says: "There is a person in the crate." A miner, in a rescue box. Sami Rask.', r('Is Sami alive?', 'alive')),
      alive: n('The box makes air as long as the sun shines on it. So: yes. There is no clock on this. There is only somebody in a box who thinks that nobody is coming. The watch has no ship for it. You have one.', r('I will go.', 'yes', { do: 'job:viktor', set: 'viktor.v1=1' }), r('Why didn\'t you read the back?', 'why')),
      why: n('Because nobody writes on the back. Because it was six o\'clock. Because I have been exact for so long that I stopped looking. Take the one that you like best. I like none of them.', r('I will go.', 'yes', { do: 'job:viktor', set: 'viktor.v1=1' }), r('I can\'t go now.', 'no', { set: 'viktor.v1=2' })),
      yes: n('Thank you. I can\'t give you a star for it. It is not on the board. I can only give you my word, and I know what that is worth today.'), no: n('No. Of course. Then I will ask the next one who comes by. And the next. I will ask louder every time.'),
    } },
    { id: 'v2', if: 'job.viktor=2', nodes: {
      start: n('There was somebody beside you on the ladder. Small, with curly hair, blinking at the lamps. ... Is that ...?', r('That is Sami Rask. Alive.', 'here', { do: 'hand:viktor' })),
      here: n('Alive. ... I must sit down. I am sitting. Good. Sami shook my hand and thanked me. Me! "It was good that you hung up that card." What did you tell Sami?', r('The truth. It hung there, and nobody read the back.', 'truth', { set: 'viktor.v2=1' }), r('That the card got lost.', 'lost', { set: 'viktor.v2=2' })),
      truth: n('Yes. ... And then Sami came back and gave me half a sandwich. I don\'t have a form for that.', r('What happens now?', 'now')), lost: n('Lost. That was kind. It was also wrong. It was never lost. I had it in my hand.', r('What happens now?', 'now')),
      now: n('Now I pay you what a rescue costs. Out of my own pocket. And then the watch will ask who took down card 1184. The watch always asks.', r('Thank you, Viktor. (250 cr)', 'took', { do: 'get:250' }), r('Keep your money.', 'keep')),
      took: n('Signed and paid. It is the only line on this page that I like.'), keep: n('That is not ... strictly speaking, one can\'t ... Thank you.'),
    } },
    { id: 'v4', if: 'viktor.v2~1', nodes: {
      start: n([['viktor.v3=1', 'Nia was here, with the notebook. Very polite. There will be a hearing. They want to know if I have something to say.'], ['viktor.v3=2', 'You told Nia to wait until tomorrow. It is tomorrow. I have ironed a shirt.'], ['viktor.v3=3', 'Nia has written "unknown". You did that for me. I have not slept since. The handwriting on that card is mine. How can it be unknown?'], 'Nobody has asked me yet. I hear every step on the street, and I think: now.'], r('What do you want to do?', 'want')),
      want: n('I can say it aloud, and ask if I may stay and do it better. I can say it, and put down my pen. Or I can say nothing, and be exact until I die. What would you do?', r('Say it, and stay. Nobody will read cards better than you.', 'stay', { set: 'viktor.v4=1' }), r('Say it, and let somebody else sit here.', 'go', { set: 'viktor.v4=2' }), r('Say nothing. It is over.', 'nothing', { set: 'viktor.v4=3' })),
      stay: n('And stay. ... I did not know that those two could stand in one sentence. I will say it at noon, when most people are here. It will be a lot of people.'), go: n('Yes. That is the clean way. A line under it, with a ruler. ... I will leave the pens. They are good pens.'), nothing: n('Nothing. Yes. It is not in the book. ... It is in me. But nobody reads me.'),
    } },
    { id: 'v5a', if: 'viktor.v4=1 viktor.v4~1', nodes: {
      start: m('viktor.end=1', [['lost.sami', 'I said it. At noon. All of it, with the number. Nobody shouted. Somebody asked what Sami would have wanted. Bea said: "To be read." Nobody spoke after that. ... I read every rescue card aloud now. Both sides.'], 'I said it. At noon. All of it, with the number. Nobody shouted. Then Sami stood up at the back and said: "Read them aloud. Then it can\'t happen again." And they voted for it. I read every rescue card aloud now. Both sides.'], r('How does that feel?', 'feel')),
      feel: n('Loud. ... And light. Afterwards I sat on my bench, and I did not put anything in a line.'),
    } },
    { id: 'v5b', if: 'viktor.v4=2 viktor.v4~1', nodes: {
      start: m('viktor.end=2', 'It is said. They were friendly. They are looking for a new clerk now, but nobody wants this chair, so I must keep it warm. It may take years. I turn everything round now. Yesterday I turned round a sandwich.', r('Was there anything on the back?', 'back')),
      back: n('Butter. ... That was a joke. I think it was my first.'),
    } },
    { id: 'v5c', if: 'viktor.v4=3 viktor.v4~1 nia.trust=1', nodes: {
      start: m('viktor.end=2', 'I said nothing. Then Nia opened the notebook and read out my name. One should say a thing like that oneself. It weighs more when somebody else carries it. ... I sit here until they have found a new clerk.', r('I told Nia. I had to.', 'told'), r('What will you do?', 'do')),
      told: n('I know. It is in the notebook, too. "Said it at once." I read that line for a long time. It is a good line.'), do: n('Read. Everything. Both sides. For as long as they let me.'),
    } },
    { id: 'v5d', if: 'viktor.v4=3 viktor.v4~1 !nia.trust=1', nodes: {
      start: m('viktor.end=3', [['lost.sami', 'It was a quiet week. Nobody asks any more. Now there is nobody left who could. I count the cards. All of them are there.'], 'It was a quiet week. Nobody asks any more. Sami waves at me every morning. I wave back, and then I count the cards.'], r('You could still say it.', 'still'), r('It will pass.', 'pass')),
      still: n('Every morning I think: today. Then somebody asks me where the toilets are, and it is over.'), pass: n('That is what I wrote on the form, too. "Will pass." There was a box for it.'),
    } },
  ],
  topics: [
    after('viktor.v1=2', 'I will get Sami Rask.', 'You will? Now? I have the numbers here. I have had them in my hand since you left.', [r('Give them to me.', 'go', { do: 'job:viktor', set: 'viktor.v1=1' })], 'Then I will go on asking. Two people have said "perhaps".', { go: n('The asteroid. There is a mark on your map. ... Please knock before you open the box. I would want somebody to knock.') }),
    under('viktor', 'About card 1184 ...', 'Is there news? You would say it at once if there were. Forgive me.', 'The sun shines on the box. I look it up every morning. It is still shining.', 'I understand. I will write it on a new card. On the front this time. In red. ... But if you can go after all, tell me first.', 'viktor.v1=2'),
  ],
};
const nia: Part = { scenes: [
  { id: 'card', if: 'viktor.v2 !viktor.end', nodes: {
    start: n('You brought in a miner from a card that isn\'t there. Number 1184. It is in the book, and it is not on the board. So somebody took it down. Who?', r('Viktor. It was a mistake, and he can\'t sleep.', 'truth', { set: 'nia.trust=1 viktor.v3=1' }), r('Somebody who will come to you. Wait until tomorrow.', 'wait', { set: 'nia.trust=1 viktor.v3=2' }), r('I have no idea.', 'lie', { set: 'nia.trust=2 viktor.v3=3' })),
    truth: n('That took you one second. Good. ... Nineteen years without a wrong comma. And then a whole person. I have to write it down. I will write slowly.'), wait: n('Hm. You gave me no name, and you told me no lie. That is harder than it looks. Until tomorrow, then.'), lie: n('You looked at the board when you said that. ... Fine. I will write "unknown". I don\'t like that word. It sits on the page and looks at me.'),
  } },
  { id: 'tug', if: 'pip.p4 !pip.end', nodes: {
    start: n([['pip.p4=1', 'I saw you two on the street. One of you was holding the other one\'s sleeve. So. Speak.'], ['pip.p4=2', 'You say that it was you who took the tug. At night. With the seat pushed all the way to the front, as if you had short legs. Do you want to think about that again?'], 'Somebody took out the old tug. There is fresh paint on her. It is the wrong yellow. Do you know anything about it?'],
      r('Pip flew her. Pip wants to tell you.', 'said', { if: 'pip.p4=1', set: 'pip.nia=1' }), r('It was me. Write it down.', 'insist', { if: 'pip.p4=2', set: 'pip.nia=2' }), r('All right. It was Pip, and Pip is very sorry.', 'told', { if: 'pip.p4=2|pip.p4=3', set: 'pip.p4=1 pip.nia=1' }), r('No. Nothing.', 'nothing', { if: 'pip.p4=3', set: 'pip.nia=3' })),
    said: n('Took her out. Brought her back. Came to me before I came to you. ... Nobody has flown that tug so well in years. Twenty hours of scrubbing. And then please pass that exam. I need somebody for her.'), told: n('I know. I have known it since breakfast. I wanted to see who would say it. Twenty hours of scrubbing. The exam stays where it is.'),
    insist: n('Good. I am writing: "Scratch. Caused by a grown-up who can\'t lie." And tell a certain friend of yours to steer left of the door.'), nothing: n('Hm. Then I will go on asking. Paint dries. I don\'t.'),
  } },
] };

export const TALES: Readonly<Record<string, Part>> = { oskar, ilse, pip, juno, noor, lena, rui, mara, edda, amina, hal, viktor, nia };
