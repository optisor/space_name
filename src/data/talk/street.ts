import type { PersonTalk } from './types';
import { m, n, r } from './write';

/** Those along the street and in the bar. */

/** Ilse asks, listens, and remembers for everybody. */
export const ilse: PersonTalk = {
  scenes: [
    { id: 'first', nodes: {
      start: n('First time? Then the first one is free, and it costs you one answer. Where did you come from?',
        r('A place with too much sky.', 'sky', { set: 'ilse.from=1' }), r('A city. A loud one.', 'city', { set: 'ilse.from=2' }), r('I don\'t talk about it.', 'quiet', { set: 'ilse.from=3' })),
      sky: n('Then you will like the window seats. You can look at it from behind glass, and it can\'t reach you.', r('Who sits here in the evening?', 'who')),
      city: n('Come after eight. It is loud enough here then, and people sit too close. You will feel at home.', r('Who sits here in the evening?', 'who')),
      quiet: n('Good. I have a whole shelf for people like that. It is at the back, next to the plant. Nobody will ask you twice.', r('Who sits here in the evening?', 'who')),
      who: n('Oskar in the corner, with his stories. Juno, who says little and pays late. Rui, who plays on the table. And those who look for work. If you need a crew, look for people who hold their glass and don\'t drink.',
        r('Why those?', 'why'), r('Thank you. I will look.', 'look')),
      why: n('They are saving the money. Somebody who saves wants to come back home. That is who you want beside you.'),
      look: n('Look slowly. They are choosing you, too.'),
    } },
    { id: 'death', on: 'did.death', nodes: {
      start: n('I have put a glass out for {lost}. It stays there tonight. You can sit beside it, or you can sit far away. Both are fine.',
        r('I will sit beside it.', 'beside', { set: 'ilse.glass=1' }), r('I can\'t. Not yet.', 'away', { set: 'ilse.glass=2' })),
      beside: n('Tell me one thing about {lost}. A small one. People forget the small ones first.',
        r('Always hummed in the airlock.', 'thing'), r('Never once left a tool on the ground.', 'thing'), r('Laughed at my landings.', 'laugh')),
      thing: n('Good. Now I know it too. That makes two of us who will not forget it.'),
      laugh: n('Then somebody has to laugh at them now. I will come and watch.'),
      away: n('That is all right. The glass does not mind. It is a very patient glass.'),
    } },
    { id: 'worlds', if: 'did.worlds>=3', nodes: {
      start: n('Three worlds now. People here ask me what they are like, because you talk to me. So tell me. Which one would you go back to, without being paid?',
        r('The moon. It is so quiet.', 'moon', { if: 'on.moon', set: 'ilse.fav=1' }), r('The ice. It sings.', 'ice', { if: 'on.ice', set: 'ilse.fav=2' }), r('The storm. I like a fight.', 'storm', { if: 'on.storm', set: 'ilse.fav=3' }), r('None of them. I like it here.', 'none', { set: 'ilse.fav=4' })),
      moon: n('My father said that too. He was a miner. He said the moon is the only place that lets you finish a thought.'),
      ice: n('Does it? I will tell them that. They will not believe me, and that will make them go and listen.'),
      storm: n('Of course you do. Finish your drink. No fighting in here.'),
      none: n('That is the nicest lie I have heard this week. I will take it.'),
    } },
  ],
  hellos: [
    ['oskar.end=1', 'Sit down. Oskar is teaching me to play cards. My father\'s way, with too many rules. I lose every time.'],
    ['oskar.end=2', 'Sit where you like. The corner chair is empty. I still wipe it.'],
    ['ilse.glass=2 did.death~1', 'The glass is still there, if you are ready. If you are not, I will keep wiping round it.'],
    ['ilse.fav=1', 'I asked three people about the moon today. They all said "quiet". You start things, you know.'],
    ['now.hour<16', 'You are early. The chairs are still asleep. What can I do for you?'],
    ['now.hour>=22', 'Late one. The best talk is after ten. Nobody has the strength to lie.'],
    'You look like somebody with a question. Or with sand in the boots. Which one?',
    'I have washed this glass three times. It is clean. I was thinking.',
    'Everybody is telling a story tonight. I need somebody who listens. Do you want a job?',
  ],
  again: ['The same seat is still warm.', 'You came back. Was it me, or the window?', 'Go on. I was only polishing.'],
  topics: [
    { id: 'drink', ask: 'I will have a drink. (5 cr)', again: 'visit', nodes: { start: n('What will it be?', r('Something warm.', 'warm', { do: 'pay:5', set: 'ilse.drinks+1' }), r('Something strong.', 'strong', { do: 'pay:5', set: 'ilse.drinks+1' }), r('Only water, please.', 'water')),
      warm: n('Tea, with a spoon of plum. I make the plum myself. Edda gives me five each year and says I am a thief.'), strong: n([['ilse.drinks>=4', 'Here. It is not your first, and I have stopped measuring. That is an honour. Don\'t tell anyone.'], 'Here. Small sips. The last one who drank it fast tried to marry the jukebox.']), water: n('Water is free. It came a long way too. Four hundred kilometres, on somebody\'s back.') } },
    { id: 'crew', ask: 'Who here is worth hiring?', again: 'visit', nodes: {
      start: n([['now.room<1', 'Nobody, for you. Your beds are full. Look after those you have.'], ['did.death>=2', 'They ask about you now, you know. They ask how many came home. Tell them the truth when they ask. They will know it anyway.'], ['did.hired', 'You hired one already, and I heard only good things. Look round the tables. Talk to them first. Money second.'], 'A pilot keeps the ship upright. A miner carries more. A digger is quicker with the laser. A medic mends the others. Take the one you would like to be stuck with in an airlock.']) } },
    { id: 'father', ask: 'Your father was a miner?', if: 'ilse.fav=1 !oskar.o4', nodes: {
      start: n('He went out when I was six. He did not come back. Oskar was with him. Oskar says it was quick, and then he looks at his beer.', r('Do you believe him?', 'believe'), r('I am sorry.', 'sorry')),
      believe: m('ilse.doubt', 'I believe that it is the story he can live with. I have never asked him for the other one.'), sorry: n('Thank you. It is twenty-six years ago. It is not a wound any more. It is more like a door I don\'t open.'),
    } },
    { id: 'name', ask: 'Why is it called the Low Orbit?', nodes: { start: n('Because you come in for five minutes and go round and round until morning.', r('Does it work?', 'work')), work: n('You are still here.') } },
  ],
  bye: ['Go carefully. I keep the seat.', 'Come and tell me how it ends.', 'Good night. Or morning. Whatever they say it is.'],
};

/** Bea is quick and kind, and sees everybody as hungry. */
export const bea: PersonTalk = {
  scenes: [
    { id: 'first', nodes: {
      start: n('Next! You. Hungry one. What is it? Hot, very hot, or "I have made a mistake"?',
        r('Hot.', 'hot', { set: 'bea.heat=1' }), r('Very hot.', 'very', { set: 'bea.heat=2' }), r('"I have made a mistake", please.', 'mistake', { set: 'bea.heat=3' })),
      hot: n('A careful person. You will live long and never cry in public. Good. Remember my name: Bea. The onions are real.', r('Real onions? Here?', 'onions')),
      very: n('Ha! You want people to see it. I like that. I am Bea. The onions are real, by the way.', r('Real onions? Here?', 'onions')),
      mistake: n('One moment. I need the other gloves. ... I am Bea. If you can\'t feel your ears, that is normal. The onions are real.', r('Real onions? Here?', 'onions')),
      onions: n('From the gardens, down the street. Edda counts them. I also count them. We never get the same number, and we never speak about it.'),
    } },
    { id: 'death', on: 'did.death', nodes: { start: n('No talking. Sit. Eat. This one is for {lost}, and it costs nothing. When you are sad, you forget to eat, and then you are sad and stupid.', r('Thank you, Bea.', 'eat'), r('I am not hungry.', 'not')), eat: n('Slowly. Good. More people should cry into soup. It needs the salt.'), not: n('Nobody asked you. Sit.') } },
    { id: 'hurt', on: 'did.hurt', nodes: { start: n('Look at you. You walk like a chair. Go to Noor first, then come here. Soup after medicine. Never the other way round.', r('Why never?', 'why'), r('Yes, Bea.', 'yes')), why: n('My brother did it the other way round. He is fine. But the clinic had to buy a new carpet.'), yes: n('Look, it can learn!') } },
  ],
  hellos: [
    ['bea.heat=3 bea.bowls>=1', 'It is you! The one with the mistake. I have the gloves on already.'], ['bea.bowls>=5', 'My best customer! Your bowl has a small chip in it. So I know it is yours.'], ['viktor.noodles', 'You sent me Viktor. He read the whole menu aloud. It has four words. He ate two bowls, and Nia ate one. Thank you.'],
    ['now.hour<11', 'Breakfast is noodles. Lunch is noodles. I tell you now, so you can plan your day.'],
    'Hungry one! You are too thin, or the suit is too big. Both can be helped.', 'Don\'t stand there and smell. Smelling is not free. Well. It is. But come closer.', 'Today is a good broth. I sang to it. Don\'t tell Rui, he will ask for money.',
  ],
  again: ['Already hungry again? Good.', 'The line is the line. ... Oh, there is no line. Speak.', 'I said slowly! You ate it slowly? In four minutes?'],
  topics: [
    { id: 'bowl', ask: 'A bowl, please. (6 cr)', again: 'visit', nodes: { start: n('Hot things to eat. Quick. What did you do today?', r('I dug a hole.', 'dug', { do: 'pay:6', set: 'bea.bowls+1' }), r('I nearly died.', 'died', { do: 'pay:6', set: 'bea.bowls+1' }), r('Wait, I have no money on me.', 'none')),
      dug: n([['bea.heat=1', 'And tomorrow you dig it deeper. There is a lesson in there. Hot, as always. Eat.'], 'Everybody here digs holes. I fill them. In the stomach. Eat.']), died: n([['did.wreck^1', 'I know! I saw the ship! Two eggs today. The second one is for staying alive.'], '"Nearly" is the good kind. Eat.']), none: n('Then you wash three bowls and eat one. ... I am joking. Come back when the trader has made you rich.') } },
    { id: 'gossip', ask: 'What does the line talk about?', again: 'visit', nodes: { start: n([
      ['pip.end=1 !lost.pip', 'Pip! All day only Pip. "Did you see the hat?" I saw the hat. It is a good hat.'], ['edda.end=1', 'The tree has a flower. One. I went to see it with my apron on. I am not made of stone.'], ['rui.end', 'Rui\'s song. People hum it when they pay. It is hard to count money when somebody hums.'], ['did.dropped^1', 'You gave a contract back, they say. I say: eat first, sign after. Nobody listens to me.'],
      ['now.visit>=6', 'You. They say you are lucky, or careful. I said: hungry. They wrote it down.'], ['now.visit>=4', 'The council wants to talk about space again. Not that one out there. The one in here. We have too many people and too few rooms.'], 'That Viktor looks pale. That Lena sleeps with her eyes open. That Hal polishes the apples with his sleeve. I say nothing.']) } },
    { id: 'bea', ask: 'Did you always cook?', nodes: { start: n('I was a chemist. Eleven years. Then the laboratory closed, and I had a big pot. It is the same work. But people smile at the end.', r('Do you miss it?', 'miss')), miss: n('I still write everything down. Broth number 4,112 was the best one. I will not tell you what was in it. There was a small accident.') } },
  ],
  bye: ['Eat something!', 'Go, go. The soup does not wait, and I don\'t either.', 'Come back empty!'],
};

/** Hal sells fruit as if each piece were a jewel. */
export const hal: PersonTalk = {
  scenes: [
    { id: 'first', nodes: {
      start: n('My friend! Stop there. Don\'t move. The light falls on you just like it falls on this pear. Tell me, do you know what a pear is?',
        r('A fruit.', 'fruit'), r('Eleven credits, I suppose?', 'eleven'), r('Something you want to sell me.', 'sell')),
      fruit: n('"A fruit", they say! This is ninety days of light and patience. This pear knew nobody was sure if it would work. And look at it!', r('How much is it?', 'much')),
      eleven: n('Eleven! For this? ... Four. But I was hurt for a moment.', r('Where does it grow?', 'grow')),
      sell: n('And you want to buy it! See how well we understand each other. I am Hal.', r('Where does it grow?', 'grow')),
      much: n('For you, four credits. For everybody else, also four, but I say it with less love.', r('Where does it grow?', 'grow')),
      grow: n('A hundred metres from here, behind that glass. Edda grows them, I sell them. She thinks they should be looked at. I think they should be eaten. That is our whole friendship.'),
    } },
    { id: 'wreck', on: 'did.wreck', nodes: { start: n('My friend, I saw them carry your helmet in! Take this plum. No money. One doesn\'t sell to a person who fell out of the sky.', r('What about people who fall twice?', 'twice'), r('You are a good man, Hal.', 'good')), twice: n('For two falls, two plums. For three, I start to charge. I have to live too.'), good: n('Say it louder. Edda is just over there.') } },
  ],
  hellos: [
    ['edda.hal=2', 'My friend! With the potash, look at them! Look at the size! I have to sell the strawberries one by one now.'], ['edda.hal=1', 'My friend. Small ones today. The big tree has eaten well, I hear. I am not bitter. The plums are. A little.'], ['edda.end=1', 'Have you seen the tree? One apple. I am not allowed to sell it. I am not even allowed to look hungry at it.'],
    'My friend! Just in time. This melon was about to give up hope.', 'A cherry for your thoughts? No? Two cherries. It is my last offer.', 'I told a child that bananas grow on ships. It was a mistake. There is a letter from the school.', 'Smell this. No, close your eyes first. There. You were in a garden for one second. That is what I really sell.',
  ],
  again: ['My friend, you came back for the melon!', 'The pear asked about you.', 'I knew it. Nobody walks past twice by accident.'],
  topics: [
    { id: 'fruit', ask: 'I will take one. (4 cr)', again: 'visit', nodes: { start: n('Which one speaks to you?', r('The pear.', 'pear', { do: 'pay:4', set: 'hal.fruit+1' }), r('The ugly one at the back.', 'ugly', { do: 'pay:4', set: 'hal.fruit+1 hal.ugly' }), r('None of them speaks.', 'none')),
      pear: n('A classic. Eat it over the sink. If you have no sink, eat it over somebody you don\'t like.'), ugly: n('You see? That is the one I would take home. The ugly ones had to fight. They taste of it.'), none: n('They are shy. Come tomorrow.') } },
    { id: 'pot', ask: 'What do your plants need most?', nodes: { start: n('Light we have. Water we get from the ice moon. But potash, my friend! That comes from the storm world, and it comes with a storm on top. So it costs what it costs.', r('Is there never enough?', 'enough')), enough: n('Enough for the fruit, or enough for Edda\'s flowers. Ask us both. You will get two very different answers and one plum.') } },
    { id: 'life', ask: 'Have you always sold fruit?', nodes: { start: n('Watches. Then maps. Then a kind of medicine, which I prefer not to discuss. Then I ate a tomato from this garden, and I was finished. I am an honest man since a tomato.', r('What was in the medicine?', 'med')), med: n('Mostly hope. A little sugar.') } },
  ],
  news: { ask: 'What is new, Hal?', none: 'New? The melon is new. Everything else is old and has been washed.', says: { bill: 'They are cooking something at the council! {law}! {when} they vote. And nobody has asked the melons.', law: 'Have you heard? {law}. It is the law now. I was honest before, so for me nothing changes. Mostly.', high: 'Have you heard? {ore}! {price} for a tonne! {pct} per cent over the usual! If only it grew on trees, my friend. I have trees.', low: 'Poor {ore}. {pct} per cent under the usual. Nobody wants it. I know that feeling, from Tuesdays.', fair: 'Blue skies on {world}, they tell me. Well. Whatever colour they have there. No storm in sight.' } },
  bye: ['Go in sweetness, my friend!', 'Tell them where you got it!', 'Until tomorrow. The plums will wait. Not long, but they will.'],
};

/** Rui turns everything into a joke or a tune. */
export const rui: PersonTalk = {
  scenes: [
    { id: 'first', nodes: {
      start: n('A new face. Quick, before you say your name: give me a word, and I will make a song of it. The hat is there. The hat does not care how good the song is.',
        r('"Dust."', 'dust', { set: 'rui.word=1' }), r('"Home."', 'home', { set: 'rui.word=2' }), r('"Invoice."', 'invoice', { set: 'rui.word=3' })),
      dust: n('"Dust in my coffee, dust in my bed, dust on the moon and it\'s dust in my head..." You see? It writes itself. Nobody should have to pay for it. But they may.', r('Where is your guitar?', 'guitar')),
      home: n('"Home is a window that\'s two metres wide..." No. Not that one. Pick another word. Everybody picks that one, and I never finish it.', r('Where is your guitar?', 'guitar')),
      invoice: n('Finally! "Thirty days, thirty nights, still you don\'t pay..." It is a love song. All my songs about money are love songs.', r('Where is your guitar?', 'guitar')),
      guitar: n('Ah. We are not together at the moment. So I play the bench. The bench is a good listener, but it only knows two notes. I am Rui.'),
    } },
    { id: 'death', on: 'did.death', nodes: { start: n('I don\'t have a joke today. I heard about {lost}. If you like, I will play something. If not, I will just sit here, and we will both be quiet at the same speed.', r('Play something.', 'play'), r('Quiet is good.', 'quiet')), play: n('... It is slow. It has no words. If you find some, keep them for yourself. They are yours.'), quiet: n('...'), } },
  ],
  hellos: [
    ['rui.end=1', 'Mara counted my wrong notes last night. Four. She said it with a smile. I have written a song called "Four".'], ['rui.end=2', 'I have six strings and a full hat. And an empty chair in the first row. Two out of three. It is a good song, that.'],
    ['rui.end=3', 'Somebody asked for the quiet song again. I said: once a week. More than that, and it becomes furniture.'], ['rui.word=1', 'My dust song! People asked for it twice. One of them was sweeping.'], ['rui.word=2', 'I tried again with your word. "Home." I have the first line and the last line. The middle is hard. It always is.'], ['rui.word=3', 'The invoice song made a man cry. He works for the tax office.'],
    'Shh. I am listening to the air pump. It is in three-four time. The whole station is dancing, and nobody knows.', 'You are walking in A minor. Is everything all right?', 'Two credits so far, and a button. It is a nice button.',
  ],
  again: ['Second verse!', 'And again from the top.', 'I would say welcome back, but I have already used it in a song.'],
  topics: [
    { id: 'coin', ask: 'Here is something for the hat. (3 cr)', again: 'visit', nodes: { start: n('Listen to that sound. It is the only applause I can eat. What do you want for it?', r('A happy one.', 'happy', { do: 'pay:3', set: 'rui.coins+1' }), r('A sad one.', 'sad', { do: 'pay:3', set: 'rui.coins+1' }), r('Wait, I need it myself.', 'keep')), happy: n([['did.death^1', '"The sun came up on nobody, and still it came up well..." That is as happy as I can do today. I think you understand.'], '"Bea put her foot in the noodle soup, and the noodles put on her shoe..." It has nine verses. You are lucky. I only remember one.']), sad: n('"I had a ship, I had a crew, I had a map that wasn\'t true..." Sorry. It is not about you. They are never about anybody. That is what we say.'), keep: n('The hat understands. The hat has been there.') } },
    { id: 'story', ask: 'How did you come here?', nodes: { start: n('I was in a band. We were on a tour of nine stations. This was number four. One of us stayed, so I stayed. The other two are probably very famous now, or very hungry.', r('Who else stayed?', 'who')), who: n('Somebody who can count. A band needs one who counts. ... You ask good questions. Go and ask them somewhere else.') } },
    { id: 'think', ask: 'Do people here like music?', nodes: { start: n('Oskar claps on the wrong beat. Nia taps one finger, and thinks I don\'t see it. Viktor wrote me a receipt for a coin. Yes. I think they like it.', r('And Mara?', 'mara')), mara: n('Mara closes her door when I play. She closes it slowly.') } },
  ],
  bye: ['Go. And walk in C major!', 'Thank you, you were a wonderful audience.', 'Mind the hat.'],
};
