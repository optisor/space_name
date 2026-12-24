import { HIRES, OWN_CREW } from '../hands';
import type { PersonTalk, Topic } from './types';
import { n, r } from './write';

/** Those who look for work in the bar, and your own crew, who stand at the bay's window while you are docked. */

const priceOf = (id: string): number => HIRES.find((h) => h.id === id)!.price ?? 0;
/** Hiring somebody: their terms, and what they say to a yes and to a no. */
export const hire = (id: string, terms: string, yes: string, no: string): Topic => ({
  id: 'hire', ask: 'Would you work for me?', if: `!crew.${id}`, again: 'always', nodes: { start: n(terms, r(`You are hired. (${priceOf(id)} cr)`, 'yes', { do: `hire:${id}` }), r('Let me think about it.', 'no')), yes: n(yes), no: n(no) },
});
/** Letting somebody go. */
export const part = (id: string, ask: string, gone: string, stay: string): Topic => ({
  id: 'part', ask: 'I think you should look for other work.', if: `crew.${id} now.crew>=2`, again: 'visit', nodes: { start: n(ask, r('Yes. Thank you for everything.', 'gone', { do: `leave:${id}` }), r('No. Forget it. Stay.', 'stay')), gone: n(gone), stay: n(stay) },
});

/** Dov: a big man's quiet, made of few and heavy words. */
const dov: PersonTalk = {
  scenes: [
    { id: 'first', if: '!crew.dov', nodes: { start: n('Careful. That chair has three legs. ... I hold the fourth. Marek. Dov.', r('Why don\'t you take another chair?', 'chair'), r('What do you do, Dov?', 'do')), chair: n('It is a good chair. It had a bad day.', r('What do you do, Dov?', 'do')), do: n('I carry things. Stone, mostly. Once a pony. The last mine closed on a Friday. On Saturday I carried everybody\'s boxes home. So. Now I sit.') } },
    { id: 'crew', if: 'crew.dov', nodes: { start: n('I have put my bag in the small room. It is a big bag. Now it is a very small room.', r('Is everything all right?', 'right'), r('Welcome aboard, Dov.', 'welcome')), right: n('The bed is short. The people are good. I had it the other way round before. This is better.'), welcome: n('Hm. ... I baked bread. It is a bit heavy.') } },
    { id: 'death', on: 'did.death', if: 'crew.dov', nodes: { start: n('I carried {lost}\'s things to the locker. I did not let the mule do it.', r('Thank you, Dov.', 'thanks')), thanks: n('It was not heavy. That was the bad part.') } },
  ],
  hellos: [['hurt.dov', 'My back. It is nothing. I can carry. ... I can carry half.'], ['crew.dov', 'I counted the crates. Then I moved them. Then I moved them back. I like to be ready.'], ['crew.dov', 'Quiet today. Good window.'], 'Still here. So is the chair.', 'I lifted the table for Ilse. There was a cat under it. We have no cat here. It is a small mystery.', 'Hm. You.'],
  again: ['Hm.', 'Again you.', 'Sit. Not on that one.'],
  topics: [
    hire('dov', 'I carry more than others. A quarter more, about. I don\'t talk much. I eat a lot. 350, and I bring my own gloves.', 'Good. ... Good. I will say goodbye to the chair.', 'Think. I am not going anywhere. It is a problem of mine.'),
    { id: 'pony', ask: 'You said something about a pony.', nodes: { start: n('A mine on the first moon. They sent a pony, for a joke, for a birthday. It did not like the ladder. So I carried it. Four hundred steps. We looked at each other the whole time.', r('What was it called?', 'name')), name: n('Dov.') } },
    { id: 'tip', ask: 'What have you learned about carrying?', nodes: { start: n('Heavy things low. Put it down before you are tired, not after. And on a small moon a stone is light, but it does not stop. Many toes were lost on small moons.') } },
    part('dov', 'Did I break something?', 'Hm. All right. It was a good room. I left the bread.', 'Good. I had not packed. I never unpack fast, either.'),
  ],
  bye: ['Hm.', 'Lift with the knees.', 'Good.'],
};

/** Suri was a dentist and has never got over it. */
const suri: PersonTalk = {
  scenes: [
    { id: 'first', if: '!crew.suri', nodes: { start: n('Don\'t smile! ... Sorry. Old habit. If you smile, I have to look. You have a small chip, upper left. Suri Anand. I dig.', r('How did you know about the chip?', 'chip'), r('You don\'t talk like a digger.', 'talk')), chip: n('Fourteen years as a dentist. Then one morning I thought: these people don\'t floss, and they will never floss. So I bought a laser licence.', r('Is it so different?', 'different')), talk: n('I was a dentist for fourteen years. Now I dig bigger holes in things that don\'t scream.', r('Is it so different?', 'different')), different: n('Not at all! You go in slowly, you follow the crack, you stop before the nerve. Rock has nerves too. You will see.') } },
    { id: 'crew', if: 'crew.suri', nodes: { start: n('I have looked at the crew\'s teeth. Nobody asked me to. I have made a small list. You are third.', r('Third best?', 'best'), r('Please stop looking at my teeth.', 'stop')), best: n('Third. Let us leave it at that.'), stop: n('I will try. You breathe through your mouth when you think, so you don\'t make it easy.') } },
    { id: 'wreck', on: 'did.wreck', if: 'crew.suri', nodes: { start: n('When a tooth breaks, you can put a crown on it. When a ship breaks, it costs a third of the ship. I was in the wrong business.', r('Were you worried?', 'worried')), worried: n('I bit through a pencil. I! With my own teeth! Don\'t do that again.') } },
  ],
  hellos: [['hurt.suri', 'I can still hold a laser. I just can\'t hold it and breathe at the same time.'], ['crew.suri', 'I cleaned the laser with a small brush. It has never been so clean. It smells of mint now.'], ['crew.suri', 'I had a dream that the whole ice moon was one tooth. It was the most beautiful night of my life.'], 'Somebody offered me sugar for my tea. In front of everybody.', 'I am reading about basalt. It is a page-turner, for a certain kind of person.', 'Oskar has nine teeth. All nine are perfect. I don\'t understand it.'],
  again: ['Open wide. ... A joke!', 'You came back. Nobody ever came back to my old practice.', 'Upper left. Still there.'],
  topics: [
    hire('suri', 'My laser goes through a block in four fifths of the time that yours takes. It is not strength. It is where you hold it. 400, and a toothbrush for everybody aboard. I insist on it.', 'Wonderful! I will get my bag. It is mostly toothpaste.', 'Take your time. Don\'t chew on it, though.'),
    { id: 'dig', ask: 'How does one dig faster?', nodes: { start: n('Don\'t fight the rock in the middle. Find the edge of a block, stay on it, and let it finish. People jump about with the beam because they are afraid of it. The rock knows.', r('The rock knows?', 'knows')), knows: n('The rock knows. So did my patients.') } },
    { id: 'old', ask: 'Do you miss being a dentist?', nodes: { start: n('I miss one thing. When it was over, and they put the hand on the cheek, and it did not hurt any more, and they looked at me like that. Iron never looks at you like that.') } },
    part('suri', 'Was it the list? It was the list.', 'I understand. I will leave the brushes. Two minutes, twice a day. Promise me.', 'Oh, thank goodness. I had only just got everybody to floss.'),
  ],
  bye: ['Two minutes. Twice a day.', 'Mind the nerve!', 'Goodbye! Don\'t smile!'],
};

/** Wren is gentle, and says things as they are. */
const wren: PersonTalk = {
  scenes: [
    { id: 'first', if: '!crew.wren', nodes: { start: n('Hello. You are favouring your left foot. It is only the boot, I think. I am Wren. I am a medic, and I am trying not to look at people. It is not going well.', r('Why don\'t you work at the clinic?', 'clinic'), r('What do you see when you look at people?', 'see')), clinic: n('I did, for a month. Dr Aziz is wonderful. But there they come in when it has already happened. I want to be there one hour before.', r('One hour before what?', 'before')), see: n('Who slept. Who lied about it. Ilse has a sore wrist. That man at the bar is in love and thinks that it is his stomach.', r('Why aren\'t you at the clinic?', 'clinic')), before: n('Before the ship comes back with one light too few. My brother flew. That is all. I am not sad about it today.') } },
    { id: 'crew', if: 'crew.wren', nodes: { start: n('I have made a corner for the sick. It has a lamp, a blanket and one bad book. The book is important. Nobody stays in bed with a good conscience, but they stay to find out how a bad book ends.', r('How does it end?', 'ends'), r('You think of everything.', 'think')), ends: n('Get hurt and you will know. ... Please don\'t.'), think: n('I think of the things that I did not have the last time.') } },
    { id: 'death', on: 'did.death', if: 'crew.wren', nodes: { start: n('I was not there. I keep saying it, as if it were a sentence with an end. I was up here, and {lost} was down there.', r('You could not have known.', 'known'), r('I feel the same.', 'same')), known: n('No. That is what I will say too, in a month. Say it to me again then.'), same: n('Then come and sit in the corner with the lamp. We will not read. We will just sit.') } },
  ],
  hellos: [['now.hurt crew.wren', 'I am on it. It goes slowly up here, with my small bag. If it has to be quick, the clinic is quicker. I am not offended.'], ['crew.wren', 'Everybody is healthy. I checked twice. I said that it was about the oxygen filters.'], ['crew.wren', 'You drank coffee instead of sleeping. It is all right. I put less in the pot.'], 'I am looking at the wall. The wall is well.', 'Lena brought me biscuits. She said that they were medicine. They were, a bit.', 'Your foot is better. New boot? Good.'],
  again: ['Hello again. Different foot now.', 'Are you all right? You can say no.', 'I was hoping it was you.'],
  topics: [
    hire('wren', 'I mend people. Slowly, with what fits into a bag: about three hours for one who is really hurt. It costs nothing, after the first time. That is 450.', 'Thank you. I will be there one hour before. Every time.', 'Yes, think. It is a good sign when somebody thinks.'),
    { id: 'hurt', ask: 'What do I do when somebody is hurt?', nodes: { start: n('Bring them up. Let somebody else go down. People think that it is brave to go on. It is only heavy: they carry less, they breathe faster, and then there are two problems.', r('And if there is nobody else?', 'nobody')), nobody: n('Then short trips. Half the air, half the load. And think about me, frowning.') } },
    { id: 'brother', ask: 'Do you want to tell me about your brother?', if: 'crew.wren now.visit>=3', nodes: { start: n('Jo. He laughed at his own jokes before he got to the end of them, so nobody ever heard one. I have been trying to work out how the one with the penguin ends. It is nine years now.', r('A penguin walks into a clinic...', 'joke'), r('Thank you for telling me.', 'thanks')), joke: n('... Yes? Yes, and? ... Oh, you don\'t know it either. But you began it just as he did.'), thanks: n('Thank you for asking on a normal day. People only ask on the bad ones.') } },
    part('wren', 'All right. Is it something that I did, or something that I saw?', 'Then look after them. The blanket stays. The book, too.', 'Good. I would have worried about you from a distance. It is so much more work.'),
  ],
  bye: ['Drink something. Water.', 'Be careful. I mean it as a doctor. And also otherwise.', 'Half the air. You know the rest.'],
};

/** Kit talks big, and knows it. */
const kit: PersonTalk = {
  scenes: [
    { id: 'first', if: '!crew.kit', nodes: { start: n('Halloran. Kit Halloran. You may have heard the name.', r('No.', 'no'), r('Of course!', 'yes')), no: n('Good, good. Then you didn\'t hear about the fuel station. Forget that I said fuel station.', r('What happened at the fuel station?', 'fuel')), yes: n('Really? Which... what did they say? Was it about the fuel station? It was already leaning!', r('What happened at the fuel station?', 'fuel')), fuel: n('A light touch. With the leg. It fell very slowly. Everybody walked out. One man finished his sandwich. Since then I am the most careful pilot you can find, and also the cheapest.') } },
    { id: 'crew', if: 'crew.kit', nodes: { start: n('So this is her! I love her. I have named the seat. The seat is called Barbara. When do I fly?', r('When I say so.', 'say'), r('Have you landed since the fuel station?', 'landed')), say: n('Yes. Very good. Strong. I like it. ... Soon, though?'), landed: n('Forty-one times. I count the legs after each one. Always four. It is the best feeling in the world: four.') } },
    { id: 'wreck', on: 'did.wreck', if: 'crew.kit', nodes: { start: n('It was not me! I mean: are you all right? But it was not me?', r('It was not you, Kit.', 'not'), r('Barbara is gone.', 'gone')), not: n('I am sorry that I said it first. I have had a lot of letters from insurance people.'), gone: n('... She was a good seat. There will be other seats. They won\'t be Barbara.') } },
  ],
  hellos: [['hurt.kit', 'It only hurts when I salute. So I am waving.'], ['crew.kit', 'I practised a landing with a cup on the table. The cup is fine! The table is a different story.'], ['crew.kit', 'Pip asked me for an autograph. I have been standing up straight since breakfast.'], 'I am not waiting for work. I am giving work the chance to find me.', 'Do you see that pilot, Juno? We have an understanding. I nod, and Juno looks at the wall.', 'Forty-one. Ask me what it means. No? Later, then.'],
  again: ['Back for more Halloran!', 'I knew it. It is the hair.', 'Did you ask about me? What did they say?'],
  topics: [
    hire('kit', 'When you let go of the stick, I don\'t. She will lean back upright by herself, a little. It is not much, but it is the bit that keeps you out of the paper. 400. For the famous Kit Halloran!', 'Yes! Yes. I mean: a wise choice. I will bring my own cup.', 'Of course. I will be here. Being in demand.'),
    { id: 'fly', ask: 'What does a pilot do that I can\'t?', nodes: { start: n('Nothing! Honestly. Only that my hands are bored when she is upright, and unhappy when she is not. So they do it alone. You think about the ground, and I think about the sky. It is less lonely, too.') } },
    { id: 'after', ask: 'Did the fuel station people forgive you?', if: 'crew.kit', nodes: { start: n('I send them half of my first pay every time. They wrote back once. It said: "The new one is straighter. Stay away." I have it on the wall.') } },
    part('kit', 'Is it the fuel station? It is always the fuel station.', 'No, no, I understand. Say hello to Barbara. ... Four legs. Every time. Tell them that.', 'Ha! I knew that you were joking. I was not worried. Is it hot in here?'),
  ],
  bye: ['Four legs!', 'Halloran out! ... I am still here. You go.', 'Tell them that you met me.'],
};

/** Gus has seen every mine and complains about all of them, with love. */
const gus: PersonTalk = {
  scenes: [
    { id: 'first', if: '!crew.gus', nodes: { start: n('Petrov. Before you ask: yes, my knees are bad. No, it doesn\'t matter. I carry with the back, and the back is from a better factory.', r('How long have you been a miner?', 'long'), r('What are you looking for?', 'looking')), long: n('Since they had canaries. The canary was my boss. A fair one. When it stopped singing, we got the day off.', r('What are you looking for?', 'looking')), looking: n('A crew that comes home. They said that you have stars. Stars mean that you finish things. I am tired of holes that somebody only began.') } },
    { id: 'crew', if: 'crew.gus', nodes: { start: n('I have seen your stores. Who stacked them? A child? A storm? I have put the heavy things at the bottom. You are welcome. Now I complain about the coffee.', r('What is wrong with the coffee?', 'coffee'), r('Complain as much as you like.', 'like')), coffee: n('Nothing. It is very good. That is what is wrong. Now I will miss it everywhere else.'), like: n('Ah. Finally somebody who understands me. It is how I sing.') } },
  ],
  hellos: [['hurt.gus', 'The back! From the good factory! They don\'t make the parts any more.'], ['crew.gus', 'The air in here is too clean. I can\'t taste where I am.'], ['crew.gus', 'I told the young ones about the canary. Now they sing when they work. It is terrible. I love it.'], 'This beer is too cold, the chair is too soft, and the music is too nice. A horrible place. I come every day.', 'Oskar says two hundred metres. I was there. It was eighty. But it was a good eighty.', 'You are in my light. No, stay. The light was too bright.'],
  again: ['What now? Sit down.', 'Twice in a day. I will get used to it, and then you will stop.', 'Hah.'],
  topics: [
    hire('gus', 'You pay 950, and it is too little, and I will say so every day. For that I carry nearly half as much again as the others. In the suit, up the hill, with my knees, complaining.', 'Hm! Well. Don\'t think that I am happy. I am going to go and pack very quickly.', 'Think, think. Everybody thinks. The iron doesn\'t think, and it still gets there first.'),
    { id: 'tip', ask: 'What do the young ones do wrong?', nodes: { start: n('They fill the bag at the bottom of the hole. Then they look up. That is the wrong order! First you look up. Then you fill the bag as much as the hole allows.') } },
    { id: 'home', ask: 'Do you have a family?', if: 'crew.gus', nodes: { start: n('Three daughters. All three are lawyers. When I complain, they send me a form. ... They call on Sundays. I complain about that, too. Then I sit by the phone at six in the morning.') } },
    part('gus', 'What? Now? I had just got used to the bed!', 'Hah. I will tell everybody that the coffee was bad. It is a lie. Go well.', 'Good. Then I can go on being unhappy here. It is the best place for it.'),
  ],
  bye: ['Go, go. The door is too loud, by the way.', 'Look up first!', 'Hah.'],
};

/** Imke: an artist of the laser, old, calm, a little grand. */
const imke: PersonTalk = {
  scenes: [
    { id: 'first', if: '!crew.imke', nodes: { start: n('Three stars, and soot on the left sleeve. So you hold it in the right hand and lean too close. Imke Vos. I cut the great hall at Tharsis. You will have seen pictures.', r('It is beautiful.', 'beautiful'), r('I have not seen it.', 'not')), beautiful: n('It is four millimetres off, on the north side. Nobody has ever noticed. I have not slept properly since.', r('Why are you here?', 'here')), not: n('How refreshing. Then I don\'t have to talk about it.', r('Why are you here?', 'here')), here: n('Because they wanted a second hall, just like the first. I have never done anything twice. I would like to cut something small and honest. Iron, perhaps.') } },
    { id: 'crew', if: 'crew.imke', nodes: { start: n('I looked at your last tunnel, on the pictures. It is brave. It has no idea where it is going, but it is brave.', r('Could you make it better?', 'better'), r('It was meant to be like that.', 'meant')), better: n('I could make it straight. Whether that is better, we can discuss over dinner.'), meant: n('Ha! Then you are an artist. We are finished as serious people, you and I.') } },
  ],
  hellos: [['hurt.imke', 'My hand trembles today. It is interesting. The lines have more feeling.'], ['crew.imke', 'I have sharpened the light. One can. I will show you when you are older.'], ['crew.imke', 'There is a stone in your stores with a green line in it. Don\'t sell that one. Please.'], 'I am drawing the bar. In stone, one would leave out the chairs.', 'The sculptor asks what the stone wants to be. Nonsense. It wants to be left alone. One must be polite, and quick.', 'Good day. The light is bad. The company is improving.'],
  again: ['You move like somebody who has forgotten a hat.', 'Yes, my dear?', 'Sit. Don\'t block the wall.'],
  topics: [
    hire('imke', 'I am half as fast again as anybody you know, and I leave a clean edge. I don\'t carry, I don\'t cook, and I don\'t hurry. 1,100.', 'How nice. Then we shall make some holes that one need not be ashamed of.', 'Naturally. Good things are not decided standing up.'),
    { id: 'hall', ask: 'Tell me about the four millimetres.', nodes: { start: n('There was a fault in the rock. I saw it, and I had one second. Straight on, and the wall would have been perfect, and the man under it would not. So: four millimetres. He sends me a card each year. I never know what to write back.', r('Write: "You are welcome."', 'write'), r('It is the best part of the hall.', 'best')), write: n('... After thirty years. As short as that. Hm. I will buy a stamp.'), best: n('... Yes. Perhaps it is. Nobody has ever put it like that. Thank you, my dear.') } },
    { id: 'learn', ask: 'What makes a good digger?', if: 'crew.imke', nodes: { start: n('Knowing when it is finished. Anybody can take more away.') } },
    part('imke', 'Ah. Is it finished?', 'Then it is finished. It was a good piece. Small, and honest.', 'I thought not. One feels it in the wrist.'),
  ],
  bye: ['Clean edges, my dear.', 'Goodbye. Leave the door as it is.', 'Until then.'],
};

/** Dr Sol: retired twice, warm, forgetful of everything but medicine. */
const sol: PersonTalk = {
  scenes: [
    { id: 'first', if: '!crew.sol', nodes: { start: n('Ah, there you are! We had an appointment. No? Then we have one now. Pereira. Sol. I have retired twice, and I was bad at it both times.', r('Bad at being retired?', 'bad'), r('Are you a real doctor?', 'real')), bad: n('The first time, I built a boat. Indoors. The second time, I fell asleep at a concert and woke up operating. On nobody! On the air. My wife said: go, Sol. Go to work.', r('What kind of work?', 'work')), real: n('I have it in writing. Somewhere. It is under the boat.', r('What work do you want?', 'work')), work: n('Broken people, a small ship, somebody who shouts "Doctor!" once a week. I don\'t need more. And a hook for my glasses. I have them on, haven\'t I?') } },
    { id: 'crew', if: 'crew.sol', nodes: { start: n('I have been all over the ship. Lovely. I got lost in the hold and met a very nice crate. Tell me, does anybody have anything? A cough? A small one?', r('We are all fine, Doctor.', 'fine'), r('My knee makes a noise.', 'knee')), fine: n('Oh. Well. That is good, too. Of course it is. I will just look at your tongue, for the company.'), knee: n('Wonderful! ... I mean, dear me. Let me hear. ... Ah. That is not the knee. You are standing on my glasses.') } },
    { id: 'death', on: 'did.death', if: 'crew.sol', nodes: { start: n('Sit with me a moment. I forget names, you know. Streets, birthdays, my own shoes. I have never forgotten one of those. {lost}. There. Now it is in the good drawer.', r('Thank you, Sol.', 'thanks')), thanks: n('Forty years, and I have not found a better thing to say. So I sit. Sitting is allowed.') } },
  ],
  hellos: [['now.hurt crew.sol', 'Somebody is hurt, and I am delighted. No! I am sorry that they are hurt, and delighted to be here. An hour and a half, and they can dance.'], ['crew.sol', 'I have written everybody\'s blood group on their cup. Now nobody drinks from the wrong one. It is a very safe ship.'], ['crew.sol', 'Have you seen a boat? A small one. In a bottle. ... You are standing... no. No, that is a pen.'], 'Good evening! Or whatever it is. I have stopped looking. It is so good for the heart.', 'I said good morning to a coat for five minutes. A very good listener.', 'My wife wrote. She has finished the boat. She has sold the boat! I am so proud.'],
  again: ['Ah, there you are! We had an appointment.', 'Have we met? We have! Just now! Wonderful.', 'Sit, sit. Where does it hurt? Nowhere? Pity.'],
  topics: [
    hire('sol', 'I mend them twice as fast as the young people do. The hands know the way, even when the head is looking for its glasses. 1,200, and I bring my own bag. I must only find it.', 'Splendid! Which ship? No, don\'t tell me. I will find it. If I am not there by Tuesday, look in the fruit stall.', 'Of course, of course. We have an appointment, then. Did we not?'),
    { id: 'learn', ask: 'What did forty years teach you?', nodes: { start: n('That people don\'t break where they are weak. They break where they were strong too long. So I always ask the strong ones twice. ... How are you? ... And how are you?', r('Fine.', 'fine'), r('A bit tired.', 'tired')), fine: n('That was the first time. I will ask you again on Thursday.'), tired: n('There. It took two. It nearly always does. Go to bed.') } },
    part('sol', 'Oh! Have I retired again?', 'Third time! I will get it right now. I might try bees.', 'Then I can take my hat off again. I had it on? No? Then where is it?'),
  ],
  bye: ['Goodbye, goodbye! Tongue!', 'See you at the appointment!', 'Mind the crate. Give it my regards.'],
};

/** Sami was alone in a box, and cannot stop being glad that it is over. */
const sami: PersonTalk = {
  scenes: [
    { id: 'first', if: '!crew.sami', nodes: {
      start: n('It is you! From the asteroid! I would know that helmet anywhere. I looked at it the whole way back. I am Sami. I can talk again now. Out there I had stopped. It felt silly, with only one of me.', r('How was it in the box?', 'box'), r('How are you now?', 'fine')),
      box: n('Small. I counted the bolts. A hundred and twelve. I gave them names. After a week I was sure that number forty was not a good person.', r('What will you do now?', 'what')), fine: n('Hungry! All the time! Bea says that I am an investment.', r('What will you do now?', 'what')),
      what: n('Dig. I know, I know! But I am good at it. I only want to do it for somebody who goes back for people. I know one. It is a short list.'),
    } },
    { id: 'crew', if: 'crew.sami', nodes: { start: n('My bed has a door, and the door opens from the inside. I tried it nine times. Then somebody knocked and asked if I was all right.', r('Are you all right?', 'right'), r('Leave it open at night.', 'open')), right: n('Yes. You know what? Yes. It is the first time that I said it and did not have to think.'), open: n('Can I? ... Thank you. I had not dared to ask.') } },
    { id: 'death', on: 'did.death', if: 'crew.sami', nodes: { start: n('I keep thinking that somebody will knock on the hatch, and it will be {lost}. I know that it does not work like that. It worked like that for me.', r('I know, Sami.', 'know')), know: n('I will leave a lamp on in the airlock. Only for tonight.') } },
  ],
  hellos: [['hurt.sami', 'I have been worse. I was in a box. This is a box with friends in it.'], ['crew.sami', 'I looked out of the window for an hour. Nothing happened! It was great!'], ['crew.sami', 'Do you want to know the names of the bolts in this ship? I am only at sixty.'], 'I had two breakfasts. Then I met Bea.', 'People here say "sorry" when they stand close to me. Stand closer! I like it!', 'I dreamed about bolt number forty. He has changed. He has a job now.'],
  again: ['You came back! ... You do that, don\'t you?', 'Hello! Hello again! I can\'t get enough of hellos.', 'Sit! There is room. There is so much room!'],
  topics: [
    { id: 'hire', ask: 'Do you want to dig for us?', if: '!crew.sami', again: 'always', nodes: { start: n('Yes. I had the answer ready before you had the question. I am a quarter faster than most, and I cost nothing. You have paid already.', r('Then come aboard, Sami.', 'yes', { do: 'hire:sami' }), r('Rest a little longer first.', 'no')), yes: n('I don\'t have a bag! I don\'t have anything! It is wonderful, I can come right now!'), no: n('I have rested. I rested in a box. But all right. I will rest with people now. It is different.') } },
    { id: 'card', ask: 'Do you know why nobody came for you?', nodes: { start: n([['viktor.v2=1', 'You told me. Nobody read the back of the card. I was angry for one evening. Then I saw Viktor sitting on that bench, putting his shoes straight. I had half a sandwich left.'], 'The card got lost, you said. ... Viktor can\'t look at me. So I think that I know how it got lost. I don\'t need to hear it. But he does, I think. He needs to say it.']) } },
    { id: 'tip', ask: 'What did you learn in there?', nodes: { start: n('Write on the front. Always write on the front!') } },
    part('sami', 'Oh. Is it the bolts? I can count them quietly.', 'All right. You came for me once. That is enough for one life. I will wave!', 'Good. Good! Because I had just met number sixty-one.'),
  ],
  bye: ['Come back! I know, I know. You do.', 'Knock before you open anything!', 'Bye! Say it again! Bye!'],
};

/** What two kinds of people among those you began with would say: one dry, one never at rest. */
const calm = (id: string): PersonTalk => ({
  scenes: [
    { id: 'first', nodes: { start: n('There you are, {you}. I have stood at this window since we docked. Do you know what I have found out? It is a window.', r('Go and see the station.', 'go'), r('Is the ship all right?', 'ship')), go: n('Later. Somebody should look at the ship while you make friends. That is how we do it. You talk, and I count the bolts.'), ship: n('She has four legs, and all the doors are shut. By our standards, that is luxury.') } },
    { id: 'death', on: 'did.death', nodes: { start: n('{lost} still owed me a card game. I have put the cards away as they lay. I had the better hand. I would have let it go.', r('We go on together.', 'on'), r('I should have been more careful.', 'careful')), on: n('Yes. But today we go on slowly.'), careful: n('Yes. So should I. So should {lost}. Nobody keeps that one alone. Put it down in the middle, {you}. We will all carry a corner.') } },
    { id: 'wreck', on: 'did.wreck', nodes: { start: n('I liked that ship. I never told her. You think that there will be time.', r('It is only metal.', 'metal'), r('She did her work.', 'work')), metal: n('So am I, on a cellular level, more or less. Iron. Still, I would like to be missed.'), work: n('She did. She broke, so that you did not. I call that a good last day.') } },
    { id: 'hired', on: 'did.hired', nodes: { start: n('New faces at breakfast. I said good morning. That is a lot, for me, before noon.', r('Do you like them?', 'like')), like: n('Ask me when something has gone wrong once. Then you know people.') } },
  ],
  hellos: [[`hurt.${id}`, 'I am all right. Don\'t look at me like that. ... I am mostly all right. Go to the clinic, and then look at me like that.'], ['now.hour>=22', 'You should sleep. So should I. Good. Now we have both said it.'], 'Eleven ships since breakfast. Two of them could park.', 'I have made a list of everything that is broken. Then I made a list of everything that isn\'t. The second one was quicker to read.', 'Did you bring anything to eat? You smell of noodles, and your hands are empty. I note it.', 'It is nice here. Nobody has tried to fall on us all day.'],
  again: ['Still a window.', 'Forgot something? It is usually the fuel.', 'Hm? Yes. All good.'],
  topics: [
    { id: 'think', ask: 'What do you think we should do next?', again: 'visit', nodes: { start: n([['now.hurt', 'Mend {hurt} first. Then money. In that order, or I will say something sharp.'], ['now.money<200', 'We are poor. So: a card from the board, the easy one, and we bring home whatever fits into the hold.'], ['now.crew<3', 'There are few of us, {you}. If something goes wrong, there is nobody behind us. Look round the bar.'], ['now.money>=1500', 'We have money. I don\'t trust it. Turn it into legs and engines, before it turns into noodles.'], 'More of the same. Down, dig, up, sell. It is not a song, but it pays.']) } },
    { id: 'home', ask: 'Do you ever think of home?', nodes: { start: n('We had a hill. With one tree on it. That was the whole view. I complained about it for eighteen years. ... I could draw you every branch.', r('Would you go back?', 'back')), back: n('To visit. The tree was cut down. The hill is probably still there. They are hard to steal.') } },
    { id: 'me', ask: 'Why did you come with me, back then?', if: 'now.visit>=3', nodes: { start: n('You asked, and you had the ticket in your hand. The others had a speech. I don\'t trust speeches.') } },
  ],
  bye: ['Go. I have the ship.', 'Four legs, {you}.', 'I will be here. By the window.'],
});
const quick = (id: string): PersonTalk => ({
  scenes: [
    { id: 'first', nodes: { start: n('{you}! Have you seen it? They have noodles! And a street! It goes up on both sides! I walked round it and came out behind myself!', r('Slow down.', 'slow'), r('What else did you find?', 'else')), slow: n('I can\'t! I have been in a tin with you for months! No offence. It was a good tin. There is a woman there who sells real onions!'), else: n('A door that is shut, a woman who shouts at boots, and a man who sells fruit as if it were his children. I bought a pear. I ate the pear. I miss the pear.') } },
    { id: 'death', on: 'did.death', nodes: { start: n('I made too much tea. I always make it for all of us. And then I stood there with the pot.', r('Give me two cups.', 'cups'), r('I miss {lost} too.', 'miss')), cups: n('... Yes. All right. Two cups. You drink the one with the sugar. {lost} took sugar.'), miss: n('I keep turning round to say something. Something stupid, about the light here. Can I tell you instead?') } },
    { id: 'wreck', on: 'did.wreck', nodes: { start: n('You are alive! I was so angry! I had a whole speech ready! And now you are standing there, and I have forgotten all of it!', r('Tell me the short version.', 'short'), r('I am sorry.', 'sorry')), short: n('"Never again." That was the short version. The long one had pictures.'), sorry: n('Good! ... Good. Did my mug survive? The blue one? No, don\'t tell me today.') } },
    { id: 'hired', on: 'did.hired', nodes: { start: n('We are more! I showed them the ship. All of it! Even the cupboard that sticks. I may have told them about you and the crater.', r('You promised not to.', 'promised')), promised: n('I promised not to tell anybody. They are not anybody now. They are us!') } },
  ],
  hellos: [[`hurt.${id}`, 'It is nothing! Ow. It is nearly nothing. Don\'t make me laugh. Or breathe.'], ['now.hour>=22', 'I can\'t sleep, there is a whole station out there! Can we stay a day? Two? No. All right. One?'], 'I have learned nine names today. And one of them was a plant!', 'I beat somebody at cards, and then I found out that we had been playing two different games.', 'Do you think that they would let me ring the bell? There is a bell. By the council. I only want to look at it. And ring it.', 'I fixed the cupboard! It doesn\'t stick now. It doesn\'t close, either.'],
  again: ['You again! Good! I had three more things to say!', 'Wait, wait, I have remembered it. ... No. Gone.', 'Did you try the soup?'],
  topics: [
    { id: 'think', ask: 'What do you think we should do next?', again: 'visit', nodes: { start: n([['now.hurt', 'Look after {hurt}! I have made a card. Everybody has signed it. Mostly it is me, in different handwriting.'], ['now.money<200', 'Take a card from the board! I read them all. There is one that sounds easy, and one that sounds like an adventure. Take the easy one. I have grown up.'], ['did.worlds<3', 'A new world! There are seven of them, and we keep going to the ones we know!'], ['now.money>=1500', 'We are rich! Can we get a bigger ship? With a table? A round one?'], 'Dig! Somewhere with a view! We can put our lunch on the edge.']) } },
    { id: 'family', ask: 'Do you write home?', nodes: { start: n('Every week! My sister writes back one line. "Received. Are you eating?" I have fifty-one of them. I keep them in order.', r('What do you write to her?', 'write')), write: n('Everything! The craters, and the dust, and you. She thinks that you are very tall. I never said it. It is just how it comes across.') } },
    { id: 'fear', ask: 'Are you ever afraid out there?', if: 'now.visit>=3', nodes: { start: n('All the time! That is why I talk. If I am quiet one day, {you}, then come and find me. Promise?', r('I promise.', 'promise')), promise: n('Good! Then I don\'t need to be quiet. ... That was the longest pause I have ever made. Did you notice?') } },
  ],
  bye: ['Bring me something! A stone! A pear!', 'Bye! Four legs! Bye!', 'I will be here! Or by the bell!'],
});

export const CREW_TALKS: Readonly<Record<string, PersonTalk>> = {
  dov, suri, wren, kit, gus, imke, sol, sami,
  // Two of them who begin together are, as a rule, of two kinds.
  ...Object.fromEntries(OWN_CREW.map((h, i) => [h.id, i % 2 ? quick(h.id) : calm(h.id)])),
};
