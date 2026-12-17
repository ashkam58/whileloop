/* ==========================================================
   Loop Quest — app (screens, player, lab, warm-up, boss, teacher)
   Flow: Tinker → Predict → Recover → Name the Rule
   ========================================================== */
(function () {
  'use strict';
  const A = window.LoopAudio, Q = window.LoopQ;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const stage = $('#stage');
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let token = 0; // bumps on every screen change, cancels running animations

  // ---------------- state ----------------
  const KEY = 'loopquest-v1';
  const blank = () => ({ stars: 0, streak: 0, best: 0, done: {}, rounds: {}, missions: {}, log: [], weak: {}, days: 0, lastDay: '', shields: 0, level: '', last: '' });
  let S;
  try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = blank(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage full or blocked */ } };
  const FLOW = ['warm', 'lab', 'easy', 'medium', 'hard', 'boss'];
  const NAMES = { warm: 'Robo-Walk Warm-Up', lab: 'Loop Machine Lab', easy: 'Arena: Easy', medium: 'Arena: Medium', hard: 'Arena: Hard + Bug Lab', boss: 'Boss: Guess-My-Number' };

  function dayStamp(d = new Date()) { return d.toISOString().slice(0, 10); }
  function touchDay() {
    const today = dayStamp();
    if (S.lastDay === today) return;
    const y = dayStamp(new Date(Date.now() - 864e5)), y2 = dayStamp(new Date(Date.now() - 2 * 864e5));
    if (S.lastDay === y) S.days++;
    else if (S.lastDay === y2 && S.shields > 0) { S.shields--; S.days++; }
    else S.days = 1;
    S.lastDay = today;
  }
  function hud() {
    $('#stars').textContent = S.stars;
    $('#streak').textContent = S.streak;
  }
  function setBar(f) { $('#bar').style.width = Math.round(f * 100) + '%'; $('.progress').setAttribute('aria-valuenow', Math.round(f * 100)); }
  function overall() { return FLOW.filter((k) => S.done[k]).length / FLOW.length; }

  // ---------------- mascot + coach ----------------
  const MASCOT = `<svg class="mascot" viewBox="0 0 100 100" data-mood="happy" role="img" aria-label="Loopy the robot coach">
    <g class="ant"><line x1="50" y1="18" x2="50" y2="7" stroke="#1b1b2f" stroke-width="3"/><circle cx="50" cy="7" r="5.5" fill="#ff3d7f" stroke="#1b1b2f" stroke-width="2.5"/></g>
    <rect x="30" y="80" width="14" height="12" rx="5" fill="#ffd23f" stroke="#1b1b2f" stroke-width="3"/><rect x="56" y="80" width="14" height="12" rx="5" fill="#ffd23f" stroke="#1b1b2f" stroke-width="3"/>
    <rect x="15" y="18" width="70" height="64" rx="24" fill="#7aa2ff" stroke="#1b1b2f" stroke-width="3.5"/>
    <path d="M22 30 q4 -8 14 -8" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>
    <rect x="24" y="29" width="52" height="42" rx="17" fill="#fff" stroke="#1b1b2f" stroke-width="3"/>
    <g class="eyes"><circle cx="40" cy="46" r="5.5" fill="#1b1b2f"/><circle cx="60" cy="46" r="5.5" fill="#1b1b2f"/><circle cx="41.8" cy="44.2" r="1.8" fill="#fff"/><circle cx="61.8" cy="44.2" r="1.8" fill="#fff"/></g>
    <circle cx="31" cy="57" r="4" fill="#ff8db4" opacity=".75"/><circle cx="69" cy="57" r="4" fill="#ff8db4" opacity=".75"/>
    <path class="mouth m-happy" d="M42 58 q8 8 16 0" fill="none" stroke="#1b1b2f" stroke-width="3" stroke-linecap="round"/>
    <ellipse class="mouth m-talk" cx="50" cy="62" rx="6" ry="5" fill="#1b1b2f"/>
    <path class="mouth m-cheer" d="M40 57 q10 15 20 0 z" fill="#1b1b2f"/>
    <path class="mouth m-hmm" d="M43 63 q7 -5 14 0" fill="none" stroke="#1b1b2f" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
  let lastSay = '', moodTimer = 0;
  function pills(text) {
    return text.split(/\s+/).filter(Boolean).map((w, k) => `<button class="word${/[<>=!:()_]|^\d+$|^i$|^n$|^x$/.test(w) ? ' cw' : ''}" data-k="${k}" type="button">${esc(w)}</button>`).join('');
  }
  function mood(m, ms) {
    const el = $('#coach .mascot'); if (!el) return;
    el.dataset.mood = m; clearTimeout(moodTimer);
    if (ms) moodTimer = setTimeout(() => { el.dataset.mood = 'happy'; }, ms);
  }
  function coach(text, m = 'talk') {
    const box = $('#coach'); if (!box) return;
    lastSay = text;
    box.innerHTML = MASCOT + `<div class="bubble"><div class="words" data-text="${esc(text)}">${pills(text)}</div><button class="iconbtn" data-replay aria-label="Hear it again">🔊</button></div>`;
    mood(m, 3500);
    speak(text, box.querySelector('.words'));
  }
  function speak(text, wordsEl) {
    const words = text.split(/\s+/).filter(Boolean);
    const spoken = words.map(A.speakWord);
    const starts = []; let c = 0; spoken.forEach((w) => { starts.push(c); c += w.length + 1; });
    A.say(text, (ci) => {
      if (!wordsEl) return;
      $$('.word', wordsEl).forEach((b) => b.classList.remove('on'));
      if (ci < 0) { mood('happy'); return; }
      let idx = 0; for (let k = 0; k < starts.length; k++) if (starts[k] <= ci) idx = k;
      const b = wordsEl.querySelector(`[data-k="${idx}"]`); if (b) b.classList.add('on');
    });
  }
  document.addEventListener('click', (e) => {
    const w = e.target.closest('.word');
    if (w) {
      const wrap = w.parentElement; $$('.word', wrap).forEach((b) => b.classList.remove('on'));
      w.classList.add('on'); A.tap(+w.dataset.k); A.say(w.textContent);
      setTimeout(() => w.classList.remove('on'), 900); return;
    }
    if (e.target.closest('[data-replay]')) { const words = e.target.closest('.bubble').querySelector('.words'); speak(words.dataset.text, words); mood('talk', 3000); }
    if (e.target.closest('.mascot')) { mood('dance', 1600); A.streak(3); }
  });

  // ---------------- FX ----------------
  function pop(word, color) {
    const p = $('#pop'); p.textContent = word; p.style.color = color || 'var(--yellow)';
    p.classList.remove('go'); void p.offsetWidth; p.classList.add('go');
  }
  const cv = $('#confetti'), cx = cv.getContext('2d'); let parts = [], raf = 0;
  function confetti(n = 120) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    cv.width = innerWidth; cv.height = innerHeight;
    const cols = ['#ffd23f', '#ff3d7f', '#2e6bff', '#12b886', '#7b5cff'];
    for (let i = 0; i < n; i++) parts.push({ x: innerWidth / 2, y: innerHeight * 0.35, vx: (Math.random() - 0.5) * 16, vy: Math.random() * -14 - 4, r: Math.random() * 7 + 4, c: cols[i % 5], a: Math.random() * 6, life: 120 });
    if (!raf) tick();
  }
  function tick() {
    cx.clearRect(0, 0, cv.width, cv.height);
    parts.forEach((p) => { p.vy += 0.45; p.x += p.vx; p.y += p.vy; p.a += 0.2; p.life--; cx.save(); cx.translate(p.x, p.y); cx.rotate(p.a); cx.fillStyle = p.c; cx.strokeStyle = '#1b1b2f'; cx.lineWidth = 2; cx.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 1.5); cx.strokeRect(-p.r / 2, -p.r / 2, p.r, p.r * 1.5); cx.restore(); });
    parts = parts.filter((p) => p.life > 0 && p.y < cv.height + 40);
    raf = parts.length ? requestAnimationFrame(tick) : (cx.clearRect(0, 0, cv.width, cv.height), 0);
  }
  function award(n) { S.stars += n; touchDay(); hud(); save(); }

  // ---------------- code highlighter ----------------
  const RX = /("[^"]*")|\b(while|if|elif|else|break|import|True|False)\b|\b(print|int|input|random)\b|\b(\d+)\b|(____)/g;
  function hl(code, line = -1) {
    return code.split('\n').map((ln, k) => {
      const h = esc(ln).replace(/&quot;/g, '"').replace(RX, (m, s, kw, f, n, b) => s ? `<span class="s">${esc(s)}</span>` : kw ? `<span class="k">${kw}</span>` : f ? `<span class="f">${f}</span>` : n ? `<span class="n">${n}</span>` : '<span class="blank">____</span>');
      return `<span class="ln${k === line ? ' hl' : ''}" data-l="${k}">${h || ' '}</span>`;
    }).join('');
  }
  function traceTable(t, upto) {
    const rows = t.rows.slice(0, upto == null ? t.rows.length : upto);
    return `<table class="trace"><thead><tr>${t.cols.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr class="${r[2] === 'True' ? 'T' : 'F'}">${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }

  // ---------------- router ----------------
  function go(name, arg) {
    token++;
    if (window.speechSynthesis) speechSynthesis.cancel();
    $('#menu').classList.remove('open'); $('#moreBtn').setAttribute('aria-expanded', 'false');
    S.last = name; save();
    const fn = SCREENS[name] || SCREENS.map;
    fn(arg);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    stage.focus({ preventScroll: true });
  }
  function nextOf(k) { const i = FLOW.indexOf(k); return i >= 0 && i < FLOW.length - 1 ? FLOW[i + 1] : null; }
  function startStage(k) {
    if (['easy', 'medium', 'hard'].includes(k)) {
      const r = S.rounds[k] || [];
      const round = [1, 2, 3].find((n) => !r.includes(n)) || 1;
      return go('arena', { tier: k, round });
    }
    go(k);
  }

  // ======================================================
  // SCREENS
  // ======================================================
  const SCREENS = {};

  SCREENS.start = () => {
    setBar(overall());
    const resume = FLOW.find((k) => !S.done[k]);
    stage.innerHTML = `<section class="screen">
      <div class="grid2" style="align-items:center">
        <div>
          <span class="tag">Python · Grades 4–8 · while loops</span>
          <h1 class="mega" style="margin-top:10px">LOOP<br>QUEST!</h1>
          <p class="sub">Teach Loopy the robot to <b>repeat things</b> — and discover the Python <code>while</code> loop by building, tracing and debugging.</p>
        </div>
        <div class="panel center" style="text-align:center">
          <div style="width:180px;margin:0 auto" id="coach-hero">${MASCOT}</div>
          <h2 class="title">Where should we start?</h2>
          <div style="display:grid;gap:12px">
            ${S.stars > 0 && resume ? `<button class="btn green big" data-start="${resume}">▶ Continue: ${NAMES[resume]}</button>` : ''}
            <button class="btn big" data-start="warm" data-level="new">🐣 I'm new to loops</button>
            <button class="btn blue big" data-start="lab" data-level="some">🙂 I know a little</button>
            <button class="btn pink big" data-start="medium" data-level="pro">🔥 Challenge me!</button>
          </div>
          <p style="margin:12px 0 0"><a href="#" data-go="books">For parents: what your child learns →</a></p>
        </div>
      </div></section>`;
    $$('[data-start]').forEach((b) => b.addEventListener('click', async () => {
      await A.init(); syncAudioUi();
      if (b.dataset.level) { S.level = b.dataset.level; save(); }
      A.fanfare(); startStage(b.dataset.start);
    }));
  };

  SCREENS.map = () => {
    setBar(overall());
    const nxt = FLOW.find((k) => !S.done[k]);
    const DESC = {
      warm: ['🤖', 'Press, then teach Loopy a rule. Why do loops exist?'],
      lab: ['🔁', 'Build loops with sliders. 8 missions + name the rule.'],
      easy: ['🟢', 'Count laps, countdowns, value after a loop. 3 rounds × 12.'],
      medium: ['🟡', 'Totals, doubling, choose the condition. 3 rounds × 12.'],
      hard: ['🔴', 'Debug infinite loops, break, digit tricks. 3 rounds × 12.'],
      boss: ['👾', 'Build a guessing game, play it, then beat GLITCH.']
    };
    stage.innerHTML = `<section class="screen">
      <div id="coach" class="coach"></div>
      <div class="row" style="justify-content:space-between"><h1 class="title">World Map</h1>
        <div class="row"><span class="stat">📅 ${S.days}-day streak</span><span class="stat" title="Streak shields protect your streak if you miss a day">🛡️ ${S.shields}</span><button class="btn white" data-go="review">🔁 Fix-it review</button></div></div>
      <div class="path">${FLOW.map((k, i) => `
        <div class="node ${S.done[k] ? 'done' : ''} ${k === nxt ? 'next' : ''}" role="button" tabindex="0" data-node="${k}" aria-label="${NAMES[k]}${S.done[k] ? ' — complete' : ''}">
          <span class="num">${DESC[k][0]} ${i + 1}</span><h3>${NAMES[k]}</h3><p>${DESC[k][1]}</p>
          ${['easy', 'medium', 'hard'].includes(k) ? `<div class="rounds">${[1, 2, 3].map((r) => `<button data-tier="${k}" data-round="${r}" class="${(S.rounds[k] || []).includes(r) ? 'done' : ''}" aria-label="${k} round ${r}">R${r}</button>`).join('')}</div>` : ''}
        </div>`).join('')}
      </div></section>`;
    coach(nxt ? `Next stop: ${NAMES[nxt]}! Tap the glowing card — or jump anywhere you like.` : 'You beat every world! Replay rounds for more stars, or try the Fix-it review.', 'happy');
    $$('[data-node]').forEach((n) => {
      const open = (e) => { if (e.target.closest('[data-round]')) return; A.whoosh(); startStage(n.dataset.node); };
      n.addEventListener('click', open);
      n.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(e); } });
    });
    $$('[data-round]').forEach((b) => b.addEventListener('click', () => go('arena', { tier: b.dataset.tier, round: +b.dataset.round })));
  };

  // ---------------- celebration / continue ----------------
  function celebrate({ title, gained, acc, next, replay, extra = '' }) {
    setBar(overall());
    A.fanfare(); confetti(160); pop('LEVEL UP!', 'var(--pink)');
    stage.innerHTML = `<section class="screen"><div id="coach" class="coach"></div>
      <div class="panel celebrate">
        <h1 class="title">${esc(title)}</h1>
        <div class="xp">+${gained} ⭐</div>
        ${acc != null ? `<p class="sub">First-try accuracy: <b>${acc}%</b></p>` : ''}
        ${extra}
        <div class="row center" style="margin-top:16px">
          ${next ? `<button class="btn green big" id="contBtn">Continue → ${NAMES[next] || next}</button>` : ''}
          ${replay ? '<button class="btn white" id="replayRound">↺ Play again (new numbers)</button>' : ''}
          <button class="btn white" data-go="map">🗺️ Map</button>
        </div></div></section>`;
    coach(acc != null && acc < 60 ? 'Great effort! Every bug you met made your brain stronger. Try the Fix-it review to practise the tricky ones.' : 'Amazing work! Your loop skills are levelling up!', 'cheer');
    mood('dance', 3000);
    if (next) $('#contBtn').addEventListener('click', () => startStage(next));
    if (replay) $('#replayRound').addEventListener('click', replay);
  }
  function complete(k) {
    if (!S.done[k]) { S.done[k] = true; S.shields = Math.min(2, S.shields + 1); }
    touchDay(); save();
  }

  // ======================================================
  // QUESTION PLAYER  (choice / number pad / order)
  // ======================================================
  const WRONG = ['Interesting! Let\'s investigate.', 'A little bug in our logic! Try another strategy.', 'Ooh, close thinking. Trace it one lap at a time.', 'What happens on the very first check? Try again!'];
  function playSet(cfg) {
    const my = ++token; const list = cfg.list; let i = 0, firstTry = 0, gained = 0;
    const res = [];
    function render() {
      if (my !== token) return;
      const q = list[i]; const t0 = Date.now();
      const st = { tries: 0, hints: 0, answers: [], solved: false, saw: false };
      setBar(i / list.length);
      const hp = cfg.boss ? `<div class="row" style="flex:1"><b>👾 GLITCH</b><div class="hp"><i style="width:${100 - (100 * res.filter((r) => r).length) / list.length}%"></i></div></div>` : '';
      stage.innerHTML = `<section class="screen">
        <div id="coach" class="coach"></div>
        <div class="qhead"><span class="tag" style="background:${cfg.color || 'var(--yellow)'}">${esc(cfg.title)}</span><span class="tag" style="background:#fff">Q ${i + 1} / ${list.length}</span>
          <div class="dots" aria-hidden="true">${list.map((_, k) => `<i class="${k < i ? (res[k] ? 'ok' : 'miss') : k === i ? 'cur' : ''}"></i>`).join('')}</div>${hp}</div>
        <div class="qgrid ${q.code ? '' : 'solo'}">
          ${q.code ? `<div><pre class="code" aria-label="Python code">${hl(q.code)}</pre><div id="tracer"></div></div>` : ''}
          <div>
            <h2 class="prompt words" data-text="${esc(q.prompt)}">${pills(q.prompt)}</h2>
            <div id="ans"></div>
            <div class="feedback" id="fb" role="status"></div>
            <div class="hintbar">
              <button class="btn white" id="hintBtn">💡 Hint</button>
              ${q.trace ? '<button class="btn white" id="traceBtn">🔍 Trace it</button>' : ''}
              <button class="btn white" id="solBtn">📖 Show solution</button>
              <button class="btn green big" id="nextBtn" hidden>Next →</button>
            </div>
            ${!q.code ? '<div id="tracer"></div>' : ''}
          </div></div></section>`;
      const intro = i === 0 ? (cfg.intro || 'Let\'s go!') + ' ' : '';
      coach(intro + (q.type === 'order' ? 'Tap the lines in the right order.' : q.code ? 'Read the code like a robot — one line at a time.' : 'Think it through, then tap your answer.'), 'talk');
      setTimeout(() => { if (my === token) speak(q.prompt, $('.prompt')); }, 2600);

      const ans = $('#ans');
      if (q.type === 'choice') {
        ans.innerHTML = `<div class="choices">${q.choices.map((c, k) => `<button class="choice ${/[=<>()_]|^\d|^i |^n /.test(c) && c.length < 26 ? 'mono' : ''}" data-c="${esc(c)}"><span class="sr">Option ${k + 1}: </span>${esc(c)}</button>`).join('')}</div>`;
        $$('.choice', ans).forEach((b, k) => b.addEventListener('click', () => { if (st.solved || b.classList.contains('tried')) return; A.tap(k); check(b.dataset.c, b); }));
      } else if (q.type === 'number') {
        let v = '';
        ans.innerHTML = `<div class="numshow" id="num" aria-live="polite">?</div><div class="numpad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-n="${n}">${n}</button>`).join('')}<button data-n="back" aria-label="Delete">⌫</button><button data-n="0">0</button><button data-n="go" class="go" aria-label="Check answer">✔</button></div>`;
        const show = () => { $('#num').textContent = v || '?'; };
        const press = (n) => {
          if (st.solved) return;
          if (n === 'back') v = v.slice(0, -1);
          else if (n === 'go') { if (v) check(String(+v)); return; }
          else if (v.length < 5) v += n;
          A.tap(+n || 0); show();
        };
        $$('.numpad button', ans).forEach((b) => b.addEventListener('click', () => press(b.dataset.n)));
        keyHandler = (e) => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('back'); else if (e.key === 'Enter') press('go'); };
      } else if (q.type === 'order') {
        let placed = [];
        const draw = () => {
          ans.innerHTML = `<p><b>Your program:</b></p><div class="order-dst" aria-label="Your program">${placed.map((k, p) => `<button class="tile placed" data-p="${p}">${esc(q.lines[k])}</button>`).join('') || '<span style="color:var(--muted)">Tap lines below to add them here ↓</span>'}</div>
          <p><b>Line bank:</b></p><div class="order-src">${q.shuffled.filter((k) => !placed.includes(k)).map((k) => `<button class="tile" data-k="${k}">${esc(q.lines[k])}</button>`).join('')}</div>
          <div class="row" style="margin-top:12px"><button class="btn green" id="ordGo" ${placed.length < q.lines.length ? 'disabled' : ''}>✔ Check my program</button><button class="btn white" id="ordReset">↺ Clear</button></div>`;
          $$('.order-src .tile', ans).forEach((b) => b.addEventListener('click', () => { placed.push(+b.dataset.k); A.pluck(['C5', 'D5', 'E5', 'G5', 'A5', 'C6'][placed.length % 6]); draw(); }));
          $$('.order-dst .tile', ans).forEach((b) => b.addEventListener('click', () => { placed.splice(+b.dataset.p, 1); A.tap(1); draw(); }));
          $('#ordReset').addEventListener('click', () => { placed = []; draw(); });
          $('#ordGo').addEventListener('click', () => {
            const good = placed.findIndex((k, p) => k !== p);
            if (good === -1) check(q.answer);
            else { check('order-wrong'); fb(`${good > 0 ? `Lines 1–${good} are perfect! ` : ''}Line ${good + 1} needs a rethink. Remember: Start → Condition → Body → Update.`); placed = placed.slice(0, good); setTimeout(draw, 1200); }
          });
        };
        draw();
      }

      function fb(msg, good) { const f = $('#fb'); f.innerHTML = msg; f.className = 'feedback show' + (good ? ' good' : ''); }
      function check(val, btn) {
        st.answers.push(val);
        if (String(val) === String(q.answer)) {
          st.solved = true;
          const clean = st.tries === 0 && st.hints === 0 && !st.saw;
          if (btn) btn.classList.add('right');
          if (clean) { firstTry++; S.streak++; S.best = Math.max(S.best, S.streak); } else S.streak = 0;
          const earn = st.saw ? 0 : clean ? 2 : 1; gained += earn; award(earn);
          res[i] = clean;
          A.streak(Math.max(1, S.streak)); pop(['POP!', 'ZAP!', 'BOOM!', 'YES!', 'PLINK!'][Math.floor(Math.random() * 5)]);
          if (clean) confetti(50);
          fb(`<b>${clean ? 'Brilliant!' : 'You got it!'}</b> ${q.explain.map(esc).join(' ')}`, true);
          mood('cheer', 2000);
          log(q, cfg, st, true, t0);
          $('#nextBtn').hidden = false; $('#nextBtn').focus();
          if (cfg.boss) $('.hp i').style.width = (100 - (100 * res.filter((r) => r).length) / list.length) + '%';
          if (clean && S.streak > 0 && S.streak % 5 === 0) setTimeout(() => openJam(S.streak), 900);
        } else {
          st.tries++; S.streak = 0; hud(); A.soft(); mood('hmm', 2500);
          if (btn) btn.classList.add('tried');
          if (val !== 'order-wrong') {
            let msg = (q.why && q.why[val]) || '';
            if (!msg && q.type === 'number' && Math.abs(+val - +q.answer) === 1) msg = 'Off by one! Check the very LAST time the condition is tested.';
            fb(`<b>${WRONG[st.tries % WRONG.length]}</b> ${esc(msg)}`);
            coach(msg || WRONG[st.tries % WRONG.length], 'hmm');
          }
          S.weak[q.gen] = (S.weak[q.gen] || 0) + 1; save();
          if (st.tries >= 2 && $('#traceBtn')) $('#traceBtn').classList.add('next');
        }
      }
      $('#hintBtn').addEventListener('click', () => { st.hints++; fb('💡 ' + esc(q.hint)); coach(q.hint, 'talk'); });
      if ($('#traceBtn')) $('#traceBtn').addEventListener('click', () => {
        st.hints++; let n = 1;
        const tr = $('#tracer');
        const draw = () => {
          tr.innerHTML = `<div class="panel" style="margin-top:14px;padding:12px"><b>🔍 Step tracer</b> — one check at a time${traceTable(q.trace, n)}
            <div class="row">${n < q.trace.rows.length ? '<button class="btn blue" id="stepT">Next step ▶</button>' : '<span class="tag">That\'s every step!</span>'}</div></div>`;
          const row = q.trace.rows[n - 1]; A.loopNote(parseInt(String(row[1]).replace(/\D+/g, ''), 10) || n);
          if ($('#stepT')) $('#stepT').addEventListener('click', () => { n++; draw(); });
        };
        draw();
        coach('Let\'s trace it together. Tap Next step and watch the condition each lap.', 'talk');
      });
      $('#solBtn').addEventListener('click', () => {
        st.saw = true;
        fb(`<b>Worked solution</b><ol>${q.explain.map((s) => `<li>${esc(s)}</li>`).join('')}</ol><p>Answer: <b style="font-family:var(--f-code)">${esc(q.answer).replace(/\n/g, '<br>')}</b></p>`, true);
        if (q.trace) $('#tracer').innerHTML = `<div class="panel" style="margin-top:14px;padding:12px"><b>Full trace</b>${traceTable(q.trace)}</div>`;
        if (!st.solved) { st.solved = true; res[i] = false; log(q, cfg, st, false, t0); }
        $('#nextBtn').hidden = false;
        coach('Read the steps, then try the next one on your own. You\'ve got this!', 'talk');
      });
      $('#nextBtn').addEventListener('click', () => {
        keyHandler = null; A.whoosh();
        if (i < list.length - 1) { i++; render(); } else finish();
      });
      if (q.type === 'choice') keyHandler = (e) => { const k = +e.key; if (k >= 1 && k <= 4) { const b = $$('.choice')[k - 1]; if (b) b.click(); } };
    }
    function finish() {
      keyHandler = null;
      const acc = Math.round((100 * firstTry) / list.length);
      cfg.onDone({ acc, gained });
    }
    render();
  }
  let keyHandler = null;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeOverlays(); return; }
    if (keyHandler && !e.target.closest('input,select,textarea') && !$('.overlay.open')) keyHandler(e);
  });
  function log(q, cfg, st, correct, t0) {
    S.log.push({ t: Date.now(), stage: cfg.title, id: q.id, gen: q.gen, concept: q.concept, prompt: q.prompt, answers: st.answers.slice(0, 6), answer: q.answer, first: correct && st.tries === 0 && st.hints === 0 && !st.saw, solved: correct, hints: st.hints, saw: st.saw, secs: Math.round((Date.now() - t0) / 1000) });
    if (S.log.length > 600) S.log = S.log.slice(-600);
    save();
  }

  // ---------------- Arena ----------------
  SCREENS.arena = ({ tier, round }) => {
    const color = { easy: '#8ef0b8', medium: '#ffd23f', hard: '#ff8db4' }[tier];
    const intro = { easy: 'Easy round! Warm-up loops.', medium: 'Medium round! Totals, doubling and choosing conditions.', hard: 'Hard round! Bugs, breaks and brain-benders.' }[tier];
    playSet({
      title: `${tier[0].toUpperCase() + tier.slice(1)} · Round ${round}`, color, intro,
      list: Q.makeRound(tier, round),
      onDone: ({ acc, gained }) => {
        S.rounds[tier] = [...new Set([...(S.rounds[tier] || []), round])];
        complete(tier);
        const nextRound = round < 3 ? round + 1 : null;
        celebrate({
          title: `${tier.toUpperCase()} ROUND ${round} CLEAR!`, gained, acc, next: nextOf(tier),
          replay: () => go('arena', { tier, round: nextRound || 1 }),
          extra: nextRound ? `<p class="sub">Want more ${tier} practice? Round ${nextRound} has brand-new questions.</p>` : '<p class="sub">You finished all 3 rounds of this tier! 🏆</p>'
        });
      }
    });
  };

  SCREENS.review = () => {
    const weak = Object.entries(S.weak).sort((a, b) => b[1] - a[1]).map((e) => e[0]).filter((g) => g !== 'order').slice(0, 4);
    playSet({
      title: 'Fix-it Review', color: '#b7a5ff', intro: weak.length ? 'These are the loops that tricked you before — fresh numbers this time!' : 'A mixed review to keep your loop skills sharp!',
      list: Q.makeReview(weak),
      onDone: ({ acc, gained }) => { if (acc >= 75) weak.forEach((g) => { S.weak[g] = Math.max(0, (S.weak[g] || 0) - 2); }); save(); celebrate({ title: 'REVIEW DONE!', gained, acc, replay: () => go('review') }); }
    });
  };

  // ======================================================
  // WARM-UP: Robo-Walk  (Tinker → Predict → Recover → Name)
  // ======================================================
  SCREENS.warm = () => {
    const my = token;
    let pos = 0, goal = 4 + Math.floor(Math.random() * 6), presses = 0, wins = 0; const slots = [null, null];
    setBar(0.05);
    const bot = '<svg class="bot" viewBox="0 0 100 100" aria-label="Loopy"><rect x="15" y="18" width="70" height="64" rx="24" fill="#7aa2ff" stroke="#1b1b2f" stroke-width="5"/><rect x="26" y="30" width="48" height="38" rx="14" fill="#fff" stroke="#1b1b2f" stroke-width="4"/><circle cx="40" cy="48" r="6" fill="#1b1b2f"/><circle cx="60" cy="48" r="6" fill="#1b1b2f"/></svg>';
    const track = () => `<div class="track" aria-label="Loopy at square ${pos + 1}, battery at square ${goal + 1}">${Array.from({ length: 10 }, (_, k) => `<div class="cell ${k === goal ? 'goal' : ''}">${k === pos ? bot : k === goal ? '🔋' : ''}</div>`).join('')}</div>`;
    function phase1() {
      stage.innerHTML = `<section class="screen"><div id="coach" class="coach"></div>
        <div class="panel"><h1 class="title">Robo-Walk: Get Loopy to the battery!</h1><div id="trk">${track()}</div>
        <div class="row"><button class="btn big" id="stepBtn">👣 Step</button><span class="bignum" id="cnt">0</span><span class="sub">presses</span></div></div></section>`;
      coach('Loopy is out of power! Press Step to walk Loopy to the battery.', 'talk');
      $('#stepBtn').addEventListener('click', () => {
        if (pos >= goal) return;
        pos++; presses++; A.loopNote(pos + 3);
        $('#trk').innerHTML = track(); $('#cnt').textContent = presses;
        if (pos === goal) {
          pop('CHARGED!'); A.fanfare();
          coach(`You pressed Step ${presses} times! Phew. But what if the battery was 1,000 steps away? Let's teach Loopy a RULE instead.`, 'cheer');
          $('#stepBtn').outerHTML = '<button class="btn green big" id="toRule">Teach Loopy a rule →</button>';
          $('#toRule').addEventListener('click', phase2);
        }
      });
    }
    function phase2() {
      setBar(0.3);
      pos = 0; goal = 3 + Math.floor(Math.random() * 7);
      const CHIPS = ['not at battery', 'at battery', 'step forward', 'turn around'];
      stage.innerHTML = `<section class="screen"><div id="coach" class="coach"></div>
        <div class="panel"><h1 class="title">Build Loopy's rule</h1>
        <div class="slots">while <button class="slot" data-s="0">?</button> :</div>
        <div class="slots" style="margin:10px 0 0 40px"><button class="slot" data-s="1">?</button></div>
        <div class="row" style="margin:16px 0">${CHIPS.map((c) => `<button class="chip" data-chip="${c}">${c}</button>`).join('')}</div>
        <div id="trk">${track()}</div>
        <div class="row"><button class="btn green big" id="runRule">▶ Run the rule</button><span class="sub" id="wins">New battery spot each run!</span></div></div></section>`;
      coach('Tap word blocks to fill the rule. Then press Run. Try silly rules too — see what happens!', 'talk');
      const drawSlots = () => $$('.slot').forEach((s) => { const v = slots[+s.dataset.s]; s.textContent = v || '?'; s.classList.toggle('filled', !!v); });
      drawSlots();
      $$('[data-chip]').forEach((c) => c.addEventListener('click', () => { const k = slots[0] == null ? 0 : slots[1] == null ? 1 : 1; slots[k] = c.dataset.chip; A.pluck(k ? 'G5' : 'C5'); drawSlots(); }));
      $$('.slot').forEach((s) => s.addEventListener('click', () => { slots[+s.dataset.s] = null; A.tap(2); drawSlots(); }));
      $('#runRule').addEventListener('click', async () => {
        if (!slots[0] || !slots[1]) { coach('Fill both blanks first: a condition and an action.', 'hmm'); A.soft(); return; }
        const btn = $('#runRule'); btn.disabled = true;
        pos = 0; goal = 3 + Math.floor(Math.random() * 7); $('#trk').innerHTML = track();
        const cond = () => (slots[0] === 'not at battery' ? pos !== goal : pos === goal);
        let laps = 0;
        await sleep(400);
        while (cond()) {
          if (my !== token) return;
          laps++;
          if (slots[1] === 'step forward') pos = Math.min(9, pos + 1);
          A.loopNote(laps + 2); $('#trk').innerHTML = track();
          if (slots[1] !== 'step forward') { const b = $('#trk .bot'); if (b) b.style.transform = `rotate(${laps * 180}deg)`; }
          if (laps > 10) break;
          await sleep(380);
        }
        btn.disabled = false;
        if (laps > 10) { A.alarm(); pop('DIZZY!', 'var(--pink)'); coach('Uh-oh — Loopy keeps turning but never reaches the battery. The condition never becomes False. That is an INFINITE loop! Swap the action.', 'hmm'); }
        else if (laps === 0) { A.soft(); coach('Loopy did nothing! "at battery" was False at the start, so the loop never ran. Try the other condition.', 'hmm'); }
        else {
          wins++; A.streak(wins + 2); pop('ZAP!'); confetti(60);
          $('#wins').textContent = `✅ Worked ${wins} time${wins > 1 ? 's' : ''} — battery was ${goal} steps away!`;
          if (wins === 1) coach(`It worked — ${laps} steps without you pressing once! Press Run again. The battery moves. Will the SAME rule still work?`, 'cheer');
          else {
            coach('The same 2-line rule works for ANY distance! That is the power of a WHILE loop: repeat while the condition is True.', 'cheer');
            if (!$('#toQuiz')) { btn.insertAdjacentHTML('afterend', '<button class="btn pink big" id="toQuiz">Quick quiz →</button>'); $('#toQuiz').addEventListener('click', quiz); }
          }
        }
      });
    }
    function quiz() {
      playSet({
        title: 'Warm-Up Quiz', color: '#8ef0b8', intro: 'Ten quick loop ideas!', list: Q.warmupSet(),
        onDone: ({ acc, gained }) => { complete('warm'); celebrate({ title: 'WARM-UP COMPLETE!', gained, acc, next: 'lab', replay: () => go('warm') }); }
      });
    }
    phase1();
  };

  // ======================================================
  // LOOP MACHINE LAB  (I do → We do → You do → Name the rule)
  // ======================================================
  const UPD = { '+1': ['+', 1], '+2': ['+', 2], '+3': ['+', 3], '-1': ['-', 1], '-2': ['-', 2], '*2': ['*', 2] };
  const OPS = { '<': (a, b) => a < b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '>=': (a, b) => a >= b, '!=': (a, b) => a !== b };
  const range = (a, b, s = 1) => { const r = []; for (let x = a; s > 0 ? x <= b : x >= b; x += s) r.push(x); return r; };
  const MISSIONS = [
    { id: 'm1', mode: 'I DO', text: 'Watch Loopy print 1 to 5', target: range(1, 5), demo: { start: 1, op: '<=', limit: 5, upd: '+1' } },
    { id: 'm2', mode: 'WE DO', text: 'Print 1 to 10', target: range(1, 10), help: 'Keep start at 1 and <=. Now slide the LIMIT to 10.' },
    { id: 'm3', mode: 'YOU DO', text: 'Count DOWN: 10, 9 … 1', target: range(10, 1, -1), help: 'Start high. Use > 0 and an update that goes DOWN.' },
    { id: 'm4', mode: 'YOU DO', text: 'Even numbers: 2 4 6 8 10', target: [2, 4, 6, 8, 10], help: 'Start at 2 and jump by 2.' },
    { id: 'm5', mode: 'YOU DO', text: 'Count by 3s: 0 3 6 9 12 15', target: [0, 3, 6, 9, 12, 15], help: 'Start at 0, jump by 3, and include 15.' },
    { id: 'm6', mode: 'CHALLENGE', text: 'Doubling: 1 2 4 8 16', target: [1, 2, 4, 8, 16], help: 'Use the ×2 update. What limit stops after 16?' },
    { id: 'm7', mode: 'CHALLENGE', text: 'Make the loop run ZERO times', check: (r) => r.out.length === 0 && !r.infinite, help: 'Make the condition False from the very start.' },
    { id: 'm8', mode: 'CHALLENGE', text: 'Make an INFINITE loop on purpose!', check: (r) => r.infinite, help: 'Make i move AWAY from the limit… or start at 0 and multiply!' }
  ];
  SCREENS.lab = () => {
    const my = token;
    const L = { start: 1, op: '<', limit: 5, upd: '+1', speed: 1 };
    let events = [], ev = 0, running = false, run = 0, mi = MISSIONS.findIndex((m) => !S.missions[m.id]); if (mi < 0) mi = 0;
    const code = () => { const [s, n] = UPD[L.upd]; return `i = ${L.start}\nwhile i ${L.op} ${L.limit}:\n    print(i)\n    i = i ${s} ${n}`; };
    function simulate() {
      const [s, n] = UPD[L.upd]; let x = L.start; const evs = [{ t: 'init', x }]; const out = []; let laps = 0, inf = false;
      while (true) {
        const ok = OPS[L.op](x, L.limit); evs.push({ t: 'check', x, ok });
        if (!ok) break;
        if (laps >= 24) { inf = true; break; }
        evs.push({ t: 'print', x }); out.push(x);
        const nx = s === '+' ? x + n : s === '-' ? x - n : x * n; evs.push({ t: 'upd', from: x, to: nx }); x = nx; laps++;
      }
      evs.push({ t: inf ? 'inf' : 'end' });
      return { evs, out, infinite: inf, laps };
    }
    function shell() {
      setBar(0.1 + 0.8 * (Object.keys(S.missions).length / MISSIONS.length));
      stage.innerHTML = `<section class="screen"><div id="coach" class="coach"></div>
        <div class="machine">
          <div class="panel ctrl" aria-label="Loop Machine controls">
            <h1 class="title" style="margin:0">🔁 Loop Machine</h1>
            <label for="sStart">Start: i = <span class="bignum" id="vStart"></span></label><input id="sStart" type="range" min="0" max="20" value="${L.start}">
            <div><b>Condition: while i … limit</b><div class="seg" id="segOp">${Object.keys(OPS).map((o) => `<button data-op="${o}" aria-pressed="${o === L.op}">${esc(o)}</button>`).join('')}</div></div>
            <label for="sLim">Limit: <span class="bignum" id="vLim"></span></label><input id="sLim" type="range" min="0" max="20" value="${L.limit}">
            <div><b>Update each lap</b><div class="seg" id="segUpd">${Object.keys(UPD).map((u) => `<button data-upd="${u}" aria-pressed="${u === L.upd}">${u.replace('*', '×')}</button>`).join('')}</div></div>
            <div><b>Speed</b><div class="seg" id="segSpd">${['🐢 Slow-mo', '🚶 Normal', '🚀 Fast'].map((s, k) => `<button data-spd="${k}" aria-pressed="${k === L.speed}" style="font-family:var(--f-ui)">${s}</button>`).join('')}</div></div>
            <div class="row"><button class="btn green big" id="runB">▶ Run</button><button class="btn blue" id="stepB">⏭ Step</button><button class="btn white" id="resetB">↺</button></div>
          </div>
          <div>
            <pre class="code" id="codeBox" aria-live="off"></pre>
            <div class="row" style="margin:12px 0"><span class="light" id="light">condition ?</span><span class="lapcount" id="laps">Laps: 0</span></div>
            <div class="console" id="out" aria-label="Output"></div>
            <div class="panel" style="margin-top:14px;padding:12px">
              <div class="row" style="justify-content:space-between"><b>🎯 Missions</b><span class="tag">${Object.keys(S.missions).length}/${MISSIONS.length}</span></div>
              <div class="missions" id="mList"></div>
              <div class="row" style="margin-top:10px" id="labNext"></div>
            </div>
          </div></div>
          <div id="rule"></div></section>`;
      bind(); refresh(); drawMissions();
      const m = MISSIONS[mi];
      coach(m.demo ? 'Watch me first! Press the I DO mission and I will build a loop that prints 1 to 5.' : `Mission: ${m.text}. ${m.help || ''}`, 'talk');
    }
    function bind() {
      $('#sStart').addEventListener('input', (e) => { L.start = +e.target.value; A.loopNote(L.start); refresh(); });
      $('#sLim').addEventListener('input', (e) => { L.limit = +e.target.value; A.loopNote(L.limit); refresh(); });
      $$('#segOp button').forEach((b) => b.addEventListener('click', () => { L.op = b.dataset.op; A.tap(2); refresh(); }));
      $$('#segUpd button').forEach((b) => b.addEventListener('click', () => { L.upd = b.dataset.upd; A.tap(3); refresh(); }));
      $$('#segSpd button').forEach((b) => b.addEventListener('click', () => { L.speed = +b.dataset.spd; A.tap(4); $$('#segSpd button').forEach((x) => x.setAttribute('aria-pressed', x === b)); }));
      $('#runB').addEventListener('click', () => play());
      $('#stepB').addEventListener('click', stepOnce);
      $('#resetB').addEventListener('click', () => { run++; running = false; refresh(); });
    }
    function refresh() {
      run++; running = false;
      $('#vStart').textContent = L.start; $('#vLim').textContent = L.limit;
      $('#sStart').value = L.start; $('#sLim').value = L.limit;
      $$('#segOp button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.op === L.op));
      $$('#segUpd button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.upd === L.upd));
      $('#codeBox').innerHTML = hl(code());
      $('#light').className = 'light'; $('#light').textContent = `i ${L.op} ${L.limit} ?`;
      $('#out').innerHTML = ''; $('#laps').textContent = 'Laps: 0';
      events = []; ev = 0;
    }
    function drawMissions() {
      $('#mList').innerHTML = MISSIONS.map((m, k) => `<button class="mission ${S.missions[m.id] ? 'done' : ''} ${k === mi ? 'active' : ''}" data-m="${k}"><span class="ic">${S.missions[m.id] ? '✅' : k === mi ? '👉' : '⬜'}</span><span><small class="tag" style="font-size:12px">${m.mode}</small> ${esc(m.text)}</span></button>`).join('');
      $$('[data-m]').forEach((b) => b.addEventListener('click', () => {
        mi = +b.dataset.m; drawMissions(); const m = MISSIONS[mi];
        if (m.demo) demo(); else coach(`Mission: ${m.text}. ${m.help || ''}`, 'talk');
      }));
      const n = Object.keys(S.missions).length;
      $('#labNext').innerHTML = n >= 3 ? `<button class="btn pink" id="ruleBtn">📜 Name the Rule</button>${S.done.lab ? '<button class="btn green" id="labGo">Continue → Arena</button>' : ''}` : `<span class="sub">Finish 3 missions to unlock the rule card.</span>`;
      if ($('#ruleBtn')) $('#ruleBtn').addEventListener('click', ruleCard);
      if ($('#labGo')) $('#labGo').addEventListener('click', () => startStage('easy'));
    }
    async function demo() {
      Object.assign(L, MISSIONS[0].demo, { speed: 0 }); refresh();
      $$('#segSpd button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.spd === '0'));
      coach('Watch. i starts at 1. Before every lap I ask: is i <= 5? If True, I print i, then add 1. When it is False, I stop.', 'talk');
      await sleep(2500); if (my === token) play();
    }
    function apply(e) {
      const lines = $$('#codeBox .ln');
      lines.forEach((l) => l.classList.remove('hl'));
      const light = $('#light');
      if (e.t === 'init') { lines[0].classList.add('hl'); A.pluck('C5'); }
      if (e.t === 'check') { lines[1].classList.add('hl'); light.className = 'light ' + (e.ok ? 'T' : 'F'); light.textContent = `${e.x} ${L.op} ${L.limit} → ${e.ok ? 'True' : 'False'}`; A.check(e.ok); }
      if (e.t === 'print') { lines[2].classList.add('hl'); $('#out').insertAdjacentHTML('beforeend', `<span>${e.x}</span>`); $('#out').scrollTop = 1e6; A.loopNote(e.x); }
      if (e.t === 'upd') { lines[3].classList.add('hl'); $('#laps').textContent = `Laps: ${$$('#out span').length}`; light.textContent = `i: ${e.from} → ${e.to}`; light.className = 'light'; }
      if (e.t === 'end' || e.t === 'inf') finishRun(e.t === 'inf');
    }
    async function play() {
      refresh(); const id = ++run; const sim = simulate(); events = sim.evs; running = true; $('#runB').disabled = true;
      const delay = [900, 480, 160][L.speed];
      for (ev = 0; ev < events.length; ev++) {
        if (id !== run || my !== token) { if ($('#runB')) $('#runB').disabled = false; return; }
        apply(events[ev]); await sleep(delay);
      }
      running = false;
    }
    function stepOnce() {
      if (running) { run++; running = false; }
      if (!events.length || ev >= events.length) { refresh(); events = simulate().evs; ev = 0; }
      apply(events[ev]); ev++;
    }
    function finishRun(inf) {
      $('#runB').disabled = false; running = false;
      const out = $$('#out span').map((s) => +s.textContent);
      const r = { out, infinite: inf };
      if (inf) { A.alarm(); pop('ZAP!', 'var(--pink)'); }
      const m = MISSIONS[mi];
      const pass = m.check ? m.check(r) : !inf && out.length === m.target.length && out.every((v, k) => v === m.target[k]);
      if (pass) {
        const first = !S.missions[m.id]; S.missions[m.id] = true; save();
        if (first) award(2);
        S.log.push({ t: Date.now(), stage: 'Loop Machine', id: m.id, gen: 'lab', concept: 'Building loops', prompt: m.text, answers: [code().replace(/\n/g, ' ⏎ ')], answer: m.target ? m.target.join(',') : '(any)', first: true, solved: true, hints: 0, secs: 0 }); save();
        A.streak(Object.keys(S.missions).length + 2); confetti(70); pop('MISSION!');
        const nextM = MISSIONS.findIndex((x) => !S.missions[x.id]);
        coach(inf ? 'You made an infinite loop on purpose! Loopy stopped it after 24 laps. Now you know how to spot one: the condition never turns False.' : `Mission complete! ${nextM >= 0 ? 'Next: ' + MISSIONS[nextM].text + '.' : 'All missions done — you are a loop engineer!'}`, 'cheer');
        if (nextM >= 0) mi = nextM;
        setBar(0.1 + 0.8 * (Object.keys(S.missions).length / MISSIONS.length));
        drawMissions();
        return;
      }
      if (inf) { coach('Infinite loop! Loopy stopped it after 24 laps. Which way is i moving — towards the limit, or away?', 'hmm'); return; }
      if (m.demo) return;
      // diagnostic nudge (what went off track)
      const t = m.target || [];
      let msg = 'Interesting! Compare your output with the goal.';
      if (t.length) {
        if (out.length === 0) msg = 'The loop never ran! Is the condition True at the start?';
        else if (out[0] !== t[0]) msg = `Your first number is ${out[0]}, but the goal starts at ${t[0]}. Check the START.`;
        else if (out.length > t.length && t.every((v, k) => v === out[k])) msg = 'Too many laps! The condition stays True too long — check the limit or the symbol.';
        else if (out.length < t.length && out.every((v, k) => v === t[k])) msg = `Almost! It stopped at ${out[out.length - 1]}. Should the last check include ${t[t.length - 1]}? Try <= or a bigger limit.`;
        else msg = 'The jumps look different. Check the UPDATE.';
      } else if (m.id === 'm7') msg = 'It still ran. Pick a start and condition that are False right away.';
      else if (m.id === 'm8') msg = 'It stopped! Make i move away from the limit so the condition never turns False.';
      A.soft(); coach(msg, 'hmm');
    }
    function ruleCard() {
      $('#rule').innerHTML = `<div class="panel" style="margin-top:18px">
        <h2 class="title">📜 Name the Rule: the WHILE loop</h2>
        <pre class="code">${hl('i = 1            # 1. START\nwhile i <= 5:    # 2. CONDITION (True/False?)\n    print(i)     # 3. BODY (indented)\n    i = i + 1    # 4. UPDATE (move towards False)')}</pre>
        <div class="anatomy">
          <div style="background:#e5ecff"><b>START</b>Set the variable before the loop.</div>
          <div style="background:#fff3c4"><b>CONDITION</b>Checked BEFORE every lap. True → go, False → stop.</div>
          <div style="background:#d9fbe9"><b>BODY</b>Indented lines that repeat.</div>
          <div style="background:#ffe0ec"><b>UPDATE</b>Changes the variable so the loop can end.</div>
        </div>
        <p class="sub" style="margin-top:10px">⚠️ No update (or the wrong direction) = an <b>infinite loop</b>. A condition that is False at the start = <b>zero laps</b>.</p>
        <div class="row"><button class="btn green big" id="labDone">I've got it! Continue → Arena</button></div></div>`;
      $('#rule').scrollIntoView({ behavior: 'smooth' });
      coach('Here is the rule you discovered: start, condition, body, update. The condition is checked before every single lap.', 'talk');
      $('#labDone').addEventListener('click', () => { complete('lab'); award(3); celebrate({ title: 'LOOP ENGINEER!', gained: 3, acc: null, next: 'easy', extra: `<p class="sub">Missions done: ${Object.keys(S.missions).length}/${MISSIONS.length}. You can return to the lab anytime from the map.</p>` }); });
    }
    shell();
  };

  // ======================================================
  // BOSS: build → play → battle
  // ======================================================
  const GAME = ['import random', 'secret = random.randint(1, 20)', 'guess = 0', 'while guess != secret:', '    guess = int(input("Guess: "))', '    if guess < secret:', '        print("Too low!")', '    elif guess > secret:', '        print("Too high!")', 'print("You got it!")'];
  SCREENS.boss = () => {
    setBar(0.1);
    const fixed = 3; let placed = [];
    const order = Q.makeRng(Date.now() & 0xfff).shuffle(GAME.map((_, k) => k).slice(fixed));
    function build() {
      stage.innerHTML = `<section class="screen"><div id="coach" class="coach"></div>
        <div class="grid2"><div class="panel"><h1 class="title">Step 1 · Build the Guess-My-Number game</h1>
          <div class="order-dst" id="dst">${GAME.slice(0, fixed).map((l) => `<div class="tile" style="opacity:.7">${esc(l)}</div>`).join('')}${placed.map((k, p) => `<button class="tile placed" data-p="${p}">${esc(GAME[k])}</button>`).join('')}</div>
          <div class="row" style="margin-top:12px"><button class="btn green" id="bChk" ${placed.length < GAME.length - fixed ? 'disabled' : ''}>✔ Check</button><button class="btn white" id="bClr">↺ Clear</button></div></div>
          <div class="panel"><b>Line bank</b><div class="order-src" style="margin-top:8px">${order.filter((k) => !placed.includes(k)).map((k) => `<button class="tile" data-k="${k}">${esc(GAME[k])}</button>`).join('')}</div></div></div></section>`;
      $$('.order-src .tile').forEach((b) => b.addEventListener('click', () => { placed.push(+b.dataset.k); A.pluck(['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6'][placed.length % 7]); build(); }));
      $$('#dst .placed').forEach((b) => b.addEventListener('click', () => { placed.splice(+b.dataset.p, 1); build(); }));
      $('#bClr').addEventListener('click', () => { placed = []; build(); });
      $('#bChk').addEventListener('click', () => {
        const bad = placed.findIndex((k, p) => k !== p + fixed);
        if (bad === -1) { A.fanfare(); pop('BUILT!'); confetti(80); award(3); play(); return; }
        A.soft(); coach(`Lines up to ${bad + fixed} are perfect! Line ${bad + fixed + 1} needs a rethink. Hint: the loop asks for a guess, then checks too low or too high. The winning message goes AFTER the loop, with no indent.`, 'hmm');
        placed = placed.slice(0, bad); setTimeout(build, 1500);
      });
      if (!placed.length) coach('Boss time! First, build the game. The first 3 lines are done. Tap the rest in order. Inspired by the classic first game in kids\' Python books!', 'talk');
    }
    function play() {
      setBar(0.45);
      const secret = 1 + Math.floor(Math.random() * 20); let lo = 1, hi = 20, laps = 0, pick = 10, over = false;
      stage.innerHTML = `<section class="screen"><div id="coach" class="coach"></div>
        <div class="grid2"><div><pre class="code" id="gCode">${hl(GAME.join('\n'))}</pre></div>
        <div class="panel"><h1 class="title">Step 2 · Play your game!</h1>
          <div class="row"><span class="light" id="gLight">guess != secret ?</span><span class="lapcount" id="gLaps">Laps: 0</span></div>
          <div class="numline" id="nl">${Array.from({ length: 20 }, (_, k) => `<span data-v="${k + 1}">${k + 1}</span>`).join('')}</div>
          <label for="gSl"><b>Your guess: <span class="bignum" id="gV">10</span></b></label><input id="gSl" type="range" min="1" max="20" value="10" style="width:100%;height:36px;accent-color:var(--pink)">
          <div class="row" style="margin-top:10px"><button class="btn green big" id="gGo">▶ Run one lap</button></div>
          <div class="feedback" id="gFb"></div></div></div></section>`;
      coach('Pick a guess and run one lap of the loop. Each lap the computer checks: is guess not equal to secret?', 'talk');
      const draw = () => $$('#nl span').forEach((s) => { const v = +s.dataset.v; s.className = v < lo || v > hi ? 'out' : v === pick ? 'pick' : ''; });
      draw();
      $('#gSl').addEventListener('input', (e) => { pick = +e.target.value; $('#gV').textContent = pick; A.loopNote(pick - 1); draw(); });
      $$('#nl span').forEach((s) => s.addEventListener('click', () => { pick = +s.dataset.v; $('#gSl').value = pick; $('#gV').textContent = pick; A.loopNote(pick - 1); draw(); }));
      const hlLine = (n) => $$('#gCode .ln').forEach((l, k) => l.classList.toggle('hl', k === n));
      $('#gGo').addEventListener('click', async () => {
        if (over) return; const my = token; $('#gGo').disabled = true;
        hlLine(3); $('#gLight').className = 'light T'; $('#gLight').textContent = `guess != ${'?'} → True`; A.check(true); await sleep(500);
        laps++; $('#gLaps').textContent = 'Laps: ' + laps; hlLine(4); await sleep(450); if (my !== token) return;
        const f = $('#gFb'); f.className = 'feedback show';
        if (pick < secret) { hlLine(6); lo = Math.max(lo, pick + 1); f.textContent = `${pick} → Too low!`; A.loopNote(3); }
        else if (pick > secret) { hlLine(8); hi = Math.min(hi, pick - 1); f.textContent = `${pick} → Too high!`; A.loopNote(10); }
        else { f.textContent = `${pick} → correct!`; }
        draw(); await sleep(500); if (my !== token) return;
        hlLine(3);
        if (pick === secret) {
          over = true; $('#gLight').className = 'light F'; $('#gLight').textContent = `${pick} != ${secret} → False`; await sleep(500); hlLine(9);
          $$('#nl span').forEach((s) => { if (+s.dataset.v === secret) s.className = 'win'; });
          A.fanfare(); pop('YOU GOT IT!'); confetti(100); award(2);
          f.className = 'feedback show good'; f.innerHTML = `Found it in <b>${laps}</b> lap${laps > 1 ? 's' : ''}! The loop ended because <code>guess != secret</code> became <b>False</b>.`;
          coach(laps <= 5 ? 'Smart guessing! Pro trick: always guess the MIDDLE of what is left. Then 1 to 20 never needs more than 5 guesses.' : 'You got it! Pro trick: guess the MIDDLE of what is left. Then you never need more than 5 guesses.', 'cheer');
          $('#gGo').outerHTML = '<button class="btn white" id="gAgain">↺ Play again</button><button class="btn pink big" id="gBoss">👾 Fight GLITCH →</button>';
          $('#gAgain').addEventListener('click', play); $('#gBoss').addEventListener('click', battle);
        } else { $('#gLight').className = 'light T'; $('#gLight').textContent = `${pick} != secret → True → loop again`; $('#gGo').disabled = false; }
      });
    }
    function battle() {
      const round = (S.rounds.boss || []).length % 3 + 1;
      playSet({
        title: 'BOSS: GLITCH', color: '#ff8db4', boss: true, intro: 'GLITCH the Infinite-Loop Monster appears! Every right answer zaps its power bar.',
        list: Q.makeRound('boss', round),
        onDone: ({ acc, gained }) => {
          S.rounds.boss = [...(S.rounds.boss || []), round]; complete('boss');
          celebrate({ title: 'GLITCH DEFEATED! 🏆', gained, acc, replay: () => go('boss'), extra: '<p class="sub">You can now build, trace and debug Python while loops. Next challenge: try typing the guessing game into real Python!</p>' });
        }
      });
    }
    build();
  };

  // ======================================================
  // BOOKSHELF + PARENTS
  // ======================================================
  const BOOKS = [
    ['Python for Kids', 'Jason R. Briggs · No Starch Press', '#ffd23f', 'Silly, playful examples make code less scary.', 'Loopy\'s jokes and funny loop stories (Hop!, Beep, Blast off!).'],
    ['Teach Your Kids to Code', 'Bryson Payne · No Starch Press', '#7aa2ff', 'Loops you can SEE before you read them.', 'The Loop Machine: every slider changes the code, output and sound together.'],
    ['Invent Your Own Computer Games with Python', 'Al Sweigart · No Starch Press (free online)', '#ff8db4', 'Starts with a real game: Guess the Number.', 'The Boss world: build it line by line, then play it.'],
    ['Coding Games in Python', 'DK', '#5fe0b4', 'Small numbered build steps with pictures.', 'Missions and line-by-line program building.'],
    ['Mission Python', 'Sean McManus · No Starch Press', '#b7a5ff', 'Every chapter is a mission in a story.', 'Missions, stages and a boss instead of "chapter 4".'],
    ['Hello World! Computer Programming for Kids and Other Beginners', 'Warren & Carter Sande · Manning', '#ffb36b', 'Patiently shows what the computer does at each step.', 'The Step tracer: one condition check at a time.']
  ];
  SCREENS.books = () => {
    setBar(overall());
    stage.innerHTML = `<section class="screen"><div id="coach" class="coach"></div>
      <h1 class="title">📚 The Book Shelf: what inspired Loop Quest</h1>
      <p class="sub">We studied favourite kids' Python books and turned their best teaching ideas into things you can touch, hear and play.</p>
      <div class="books">${BOOKS.map((b) => `<article class="book"><div class="spine" style="background:${b[2]}"></div><h3>${esc(b[0])}</h3><p style="color:var(--muted);font-weight:700">${esc(b[1])}</p><p><b>Big idea:</b> ${esc(b[3])}</p><p><b>In Loop Quest:</b> ${esc(b[4])}</p></article>`).join('')}</div>
      <section class="panel" style="margin-top:22px" aria-labelledby="pTitle">
        <h2 class="title" id="pTitle">For parents & teachers</h2>
        <div class="grid2"><div>
          <h3>What your child learns</h3>
          <ul><li>Why loops exist (repeat without copying code)</li><li>The 4 parts of a while loop: start, condition, body, update</li><li>Predicting output and counting laps by tracing</li><li>Spotting and fixing infinite and zero-lap loops</li><li>Running totals, doubling, <code>break</code>, and digit tricks</li><li>Building and playing a real guessing game</li></ul>
          <p><b>Grades:</b> 4–8 (ages 9–14) · <b>Curricula:</b> CBSE, ICSE, IB, IGCSE computing · <b>Time:</b> about 60–90 minutes, spread over several days</p></div>
        <div><h3>How we teach</h3>
          <p><b>Tinker → Predict → Recover → Name the rule.</b> Children press buttons and move sliders <em>before</em> seeing any rules. Mistakes lead to a hint or a step tracer, not a red cross.</p>
          <p>Every round has 12 questions (easy, medium and hard) in 3 rounds per level. A review mode brings back the ideas your child found hard. The <b>Teacher view</b> shows each answer, the hints used and the time taken, plus a full answer key.</p>
          <div class="row"><a class="btn pink" href="https://wa.me/918002416363?text=Hi%20LearnFun%2C%20I%27d%20like%20to%20book%20a%20demo%20class" rel="noopener">📅 Book a Demo Class</a><a class="btn white" href="tel:+918839694312">📞 +91 88396 94312</a></div>
          <p style="margin-top:8px">WhatsApp: <a href="https://wa.me/918002416363" rel="noopener">+91 80024 16363</a> · Website: <a href="https://learnfun.in" rel="noopener">learnfun.in</a></p>
        </div></div></section>
      <div class="row center" style="margin-top:18px"><button class="btn green big" data-go="map">🗺️ Back to the quest</button></div></section>`;
    coach('These books inspired our ideas. Ask a grown-up to find one at the library — reading code is a superpower!', 'happy');
  };

  // ======================================================
  // SYNTH JAM (streak reward)
  // ======================================================
  const PADS = [['Fmaj7', ['F3', 'A3', 'C4', 'E4'], '#ffd23f'], ['Am7', ['A3', 'C4', 'E4', 'G4'], '#ff8db4'], ['Dm9', ['D3', 'F3', 'A3', 'C4', 'E4'], '#7aa2ff'], ['Cmaj9', ['C3', 'E3', 'G3', 'B3', 'D4'], '#5fe0b4'], ['C', 'C5', '#fff'], ['D', 'D5', '#fff'], ['E', 'E5', '#fff'], ['G', 'G5', '#fff']];
  function openJam(n) {
    const box = $('#jamBox');
    $('#jamBody').innerHTML = `<h2 class="title" id="jamTitle">🎹 ${n} IN A ROW! Synth Jam unlocked!</h2><p class="sub">Tap the pads (or keys 1–8) to make a Future Bass jam. Chords on top, kalimba notes below.</p>
      <div class="jam">${PADS.map((p, k) => `<button data-pad="${k}" style="background:${p[2]}">${p[0]}<br><small style="font-size:16px">${k + 1}</small></button>`).join('')}</div>
      <div class="row center" style="margin-top:16px"><button class="btn green big" id="jamClose">Back to the quest →</button></div>`;
    box.classList.add('open');
    const hit = (k) => { const p = PADS[k]; Array.isArray(p[1]) ? A.chord(p[1]) : A.note(p[1]); const b = $(`[data-pad="${k}"]`); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 150); };
    $$('[data-pad]').forEach((b) => b.addEventListener('click', () => hit(+b.dataset.pad)));
    const prev = keyHandler; keyHandler = null;
    const kh = (e) => { const k = +e.key; if (k >= 1 && k <= 8) hit(k - 1); };
    document.addEventListener('keydown', kh);
    $('#jamClose').addEventListener('click', () => { box.classList.remove('open'); document.removeEventListener('keydown', kh); keyHandler = prev; });
    $('#jamClose').focus();
  }

  // ======================================================
  // TEACHER VIEW (separate from the student experience)
  // ======================================================
  function openTeacher(tab = 'report') {
    const box = $('#teacher'); box.classList.add('open');
    const body = $('#teacherBody');
    const L = S.log;
    const byC = {};
    L.forEach((r) => { const c = byC[r.concept] || (byC[r.concept] = { n: 0, first: 0, hints: 0, wrong: {} }); c.n++; if (r.first) c.first++; c.hints += r.hints; r.answers.filter((a) => a !== r.answer).forEach((a) => { c.wrong[a] = (c.wrong[a] || 0) + 1; }); });
    const secs = L.reduce((s, r) => s + (r.secs || 0), 0);
    const firstAcc = L.length ? Math.round((100 * L.filter((r) => r.first).length) / L.length) : 0;
    const status = (c) => (c.n >= 3 && c.first / c.n >= 0.8 ? '🟢 Mastered' : c.first / c.n < 0.5 ? '🔴 Needs revision' : '🟡 Practising');
    const report = `
      <div class="kpis"><div class="kpi"><b>${L.length}</b>Questions attempted</div><div class="kpi"><b>${firstAcc}%</b>Correct first try</div><div class="kpi"><b>${L.reduce((s, r) => s + r.hints, 0)}</b>Hints used</div><div class="kpi"><b>${Math.round(secs / 60)}m</b>Time on questions</div></div>
      <h3 style="margin-top:16px">Stages</h3><p>${FLOW.map((k) => `${S.done[k] ? '✅' : '⬜'} ${NAMES[k]}`).join(' · ')}<br>Arena rounds: ${['easy', 'medium', 'hard'].map((t) => `${t} ${(S.rounds[t] || []).sort().join(',') || '—'}`).join(' · ')} · Lab missions ${Object.keys(S.missions).length}/8 · Best streak ${S.best} · Stars ${S.stars}</p>
      <h3>Concepts</h3>
      <table class="tbl"><thead><tr><th>Concept</th><th>Attempts</th><th>First-try %</th><th>Hints</th><th>Status</th><th>Most common wrong answers</th></tr></thead><tbody>
      ${Object.entries(byC).map(([k, c]) => `<tr><td>${esc(k)}</td><td>${c.n}</td><td>${Math.round((100 * c.first) / c.n)}%</td><td>${c.hints}</td><td>${status(c)}</td><td>${Object.entries(c.wrong).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([a, n]) => `<code>${esc(a)}</code> ×${n}`).join(', ') || '—'}</td></tr>`).join('') || '<tr><td colspan="6">No attempts yet.</td></tr>'}
      </tbody></table>
      <h3 style="margin-top:16px">Recommended next practice</h3>
      <p>${Object.entries(byC).filter(([, c]) => c.first / c.n < 0.6).map(([k]) => `<span class="tag" style="margin:2px">${esc(k)}</span>`).join(' ') || 'No weak spots yet. Try Hard rounds 2–3 and the Boss.'}</p>
      <h3 style="margin-top:16px">Attempt log (latest 60)</h3>
      <div style="overflow-x:auto"><table class="tbl"><thead><tr><th>When</th><th>Stage</th><th>Q</th><th>Question</th><th>Student answers</th><th>Correct answer</th><th>Result</th><th>Hints</th><th>Secs</th></tr></thead><tbody>
      ${L.slice(-60).reverse().map((r) => `<tr><td>${new Date(r.t).toLocaleString()}</td><td>${esc(r.stage)}</td><td>${esc(r.id)}</td><td>${esc(r.prompt)}</td><td>${r.answers.map((a) => `<code>${esc(a)}</code>`).join(' → ')}</td><td><code>${esc(String(r.answer).replace(/\n/g, ' ⏎ '))}</code></td><td>${r.first ? '✅ first try' : r.solved && !r.saw ? '🟡 after retry/hint' : '📖 viewed solution'}</td><td>${r.hints}</td><td>${r.secs}</td></tr>`).join('') || '<tr><td colspan="9">No attempts yet.</td></tr>'}
      </tbody></table></div>`;
    const keyOpts = [['warm', 1, 'Warm-Up Quiz'], ...['easy', 'medium', 'hard'].flatMap((t) => [1, 2, 3].map((r) => [t, r, `${t[0].toUpperCase() + t.slice(1)} · Round ${r}`])), ...[1, 2, 3].map((r) => ['boss', r, `Boss · Battle ${r}`])];
    body.innerHTML = `<div class="row" style="justify-content:space-between"><h2 class="title" id="tTitle">🧑‍🏫 Teacher View</h2><div class="row noprint"><button class="btn white" id="tPrint">🖨️ Print</button><button class="btn" id="tClose">✕ Close</button></div></div>
      <p class="sub">For teachers and parents. Students do not see answers here unless an adult opens this view.</p>
      <div class="tabs noprint" role="tablist"><button class="btn white" role="tab" data-tab="report" aria-selected="${tab === 'report'}">📊 Student report</button><button class="btn white" role="tab" data-tab="key" aria-selected="${tab === 'key'}">🔑 Answer key + solutions</button><button class="btn white" role="tab" data-tab="reset" aria-selected="${tab === 'reset'}">⚙️ Reset</button></div>
      <div id="tPane"></div>`;
    const pane = $('#tPane');
    if (tab === 'report') pane.innerHTML = report;
    if (tab === 'key') {
      pane.innerHTML = `<label class="noprint"><b>Choose a set: </b><select id="kSel" style="font-size:18px;min-height:48px;border:3px solid var(--ink);border-radius:12px;padding:4px 8px">${keyOpts.map((o, k) => `<option value="${k}">${o[2]}</option>`).join('')}</select></label><div id="kList"></div>`;
      const drawKey = (k) => {
        const [t, r, name] = keyOpts[k];
        const list = t === 'warm' ? Q.warmupSet() : Q.makeRound(t, r);
        $('#kList').innerHTML = `<h3 style="margin-top:12px">${name} — ${list.length} questions</h3>` + list.map((q) => `<div class="key"><div class="row"><span class="tag">${esc(q.id)}</span><span class="tag" style="background:#fff">${esc(q.concept)}</span></div>
          <p><b>${esc(q.prompt)}</b></p>${q.code ? `<pre>${esc(q.code)}</pre>` : ''}${q.type === 'order' ? `<p>Lines given shuffled: ${q.shuffled.map((x) => `<code>${esc(q.lines[x].trim())}</code>`).join(' | ')}</p>` : ''}
          ${q.choices ? `<p>Options: ${q.choices.map((c) => `<code>${esc(c)}</code>`).join(' · ')}</p>` : ''}
          <p>✅ <b>Answer:</b> <code>${esc(q.answer).replace(/\n/g, '<br>')}</code></p>
          <p><b>Worked solution:</b></p><ol>${q.explain.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
          ${q.why ? `<p><b>Common misconceptions:</b></p><ul>${Object.entries(q.why).map(([a, m]) => `<li><code>${esc(a)}</code> — ${esc(m)}</li>`).join('')}</ul>` : ''}
          ${q.trace ? `<details><summary>Full trace table</summary>${traceTable(q.trace)}</details>` : ''}</div>`).join('');
      };
      $('#kSel').addEventListener('change', (e) => drawKey(+e.target.value)); drawKey(0);
    }
    if (tab === 'reset') {
      pane.innerHTML = `<p>Reset clears stars, missions, rounds and the attempt log on <b>this device</b>. You cannot undo it.</p><button class="btn pink" id="tReset">Reset all progress</button>`;
      $('#tReset').addEventListener('click', () => { if (confirm('Reset all Loop Quest progress on this device? You cannot undo this.')) { S = blank(); save(); hud(); closeOverlays(); go('start'); } });
    }
    $$('[data-tab]').forEach((b) => b.addEventListener('click', () => openTeacher(b.dataset.tab)));
    $('#tClose').addEventListener('click', closeOverlays);
    $('#tPrint').addEventListener('click', () => window.print());
    $('#tClose').focus();
  }
  function closeOverlays() { $$('.overlay.open').forEach((o) => o.classList.remove('open')); }

  // ======================================================
  // global controls
  // ======================================================
  function syncAudioUi() {
    const s = A.state;
    $('#musicBtn').setAttribute('aria-pressed', s.musicOn);
    $('#sfxBtn').setAttribute('aria-pressed', s.sfxOn); $('#sfxBtn').textContent = `🎵 Sound effects: ${s.sfxOn ? 'on' : 'off'}`;
    $('#voiceBtn').setAttribute('aria-pressed', s.voiceOn); $('#voiceBtn').textContent = `🗣️ Voice coach: ${s.voiceOn ? 'on' : 'off'}`;
    $('#vol').value = s.vol;
  }
  $('#musicBtn').addEventListener('click', async () => { if (!A.state.ready) { await A.init(); if (!A.state.musicOn) A.toggleMusic(); } else A.toggleMusic(); syncAudioUi(); });
  $('#sfxBtn').addEventListener('click', () => { A.toggleSfx(); syncAudioUi(); });
  $('#voiceBtn').addEventListener('click', () => { A.toggleVoice(); syncAudioUi(); });
  $('#vol').addEventListener('input', (e) => A.setVolume(+e.target.value));
  $('#replayBtn').addEventListener('click', () => { const w = $('#coach .words'); if (w) { speak(w.dataset.text, w); mood('talk', 3000); } });
  $('#focusBtn').addEventListener('click', (e) => { const on = document.body.classList.toggle('focus'); e.currentTarget.setAttribute('aria-pressed', on); A.whoosh(); });
  $('#homeBtn').addEventListener('click', () => go('map'));
  $('#moreBtn').addEventListener('click', (e) => { const m = $('#menu'); const open = m.classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', open); });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.more')) { $('#menu').classList.remove('open'); $('#moreBtn').setAttribute('aria-expanded', 'false'); }
    const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); go(g.dataset.go); }
  });
  $('#teacherBtn').addEventListener('click', () => { $('#menu').classList.remove('open'); openTeacher(); });
  $('#teacherLink').addEventListener('click', (e) => { e.preventDefault(); openTeacher(); });
  // first interaction anywhere unlocks audio (music on by default)
  const unlock = async () => { await A.init(); syncAudioUi(); document.removeEventListener('pointerdown', unlock); };
  document.addEventListener('pointerdown', unlock);

  syncAudioUi(); hud(); go('start');
})();
