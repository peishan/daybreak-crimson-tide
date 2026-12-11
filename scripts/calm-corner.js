(function(){
  // -------------------------------------------------------------------
  // CALM CORNER: a short guided reset for an overthinking or ADHD mind, inside the game. About 3 to 7 minutes, whenever you tap 🕯️ Calm.
  //
  //   1. Check in: how does it feel right now (racing, looping, foggy, overwhelmed, steady) and how calm are you (1 to 5).
  //   2. A routine matched to that, made of ordinary, well-known skills: paced breathing with a longer breath out, a brain dump you can close the lid on, the 5-4-3-2-1
  //      grounding exercise, a small movement break, and a 2-minute "tiny start" timer for getting going on one thing. Every step has a Next button: nothing forces you to wait.
  //   3. Rate again. The result goes in a small private log (last 7 days: before and after), with no streaks and nothing to lose by skipping a day.
  //
  // It is a self-help tool, not therapy or medical advice, and it makes no promises about outcomes. Nothing here touches the game: no rewards, XP, gold or progress.
  // Privacy: the log is kept only in this browser (localStorage 'ct_calm_log'), is not part of the game save and is never sent anywhere. What you type into the brain dump
  // or a tiny step stays in memory for that session and is never written down.
  // Tune: ROUTINES, LINES and the breathing timings below.
  // -------------------------------------------------------------------
  const KEY = 'ct_calm_log';
  const STATES = [
    { id: 'racing',      icon: '⚡', name: 'Racing',        sub: 'wired, restless, heart going' },
    { id: 'looping',     icon: '🌀', name: 'Looping',       sub: 'overthinking, cannot switch off' },
    { id: 'foggy',       icon: '🌫️', name: 'Foggy or stuck', sub: 'heavy, cannot start' },
    { id: 'overwhelmed', icon: '😤', name: 'Overwhelmed',   sub: 'irritable, about to snap' },
    { id: 'steady',      icon: '🙂', name: 'Steady',        sub: 'fine, just need to start' }
  ];
  // step kinds: text, breath {cycles,inS,outS}, write, input, timer {secs}, close (the "not tonight" box)
  const ROUTINES = {
    racing: [
      { k: 'text', t: 'Feet and seat', x: 'Notice where your body is touching something: your feet on the floor, your back on the chair. Press down a little. You are here, and this is now.' },
      { k: 'breath', t: 'Breathe with the circle', x: 'In through the nose, out slowly through the mouth. The breath out is longer than the breath in.', cycles: 8, inS: 4, outS: 6 },
      { k: 'breath', t: 'A little slower', x: 'Same again, with a longer breath out.', cycles: 6, inS: 4, outS: 8 },
      { k: 'text', t: 'Let go of the extras', x: 'Unclench your jaw. Drop your shoulders. Open your hands. Notice if anything feels even a little different.' }
    ],
    looping: [
      { k: 'text', t: 'This is a loop, not an emergency', x: 'Your mind is going round the same track. You do not have to solve it right now. You can get it out of your head first.' },
      { k: 'write', t: 'Get it out', x: 'Write whatever keeps looping, messy is fine. Nobody sees it and it is not saved.' },
      { k: 'input', t: 'One small thing?', x: 'Is there one thing you could do about it today, even tiny? Write the smallest next step. Leave it blank if there is nothing to do.', key: 'tiny' },
      { k: 'close', t: 'The “not tonight” box', x: 'Everything else can wait. Put the lid on it: tap the button and what you wrote is cleared.' },
      { k: 'text', t: '5-4-3-2-1', x: 'Look around and name, quietly or out loud:\n5 things you can see\n4 things you can feel\n3 things you can hear\n2 things you can smell\n1 thing you can taste, or one slow breath.' },
      { k: 'timer', t: 'Two-minute start', x: 'If you wrote a small step, give it two minutes. Only two. You are allowed to stop when the timer ends.', secs: 120, useTiny: true }
    ],
    foggy: [
      { k: 'text', t: 'Reset the basics', x: 'A few sips of water. A bit of light if you can. Sit or stand up straighter. These tiny things really do change how the next minute feels.' },
      { k: 'timer', t: 'Move for a minute', x: 'Stand up. Roll your shoulders, stretch, walk around the room. Any movement counts.', secs: 60 },
      { k: 'input', t: 'The smallest start', x: 'What is one thing you could start in two minutes? Make it very small: “open the document”, “put one plate away”.', key: 'tiny' },
      { k: 'timer', t: 'Two-minute start', x: 'Begin, and keep going only until the timer ends.', secs: 120, useTiny: true }
    ],
    overwhelmed: [
      { k: 'text', t: 'Name it', x: 'Say to yourself: “I am overwhelmed. I am not in danger.” Feelings this strong are loud and they pass.' },
      { k: 'breath', t: 'Long breath out', x: 'In through the nose, out slowly. Let the breath out be much longer.', cycles: 6, inS: 4, outS: 8 },
      { k: 'text', t: 'Cool and ground', x: 'Cool water on your wrists or face, or press your feet hard into the floor for ten seconds. Your body settles faster than your thoughts do.' },
      { k: 'text', t: 'The pause rule', x: 'Nothing important has to be answered in the next twenty minutes. If you need to reply to someone, write it, wait, and send it after.' }
    ],
    steady: [
      { k: 'input', t: 'The first hard thing', x: 'What is the one thing you have been putting off? Write it down.', key: 'tiny' },
      { k: 'text', t: 'Make it smaller', x: 'What is the first two-minute piece of it? Get it ready: open the file, take out the tool, put the phone face down.' },
      { k: 'timer', t: 'Two-minute start', x: 'Start now. Soel keeps watch while you do.', secs: 120, useTiny: true }
    ]
  };
  const LINES = [
    'Soel is asleep on your feet. That counts as company.',
    'Nala watches from her tower. She approves of short breaks.',
    'The lamp is lit. Come back any time.',
    'One small step is still a step.',
    'You did something kind for your own head. That is real work.'
  ];
  const WINDOW_NOTE = 'The “window of tolerance” is a way to picture the zone where you can think and feel without being flooded or shut down. Racing and overwhelmed sit above it, foggy and stuck below. These short routines are practice at easing back toward it. It is a helpful picture, not a diagnosis.';

  // ---- private log, this browser only ----
  function loadLog(){ try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function saveLog(a){ try { localStorage.setItem(KEY, JSON.stringify(a.slice(-120))); } catch (e) {} }
  function dayStr(t){ const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function weekSummary(now){
    now = now || Date.now(); const log = loadLog(), days = [];
    for (let i = 6; i >= 0; i--) { const t = now - i * 86400000, key = dayStr(t), rows = log.filter(function(r){ return dayStr(r.t) === key; }); days.push({ key: key, label: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][new Date(t).getDay()], n: rows.length, b: rows.length ? rows.reduce(function(a, r){ return a + r.b; }, 0) / rows.length : 0, a: rows.length ? rows.reduce(function(a, r){ return a + r.a; }, 0) / rows.length : 0 }); }
    const week = log.filter(function(r){ return now - r.t < 7 * 86400000; });
    return { days: days, n: week.length, change: week.length ? week.reduce(function(a, r){ return a + (r.a - r.b); }, 0) / week.length : 0 };
  }

  // ---- the overlay ----
  const S = { state: null, before: 3, step: 0, timer: null, dump: '', tiny: '', after: 3, rid: 0 };
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function css(){
    if (document.getElementById('ctCalmStyle')) return;
    const s = document.createElement('style'); s.id = 'ctCalmStyle';
    s.textContent = '#ctCalm{position:fixed;inset:0;z-index:2300;background:radial-gradient(ellipse at 50% 20%,#14283f 0%,#0a1624 55%,#050b12 100%);color:#efe5cc;display:flex;flex-direction:column;font-family:inherit;}' +
      '#ctCalm .cc-top{display:flex;align-items:center;gap:10px;padding:10px 12px;border-bottom:1px solid rgba(232,197,71,.25);}' +
      '#ctCalm .cc-title{flex:1;font-family:Cinzel,Georgia,serif;color:var(--gold,#e8c547);font-size:1rem;}' +
      '#ctCalm .cc-body{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:18px 16px 32px;max-width:560px;width:100%;margin:0 auto;box-sizing:border-box;}' +
      '#ctCalm h2{font-family:Cinzel,Georgia,serif;font-weight:400;color:#f6efdc;font-size:1.35rem;margin:0 0 8px;line-height:1.25;}' +
      '#ctCalm p{line-height:1.55;margin:0 0 12px;white-space:pre-line;}' +
      '#ctCalm .cc-sub{font-size:.8rem;opacity:.75;}' +
      '#ctCalm .cc-btn{display:block;width:100%;box-sizing:border-box;text-align:left;margin:8px 0;padding:14px;border-radius:12px;border:1px solid rgba(232,197,71,.4);background:rgba(20,40,60,.85);color:inherit;font-size:1rem;cursor:pointer;}' +
      '#ctCalm .cc-btn small{display:block;opacity:.7;font-size:.78rem;margin-top:2px;}' +
      '#ctCalm .cc-btn.go{background:linear-gradient(160deg,#c9a23a,#8a6a1e);color:#14100a;border-color:#e8c547;text-align:center;font-weight:600;}' +
      '#ctCalm .cc-row{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0;}' +
      '#ctCalm .cc-row .cc-btn{flex:1;min-width:30%;text-align:center;margin:0;padding:12px 6px;}' +
      '#ctCalm .cc-row .cc-btn.on{background:#e8c547;color:#14100a;}' +
      '#ctCalm .cc-scale{flex-wrap:nowrap;} #ctCalm .cc-scale .cc-btn{min-width:0;}' +
      '#ctCalm textarea,#ctCalm input[type=text]{width:100%;box-sizing:border-box;min-height:5em;border-radius:10px;border:1px solid rgba(232,197,71,.4);background:rgba(5,11,18,.8);color:inherit;padding:10px;font:inherit;font-size:1rem;}' +
      '#ctCalm input[type=text]{min-height:0;}' +
      '#ctCalm .cc-circle{width:min(62vw,240px);height:min(62vw,240px);border-radius:50%;margin:18px auto;display:flex;align-items:center;justify-content:center;text-align:center;background:radial-gradient(circle at 40% 35%,#f1d98a,#b8862b 60%,#5c3d12);color:#1a1208;font-size:1.05rem;transition:transform 1s ease-in-out;box-shadow:0 0 40px rgba(232,197,71,.3);}' +
      '#ctCalm .cc-clock{font-size:2.6rem;text-align:center;margin:14px 0;font-variant-numeric:tabular-nums;color:#f1d98a;}' +
      '#ctCalm .cc-bars{display:flex;gap:6px;align-items:flex-end;height:90px;margin:10px 0;}' +
      '#ctCalm .cc-bars div{flex:1;text-align:center;font-size:.7rem;opacity:.9;} #ctCalm .cc-bars i{display:inline-block;width:42%;border-radius:3px 3px 0 0;vertical-align:bottom;} #ctCalm .cc-bars .b{background:#5b6b82;} #ctCalm .cc-bars .a{background:#e8c547;}' +
      '#ctCalm .cc-prog{font-size:.74rem;opacity:.65;margin-bottom:6px;}' +
      '#ctCalm details{font-size:.82rem;opacity:.85;margin:12px 0;} #ctCalm summary{cursor:pointer;}' +
      '@media (prefers-reduced-motion:reduce){#ctCalm .cc-circle{transition:none;}}';
    document.head.appendChild(s);
  }
  function el(){ return document.getElementById('ctCalm'); }
  function body(html){ const b = el() && el().querySelector('.cc-body'); if (b) { b.innerHTML = html; b.scrollTop = 0; } }
  function stopTimer(){ if (S.timer) { clearInterval(S.timer); S.timer = null; } S.rid++; }
  window.ctCalmClose = function(){ stopTimer(); const e = el(); if (e) e.remove(); document.body.style.overflow = ''; S.dump = ''; S.tiny = ''; };
  window.ctCalmOpen = function(){
    css(); window.ctCalmClose();
    const e = document.createElement('div'); e.id = 'ctCalm'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Calm Corner');
    e.innerHTML = '<div class="cc-top"><button class="btn btn-small" type="button" onclick="ctCalmClose()" aria-label="Close">✕</button><div class="cc-title">🕯️ Calm Corner</div></div><div class="cc-body"></div>';
    document.body.appendChild(e); document.body.style.overflow = 'hidden';
    S.state = null; S.before = 3; S.step = 0; S.dump = ''; S.tiny = ''; S.after = 3;
    checkIn();
  };

  function scale(name, cur, fn){
    return '<div class="cc-row cc-scale" role="group" aria-label="' + esc(name) + '">' + [1, 2, 3, 4, 5].map(function(n){ return '<button type="button" class="cc-btn' + (n === cur ? ' on' : '') + '" onclick="' + fn + '(' + n + ')">' + n + '</button>'; }).join('') + '</div><div class="cc-row cc-sub" style="justify-content:space-between;margin:-4px 2px 8px;"><span>1 · tense</span><span>5 · calm</span></div>';
  }
  function checkIn(){
    body('<h2>How is it right now?</h2><p class="cc-sub">A few minutes, at your own pace. Pick what is closest. Not therapy or medical advice: just a short reset.</p>' +
      STATES.map(function(s){ return '<button type="button" class="cc-btn' + (S.state === s.id ? ' on' : '') + '" onclick="ctCalmPick(\'' + s.id + '\')">' + s.icon + ' <b>' + esc(s.name) + '</b><small>' + esc(s.sub) + '</small></button>'; }).join('') +
      '<p style="margin-top:14px">How calm are you right now?</p>' + scale('calm before', S.before, 'ctCalmBefore') +
      '<details><summary>What is the “window of tolerance”?</summary><p>' + esc(WINDOW_NOTE) + '</p></details>' +
      '<details><summary>Your week</summary>' + weekHtml() + '</details>');
  }
  window.ctCalmBefore = function(n){ S.before = n; if (!S.state) { checkIn(); return; } checkIn(); };
  window.ctCalmPick = function(id){ S.state = id; S.step = 0; runStep(); };

  function weekHtml(){
    const w = weekSummary();
    if (!w.n) return '<p>No resets yet this week. That is fine; they will show here, privately, on this device.</p>';
    const bars = w.days.map(function(d){ return '<div>' + (d.n ? '<i class="b" style="height:' + Math.round(d.b / 5 * 70) + 'px" title="before"></i><i class="a" style="height:' + Math.round(d.a / 5 * 70) + 'px" title="after"></i>' : '<i style="height:2px;background:#33425a"></i>') + '<br>' + d.label + '</div>'; }).join('');
    return '<div class="cc-bars">' + bars + '</div><p class="cc-sub">Grey is how calm you felt before, gold is after, on days you did a reset. ' + w.n + ' reset' + (w.n === 1 ? '' : 's') + ' this week, average change ' + (w.change >= 0 ? '+' : '') + w.change.toFixed(1) + '. Some days the number does not move. That is information, not failure.</p>' +
      '<button type="button" class="cc-btn" onclick="ctCalmClear()">Clear my log</button>';
  }
  window.ctCalmClear = function(){ try { localStorage.removeItem(KEY); } catch (e) {} checkIn(); };

  function steps(){ return ROUTINES[S.state] || []; }
  function nav(last){
    return '<button type="button" class="cc-btn go" onclick="ctCalmNext()">' + (last ? 'Finish' : 'Next') + '</button><button type="button" class="cc-btn" style="text-align:center" onclick="ctCalmBack()">Back</button>';
  }
  function runStep(){
    stopTimer();
    const list = steps(), st = list[S.step]; if (!st) { finish(); return; }
    const last = S.step === list.length - 1, head = '<div class="cc-prog">Step ' + (S.step + 1) + ' of ' + list.length + '</div><h2>' + esc(st.t) + '</h2>';
    if (st.k === 'text') body(head + '<p>' + esc(st.x) + '</p>' + nav(last));
    else if (st.k === 'write') { body(head + '<p>' + esc(st.x) + '</p><textarea id="ccDump" aria-label="Brain dump" placeholder="Whatever is looping...">' + esc(S.dump) + '</textarea>' + nav(last)); const t = document.getElementById('ccDump'); if (t) t.oninput = function(){ S.dump = t.value; }; }
    else if (st.k === 'input') { body(head + '<p>' + esc(st.x) + '</p><input type="text" id="ccTiny" aria-label="Your answer" maxlength="140" value="' + esc(S.tiny) + '">' + nav(last)); const t = document.getElementById('ccTiny'); if (t) t.oninput = function(){ S.tiny = t.value; }; }
    else if (st.k === 'close') body(head + '<p>' + esc(st.x) + '</p><button type="button" class="cc-btn" style="text-align:center" onclick="ctCalmLid()">📦 Close the box</button>' + nav(last));
    else if (st.k === 'breath') breath(st, head, last);
    else if (st.k === 'timer') timer(st, head, last);
  }
  window.ctCalmLid = function(){ S.dump = ''; const t = document.getElementById('ccDump'); if (t) t.value = ''; if (typeof toast === 'function') toast('📦 The lid is on. It will keep until tomorrow.', 2600); };
  window.ctCalmNext = function(){ S.step++; runStep(); };
  window.ctCalmBack = function(){ if (S.step > 0) { S.step--; runStep(); } else { stopTimer(); checkIn(); } };

  function breath(st, head, last){
    body(head + '<p>' + esc(st.x) + '</p><div class="cc-circle" id="ccCircle" role="timer" aria-live="polite">Ready</div><p class="cc-sub" id="ccRound" style="text-align:center"></p>' + nav(last));
    const c = document.getElementById('ccCircle'), r = document.getElementById('ccRound'), id = ++S.rid, reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let cycle = 0, phase = 'in', left = st.inS, started = false;
    function paint(){
      if (id !== S.rid || !c) return;
      c.textContent = (phase === 'in' ? 'Breathe in' : 'Breathe out') + ' · ' + left;
      if (!reduce) c.style.transitionDuration = (phase === 'in' ? st.inS : st.outS) + 's';
      c.style.transform = phase === 'in' ? 'scale(1.28)' : 'scale(.82)';
      r.textContent = 'Round ' + (cycle + 1) + ' of ' + st.cycles;
    }
    setTimeout(function(){ if (id === S.rid) { started = true; paint(); } }, 400);
    S.timer = setInterval(function(){
      if (!started || id !== S.rid) return;
      left--;
      if (left <= 0) {
        if (phase === 'in') { phase = 'out'; left = st.outS; }
        else { cycle++; if (cycle >= st.cycles) { clearInterval(S.timer); S.timer = null; c.textContent = 'Well done. Notice how you feel.'; c.style.transform = 'scale(1)'; r.textContent = ''; return; } phase = 'in'; left = st.inS; }
      }
      paint();
    }, 1000);
  }
  function timer(st, head, last){
    const tiny = st.useTiny && S.tiny ? '<p><b>' + esc(S.tiny) + '</b></p>' : '';
    body(head + '<p>' + esc(st.x) + '</p>' + tiny + '<div class="cc-clock" id="ccClock" role="timer">' + clock(st.secs) + '</div><button type="button" class="cc-btn" style="text-align:center" id="ccGo">▶ Start the timer</button>' + nav(last));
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

  function finish(){
    stopTimer();
    body('<h2>How calm are you now?</h2><p class="cc-sub">Same scale as before. Any number is fine.</p>' + scale('calm after', S.after, 'ctCalmAfter') + '<button type="button" class="cc-btn go" onclick="ctCalmSave()">Done</button>');
  }
  window.ctCalmAfter = function(n){ S.after = n; finish(); };
  window.ctCalmSave = function(){
    const log = loadLog(); log.push({ t: Date.now(), s: S.state, b: S.before, a: S.after }); saveLog(log);
    S.dump = ''; S.tiny = '';
    const d = S.after - S.before, msg = d > 0 ? 'A bit steadier than when you started.' : d === 0 ? 'The number did not move, and that is okay. You still took a pause.' : 'Still tough right now. That is okay: a reset is not a cure. Be kind to yourself, and if it stays heavy, talk to someone you trust or a professional.';
    body('<h2>' + esc(msg) + '</h2><p>' + esc(LINES[Math.floor(Math.random() * LINES.length)]) + '</p>' + weekHtml() +
      '<button type="button" class="cc-btn" onclick="ctCalmOpen()">Another round</button><button type="button" class="cc-btn go" onclick="ctCalmClose()">Back to the game</button>');
  };

  // ---- the doorway: a button in the quick-settings bar (every screen) and in Settings ----
  function mount(){
    const bar = document.querySelector('.ct-bottom-settings');
    if (bar && !document.getElementById('ctCalmBtn')) { const b = document.createElement('button'); b.id = 'ctCalmBtn'; b.className = 'ct-settings-shortcut'; b.type = 'button'; b.textContent = '🕯️ Calm'; b.onclick = window.ctCalmOpen; bar.appendChild(b); }
  }
  const oldSettings = window.showSettings;
  if (typeof oldSettings === 'function') window.showSettings = function(){
    const r = oldSettings.apply(this, arguments);
    try {
      const diff = document.getElementById('landingDifficultyEdit');
      if (diff && !document.getElementById('ctCalmSettingsBtn')) {
        const b = document.createElement('button'); b.id = 'ctCalmSettingsBtn'; b.type = 'button'; b.className = 'btn btn-small'; b.style.justifySelf = 'start'; b.textContent = '🕯️ Open Calm Corner';
        b.onclick = function(){ if (typeof closeModal === 'function') closeModal(); setTimeout(window.ctCalmOpen, 150); };
        const diffLabel = diff.previousElementSibling; diff.parentNode.insertBefore(b, diffLabel || diff);
      }
    } catch (e) {}
    return r;
  };
  document.addEventListener('DOMContentLoaded', mount); mount(); setInterval(mount, 2500);

  window.ctCalm = { STATES: STATES, ROUTINES: ROUTINES, weekSummary: weekSummary, loadLog: loadLog, KEY: KEY };
})();
