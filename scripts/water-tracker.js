(function(){
  // -------------------------------------------------------------------
  // WATER TRACKER: log the water you drink, in millilitres. Millilitres, not glasses, so the tally does not change when the glass does (a mug at
  // work, a bottle at home).
  //   * Quick +150 / +250 / +330 / +500 ml buttons, your own amount, and Undo for the last addition. Today's total, a progress bar and the last seven days.
  //   * The goal starts at 2000 ml: the usual rule of thumb of 6 to 8 glasses a day is about 1.5 to 2 litres (250 ml a glass). It is a rule of thumb,
  //     not medical advice; needs vary with body, weather and activity. Change it with the steppers (500 to 5000 ml, 250 at a time).
  //   * It can be turned off in Settings ("Water tracker"): the panels then disappear from the Tavern and the quest drawer and the reminder drops the
  //     tally. Turning it off keeps your past days. On by default, as it always was.
  //   * It is a health habit, not a game system: no rewards, and it is kept on this device only (localStorage 'ct_water_log'), not in the save. An older
  //     tally in glasses is converted once, using the glass size it was set to.
  //   * Shown in the Tavern (under Captain's Rewards) and in the quest tracker drawer. The water reminder in scripts/timed-reminders.js adds today's tally.
  // -------------------------------------------------------------------
  const KEY = 'ct_water_log', KEEP_DAYS = 30, MAX_ML = 10000, AMOUNTS = [150, 250, 330, 500], GOAL_MIN = 500, GOAL_MAX = 5000, GOAL_STEP = 250;
  function today(){ return typeof realDateKey === 'function' ? realDateKey() : new Date().toISOString().slice(0, 10); }
  function num(v, lo, hi, d){ v = Number(v); return isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d; }
  function load(){
    let o = null; try { o = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    o = (o && typeof o === 'object') ? o : {};
    const days = (o.days && typeof o.days === 'object') ? o.days : {};
    if (o.v !== 2) {
      // the old tally counted glasses (goal 4 to 12, glass size 150 to 500 ml): convert it to millilitres once
      const glass = num(o.ml, 150, 500, 250), goalGlasses = num(o.goal, 4, 12, 8), conv = {};
      Object.keys(days).forEach(function(k){ const g = num(days[k], 0, 99, 0); if (g) conv[k] = Math.min(MAX_ML, g * glass); });
      o = { v: 2, on: true, goal: goalGlasses * glass, days: conv };
    }
    o.on = o.on !== false;
    o.goal = Math.round(num(o.goal, GOAL_MIN, GOAL_MAX, 2000) / 50) * 50;
    Object.keys(o.days).forEach(function(k){ o.days[k] = num(o.days[k], 0, MAX_ML, 0); });
    return o;
  }
  function save(o){
    const keys = Object.keys(o.days).sort(); while (keys.length > KEEP_DAYS) delete o.days[keys.shift()];
    try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
  }
  function count(o, k){ return num(o.days[k || today()], 0, MAX_ML, 0); }
  window.ctWaterState = function(){ const o = load(); return { on: o.on, goal: o.goal, ml: count(o), days: o.days }; };
  window.ctWaterLine = function(){ const o = load(); return o.on ? count(o) + ' of ' + o.goal + ' ml so far today.' : ''; };

  function dayKeyBack(n){ const d = new Date(); d.setDate(d.getDate() - n); return typeof realDateKey === 'function' ? realDateKey(d) : d.toISOString().slice(0, 10); }
  function style(){
    if (document.getElementById('ctWaterCss')) return;
    const st = document.createElement('style'); st.id = 'ctWaterCss';
    st.textContent = '.ctw-bar{height:10px;border-radius:6px;background:rgba(0,0,0,.35);overflow:hidden;margin:6px 0 8px}.ctw-bar i{display:block;height:100%;background:#4fb3ff;border-radius:6px;transition:width .35s ease}'
      + '.ctw-bar.met i{background:#7bd28f}'
      + '.ctw-q{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.ctw-q button{padding:6px 10px}'
      + '.ctw-c{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0}.ctw-c input{width:84px;padding:6px;border:1px solid var(--sand,#c4a35a);border-radius:6px;background:rgba(0,0,0,.35);color:inherit}'
      + '.ctw-hist{display:flex;gap:5px;align-items:flex-end;height:34px;margin-top:4px}'
      + '.ctw-hist div{flex:1;min-width:0;text-align:center;font-size:.58rem;opacity:.8}.ctw-hist i{display:block;font-style:normal;background:rgba(79,179,255,.75);border-radius:3px 3px 0 0;min-height:2px}'
      + '.ctw-hist .met i{background:#7bd28f}'
      + '.ctw-st{display:inline-flex;align-items:center;gap:4px;font-size:.74rem;opacity:.9;margin-right:10px}.ctw-st button{padding:0 7px;font-size:.8rem}'
      + '@media (prefers-reduced-motion:reduce){.ctw-bar i{transition:none}}';
    document.head.appendChild(st);
  }
  function fmt(ml){ return ml >= 1000 ? (Math.round(ml / 10) / 100) + ' L' : ml + ' ml'; }
  window.ctWaterPanelHTML = function(){
    style();
    const o = load(), n = count(o), met = n >= o.goal, pct = Math.min(100, Math.round(100 * n / o.goal));
    let hist = '';
    for (let b = 6; b >= 0; b--) {
      const k = dayKeyBack(b), c = count(o, k), h = Math.min(30, Math.round(30 * c / Math.max(o.goal, 1)));
      hist += '<div class="' + (c >= o.goal ? 'met' : '') + '" title="' + k + ': ' + c + ' ml"><i style="height:' + h + 'px"></i>' + (c >= 1000 ? (Math.round(c / 100) / 10) : c ? c : 0) + (c >= 1000 ? 'L' : '') + '</div>';
    }
    const canUndo = !!(o.last && o.last.key === today() && o.last.ml > 0);
    return '<div style="font-size:.82rem;line-height:1.5;"><strong>💧 ' + n + ' of ' + o.goal + ' ml</strong> <span style="opacity:.75;">' + (met ? '· goal reached ✓' : '') + '</span></div>'
      + '<div class="ctw-bar' + (met ? ' met' : '') + '" role="progressbar" aria-valuemin="0" aria-valuemax="' + o.goal + '" aria-valuenow="' + Math.min(n, o.goal) + '"><i style="width:' + pct + '%"></i></div>'
      + '<div class="ctw-q">' + AMOUNTS.map(function(a){ return '<button class="btn btn-small" onclick="ctWaterAdd(' + a + ')">+ ' + a + ' ml</button>'; }).join('') + '</div>'
      + '<div class="ctw-c"><input type="number" class="ctw-in" min="1" max="5000" step="10" inputmode="numeric" placeholder="ml" aria-label="Millilitres to add"><button class="btn btn-small" onclick="ctWaterAddCustom(this)">Add</button><button class="btn btn-small" onclick="ctWaterUndo()"' + (canUndo ? '' : ' disabled') + '>↶ Undo last</button></div>'
      + '<div><span class="ctw-st">Goal <button class="btn btn-small" aria-label="Lower the goal" onclick="ctWaterSetting(\'goal\',-' + GOAL_STEP + ')">−</button><b>' + o.goal + ' ml</b><button class="btn btn-small" aria-label="Raise the goal" onclick="ctWaterSetting(\'goal\',' + GOAL_STEP + ')">+</button></span></div>'
      + '<div style="font-size:.66rem;opacity:.65;margin-top:6px;">Last 7 days (green = goal met)</div><div class="ctw-hist">' + hist + '</div>'
      + '<div style="font-size:.66rem;opacity:.55;margin-top:4px;">In millilitres, so it stays the same whichever glass or bottle you use. The usual 6 to 8 glasses a day is about 1.5 to 2 litres; needs differ. Kept on this device only. Turn it off in Settings.</div>';
  };
  function wrap(){ if (!load().on) return ''; return '<div class="panel ct-water-mount" style="margin-top:10px;"><div class="panel-title">💧 Water</div><div class="ct-water-body">' + window.ctWaterPanelHTML() + '</div></div>'; }
  window.ctWaterWrapHTML = wrap;
  function refresh(){
    document.querySelectorAll('.ct-water-body').forEach(function(el){ el.innerHTML = window.ctWaterPanelHTML(); });
    try { if (typeof window.renderQuestTrackerWidget === 'function') window.renderQuestTrackerWidget(); } catch (e) {}
  }
  window.ctWaterRefresh = refresh;
  // add millilitres for today (1 to 5000); returns today's total, or -1 when the tracker is off or the amount is not usable
  window.ctWaterAdd = function(ml){
    const o = load(); if (!o.on) return -1;
    ml = Math.round(Number(ml)); if (!isFinite(ml) || ml < 1 || ml > 5000) return -1;
    const k = today(), before = count(o), after = Math.min(MAX_ML, before + ml);
    o.days[k] = after; o.last = { key: k, ml: after - before }; save(o); refresh();
    if (before < o.goal && after >= o.goal && typeof toast === 'function') toast('💧 Goal reached: ' + fmt(after) + ' today.', 2800);
    return after;
  };
  window.ctWaterAddCustom = function(btn){
    const box = btn && btn.parentNode && btn.parentNode.querySelector('.ctw-in'), v = Number(box && box.value);
    if (!(v >= 1 && v <= 5000)) { if (typeof toast === 'function') toast('Enter an amount from 1 to 5000 ml.', 2600); return -1; }
    return window.ctWaterAdd(v);
  };
  // take the latest addition back off (today's only); returns today's total, or -1 when there is nothing to undo
  window.ctWaterUndo = function(){
    const o = load(); if (!o.on || !o.last || o.last.key !== today() || !(o.last.ml > 0)) return -1;
    const k = today(), after = Math.max(0, count(o) - o.last.ml);
    if (after) o.days[k] = after; else delete o.days[k];
    delete o.last; save(o); refresh(); return after;
  };
  window.ctWaterSetting = function(what, d){
    const o = load();
    if (what === 'goal') o.goal = num(o.goal + d, GOAL_MIN, GOAL_MAX, 2000);
    save(o); refresh();
  };
  // on or off (Settings); off hides the panels and keeps the past days
  window.ctWaterSetOn = function(on){
    const o = load(); o.on = !!on; save(o);
    const t = document.getElementById('ctWaterTavern'); if (t && !o.on) t.remove();
    try { if (o.on && document.getElementById('tavernScreen') && document.getElementById('tavernScreen').classList.contains('active') && typeof renderTavern === 'function') renderTavern(); } catch (e) {}
    refresh(); return o.on;
  };

  // Settings: a switch for the tracker
  const oldSettings = window.showSettings;
  if (typeof oldSettings === 'function') {
    window.showSettings = function(){
      const r = oldSettings.apply(this, arguments);
      try {
        const diff = document.getElementById('landingDifficultyEdit');
        if (diff && !document.getElementById('ctWaterSettingRow')) {
          const wrapRow = document.createElement('div'); wrapRow.id = 'ctWaterSettingRow'; wrapRow.style.cssText = 'display:grid;gap:7px;min-width:0;';
          wrapRow.innerHTML = '<label style="font-size:.8rem;color:var(--gold);">Water tracker</label>' +
            '<label style="display:flex;align-items:center;gap:9px;font-size:.85rem;cursor:pointer;"><input id="ctWaterOn" type="checkbox"' + (load().on ? ' checked' : '') + '> 💧 Show the water tracker (in ml) in the Tavern and the quest drawer</label>' +
            '<div style="font-size:.74rem;opacity:.8;line-height:1.4;">Kept only on this device, never in your save or backups. Turning it off hides it and keeps your past days. The goal is set in the tracker itself.</div>';
          wrapRow.addEventListener('change', function(){ window.ctWaterSetOn(wrapRow.querySelector('#ctWaterOn').checked); });
          const timed = document.getElementById('ctTimedRemRow');
          diff.parentNode.insertBefore(wrapRow, timed || diff.previousElementSibling || diff);
        }
      } catch (e) {}
      return r;
    };
  }

  // the Tavern: a panel under Captain's Rewards
  const oldTavern = window.renderTavern;
  if (typeof oldTavern === 'function') window.renderTavern = function(){
    const r = oldTavern.apply(this, arguments);
    try {
      const login = document.getElementById('loginRewards');
      const host = login && login.closest('.panel');
      if (host && load().on && !document.getElementById('ctWaterTavern')) {
        host.insertAdjacentHTML('afterend', '<div id="ctWaterTavern">' + wrap().replace(' style="margin-top:10px;"', '') + '</div>');
      }
      refresh();
    } catch (e) {}
    return r;
  };
})();
