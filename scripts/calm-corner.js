(function(){
  // -------------------------------------------------------------------
  // CALM CORNER: a short guided reset for an overthinking or ADHD mind, inside the game. Tap 🕯️ Calm, on any screen.
  //
  //   Today     a greeting, a big Check in button, the last seven days as dots (a day with a reset is filled: there is no streak to keep or lose), "Talk to Soel"
  //             (written replies, not an AI) and a Tiny start timer with Soel keeping watch.
  //   Check in  how does it feel (racing, looping, foggy, overwhelmed, steady) and how calm are you (1 to 5), then a routine matched to it, then rate again:
  //             "You came in at 3. You leave at 4. +1."
  //   Practice  the exercises on their own: Reset breath (two short breaths in, one long out), long breath out, 5-4-3-2-1, a brain dump with a lid, a minute of
  //             movement, a tiny start, the pause rule. Every step has a Next button, so nothing forces you to wait.
  //   Window    your week: the calm before and after, how many minutes you practised, a rough "window score" (the average calm you finished with this week, out of 100;
  //             a guide to your own trend, not a measurement), what states you check in with, and a weekly four-question self check (sleep, energy, focus, mood).
  //
  // It is a self-help tool, not therapy or medical advice, and it makes no promises about outcomes. Nothing here touches the game: no rewards, XP, gold or progress.
  // Privacy: the log and self checks are kept only in this browser (localStorage 'ct_calm_log' and 'ct_calm_checks'), are not part of the game save and are never sent
  // anywhere. What you type into the brain dump, a tiny step or the tiny-start box stays in memory for that session and is never written down.
  // A daily check-in reminder is in Settings (scripts/timed-reminders.js), off unless you turn it on.
  // Tune: STEPS, ROUTINES, PRACTICES, SOEL and VOICE below.
  // -------------------------------------------------------------------
  const KEY = 'ct_calm_log', CHECKS = 'ct_calm_checks';
  const STATES = [
    { id: 'racing',      icon: '⚡', name: 'Racing',         sub: 'wired, restless, heart going' },
    { id: 'looping',     icon: '🌀', name: 'Looping',        sub: 'overthinking, cannot switch off' },
    { id: 'foggy',       icon: '🌫️', name: 'Foggy or stuck', sub: 'heavy, cannot start' },
    { id: 'overwhelmed', icon: '😤', name: 'Overwhelmed',    sub: 'irritable, about to snap' },
    { id: 'steady',      icon: '🙂', name: 'Steady',         sub: 'fine, just need to start' }
  ];
  // step kinds: text, breath {cycles,inS,outS}, sigh {cycles}, write, input, timer {secs}, close (the "not tonight" box)
  const STEPS = {
    feet:     { k: 'text', t: 'Feet and seat', x: 'Notice where your body is touching something: your feet on the floor, your back on the chair. Press down a little. You are here, and this is now.' },
    paced:    { k: 'breath', t: 'Breathe with the circle', x: 'In through the nose, out slowly through the mouth. The breath out is longer than the breath in.', cycles: 8, inS: 4, outS: 6 },
    slower:   { k: 'breath', t: 'A little slower', x: 'Same again, with a longer breath out.', cycles: 6, inS: 4, outS: 8 },
    longout:  { k: 'breath', t: 'Long breath out', x: 'In through the nose, out slowly. Let the breath out be much longer.', cycles: 6, inS: 4, outS: 8 },
    sigh:     { k: 'sigh', t: 'Reset breath', x: 'Two short breaths in through your nose, then one long breath out through your mouth. The second breath in tops up the first.', cycles: 10 },
    letgo:    { k: 'text', t: 'Let go of the extras', x: 'Unclench your jaw. Drop your shoulders. Open your hands. Notice if anything feels even a little different.' },
    loop:     { k: 'text', t: 'This is a loop, not an emergency', x: 'Your mind is going round the same track. You do not have to solve it right now. You can get it out of your head first.' },
    dump:     { k: 'write', t: 'Get it out', x: 'Write whatever keeps looping, messy is fine. Nobody sees it and it is not saved.' },
    onething: { k: 'input', t: 'One small thing?', x: 'Is there one thing you could do about it today, even tiny? Write the smallest next step. Leave it blank if there is nothing to do.', key: 'tiny' },
    lid:      { k: 'close', t: 'The “not tonight” box', x: 'Everything else can wait. Put the lid on it: tap the button and what you wrote is cleared.' },
    ground:   { k: 'text', t: '5-4-3-2-1', x: 'Look around and name, quietly or out loud:\n5 things you can see\n4 things you can feel\n3 things you can hear\n2 things you can smell\n1 thing you can taste, or one slow breath.' },
    basics:   { k: 'text', t: 'Reset the basics', x: 'A few sips of water. A bit of light if you can. Sit or stand up straighter. These tiny things really do change how the next minute feels.' },
    move:     { k: 'timer', t: 'Move for a minute', x: 'Stand up. Roll your shoulders, stretch, walk around the room. Any movement counts.', secs: 60 },
    smallest: { k: 'input', t: 'The smallest start', x: 'What is one thing you could start in two minutes? Make it very small: “open the document”, “put one plate away”.', key: 'tiny' },
    start2:   { k: 'timer', t: 'Two-minute start', x: 'Begin, and keep going only until the timer ends. You are allowed to stop when it does.', secs: 120, useTiny: true },
    name:     { k: 'text', t: 'Name it', x: 'Say to yourself: “I am overwhelmed. I am not in danger.” Feelings this strong are loud and they pass.' },
    cool:     { k: 'text', t: 'Cool and ground', x: 'Cool water on your wrists or face, or press your feet hard into the floor for ten seconds. Your body settles faster than your thoughts do.' },
    pause:    { k: 'text', t: 'The pause rule', x: 'Nothing important has to be answered in the next twenty minutes. If you need to reply to someone, write it, wait, and send it after.' },
    firstHard:{ k: 'input', t: 'The first hard thing', x: 'What is the one thing you have been putting off? Write it down.', key: 'tiny' },
    smaller:  { k: 'text', t: 'Make it smaller', x: 'What is the first two-minute piece of it? Get it ready: open the file, take out the tool, put the phone face down.' }
  };
  const ROUTINES = {
    racing:      ['feet', 'paced', 'slower', 'letgo'],
    looping:     ['loop', 'dump', 'onething', 'lid', 'ground', 'start2'],
    foggy:       ['basics', 'move', 'smallest', 'start2'],
    overwhelmed: ['name', 'longout', 'cool', 'pause'],
    steady:      ['firstHard', 'smaller', 'start2']
  };
  // the library: each practice runs on its own, with a before and after rating
  const PRACTICES = [
    { id: 'sigh',   icon: '🌬️', name: 'Reset breath',        mins: 2, why: 'Two short breaths in, one long out. The quickest way to take the edge off.', steps: ['sigh'] },
    { id: 'long',   icon: '🫧', name: 'Long breath out',     mins: 3, why: 'Slow breathing with a longer breath out, for a racing body.', steps: ['paced', 'slower', 'letgo'] },
    { id: 'ground', icon: '🌿', name: '5-4-3-2-1 grounding', mins: 2, why: 'Use your senses to come back to the room.', steps: ['ground'] },
    { id: 'dump',   icon: '📦', name: 'Brain dump with a lid', mins: 4, why: 'Get a looping thought out, then close the box on it.', steps: ['loop', 'dump', 'onething', 'lid'] },
    { id: 'move',   icon: '🚶', name: 'Move for a minute',   mins: 1, why: 'A short movement break for a foggy or stuck mind.', steps: ['move'] },
    { id: 'tiny',   icon: '🎯', name: 'Tiny start',          mins: 3, why: 'Name one small thing and give it two minutes.', steps: ['smallest', 'start2'] },
    { id: 'pause',  icon: '⏸️', name: 'The pause rule',      mins: 2, why: 'For the moment before you snap or send.', steps: ['name', 'cool', 'pause'] }
  ];
  const VOICE = {
    breath: ['Soel breathes with you, slowly. He is very good at slow.', 'Nala is watching the sea from her tower. She is not in a hurry either.'],
    sigh: ['A long breath out is the part that does the work. Let it be longer than feels natural.'],
    write: ['Soel will not read it. He cannot read. He would still choose the sunny spot over your paperwork.'],
    input: ['Small is good. Small is the whole trick.'],
    timer: ['Soel keeps watch. You only have to do the one thing.'],
    text: ['Take your time. Soel is not going anywhere.'],
    close: ['Lid on. The box will keep.']
  };
  const LINES = [
    'Soel is asleep on your feet. That counts as company.',
    'Nala watches from her tower. She approves of short breaks.',
    'The lamp is lit. Come back any time.',
    'One small step is still a step.',
    'You did something kind for your own head. That is real work.'
  ];
  // "Talk to Soel": written replies, not an AI. Each is a short validating line, one practical idea and a practice to try
  const SOEL = [
    { q: 'I cannot stop thinking about something', a: ['That sounds exhausting. A loop like that is a tired mind going round and round, not a sign you are failing.', 'Try getting it out of your head and onto something you can close the lid on.'], p: 'dump' },
    { q: 'I cannot get started', a: ['Starting is the hard part, for a lot of people. The task is not the problem; the first step feels too big.', 'Shrink it until it is almost silly, and give it two minutes.'], p: 'tiny' },
    { q: 'I am about to snap', a: ['That is a lot of pressure. You do not have to act on it this second.', 'Give your body a moment before you give anyone your words.'], p: 'pause' },
    { q: 'My body feels wired', a: ['Your body is running fast. It can slow down, and it can do it quickly.', 'A long breath out tells it it is safe enough to ease off.'], p: 'sigh' },
    { q: 'I just need some company', a: ['Then I am here. Sit. I will keep watch.', 'When you are ready, one slow breath is a good place to begin.'], p: 'long' }
  ];
  const WINDOW_NOTE = 'The “window of tolerance” is a way to picture the zone where you can think and feel without being flooded or shut down. Racing and overwhelmed sit above it, foggy and stuck below. These short routines are practice at easing back toward it. It is a helpful picture, not a diagnosis.';
  const CHECK_FIELDS = [['sleep', 'Sleep'], ['energy', 'Energy'], ['focus', 'Focus'], ['mood', 'Mood']];

  // ---- private data, this browser only ----
  function load(key){ try { const a = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function store(key, a, cap){ try { localStorage.setItem(key, JSON.stringify(a.slice(-cap))); } catch (e) {} }
  const loadLog = function(){ return load(KEY); }, loadChecks = function(){ return load(CHECKS); };
  function dayStr(t){ const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function weekSummary(now){
    now = now || Date.now(); const log = loadLog(), days = [];
    for (let i = 6; i >= 0; i--) { const t = now - i * 86400000, key = dayStr(t), rows = log.filter(function(r){ return dayStr(r.t) === key; }); days.push({ key: key, label: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][new Date(t).getDay()], n: rows.length, today: i === 0, b: rows.length ? rows.reduce(function(a, r){ return a + r.b; }, 0) / rows.length : 0, a: rows.length ? rows.reduce(function(a, r){ return a + r.a; }, 0) / rows.length : 0 }); }
    const week = log.filter(function(r){ return now - r.t < 7 * 86400000; });
    const n = week.length, mix = {};
    week.forEach(function(r){ mix[r.s] = (mix[r.s] || 0) + 1; });
    return { days: days, n: n, change: n ? week.reduce(function(a, r){ return a + (r.a - r.b); }, 0) / n : 0, score: n ? Math.round(week.reduce(function(a, r){ return a + r.a; }, 0) / n * 20) : null, minutes: Math.round(week.reduce(function(a, r){ return a + (r.m || 0); }, 0)), mix: mix };
  }
  window.ctCalmDoneToday = function(){ return loadLog().some(function(r){ return dayStr(r.t) === dayStr(Date.now()); }); };   // read by the daily reminder

  // ---- the overlay ----
  const S = { tab: 'today', state: null, practice: null, before: 3, step: 0, timer: null, dump: '', tiny: '', after: 3, rid: 0, t0: 0, list: [] };
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pick(a){ return a[Math.floor(Math.random() * a.length)]; }
  function css(){
    if (document.getElementById('ctCalmStyle')) return;
    const s = document.createElement('style'); s.id = 'ctCalmStyle';
    s.textContent = '#ctCalm{position:fixed;inset:0;z-index:2300;background:radial-gradient(ellipse at 50% 20%,#14283f 0%,#0a1624 55%,#050b12 100%);color:#efe5cc;display:flex;flex-direction:column;font-family:inherit;}' +
      '#ctCalm .cc-top{display:flex;align-items:center;gap:10px;padding:10px 12px;border-bottom:1px solid rgba(232,197,71,.25);}' +
      '#ctCalm .cc-title{flex:1;font-family:Cinzel,Georgia,serif;color:var(--gold,#e8c547);font-size:1rem;}' +
      '#ctCalm .cc-body{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:18px 16px 24px;max-width:560px;width:100%;margin:0 auto;box-sizing:border-box;}' +
      '#ctCalm .cc-tabs{display:flex;border-top:1px solid rgba(232,197,71,.25);background:rgba(5,11,18,.9);padding:0 0 env(safe-area-inset-bottom) 60px;}' +   // clear of the floating home button
      
      '#ctCalm .cc-tabs button{flex:1;padding:12px 4px;background:none;border:0;color:inherit;font:inherit;font-size:.85rem;opacity:.7;cursor:pointer;} #ctCalm .cc-tabs button.on{opacity:1;color:var(--gold,#e8c547);border-top:2px solid var(--gold,#e8c547);margin-top:-1px;}' +
      '#ctCalm h2{font-family:Cinzel,Georgia,serif;font-weight:400;color:#f6efdc;font-size:1.35rem;margin:0 0 8px;line-height:1.25;}' +
      '#ctCalm p{line-height:1.55;margin:0 0 12px;white-space:pre-line;} #ctCalm .cc-sub{font-size:.8rem;opacity:.75;} #ctCalm .cc-voice{font-style:italic;font-size:.85rem;opacity:.7;}' +
      '#ctCalm .cc-btn{display:block;width:100%;box-sizing:border-box;text-align:left;margin:8px 0;padding:14px;border-radius:12px;border:1px solid rgba(232,197,71,.4);background:rgba(20,40,60,.85);color:inherit;font-size:1rem;cursor:pointer;}' +
      '#ctCalm .cc-btn small{display:block;opacity:.7;font-size:.78rem;margin-top:2px;}' +
      '#ctCalm .cc-btn.go{background:linear-gradient(160deg,#c9a23a,#8a6a1e);color:#14100a;border-color:#e8c547;text-align:center;font-weight:600;}' +
      '#ctCalm .cc-row{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0;} #ctCalm .cc-row .cc-btn{flex:1;min-width:30%;text-align:center;margin:0;padding:12px 6px;} #ctCalm .cc-row .cc-btn.on{background:#e8c547;color:#14100a;}' +
      '#ctCalm .cc-scale{flex-wrap:nowrap;} #ctCalm .cc-scale .cc-btn{min-width:0;}' +
      '#ctCalm textarea,#ctCalm input[type=text]{width:100%;box-sizing:border-box;min-height:5em;border-radius:10px;border:1px solid rgba(232,197,71,.4);background:rgba(5,11,18,.8);color:inherit;padding:10px;font:inherit;font-size:1rem;} #ctCalm input[type=text]{min-height:0;}' +
      '#ctCalm .cc-circle{width:min(62vw,240px);height:min(62vw,240px);border-radius:50%;margin:18px auto;display:flex;align-items:center;justify-content:center;text-align:center;padding:10px;box-sizing:border-box;background:radial-gradient(circle at 40% 35%,#f1d98a,#b8862b 60%,#5c3d12);color:#1a1208;font-size:1.05rem;transition:transform 1s ease-in-out;box-shadow:0 0 40px rgba(232,197,71,.3);}' +
      '#ctCalm .cc-checkin{width:min(52vw,190px);height:min(52vw,190px);margin:14px auto;border:0;cursor:pointer;font:inherit;font-size:1.25rem;font-weight:600;}' +
      '#ctCalm .cc-clock{font-size:2.6rem;text-align:center;margin:14px 0;font-variant-numeric:tabular-nums;color:#f1d98a;}' +
      '#ctCalm .cc-bars{display:flex;gap:6px;align-items:flex-end;height:90px;margin:10px 0;} #ctCalm .cc-bars div{flex:1;text-align:center;font-size:.7rem;opacity:.9;} #ctCalm .cc-bars i{display:inline-block;width:42%;border-radius:3px 3px 0 0;vertical-align:bottom;} #ctCalm .cc-bars .b{background:#5b6b82;} #ctCalm .cc-bars .a{background:#e8c547;}' +
      '#ctCalm .cc-dots{display:flex;justify-content:center;gap:10px;margin:6px 0 14px;} #ctCalm .cc-dots span{width:30px;text-align:center;font-size:.68rem;opacity:.85;} #ctCalm .cc-dots b{display:block;width:16px;height:16px;border-radius:50%;margin:0 auto 3px;border:1px solid rgba(232,197,71,.5);} #ctCalm .cc-dots b.on{background:#e8c547;} #ctCalm .cc-dots b.now{box-shadow:0 0 0 2px rgba(232,197,71,.35);}' +
      '#ctCalm .cc-stat{display:flex;gap:10px;margin:8px 0;} #ctCalm .cc-stat div{flex:1;border:1px solid rgba(232,197,71,.3);border-radius:12px;padding:12px;text-align:center;background:rgba(20,40,60,.6);} #ctCalm .cc-stat b{display:block;font-size:1.6rem;color:#f1d98a;font-family:Cinzel,Georgia,serif;font-weight:400;}' +
      '#ctCalm .cc-prog{font-size:.74rem;opacity:.65;margin-bottom:6px;} #ctCalm details{font-size:.82rem;opacity:.85;margin:12px 0;} #ctCalm summary{cursor:pointer;}' +
      '@media (prefers-reduced-motion:reduce){#ctCalm .cc-circle{transition:none;}}';
    document.head.appendChild(s);
  }
  function el(){ return document.getElementById('ctCalm'); }
  function body(html){ const b = el() && el().querySelector('.cc-body'); if (b) { b.innerHTML = html; b.scrollTop = 0; } }
  function tabs(){ const t = el() && el().querySelector('.cc-tabs'); if (t) [].forEach.call(t.children, function(b){ b.classList.toggle('on', b.dataset.tab === S.tab); }); }
  function stopTimer(){ if (S.timer) { clearInterval(S.timer); S.timer = null; } S.rid++; }
  window.ctCalmClose = function(){ stopTimer(); const e = el(); if (e) e.remove(); document.body.style.overflow = ''; S.dump = ''; S.tiny = ''; };
  window.ctCalmOpen = function(tab){
    css(); window.ctCalmClose();
    const e = document.createElement('div'); e.id = 'ctCalm'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Calm Corner');
    e.innerHTML = '<div class="cc-top"><button class="btn btn-small" type="button" onclick="ctCalmClose()" aria-label="Close">✕</button><div class="cc-title">🕯️ Calm Corner</div></div><div class="cc-body"></div>' +
      '<div class="cc-tabs" role="tablist"><button type="button" data-tab="today" onclick="ctCalmGo(\'today\')">🏠 Today</button><button type="button" data-tab="practice" onclick="ctCalmGo(\'practice\')">🧘 Practice</button><button type="button" data-tab="window" onclick="ctCalmGo(\'window\')">📈 Window</button></div>';
    document.body.appendChild(e); document.body.style.overflow = 'hidden';
    S.state = null; S.practice = null; S.before = 3; S.step = 0; S.dump = ''; S.tiny = ''; S.after = 3;
    window.ctCalmGo(typeof tab === 'string' ? tab : 'today');
  };
  window.ctCalmGo = function(tab){ stopTimer(); S.tab = tab; tabs(); (tab === 'practice' ? practiceTab : tab === 'window' ? windowTab : todayTab)(); };

  function scale(name, cur, fn){
    return '<div class="cc-row cc-scale" role="group" aria-label="' + esc(name) + '">' + [1, 2, 3, 4, 5].map(function(n){ return '<button type="button" class="cc-btn' + (n === cur ? ' on' : '') + '" onclick="' + fn + '(' + n + ')">' + n + '</button>'; }).join('') + '</div><div class="cc-row cc-sub" style="justify-content:space-between;margin:-4px 2px 8px;"><span>1 · tense</span><span>5 · calm</span></div>';
  }
  function dotsHtml(){
    const w = weekSummary();
    return '<div class="cc-dots" aria-label="Days with a reset this week">' + w.days.map(function(d){ return '<span><b class="' + (d.n ? 'on' : '') + (d.today ? ' now' : '') + '"></b>' + d.label + '</span>'; }).join('') + '</div>';
  }
  function greeting(){ const h = new Date().getHours(); return h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; }

  // ---- Today ----
  function todayTab(){
    const w = weekSummary();
    body('<h2>' + greeting() + ', San.</h2><p class="cc-sub">A few minutes, at your own pace. Not therapy or medical advice: just a short reset.</p>' +
      '<button type="button" class="cc-circle cc-checkin" onclick="ctCalmCheckIn()">Check in</button>' + dotsHtml() +
      '<p class="cc-sub" style="text-align:center">' + (w.n ? w.n + ' reset' + (w.n === 1 ? '' : 's') + ' this week. Every one counts, and a missed day costs nothing.' : 'No resets yet this week. Whenever you are ready.') + '</p>' +
      '<button type="button" class="cc-btn" onclick="ctCalmSoel()">🐈 <b>Talk to Soel</b><small>Pick what is on your mind. Written replies, not an AI.</small></button>' +
      '<button type="button" class="cc-btn" onclick="ctCalmBuddy()">🎯 <b>Start something with Soel</b><small>A timer, with company, for the thing you have been avoiding.</small></button>');
  }
  window.ctCalmCheckIn = function(){ S.practice = null; S.state = null; S.tab = 'today'; tabs(); checkIn(); };
  function checkIn(){
    body('<h2>How is it right now?</h2><p class="cc-sub">Pick what is closest.</p>' +
      STATES.map(function(s){ return '<button type="button" class="cc-btn" onclick="ctCalmPick(\'' + s.id + '\')">' + s.icon + ' <b>' + esc(s.name) + '</b><small>' + esc(s.sub) + '</small></button>'; }).join('') +
      '<p style="margin-top:14px">How calm are you right now?</p>' + scale('calm before', S.before, 'ctCalmBefore') +
      '<details><summary>What is the “window of tolerance”?</summary><p>' + esc(WINDOW_NOTE) + '</p></details>');
  }
  window.ctCalmBefore = function(n){ S.before = n; if (S.practice) practiceIntro(S.practice); else checkIn(); };
  window.ctCalmPick = function(id){ S.state = id; S.practice = null; S.list = (ROUTINES[id] || []).map(function(k){ return STEPS[k]; }); S.step = 0; S.t0 = Date.now(); runStep(); };

  // ---- Practice ----
  function practiceTab(){
    body('<h2>Practice</h2><p class="cc-sub">Any of these, on their own. Each takes a few minutes or less.</p>' +
      PRACTICES.map(function(p){ return '<button type="button" class="cc-btn" onclick="ctCalmPractice(\'' + p.id + '\')">' + p.icon + ' <b>' + esc(p.name) + '</b> · ' + p.mins + ' min<small>' + esc(p.why) + '</small></button>'; }).join(''));
  }
  window.ctCalmPractice = function(id){ S.practice = id; S.state = null; S.before = 3; practiceIntro(id); };
  function practiceIntro(id){
    const p = PRACTICES.find(function(x){ return x.id === id; }); if (!p) return;
    body('<h2>' + p.icon + ' ' + esc(p.name) + '</h2><p>' + esc(p.why) + '</p><p>How calm are you right now?</p>' + scale('calm before', S.before, 'ctCalmBefore') + '<button type="button" class="cc-btn go" onclick="ctCalmStart()">Start · about ' + p.mins + ' min</button>');
  }
  window.ctCalmStart = function(){ const p = PRACTICES.find(function(x){ return x.id === S.practice; }); if (!p) return; S.list = p.steps.map(function(k){ return STEPS[k]; }); S.step = 0; S.t0 = Date.now(); runStep(); };

  // ---- Talk to Soel (written, not an AI) ----
  window.ctCalmSoel = function(){
    body('<h2>🐈 Talk to Soel</h2><p class="cc-sub">What is on your mind? These are written replies, not an AI, and nothing you pick is saved.</p>' +
      SOEL.map(function(s, i){ return '<button type="button" class="cc-btn" onclick="ctCalmSoelSay(' + i + ')">' + esc(s.q) + '</button>'; }).join(''));
  };
  window.ctCalmSoelSay = function(i){
    const s = SOEL[i], p = PRACTICES.find(function(x){ return x.id === s.p; });
    body('<h2>🐈 Soel</h2>' + s.a.map(function(l){ return '<p>' + esc(l) + '</p>'; }).join('') + '<button type="button" class="cc-btn go" onclick="ctCalmPractice(\'' + p.id + '\')">Try: ' + esc(p.name) + ' · ' + p.mins + ' min</button><button type="button" class="cc-btn" style="text-align:center" onclick="ctCalmSoel()">Something else</button>');
  };

  // ---- Start something, with company ----
  window.ctCalmBuddy = function(){
    body('<h2>🎯 Start something with Soel</h2><p>What is the one thing? Make it as small as you can.</p><input type="text" id="ccBuddy" aria-label="The one thing" maxlength="140" value="' + esc(S.tiny) + '">' +
      '<p style="margin-top:12px">For how long?</p><div class="cc-row"><button type="button" class="cc-btn" onclick="ctCalmBuddyGo(2)">2 min</button><button type="button" class="cc-btn" onclick="ctCalmBuddyGo(5)">5 min</button><button type="button" class="cc-btn" onclick="ctCalmBuddyGo(10)">10 min</button></div>');
    const t = document.getElementById('ccBuddy'); if (t) t.oninput = function(){ S.tiny = t.value; };
  };
  window.ctCalmBuddyGo = function(mins){
    stopTimer(); const id = ++S.rid; let left = mins * 60; const total = left; S.t0 = Date.now(); S.practice = 'tiny'; S.state = null; S.before = 3;
    body('<h2>' + esc(S.tiny || 'Your one thing') + '</h2><div class="cc-clock" id="ccClock" role="timer">' + clock(left) + '</div><p class="cc-voice" id="ccVoice">' + esc(VOICE.timer[0]) + '</p><button type="button" class="cc-btn" style="text-align:center" onclick="ctCalmBuddyEnd()">I am done</button>');
    S.timer = setInterval(function(){
      if (id !== S.rid) return; left--; const k = document.getElementById('ccClock'); if (k) k.textContent = clock(Math.max(0, left));
      if (left <= 0) { clearInterval(S.timer); S.timer = null; try { if (navigator.vibrate) navigator.vibrate(150); } catch (e) {} body('<h2>Time.</h2><p>' + mins + ' minutes with it. Stop here, or keep going: your choice.</p><button type="button" class="cc-btn go" onclick="ctCalmBuddyGo(5)">Keep going: 5 more</button><button type="button" class="cc-btn" style="text-align:center" onclick="ctCalmBuddyEnd()">I am done</button>'); }
    }, 1000);
  };
  window.ctCalmBuddyEnd = function(){ stopTimer(); S.list = []; finish(); };

  // ---- the step runner ----
  function nav(last){ return '<button type="button" class="cc-btn go" onclick="ctCalmNext()">' + (last ? 'Finish' : 'Next') + '</button><button type="button" class="cc-btn" style="text-align:center" onclick="ctCalmBack()">Back</button>'; }
  function runStep(){
    stopTimer();
    const st = S.list[S.step]; if (!st) { finish(); return; }
    const last = S.step === S.list.length - 1, head = '<div class="cc-prog">Step ' + (S.step + 1) + ' of ' + S.list.length + '</div><h2>' + esc(st.t) + '</h2>';
    const voice = '<p class="cc-voice">' + esc(pick(VOICE[st.k === 'sigh' ? 'sigh' : VOICE[st.k] ? st.k : 'text'])) + '</p>';
    if (st.k === 'text') body(head + '<p>' + esc(st.x) + '</p>' + voice + nav(last));
    else if (st.k === 'write') { body(head + '<p>' + esc(st.x) + '</p><textarea id="ccDump" aria-label="Brain dump" placeholder="Whatever is looping...">' + esc(S.dump) + '</textarea>' + voice + nav(last)); const t = document.getElementById('ccDump'); if (t) t.oninput = function(){ S.dump = t.value; }; }
    else if (st.k === 'input') { body(head + '<p>' + esc(st.x) + '</p><input type="text" id="ccTiny" aria-label="Your answer" maxlength="140" value="' + esc(S.tiny) + '">' + voice + nav(last)); const t = document.getElementById('ccTiny'); if (t) t.oninput = function(){ S.tiny = t.value; }; }
    else if (st.k === 'close') body(head + '<p>' + esc(st.x) + '</p><button type="button" class="cc-btn" style="text-align:center" onclick="ctCalmLid()">📦 Close the box</button>' + voice + nav(last));
    else if (st.k === 'breath' || st.k === 'sigh') breath(st, head, last);
    else if (st.k === 'timer') timer(st, head, last);
  }
  window.ctCalmLid = function(){ S.dump = ''; const t = document.getElementById('ccDump'); if (t) t.value = ''; if (typeof toast === 'function') toast('📦 The lid is on. It will keep until tomorrow.', 2600); };
  window.ctCalmNext = function(){ S.step++; runStep(); };
  window.ctCalmBack = function(){ if (S.step > 0) { S.step--; runStep(); } else { stopTimer(); if (S.practice) practiceIntro(S.practice); else checkIn(); } };

  function breath(st, head, last){
    // a plain breath is in and out; the reset breath is two short breaths in and one long out
    const phases = st.k === 'sigh' ? [{ t: 'Breathe in', s: 2, z: 1.15 }, { t: 'and a little more', s: 2, z: 1.3 }, { t: 'Long breath out', s: 6, z: .8 }] : [{ t: 'Breathe in', s: st.inS, z: 1.28 }, { t: 'Breathe out', s: st.outS, z: .82 }];
    body(head + '<p>' + esc(st.x) + '</p><div class="cc-circle" id="ccCircle" role="timer" aria-live="polite">Ready</div><p class="cc-sub" id="ccRound" style="text-align:center"></p><p class="cc-voice">' + esc(pick(VOICE[st.k === 'sigh' ? 'sigh' : 'breath'])) + '</p>' + nav(last));
    const c = document.getElementById('ccCircle'), r = document.getElementById('ccRound'), id = ++S.rid, reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let cycle = 0, pi = 0, left = phases[0].s, started = false;
    function paint(){
      if (id !== S.rid || !c) return; const ph = phases[pi];
      c.textContent = ph.t + ' · ' + left;
      if (!reduce) c.style.transitionDuration = ph.s + 's';
      c.style.transform = 'scale(' + ph.z + ')';
      r.textContent = 'Round ' + (cycle + 1) + ' of ' + st.cycles;
    }
    setTimeout(function(){ if (id === S.rid) { started = true; paint(); } }, 400);
    S.timer = setInterval(function(){
      if (!started || id !== S.rid) return;
      left--;
      if (left <= 0) {
        pi++;
        if (pi >= phases.length) { pi = 0; cycle++; if (cycle >= st.cycles) { clearInterval(S.timer); S.timer = null; c.textContent = 'Well done. Notice how you feel.'; c.style.transform = 'scale(1)'; r.textContent = ''; return; } }
        left = phases[pi].s;
      }
      paint();
    }, 1000);
  }
  function timer(st, head, last){
    const tiny = st.useTiny && S.tiny ? '<p><b>' + esc(S.tiny) + '</b></p>' : '';
    body(head + '<p>' + esc(st.x) + '</p>' + tiny + '<div class="cc-clock" id="ccClock" role="timer">' + clock(st.secs) + '</div><button type="button" class="cc-btn" style="text-align:center" id="ccGo">▶ Start the timer</button><p class="cc-voice">' + esc(pick(VOICE.timer)) + '</p>' + nav(last));
    const id = ++S.rid; let left = st.secs;
    document.getElementById('ccGo').onclick = function(){
      this.disabled = true; this.textContent = 'Running...';
      S.timer = setInterval(function(){
        if (id !== S.rid) return; left--; const k = document.getElementById('ccClock'); if (k) k.textContent = clock(Math.max(0, left));
        if (left <= 0) { clearInterval(S.timer); S.timer = null; if (k) k.textContent = 'Time. Stop or keep going: your choice.'; try { if (navigator.vibrate) navigator.vibrate(120); } catch (e) {} }
      }, 1000);
    };
  }
  function clock(s){ return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

  // ---- after: rate again, "you came in at 3, you leave at 4" ----
  function finish(){
    stopTimer();
    body('<h2>How calm are you now?</h2><p class="cc-sub">Same scale as before. Any number is fine.</p>' + scale('calm after', S.after, 'ctCalmAfter') + '<button type="button" class="cc-btn go" onclick="ctCalmSave()">Done</button>');
  }
  window.ctCalmAfter = function(n){ S.after = n; finish(); };
  window.ctCalmSave = function(){
    const log = loadLog(), mins = Math.min(30, Math.round((Date.now() - (S.t0 || Date.now())) / 6000) / 10);
    log.push({ t: Date.now(), s: S.state || S.practice || 'tiny', b: S.before, a: S.after, m: mins, k: S.state ? 'checkin' : 'practice' }); store(KEY, log, 200);
    const again = S.practice, cameIn = S.before, leave = S.after; S.dump = ''; S.tiny = '';
    const d = leave - cameIn, msg = d > 0 ? 'A bit steadier than when you started.' : d === 0 ? 'The number did not move, and that is okay. You still took a pause.' : 'Still tough right now. That is okay: a reset is not a cure. Be kind to yourself, and if it stays heavy, talk to someone you trust or a professional.';
    const w = weekSummary();
    body('<h2>Practice complete</h2><div class="cc-stat"><div>You came in at<b>' + cameIn + '</b></div><div>You leave at<b>' + leave + '</b></div><div>Change<b>' + (d > 0 ? '+' : '') + d + '</b></div></div><p>' + esc(msg) + '</p><p class="cc-voice">' + esc(pick(LINES)) + '</p>' +
      '<p class="cc-sub">' + w.n + ' reset' + (w.n === 1 ? '' : 's') + ' this week.</p>' +
      '<button type="button" class="cc-btn" onclick="' + (again ? "ctCalmPractice('" + again + "')" : 'ctCalmCheckIn()') + '">↻ Repeat</button><button type="button" class="cc-btn go" onclick="ctCalmClose()">Back to the game</button>');
    S.practice = null; S.state = null;
  };

  // ---- Window: your week ----
  function weekHtml(){
    const w = weekSummary();
    if (!w.n) return '<p>No resets yet this week. That is fine; they will show here, privately, on this device.</p>';
    const bars = w.days.map(function(d){ return '<div>' + (d.n ? '<i class="b" style="height:' + Math.round(d.b / 5 * 70) + 'px" title="before"></i><i class="a" style="height:' + Math.round(d.a / 5 * 70) + 'px" title="after"></i>' : '<i style="height:2px;background:#33425a"></i>') + '<br>' + d.label + '</div>'; }).join('');
    return '<div class="cc-bars">' + bars + '</div><p class="cc-sub">Grey is how calm you felt before, gold is after, on days you did a reset. Some days the number does not move. That is information, not failure.</p>';
  }
  function windowTab(){
    const w = weekSummary(), checks = loadChecks(), last = checks[checks.length - 1], due = !last || Date.now() - last.t > 7 * 86400000;
    const mix = STATES.filter(function(s){ return w.mix[s.id]; }).map(function(s){ return s.icon + ' ' + s.name + ' ×' + w.mix[s.id]; }).join(' · ');
    body('<h2>Your window</h2><div class="cc-stat"><div>Window score<b>' + (w.score == null ? '·' : w.score) + '</b></div><div>Minutes<b>' + w.minutes + '</b></div><div>Resets<b>' + w.n + '</b></div></div>' +
      '<p class="cc-sub">The score is the average calm you finished with this week, out of 100. It is a rough guide to your own trend, not a measurement of anything medical.</p>' + weekHtml() +
      (mix ? '<p class="cc-sub">What you checked in with: ' + esc(mix) + '</p>' : '') +
      '<h2 style="margin-top:18px">Weekly self check</h2>' + (last ? '<p class="cc-sub">Last time (' + new Date(last.t).toLocaleDateString() + '): ' + CHECK_FIELDS.map(function(f){ return f[1] + ' ' + last[f[0]]; }).join(' · ') + '</p>' : '') +
      (due ? '<p>How has the past week been? 1 is rough, 5 is good.</p>' + CHECK_FIELDS.map(function(f){ return '<p style="margin:8px 0 0">' + f[1] + '</p><div class="cc-row cc-scale" data-f="' + f[0] + '">' + [1, 2, 3, 4, 5].map(function(n){ return '<button type="button" class="cc-btn' + (n === 3 ? ' on' : '') + '" onclick="ctCalmCheckPick(\'' + f[0] + '\',' + n + ')">' + n + '</button>'; }).join('') + '</div>'; }).join('') + '<button type="button" class="cc-btn go" onclick="ctCalmCheckSave()">Save this week</button>' : '<p class="cc-sub">Done for this week. It opens again in a few days.</p>') +
      '<details><summary>What is the “window of tolerance”?</summary><p>' + esc(WINDOW_NOTE) + '</p></details>' +
      '<button type="button" class="cc-btn" onclick="ctCalmClear()">Clear all my calm data</button>');
  }
  const picks = {};
  window.ctCalmCheckPick = function(f, n){ picks[f] = n; const row = document.querySelector('#ctCalm .cc-scale[data-f="' + f + '"]'); if (row) [].forEach.call(row.children, function(b, i){ b.classList.toggle('on', i + 1 === n); }); };
  window.ctCalmCheckSave = function(){
    const rec = { t: Date.now() }; CHECK_FIELDS.forEach(function(f){ rec[f[0]] = picks[f[0]] || 3; }); picks.sleep = picks.energy = picks.focus = picks.mood = undefined;
    const a = loadChecks(); a.push(rec); store(CHECKS, a, 52); windowTab();
  };
  window.ctCalmClear = function(){ try { localStorage.removeItem(KEY); localStorage.removeItem(CHECKS); } catch (e) {} if (el()) window.ctCalmGo(S.tab || 'today'); };

  // ---- the doorway: a button in the quick-settings bar (every screen) and in Settings ----
  function mount(){
    const bar = document.querySelector('.ct-bottom-settings');
    if (bar && !document.getElementById('ctCalmBtn')) { const b = document.createElement('button'); b.id = 'ctCalmBtn'; b.className = 'ct-settings-shortcut'; b.type = 'button'; b.textContent = '🕯️ Calm'; b.onclick = function(){ window.ctCalmOpen(); }; bar.appendChild(b); }
  }
  const oldSettings = window.showSettings;
  if (typeof oldSettings === 'function') window.showSettings = function(){
    const r = oldSettings.apply(this, arguments);
    try {
      const diff = document.getElementById('landingDifficultyEdit');
      if (diff && !document.getElementById('ctCalmSettingsBtn')) {
        const b = document.createElement('button'); b.id = 'ctCalmSettingsBtn'; b.type = 'button'; b.className = 'btn btn-small'; b.style.justifySelf = 'start'; b.textContent = '🕯️ Open Calm Corner';
        b.onclick = function(){ if (typeof closeModal === 'function') closeModal(); setTimeout(function(){ window.ctCalmOpen(); }, 150); };
        const diffLabel = diff.previousElementSibling; diff.parentNode.insertBefore(b, diffLabel || diff);
      }
    } catch (e) {}
    return r;
  };
  document.addEventListener('DOMContentLoaded', mount); mount(); setInterval(mount, 2500);

  window.ctCalm = { STATES: STATES, STEPS: STEPS, ROUTINES: ROUTINES, PRACTICES: PRACTICES, SOEL: SOEL, weekSummary: weekSummary, loadLog: loadLog, loadChecks: loadChecks, KEY: KEY, CHECKS: CHECKS };
})();
