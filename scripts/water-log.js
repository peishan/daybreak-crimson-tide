(function(){
  // -------------------------------------------------------------------
  // WATER LOG: an optional tally of the water you drink, real water, in millilitres, on the Captain's Log screen. Off until you turn it on in Settings.
  // Millilitres, not glasses, so the tally does not change when the glass does (a mug at work, a bottle at home). The default goal is 2000 ml: the common
  // rule of thumb of 6 to 8 glasses a day is about 1.5 to 2 litres (250 ml a glass). A rule of thumb, not medical advice; needs vary with body, weather and activity.
  // It pairs with the timed water reminder (scripts/timed-reminders.js) but works on its own. It has no effect on the game: no rewards, no penalties.
  // Per-device preference and tally (localStorage 'ct_water_log'), deliberately not part of the save, so it is never in an export or a Gist backup.
  //   on: true or false     goal: ml a day, 500 to 5000     days: { 'Y-M-D': ml }, the last 30 days kept     last: the latest addition, for Undo
  // Tune: DEFAULTS, AMOUNTS, KEEP_DAYS.
  // -------------------------------------------------------------------
  const KEY = 'ct_water_log';
  const DEFAULTS = { on: false, goal: 2000 };
  const AMOUNTS = [150, 250, 330, 500];            // quick-add buttons, ml: a small cup, a glass, a can, a bottle
  const KEEP_DAYS = 30, MAX_ML = 10000;

  function load(){
    let p = null; try { p = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    const o = Object.assign({}, DEFAULTS, p && typeof p === 'object' ? p : {});
    o.on = o.on === true; o.goal = Math.max(500, Math.min(5000, Math.round(Number(o.goal)) || DEFAULTS.goal));
    if (!o.days || typeof o.days !== 'object') o.days = {};
    return o;
  }
  function save(o){
    const keys = Object.keys(o.days).sort(function(a, b){ return keyTime(a) - keyTime(b); });
    while (keys.length > KEEP_DAYS) delete o.days[keys.shift()];
    try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
  }
  function dayKey(d){ return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function keyTime(k){ const p = String(k).split('-').map(Number); return new Date(p[0], (p[1] || 1) - 1, p[2] || 1).getTime(); }
  function count(o, d){ return Math.max(0, Math.min(MAX_ML, Math.round(Number(o.days[dayKey(d || new Date())])) || 0)); }
  function fmt(ml){ return ml >= 1000 ? (Math.round(ml / 10) / 100) + ' L' : ml + ' ml'; }

  // add millilitres for today (a whole number from 1 to 5000); returns today's total, or -1 when the log is off or the amount is not usable
  function add(ml, now){
    const o = load(); if (!o.on) return -1;
    ml = Math.round(Number(ml)); if (!isFinite(ml) || ml < 1 || ml > 5000) return -1;
    now = now || new Date();
    const k = dayKey(now), before = count(o, now), after = Math.min(MAX_ML, before + ml);
    o.days[k] = after; o.last = { key: k, ml: after - before };
    save(o);
    if (before < o.goal && after >= o.goal && typeof window.toast === 'function') window.toast('💧 Goal reached: ' + fmt(after) + ' today.', 3800);
    render();
    return after;
  }
  // take the latest addition back off (only today's); returns today's total, or -1 when there is nothing to undo
  function undo(now){
    const o = load(); if (!o.on) return -1;
    now = now || new Date(); const k = dayKey(now);
    if (!o.last || o.last.key !== k || !(o.last.ml > 0)) return -1;
    const after = Math.max(0, count(o, now) - o.last.ml);
    if (after) o.days[k] = after; else delete o.days[k];
    delete o.last; save(o); render(); return after;
  }
  function setOn(on){ const o = load(); o.on = !!on; save(o); render(); return o; }
  function setGoal(g){ const o = load(); o.goal = Math.max(500, Math.min(5000, Math.round(Number(g)) || DEFAULTS.goal)); save(o); render(); return o; }

  // ---- the panel on the Log screen ----
  function render(){
    const screen = document.getElementById('logScreen'); if (!screen) return;
    let panel = document.getElementById('ctWaterLogPanel');
    const o = load();
    if (!o.on) { if (panel) panel.remove(); return; }
    if (!panel) {
      panel = document.createElement('div'); panel.id = 'ctWaterLogPanel'; panel.className = 'panel';
      const anchor = document.getElementById('eventLog'); const host = anchor && anchor.closest('.panel');
      if (host && host.parentNode) host.parentNode.insertBefore(panel, host); else screen.querySelector('.game-container').appendChild(panel);
    }
    const now = new Date(), today = count(o, now), pct = Math.min(100, Math.round(today / o.goal * 100));
    let week = '';
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i), c = count(o, d), ok = c >= o.goal;
      week += '<div style="text-align:center;font-size:.72rem;min-width:44px;" title="' + c + ' ml"><div style="opacity:.75;">' + ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][d.getDay()] + '</div><div style="font-size:1rem;' + (ok ? 'color:var(--gold);' : '') + '">' + (ok ? '💧' : '·') + '</div><div>' + c + '</div></div>';
    }
    const btn = 'class="btn btn-small" type="button"';
    const quick = AMOUNTS.map(function(a){ return '<button ' + btn + ' data-ml="' + a + '">+ ' + a + ' ml</button>'; }).join('');
    const canUndo = !!(o.last && o.last.key === dayKey(now) && o.last.ml > 0);
    panel.innerHTML = '<div class="panel-title">💧 Water Log</div>' +
      '<div style="text-align:center;font-size:1.3rem;margin:6px 0;" id="ctWaterCount" aria-live="polite">' + today + ' of ' + o.goal + ' ml today</div>' +
      '<div style="height:10px;border-radius:6px;background:rgba(0,0,0,.35);overflow:hidden;margin:4px 0 10px;" role="progressbar" aria-valuemin="0" aria-valuemax="' + o.goal + '" aria-valuenow="' + Math.min(today, o.goal) + '"><div style="height:100%;width:' + pct + '%;background:var(--gold);"></div></div>' +
      '<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">' + quick + '</div>' +
      '<div style="display:flex;gap:8px;justify-content:center;align-items:center;flex-wrap:wrap;margin-top:8px;"><input id="ctWaterCustom" type="number" min="1" max="5000" step="10" inputmode="numeric" placeholder="ml" aria-label="Millilitres to add" style="width:90px;padding:6px;border:1px solid var(--sand);border-radius:6px;background:rgba(0,0,0,.35);color:var(--parchment);"><button ' + btn + ' id="ctWaterAdd">Add</button><button ' + btn + ' id="ctWaterUndo"' + (canUndo ? '' : ' disabled') + '>↶ Undo last</button></div>' +
      '<div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-top:12px;">' + week + '</div>' +
      '<div style="font-size:.74rem;opacity:.8;line-height:1.4;margin-top:10px;text-align:center;">Millilitres, so it stays the same whichever glass or bottle you use. The usual rule of thumb of 6 to 8 glasses a day is about 1.5 to 2 litres; needs differ from person to person. It does nothing in the game and stays on this device. Turn it off, change the goal or set reminders in Settings.</div>';
    panel.querySelectorAll('[data-ml]').forEach(function(b){ b.onclick = function(){ add(Number(b.getAttribute('data-ml'))); }; });
    panel.querySelector('#ctWaterAdd').onclick = function(){
      const inp = panel.querySelector('#ctWaterCustom'), v = Number(inp.value);
      if (!(v >= 1 && v <= 5000)) { if (typeof window.toast === 'function') window.toast('Enter an amount from 1 to 5000 ml.', 3000); return; }
      add(v);
    };
    panel.querySelector('#ctWaterUndo').onclick = function(){ undo(); };
  }

  const oldRenderLog = window.renderLog;
  if (typeof oldRenderLog === 'function') {
    window.renderLog = function(){ const r = oldRenderLog.apply(this, arguments); try { render(); } catch (e) {} return r; };
  }

  // ---- settings ----
  const oldSettings = window.showSettings;
  if (typeof oldSettings === 'function') {
    window.showSettings = function(){
      const r = oldSettings.apply(this, arguments);
      try {
        const diff = document.getElementById('landingDifficultyEdit');
        if (diff && !document.getElementById('ctWaterLogRow')) {
          const o = load();
          const wrap = document.createElement('div'); wrap.id = 'ctWaterLogRow'; wrap.style.cssText = 'display:grid;gap:7px;min-width:0;';
          const sel = 'padding:6px;border:1px solid var(--sand);border-radius:6px;background:rgba(0,0,0,.35);color:var(--parchment);';
          let goals = ''; for (let g = 1000; g <= 4000; g += 250) goals += '<option value="' + g + '"' + (g === o.goal ? ' selected' : '') + '>' + g + ' ml</option>';
          if (goals.indexOf('value="' + o.goal + '"') < 0) goals += '<option value="' + o.goal + '" selected>' + o.goal + ' ml</option>';
          wrap.innerHTML = '<label style="font-size:.8rem;color:var(--gold);">Water log</label>' +
            '<label style="display:flex;align-items:center;gap:9px;font-size:.85rem;cursor:pointer;"><input id="ctWaterOn" type="checkbox"' + (o.on ? ' checked' : '') + '> 💧 Keep a water log (in ml) on the Log screen</label>' +
            '<div style="font-size:.85rem;">Daily goal: <select id="ctWaterGoal" aria-label="Millilitres of water a day" style="' + sel + '">' + goals + '</select></div>' +
            '<div style="font-size:.74rem;opacity:.8;line-height:1.4;">Off by default. Goal 2000 ml is the top of the usual 6 to 8 glasses a day (about 1.5 to 2 litres); pick what suits you. A tally you add to yourself, kept only on this device and never in your save or backups. Turning it off hides the panel and keeps your past days.</div>';
          wrap.addEventListener('change', function(){ setOn(wrap.querySelector('#ctWaterOn').checked); setGoal(wrap.querySelector('#ctWaterGoal').value); });
          const timed = document.getElementById('ctTimedRemRow');
          const before = timed ? timed.nextSibling : (diff.previousElementSibling || diff);
          diff.parentNode.insertBefore(wrap, before);
        }
      } catch (e) {}
      return r;
    };
  }

  window.ctWaterLog = { prefs: load, add: add, undo: undo, setOn: setOn, setGoal: setGoal, count: function(d){ return count(load(), d); }, render: render, DEFAULTS: DEFAULTS };
})();
