// The small drawing of the eleven exams: shuttles from the side, motherships from above. Logic first, so it runs in node too.
const W = 1280, H = 520, K = 8;
const JOBS = [
  { id: 'basic', ship: 'Pioneer', name: 'First delivery', habit: 'Does what you ask', world: 'Calm moon', col: '#c8a040', g: 1.6, p: 4.6, up: .15, down: .15, turn: 1.1, start: [22, 0], stages: [{ land: 112, w: 8 }, { climb: 1 }],
    does: ['Take off', 'Land in the circle', 'Climb home'], drills: ['Hold a height', 'Fly to a light and stop', 'Land softly'] },
  { id: 'scout', ship: 'Scout', name: 'Three gates', habit: 'Leans on after you let go', world: 'Ice moon', col: '#7ff3ff', g: 1.2, p: 5.4, up: .1, down: .1, turn: 1.3, coast: .3, start: [14, 30], time: 65, stages: [{ gate: 46, y: 42, r: 6 }, { gate: 84, y: 22, r: 6 }, { gate: 118, y: 44, r: 6 }, { land: 142, w: 7 }],
    does: ['Fly through three gates', 'Land before the time is up'], drills: ['Let go early', 'Stop from full speed', 'Through one gate, then two'] },
  { id: 'needle', ship: 'Needle', name: 'Down the canyon', habit: 'Engine wakes late and burns on', world: 'Storm world', col: '#c79aff', g: 3.0, p: 8.4, up: .7, down: 1.1, turn: 1.1, start: [70, 52], canyon: 1, stages: [{ land: 84, w: 7 }, { climb: 1 }],
    does: ['Go down between the walls', 'Land', 'Climb out again'], drills: ['Press before you need it', 'Let go before it is enough', 'Hover between two walls'] },
  { id: 'crew', ship: 'Crew ship', name: 'Four passengers', habit: 'Never leans far, needs long to stop', world: 'Storm world, wind', col: '#4f9dff', g: 1.8, p: 4.8, up: .25, down: .25, turn: 1, most: .3, wind: .35, soft: 2, start: [20, 44], stages: [{ land: 116, w: 8 }],
    does: ['Cross in the wind', 'Stop early', 'Touch down so softly that nobody falls'], drills: ['Hold the key, let go, watch', 'Begin to stop early', 'Lean into the wind'] },
  { id: 'bulldog', ship: 'Bulldog', name: 'The rough slope', habit: 'All push or none, slow to lean', world: 'Giant', col: '#4fd27a', g: 5, p: 12, up: .01, down: .01, turn: .7, slope: 1, legs: 1.6, start: [34, 50], stages: [{ land: 108, w: 6 }],
    does: ['Come down on short taps', 'Land on a small ledge on a slope'], drills: ['Fall slowly with taps', 'Lean early, level early', 'Pick a place on a slope'] },
  { id: 'hauler', ship: 'Hauler', name: 'Pick up and deliver', habit: 'A full load swings', world: 'Calm moon', col: '#e5705a', g: 1.6, p: 4.4, up: .3, down: .25, turn: .7, sway: 1, start: [24, 36], stages: [{ land: 52, w: 9, load: 1 }, { land: 124, w: 9 }],
    does: ['Land empty and load 120 t', 'Fly on with a load that swings', 'Land when it hangs still'], drills: ['Fly the ship empty', 'The same way, full', 'Stop a swinging load'] },
  { id: 'standard', ship: 'Mothership', name: 'First round trip', habit: 'Slow to turn, slow to stop', her: 1, col: '#dfe5ec', a: 14, w: .8, start: [150, 300, 0], bodies: [['Station', 150, 380, 0], ['Calm moon', 720, 150, 44], ['Ice moon', 1120, 390, 34]], stages: [{ to: 1, cap: 45 }, { to: 2, cap: 45 }],
    does: ['Leave the station', 'Orbit the moon', 'Go on to the ice moon'], drills: ['Turn, push, let go', 'Turn round and brake in time', 'Choose the next target'] },
  { id: 'ox', ship: 'Ox', name: 'Too fast with a full hold', habit: 'Brakes without turning round', her: 1, col: '#ff9a3c', a: 8, w: .55, back: 1, start: [90, 130, .1], v: [92, 9], bodies: [['Station', 1130, 380, 0], ['Calm moon', 760, 200, 44]], stages: [{ to: 1, cap: 45 }, { to: 0, cap: 28 }],
    does: ['You come in too fast', 'Brake with your nose to the moon', 'Then dock at the station'], drills: ['Brake with S', 'Judge how long it takes', 'Dock without a tug'] },
  { id: 'clipper', ship: 'Clipper', name: 'The urgent call', habit: 'The engine overheats', her: 1, col: '#ffb060', a: 34, w: 1.1, heat: 1, time: 26, start: [110, 400, 0], bodies: [['Station', 110, 460, 0], ['Asteroid', 1130, 120, 26]], stages: [{ to: 1, cap: 45 }],
    does: ['Reach the asteroid in time', 'Never let the engine shut off', 'Keep it cool for the braking'], drills: ['Push in short bursts', 'Cool down while you turn', 'Brake with a cool engine'] },
  { id: 'freighter', ship: 'Freighter', name: '800 t to the station', habit: 'The tail swings and pulls the nose', her: 1, col: '#4fd27a', a: 11, w: .7, tail: 1, start: [130, 130, 1.2], bodies: [['Calm moon', 130, 60, 40], ['Station', 1060, 370, 0]], stages: [{ to: 1, cap: 28 }],
    does: ['Turn, and wait for the tail', 'Push only when it is still', 'Dock slowly with a full hold'], drills: ['Turn a little, wait', 'Push with a still tail', 'Dock with a full hold'] },
  { id: 'carrier', ship: 'Carrier', name: 'The shuttle round', habit: 'Slides sideways as it turns', her: 1, col: '#ff6aa8', a: 13, w: .65, slide: 1, start: [120, 420, -.3], bodies: [['Station', 120, 480, 0], ['Ice moon', 600, 170, 36], ['Calm moon', 1120, 330, 44]], stages: [{ to: 1, cap: 45 }, { to: 2, cap: 45 }],
    does: ['Bring a shuttle to the ice moon', 'Bring one to the calm moon', 'Arrive without a slide'], drills: ['Turn, then stop the slide', 'Push with no slide left', 'Two stops in one trip'] },
];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** A try at a job. `shift`: where its targets lie this time, m or px. */
function newRun(j, shift = []) {
  const st = j.stages.map((s, i) => ({ ...s, ...(s.land ? { land: s.land + (shift[i] ?? 0) } : {}), ...(s.gate ? { y: s.y + (shift[i] ?? 0) * .5 } : {}) }));
  const bodies = (j.bodies ?? []).map((b, i) => (i && !j.stages.every((s) => s.to !== i) ? [b[0], b[1], b[2] + (shift[i] ?? 0) * 5, b[3]] : b));
  const s = { j, st, bodies, x: j.start[0], y: j.start[1], a: j.her ? j.start[2] : 0, vx: j.v?.[0] ?? 0, vy: j.v?.[1] ?? 0, w: 0, thr: 0, L: 0, Lv: 0, heat: 0, hot: false, tail: 0, tv: 0, n: 0, t: 0, over: '', faults: [], told: {}, path: [], snaps: [], down: false, full: false, flip: null, wind: 0 };
  if (!j.her && !j.start[1]) { s.y = ground(s, s.x); s.down = true; }
  return s;
}
function ground(s, x) {
  const j = s.j; let y = 3 + .7 * Math.sin(x * .21) + .5 * Math.sin(x * .47);
  if (j.slope) y = 3 + Math.max(0, x - 40) * .2 + 1.2 * Math.sin(x * .8) + .8 * Math.sin(x * .37);
  if (j.canyon) { const c = s.st[0].land, d = Math.abs(x - c); if (d > 10) y += Math.min(27, (d - 10) * 6); }
  if (!j.start[1]) { const d = Math.abs(x - j.start[0]); y = 3 + (y - 3) * clamp((d - 6) / 4, 0, 1); }
  for (const p of s.st) if (p.land) { const d = Math.abs(x - p.land), f = clamp((d - p.w) / 3, 0, 1), base = j.slope ? 3 + (p.land - 40) * .2 : 3; y = base + (y - base) * f; }
  return y;
}
function fault(s, text, drill) {
  if (s.t - (s.told[text] ?? -9) < 6) return;
  s.told[text] = s.t; s.faults.push({ text, drill, x: s.x, y: s.y, t: s.t });
}
const next = (s) => { s.n++; if (s.n >= s.st.length) s.over = s.faults.length > 3 ? 'Too many mistakes' : 'Passed'; };
function step(s, k, dt) {
  if (s.over) return;
  s.t += dt;
  if (Math.floor(s.t * 4) > s.path.length - 1) s.path.push([s.x, s.y]);
  if (Math.floor(s.t) > s.snaps.length - 1) s.snaps.push(JSON.stringify({ ...s, j: 0, snaps: 0, path: 0, faults: 0, st: 0, bodies: 0 }));
  if (s.j.time && s.t > s.j.time && !s.late) { s.late = true; fault(s, 'Out of time', 1); }
  (s.j.her ? stepHer : stepLander)(s, k, dt);
}
function stepLander(s, k, dt) {
  const j = s.j, on = k.e ? 1 : 0, dir = (k.r ? 1 : 0) - (k.l ? 1 : 0);
  s.thr = on > s.thr ? Math.min(1, s.thr + dt / j.up) : Math.max(on, s.thr - dt / j.down); s.on = s.thr > .05;
  if (dir) s.w = dir * j.turn; else if (j.coast) s.w -= s.w * Math.min(1, dt / j.coast); else s.w = 0;
  s.a += s.w * dt; if (!dir) s.a -= s.a * Math.min(1, (j.most ? 1.8 : .9) * dt * (j.coast && Math.abs(s.w) > .2 ? 0 : 1));
  s.a = clamp(s.a, -(j.most ?? .9), j.most ?? .9);
  s.wind = j.wind ? j.wind * (.7 + .3 * Math.sin(s.t * .8)) : 0;
  const p = j.p * s.thr * (s.full ? .8 : 1), st = s.st[s.n];
  if (s.down) { s.a = 0; s.vx = s.vy = 0; if (p <= j.g * 1.02) return; s.down = false; s.y += .05; }
  let ax = p * Math.sin(s.a) - s.wind;
  if (j.sway && s.full) { s.Lv += (-1.9 * s.L - .28 * s.Lv - ax * .9) * dt; s.L += s.Lv * dt; ax += s.L * .7; }
  s.vx += ax * dt; s.vy += (p * Math.cos(s.a) - j.g) * dt; s.x += s.vx * dt; if (s.x < 2 || s.x > 158) { s.x = clamp(s.x, 2, 158); s.vx = 0; } s.y += s.vy * dt;
  if (st.climb && s.y > 60) return next(s);
  if (s.y > 62) { s.y = 62; s.vy = Math.min(0, s.vy); }
  if (st.gate && Math.hypot(s.x - st.gate, s.y - st.y) < st.r) { next(s); return; }
  if (st.gate && s.x > st.gate + st.r + 2) { fault(s, 'Missed a gate', 2); next(s); return; }
  const h = ground(s, s.x), up = s.y - h, legs = j.legs ?? 1;
  if (up < 30 && s.vy < -3 && s.vy * s.vy > 2 * (j.p - j.g) * .95 * up + 6) fault(s, 'Braked too late', 0);
  if (Math.abs(s.a) > .75) fault(s, 'Leaned too far', 0);
  if (up < 5 && up > .5 && s.vy < 0 && Math.abs(s.vx) > 3) fault(s, 'Still drifting near the ground', 1);
  if (j.sway && s.full && Math.abs(s.L) > 1.7) fault(s, 'The load swings too much', 2);
  if (up > 0) return;
  const d = -s.vy, v = Math.abs(s.vx), a = Math.abs(s.a) * 57.3; s.y = h;
  if (d > 6.5 * legs || v > 4.5 * legs || a > 25) { s.over = d > 6.5 * legs ? 'Crash: too fast down' : v > 4.5 * legs ? 'Crash: moving sideways' : 'Crash: not level'; s.faults.push({ text: s.over.slice(7).replace(/^./, (c) => c.toUpperCase()), drill: v > 4.5 ? 1 : 0, x: s.x, y: s.y, t: s.t }); return; }
  if (d > (j.soft ?? 3.5 * legs)) fault(s, j.soft ? 'Too hard for the passengers' : 'A leg is bent', 2);
  s.down = true; s.vx = s.vy = s.a = s.w = s.L = s.Lv = 0;
  if (st.land && Math.abs(s.x - st.land) <= st.w) { if (st.load) s.full = true; next(s); } else if (st.land && s.t > 3) fault(s, 'Outside the circle', 1);
}
function stepHer(s, k, dt) {
  const j = s.j, b = s.bodies[s.st[s.n].to]; let dir = (k.r ? 1 : 0) - (k.l ? 1 : 0);
  if (k.f && !s.flip) s.flip = { to: Math.atan2(-s.vy, -s.vx) }; if (dir) s.flip = null;
  if (s.flip) { const off = wrap(s.flip.to - s.a); if (Math.abs(off) < .03 && Math.abs(s.w) < .1) s.flip = null; else dir = clamp(off * 2.2 - s.w * 1.2, -1, 1); }
  const w0 = s.w; s.w += (dir * j.w - s.w) * Math.min(1, dt * 3);
  if (j.tail) { s.tv += (-3.2 * s.tail - 1.1 * s.tv - (s.w - w0) / dt * .9) * dt; s.tail += s.tv * dt; }
  s.a = wrap(s.a + (s.w + (j.tail ? s.tail * .55 : 0)) * dt);
  const c = Math.cos(s.a), n = Math.sin(s.a); let p = k.e && !s.hot ? j.a : k.b ? -(j.back ? j.a : 2.5) : 0;
  if (j.heat) { s.heat = clamp(s.heat + (p > 0 ? .22 : -.2) * dt, 0, 1); if (s.heat >= 1) { s.hot = true; fault(s, 'The engine got too hot', 0); } if (s.heat < .5) s.hot = false; }
  if (j.tail && k.e && Math.abs(s.tail) > .2) fault(s, 'Pushed while the tail was swinging', 1);
  if (j.back && Math.abs(wrap(Math.atan2(b[2] - s.y, b[1] - s.x) - s.a)) > 1.7 && Math.hypot(b[1] - s.x, b[2] - s.y) > 120 && s.n === 0) fault(s, 'Turned round: this ship need not', 0);
  s.on = p > 0; s.rev = p < 0; s.vx += c * p * dt; s.vy += n * p * dt;
  if (j.slide) { s.vx += n * s.w * 9 * dt; s.vy -= c * s.w * 9 * dt; }
  // The small side jets.
  const sd = (k.sr ? 1 : 0) - (k.sl ? 1 : 0); s.vx += -n * sd * 5 * dt; s.vy += c * sd * 5 * dt;
  s.x += s.vx * dt; s.y += s.vy * dt;
  const dx = b[1] - s.x, dy = b[2] - s.y, far = Math.hypot(dx, dy), sp = Math.hypot(s.vx, s.vy), cap = s.st[s.n].cap, r = Math.max(b[3], 14) + 30;
  if (far < r) {
    if (sp <= cap) { if (j.slide && Math.abs(s.vx * dy - s.vy * dx) / far > 16) fault(s, 'Arrived sliding sideways', 1); s.vx = s.vy = s.w = 0; s.flip = null; return next(s); }
    fault(s, 'Too fast to stop there', 1);
    if (b[3] && far < b[3] + 8) { s.over = 'Crash: into the ' + b[0].toLowerCase(); return; }
  }
  if (s.x < -60 || s.x > W + 60 || s.y < -60 || s.y > H + 60) { s.over = 'Lost in space'; s.faults.push({ text: 'Flew past, and away', drill: 1, x: clamp(s.x, 20, W - 20), y: clamp(s.y, 20, H - 20), t: s.t }); }
}
/** Back to a few seconds before a moment. */
function rewind(s, t) {
  const i = clamp(Math.floor(t) - 5, 0, s.snaps.length - 1), q = JSON.parse(s.snaps[i]);
  return { ...q, j: s.j, st: s.st, bodies: s.bodies, snaps: s.snaps.slice(0, i), path: s.path.slice(0, Math.floor(q.t * 4)), faults: s.faults.filter((f) => f.t < q.t), told: {}, over: '', flip: null };
}

// ---------- the picture ----------
function tag(g, x, y, n, done, now) { g.fillStyle = done ? '#1f7a4a' : now ? '#7ff3ff' : '#2b3a52'; g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill(); g.fillStyle = now && !done ? '#0d1117' : '#fff'; g.font = '800 17px system-ui'; g.textAlign = 'center'; g.fillText(done ? '✓' : n, x, y + 6); g.textAlign = 'left'; }
function paint(g, s, small) {
  g.clearRect(0, 0, W, H); (s.j.her ? paintHer : paintLander)(g, s, small);
  if (s.path.length > 1 && (s.over || small)) {
    g.strokeStyle = '#7ff3ffaa'; g.lineWidth = 3; g.setLineDash([8, 6]); g.beginPath(); for (const [x, y] of s.path) g.lineTo(s.j.her ? x : x * K, s.j.her ? y : H - y * K); g.stroke(); g.setLineDash([]);
    if (s.over) s.faults.forEach((f, i) => { const x = s.j.her ? f.x : f.x * K, y = clamp(s.j.her ? f.y : H - f.y * K, 24, H - 24); g.fillStyle = '#ff5a4f'; g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '800 17px system-ui'; g.textAlign = 'center'; g.fillText(i + 1, x, y + 6); g.textAlign = 'left'; });
  }
}
function starsBack(g) { g.fillStyle = '#fff9'; for (let i = 0; i < 90; i++) g.fillRect((i * 397) % W, (i * 211) % H, 2, 2); }
function paintLander(g, s, small) {
  const j = s.j, sky = { 'Calm moon': '#04060b', 'Ice moon': '#071120', Giant: '#2a1a12' }[j.world] ?? '#4a3a46', soil = { 'Calm moon': '#77736a', 'Ice moon': '#a9bccb', Giant: '#8a4a22' }[j.world] ?? '#8a6a50';
  g.fillStyle = sky; g.fillRect(0, 0, W, H); if (!j.world.startsWith('Storm')) starsBack(g);
  if (j.wind) { g.strokeStyle = '#fff5'; g.lineWidth = 2; for (let i = 0; i < 16; i++) { const x = W - ((i * 173 + s.t * 90) % (W + 100)), y = (i * 67) % (H - 100) + 20; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 46, y); g.stroke(); } }
  g.fillStyle = soil; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= 160; x += .5) g.lineTo(x * K, H - ground(s, x) * K); g.lineTo(W, H); g.fill();
  s.st.forEach((p, i) => {
    const now = i === s.n, done = i < s.n;
    if (p.land) { const y = H - ground(s, p.land) * K; g.fillStyle = done ? '#2f6f4a' : now ? '#4fd27a' : '#4fd27a88'; g.fillRect((p.land - p.w) * K, y - 3, p.w * 2 * K, 7); tag(g, p.land * K, y + (y > H - 40 ? 14 : 24), i + 1, done, now); if (p.load && !s.full) { g.fillStyle = '#c8a040'; for (let q = 0; q < 3; q++) g.fillRect((p.land + p.w + 1) * K + q * 17, y - 16, 14, 14); } }
    if (p.gate) { g.strokeStyle = done ? '#1f7a4a' : now ? '#7ff3ff' : '#7ff3ff77'; g.lineWidth = 6; g.beginPath(); g.ellipse(p.gate * K, H - p.y * K, 14, p.r * K, 0, 0, 7); g.stroke(); tag(g, p.gate * K, H - (p.y + p.r) * K - 20, i + 1, done, now); }
    if (p.climb) { const x = (small ? s.st[0].land : s.st[0].land) * K; g.strokeStyle = now ? '#7ff3ff' : '#7ff3ff66'; g.lineWidth = 4; g.setLineDash([12, 8]); g.beginPath(); g.moveTo(0, 42); g.lineTo(W, 42); g.stroke(); g.setLineDash([]); tag(g, x + 60, 22, i + 1, done, now); g.fillStyle = '#fff'; g.font = '600 16px system-ui'; g.fillText('Home', x + 82, 28); }
  });
  g.save(); g.translate(s.x * K, H - s.y * K); g.rotate(s.a); const z = small ? 1.7 : j.id === 'hauler' ? 1.35 : j.id === 'scout' || j.id === 'needle' ? .9 : 1.1; g.scale(z, z);
  if (s.on && !s.over) { g.fillStyle = '#ffb54a'; g.beginPath(); g.moveTo(-6, -8); g.lineTo(6, -8); g.lineTo(0, -4 + s.thr * (14 + Math.random() * 12)); g.fill(); }
  if (j.sway && s.full) { g.save(); g.translate(0, -14); g.rotate(clamp(-s.L * .35, -1, 1)); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 22); g.stroke(); g.fillStyle = '#c8a040'; g.fillRect(-7, 20, 14, 10); g.restore(); }
  g.strokeStyle = '#b8c0ca'; g.lineWidth = 3; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(q * 10, -14); g.lineTo(q * 18, -1); g.stroke(); }
  g.fillStyle = '#dfe5ec'; g.beginPath(); if (j.id === 'needle') { g.moveTo(-13, -20); g.lineTo(0, -52); g.lineTo(13, -20); } else if (j.id === 'crew') g.ellipse(0, -26, 17, 15, 0, 0, 7); else { g.moveTo(-15, -22); g.lineTo(-9, -38); g.lineTo(9, -38); g.lineTo(15, -22); } g.fill();
  g.fillStyle = j.col; g.fillRect(-15, -22, 30, 12); if (j.id === 'crew') { g.fillStyle = '#0d1117'; for (let q = 0; q < 4; q++) g.fillRect(-12 + q * 6.5, -31, 4, 5); } if (j.id === 'scout') { g.fillStyle = j.col; g.fillRect(-22, -30, 5, 18); g.fillRect(17, -30, 5, 18); } g.restore();
}
function paintHer(g, s, small) {
  g.fillStyle = '#05070d'; g.fillRect(0, 0, W, H); starsBack(g);
  s.bodies.forEach(([name, x, y, r], i) => {
    if (r) { const q = g.createRadialGradient(x - r * .4, y - r * .4, r * .1, x, y, r), c = { 'Ice moon': ['#e2f3ff', '#4f7f9f'], Asteroid: ['#b09070', '#4a3626'] }[name] ?? ['#c9c3b4', '#5a564c']; q.addColorStop(0, c[0]); q.addColorStop(1, c[1]); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    else { g.strokeStyle = '#dfe5ec'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 18, 0, 7); g.moveTo(x - 18, y); g.lineTo(x + 18, y); g.moveTo(x, y - 18); g.lineTo(x, y + 18); g.stroke(); }
    const n = s.st.findIndex((p) => p.to === i), R = Math.max(r, 14) + 30; g.fillStyle = '#cfd8e3'; g.font = `600 ${small ? 28 : 16}px system-ui`; g.textAlign = 'center'; g.fillText(name, x, clamp(y + R + (small ? 26 : 18), 0, H - 6)); g.textAlign = 'left';
    if (n >= 0) { g.strokeStyle = n < s.n ? '#1f7a4a' : n === s.n ? '#4fd27a' : '#4fd27a66'; g.lineWidth = 3; g.setLineDash([9, 7]); g.beginPath(); g.arc(x, y, R, 0, 7); g.stroke(); g.setLineDash([]); tag(g, x + R * .75, y - R * .75, n + 1, n < s.n, n === s.n); }
  });
  if (!small && !s.over) { const b = s.bodies[s.st[s.n].to], far = Math.hypot(b[1] - s.x, b[2] - s.y), sp = Math.hypot(s.vx, s.vy); if (sp > 3) { g.strokeStyle = '#4fd27a99'; g.lineWidth = 2; g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x + s.vx * 4, s.y + s.vy * 4); g.stroke();
    const br = (sp * sp - s.st[s.n].cap ** 2) / (2 * s.j.a); if (br > 0 && br + sp * (s.j.back ? .3 : 3) > far - Math.max(b[3], 14) - 30) { g.fillStyle = '#ffb060'; g.font = '800 26px system-ui'; g.textAlign = 'center'; g.fillText('BRAKE', s.x, s.y - 42); g.textAlign = 'left'; } } }
  g.save(); g.translate(s.x, s.y); g.rotate(s.a); if (small) g.scale(2, 2); else g.scale(1.2, 1.2);
  if (s.on && !s.over) { g.fillStyle = '#ffb54a'; g.beginPath(); g.moveTo(-22, -5); g.lineTo(-22, 5); g.lineTo(-40 - Math.random() * 10, 0); g.fill(); } if (s.rev && !s.over) { g.fillStyle = '#ffb54a'; const l = s.j.back ? 18 : 7; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(14, q * 9 - 3); g.lineTo(14, q * 9 + 3); g.lineTo(14 + l, q * 9); g.fill(); } }
  g.save(); g.translate(-4, 0); g.rotate(clamp(s.tail * .8, -.6, .6)); g.fillStyle = '#8a929e'; g.fillRect(-20, -6, 18, 12); g.restore();
  g.fillStyle = '#dfe5ec'; g.beginPath(); g.moveTo(26, 0); g.lineTo(14, -6); g.lineTo(-12, -6); g.lineTo(-12, 6); g.lineTo(14, 6); g.fill(); g.fillStyle = s.hot ? '#ff5a4f' : s.j.col; g.fillRect(-10, -11, 17, 5); g.fillRect(-10, 6, 17, 5); g.restore();
}
