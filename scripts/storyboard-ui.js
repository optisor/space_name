// Shared storyboard page code, inlined into each docs/storyboards/*.html by its build script.
// Shared storyboard page: steps (with optional live screens), clickable questions, and a Send my answers bar.
// Needs: STEPS, QUESTIONS, BOARD (the name answers are saved under), and optionally LIVE { key(stage) }.
function buildBoard() {
  const main = document.querySelector('main');
  const draw = (el, fn, pad) => { const sc = new Scene(), ex = []; fn(sc, ex); sc.extras.push(...ex); requestAnimationFrame(() => drawScene(el, sc, pad)); };
  STEPS.forEach((s, i) => {
    const el = document.createElement('section'); el.className = 'step' + (s.live ? ' live' : '');
    el.innerHTML = `<h2><b>${i + 1}</b>${s.t}${s.live ? '<span class="try">try it</span>' : ''}</h2><p>${s.p}</p><div class="stage">${s.html ?? '<canvas></canvas>'}</div>`;
    main.appendChild(el);
    if (s.scene) draw(el.querySelector('canvas'), s.scene, { padTop: 50, padBottom: 30 });
    if (s.live && typeof LIVE !== 'undefined') LIVE[s.live](el.querySelector('.stage'));
  });
  const picks = {}, notes = {};
  QUESTIONS.forEach((q, qi) => {
    const el = document.createElement('section'); el.className = 'step wide q';
    el.innerHTML = `<h2><b>${qi + 1}</b>${q.q}</h2><p>Click the one you want. Add a note if you like.</p><div class="opts" style="grid-template-columns:repeat(${q.opts.length},1fr)">${q.opts.map((o) => `<div class="opt" tabindex="0"><h3>${o.t}</h3><div class="mini">${o.html ?? '<canvas></canvas>'}</div><p>${o.d}</p><div class="tick">✓ chosen</div></div>`).join('')}</div><textarea placeholder="Note for this question (optional)"></textarea>`;
    main.appendChild(el);
    el.querySelectorAll('.opt').forEach((o, k) => {
      if (q.opts[k].scene) draw(o.querySelector('canvas'), q.opts[k].scene, { padTop: 20, padBottom: 14 });
      o.onclick = () => { picks[qi] = k; el.querySelectorAll('.opt').forEach((x, j) => x.classList.toggle('on', j === k)); el.classList.add('done'); bar(); };
    });
    el.querySelector('textarea').oninput = (e) => { notes[qi] = e.target.value; };
  });
  const send = document.createElement('section'); send.className = 'step wide sendbox';
  send.innerHTML = `<h2><b>✉</b>Send my answers</h2><p class="sum"></p><textarea placeholder="Anything else? (optional)"></textarea><div class="row"><button disabled>Send my answers</button><span class="st"></span></div>`;
  main.appendChild(send);
  const sticky = document.createElement('div'); sticky.className = 'sticky'; document.body.appendChild(sticky);
  const letter = (k) => String.fromCharCode(65 + k);
  function bar() {
    const n = Object.keys(picks).length, all = n === QUESTIONS.length;
    const sum = QUESTIONS.map((q, i) => `${i + 1}${picks[i] != null ? letter(picks[i]) : '?'}`).join(', ');
    send.querySelector('.sum').textContent = all ? `Your picks: ${sum}` : `Your picks so far: ${sum}. ${QUESTIONS.length - n} to go.`;
    send.querySelector('button').disabled = !all;
    sticky.innerHTML = `<span>${sum}</span>${all ? '<a href="#send">Send ↓</a>' : `<em>${QUESTIONS.length - n} to answer</em>`}`;
    sticky.querySelector('a')?.addEventListener('click', (e) => { e.preventDefault(); send.scrollIntoView({ behavior: 'smooth' }); });
  }
  bar();
  send.querySelector('button').onclick = async () => {
    const st = send.querySelector('.st');
    const body = { board: BOARD, answers: QUESTIONS.map((q, i) => ({ question: q.q, pick: letter(picks[i]), choice: q.opts[picks[i]].t, note: notes[i] ?? '' })), note: send.querySelector('textarea').value };
    const text = body.answers.map((a, i) => `${i + 1}${a.pick}${a.note ? ` (${a.note})` : ''}`).join(', ') + (body.note ? `. ${body.note}` : '');
    try {
      const r = await fetch(`/answers/${BOARD}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error(String(r.status));
      st.textContent = 'Sent. Claude picks it up from here; you can close this page.'; st.className = 'st ok';
    } catch {
      try { await navigator.clipboard.writeText(text); st.textContent = `Couldn't reach the storyboard server, so your answers are copied: paste them in chat. (${text})`; }
      catch { st.textContent = `Couldn't send. Paste this in chat: ${text}`; }
      st.className = 'st warn';
    }
  };
  document.querySelectorAll('canvas[data-cube]').forEach((c) => cubeIcon(c, c.dataset.cube, 34));
}
const BOARD_CSS = `
.step .try{margin-left:10px;font-size:12px;font-weight:600;color:#0d1117;background:#7ff3ff;border-radius:10px;padding:2px 9px;vertical-align:middle}
.click{cursor:pointer}.sc-slot.click:hover,.ck-scr.click:hover,.sc-note.click:hover{border-color:#7ff3ff}
.sc-slot.bad{border-color:#ff5a4f;box-shadow:0 0 10px #ff5a4f88}.ck-scr.nope{border-color:#ff5a4f}
.cs-line.done b{color:#4fd27a}
.play{position:absolute;left:24px;bottom:22px;display:flex;gap:8px}.play button,.sendbox button{font:600 13px system-ui;background:#1f7a4a;color:#e9fff0;border:0;border-radius:6px;padding:6px 14px;cursor:pointer}.play button+button{background:#2b3442}
.step.q,.step.sendbox{display:block}.q .opt h3{padding-right:76px}.q .opt{cursor:pointer;position:relative;transition:border-color .15s,box-shadow .15s}.q .opt:hover{border-color:#7ff3ff88}
.q .opt.on{border-color:#7ff3ff;box-shadow:0 0 0 2px #7ff3ff66}.q .opt .tick{display:none;position:absolute;right:10px;top:8px;color:#0d1117;background:#7ff3ff;border-radius:10px;padding:1px 8px;font:700 12px system-ui}.q .opt.on .tick{display:block}
.q.done h2 b{background:#1f7a4a}
.q textarea,.sendbox textarea{display:block;width:calc(100% - 32px);margin:0 16px 16px;min-height:38px;background:#0b0f16;color:#e6edf3;border:1px solid #263040;border-radius:8px;padding:8px;font:14px system-ui;resize:vertical}
.sendbox .sum{font-weight:600;color:#e6edf3}.sendbox .row{display:flex;align-items:center;gap:14px;padding:0 16px 18px}.sendbox button{padding:10px 22px;font-size:15px}.sendbox button:disabled{background:#2b3442;color:#8b97a6;cursor:default}
.st.ok{color:#4fd27a}.st.warn{color:#ffd27a}
.sticky{position:fixed;right:18px;bottom:18px;background:#151b24ee;border:1px solid #263040;border-radius:10px;padding:8px 12px;font:600 14px system-ui;color:#e6edf3;display:flex;gap:12px;align-items:center;z-index:9}.sticky a{color:#7ff3ff}.sticky em{color:#8b97a6;font-style:normal;font-weight:400}
`;
