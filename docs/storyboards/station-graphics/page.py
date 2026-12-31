# Writes ../station-graphics-mockup.html from the last storyboard's page. Run: python page.py
import json, re
s = open('../station-decor-mockup.html', encoding='utf8').read()
head, rest = s.split("<script>const BOARD=", 1)
tail = rest[rest.index('// Shared storyboard page code'):]
head = head.replace('Living walls for the station', 'Better rooms on the station').replace('station-decor/decor.js', 'station-graphics/proto.js')
head = re.sub(r'(<h1>.*?</h1><p>).*?(</p></header>)', r'\1Walk through three of the rooms as they could look, pick one for each question, then press Send my answers at the bottom.\2', head)
head = head.replace('</style>', '.lv{z-index:2}.busy{position:absolute;inset:0;display:grid;place-items:center;color:var(--dim);font-size:16px;background:#0b0f16}.lv i{font-style:normal;color:var(--dim);font-size:13px;margin-left:8px}</style>')
img = lambda n: f'<img alt="" src="station-graphics/{n}.jpg">'
svg = lambda street: '<svg viewBox="0 0 320 190">' + ''.join(f'<path d="M160 95 L{160+86*c:.1f} {95+86*k:.1f}" stroke="#c8a040" stroke-width="15" stroke-dasharray="0 {38 if i%2 else 62} 24 200"/>' for i,(c,k) in enumerate([(__import__("math").cos(a*.3927+.2),__import__("math").sin(a*.3927+.2)) for a in range(16)])) + f'<circle cx="160" cy="95" r="56" fill="none" stroke="{"#c8a040" if street else "#3a4452"}" stroke-width="10"/><rect x="139" y="{"6"}" width="42" height="22" rx="3" fill="{"#c8a040" if street else "#3a4452"}"/><g fill="#e6edf3" font-family="system-ui" font-size="11" text-anchor="middle"><text x="160" y="21">Bay</text><text x="160" y="92">Street</text><text x="160" y="106" fill="#8b97a6">gold: made new</text></g></svg>'
STEPS = [
 {'t': 'Three rooms, live', 'p': 'It looks round by itself. Click in it to take over: W A S D to walk, drag to look. Switch the room, the look and the furniture with the buttons.', 'live': 'rooms', 'wide': 1, 'html': '<div class="busy">Getting the rooms ready, about 15 seconds…</div><div class="lv"></div>'},
 {'t': 'The bar now', 'p': 'Flat colours, boxes, no real shadows, and the same ceiling lamps as every other room.', 'html': img('now-bar')},
 {'t': 'The library now', 'p': 'The same boxes in other colours.', 'html': img('now-library')},
 {'t': 'The machine deck now', 'p': 'The reactor is a plain blue drum.', 'html': img('now-machine')}]
QUESTIONS = [
 {'q': 'Which look should the rooms have?', 'opts': [
  {'t': 'A: Real', 'd': 'Wood grain, brass, leather and glass. Lamps throw real shadows and the floor mirrors the room.', 'html': img('bar-real') + img('lib-real')},
  {'t': 'B: Clean and soft', 'd': 'Smooth, bright colours without patterns, like good toys, closest to how the people are drawn. Same shadows.', 'html': img('bar-clay') + img('lib-clay')},
  {'t': 'C: Neon', 'd': 'Dark rooms, glowing lines in pink and blue, shining floors, at every hour.', 'html': img('bar-neon') + img('mach-neon')},
  {'t': 'D: Real by day, neon by night (my pick)', 'd': 'Look A in the day. When the station gets dark the lamps go down and the neon comes on.', 'html': img('bar-real') + img('bar-neon')}]},
 {'q': 'Does each room get a style of its own?', 'opts': [
  {'t': 'A: Yes, each its own (my pick)', 'd': 'The bar dark and cosy, the library old wood and stars, the machine deck steel and light. All 16 rooms feel like other places.', 'html': img('bar-real') + img('lib-real') + img('mach-real')},
  {'t': 'B: One style for the whole station', 'd': 'White panels, stone floors and blue seats everywhere. It feels like one ship.', 'html': img('bar-one') + img('lib-one') + img('mach-one')}]},
 {'q': 'How much of what stands in the rooms is made new?', 'opts': [
  {'t': 'A: Only light and materials', 'd': 'The same boxes as now, in the new light.', 'html': img('bar-1')},
  {'t': 'B: New furniture too', 'd': 'Every chair, lamp, counter and shelf drawn anew, at the same places.', 'html': img('bar-2')},
  {'t': 'C: And one great thing in every room (my pick)', 'd': 'Something that moves and that you remember: the turning planet in the bar, the planets over the library, the living reactor.', 'html': img('bar-real')}]},
 {'q': 'Where?', 'opts': [
  {'t': 'A: All 16 rooms', 'd': 'The street and the bay stay as they are for now.', 'html': svg(False)},
  {'t': 'B: The rooms, the street and the bay (my pick)', 'd': 'Everything on the station gets the new light and materials, so no door leads from the new into the old. It takes longer to build.', 'html': svg(True)}]}]
live = """const LIVE={rooms(st){st.closest('.step').classList.add('wide');const bar=st.querySelector('.lv');setTimeout(()=>{const L=window.live=new Rooms3D(st);st.querySelector('.busy').remove();
 const row=(name,key,list)=>{const i=document.createElement('i');i.textContent=name;bar.append(i);for(const [v,n] of list){const b=document.createElement('button');b.textContent=n;b.className=L.what[key]===v?'on':'';b.dataset.k=key;b.onclick=()=>{L.show({[key]:v});bar.querySelectorAll('[data-k='+key+']').forEach(x=>x.classList.toggle('on',x===b));};bar.append(b);}};
 row('Room','room',[['bar','Bar'],['library','Library'],['machine','Machine deck']]);row('Look','look',[['real','Real'],['clay','Clean and soft'],['neon','Neon']]);row('Style','one',[[false,'Its own'],[true,'One for all']]);row('The bar\\'s furniture','level',[[1,'As now'],[2,'New'],[3,'New and a great thing']]);
 const w=document.createElement('button');w.textContent='Look round by itself';w.onclick=()=>{L.tour=true;};bar.append(w);
 new IntersectionObserver(e=>{L.hold=!e[0].isIntersecting;}).observe(st);},400);}};
"""
open('../station-graphics-mockup.html', 'w', encoding='utf8', newline='\n').write(head + "<script>const BOARD='station-graphics';\nconst STEPS=" + json.dumps(STEPS, ensure_ascii=False) + ';\nconst QUESTIONS=' + json.dumps(QUESTIONS, ensure_ascii=False) + ';\n' + live + tail)
