(function(){
  // -------------------------------------------------------------------
  // WATER TRACKER: tap a glass to log it. A row of glasses for today (the goal, 8 by default), a running total in litres, and the last seven days.
  //   * Tap an empty glass to fill up to it; tap the last full glass to take one back. A new day starts empty.
  //   * Goal (4 to 12 glasses) and glass size (150 to 500 ml) are set with the small steppers under the row.
  //   * It is a health habit, not a game system: no rewards, and it is kept on this device only (localStorage 'ct_water_log'), not in the save.
  //   * Shown in the Tavern (under Captain's Rewards) and in the quest tracker drawer, so it is a tap away from any screen. The water reminder in
  //     scripts/timed-reminders.js adds today's count to its message.
  // -------------------------------------------------------------------
  const KEY = 'ct_water_log', KEEP_DAYS = 30;
  function today(){ return typeof realDateKey === 'function' ? realDateKey() : new Date().toISOString().slice(0, 10); }
  function num(v, lo, hi, d){ v = Number(v); return isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d; }
  function load(){
    let o = null; try { o = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    o = (o && typeof o === 'object') ? o : {};
    o.goal = num(o.goal, 4, 12, 8); o.ml = num(o.ml, 150, 500, 250); o.days = (o.days && typeof o.days === 'object') ? o.days : {};
    return o;
  }
  function save(o){
    const keys = Object.keys(o.days).sort(); while (keys.length > KEEP_DAYS) delete o.days[keys.shift()];
    try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
  }
  function count(o, k){ return num(o.days[k || today()], 0, 99, 0); }
  window.ctWaterState = function(){ const o = load(); return { goal: o.goal, ml: o.ml, glasses: count(o), days: o.days }; };
  window.ctWaterLine = function(){ const o = load(); return count(o) + ' of ' + o.goal + ' glasses so far today.'; };

  function dayKeyBack(n){ const d = new Date(); d.setDate(d.getDate() - n); return typeof realDateKey === 'function' ? realDateKey(d) : d.toISOString().slice(0, 10); }
  const GLASS = '<svg viewBox="0 0 24 30" width="30" height="38" aria-hidden="true"><path class="w" d="M5.2 11h13.6l-1 15.7a1.6 1.6 0 0 1-1.6 1.5H7.8a1.6 1.6 0 0 1-1.6-1.5z"/><path class="g" d="M4 3h16l-1.9 23.9A2.4 2.4 0 0 1 15.7 29H8.3a2.4 2.4 0 0 1-2.4-2.1z" fill="none"/></svg>';
  function style(){
    if (document.getElementById('ctWaterCss')) return;
    const st = document.createElement('style'); st.id = 'ctWaterCss';
    st.textContent = '.ctw-row{display:flex;flex-wrap:wrap;gap:4px;margin:6px 0}'
      + '.ctw-g{background:none;border:0;padding:2px 3px;cursor:pointer;border-radius:8px;line-height:0;color:inherit;-webkit-tap-highlight-color:transparent}'
      + '.ctw-g:focus-visible{outline:2px solid var(--gold,#e0b552)}'
      + '.ctw-g .g{stroke:currentColor;stroke-width:1.4;opacity:.55;stroke-linejoin:round}'
      + '.ctw-g .w{fill:#4fb3ff;opacity:0;transform:scaleY(.2);transform-origin:50% 100%;transition:transform .35s ease,opacity .25s ease}'
      + '.ctw-g.on .w{opacity:.92;transform:scaleY(1)}.ctw-g.on .g{opacity:.95}'
      + '.ctw-g:active{transform:scale(.92)}'
      + '.ctw-hist{display:flex;gap:5px;align-items:flex-end;height:34px;margin-top:4px}'
      + '.ctw-hist div{flex:1;min-width:0;text-align:center;font-size:.58rem;opacity:.8}.ctw-hist i{display:block;font-style:normal;background:rgba(79,179,255,.75);border-radius:3px 3px 0 0;min-height:2px}'
      + '.ctw-hist .met i{background:#7bd28f}'
      + '.ctw-st{display:inline-flex;align-items:center;gap:4px;font-size:.74rem;opacity:.9;margin-right:10px}.ctw-st button{padding:0 7px;font-size:.8rem}'
      + '@media (prefers-reduced-motion:reduce){.ctw-g .w{transition:none}}';
    document.head.appendChild(st);
  }
  function litres(ml){ return (Math.round(ml / 100) / 10).toFixed(1).replace(/\.0$/, '') + ' L'; }
  window.ctWaterPanelHTML = function(){
    style();
    const o = load(), n = count(o), met = n >= o.goal;
    let glasses = '';
    for (let i = 0; i < Math.max(o.goal, n); i++) {
      const on = i < n, label = 'Glass ' + (i + 1) + ' of ' + o.goal + (on ? ', full' : ', empty');
      glasses += '<button class="ctw-g' + (on ? ' on' : '') + '" aria-label="' + label + '" aria-pressed="' + on + '" onclick="ctWaterTap(' + i + ')">' + GLASS + '</button>';
    }
    let hist = '';
    for (let b = 6; b >= 0; b--) {
      const k = dayKeyBack(b), c = count(o, k), h = Math.min(30, Math.round(30 * c / Math.max(o.goal, 1)));
      hist += '<div class="' + (c >= o.goal ? 'met' : '') + '" title="' + k + ': ' + c + ' glasses"><i style="height:' + h + 'px"></i>' + c + '</div>';
    }
    return '<div style="font-size:.82rem;line-height:1.5;"><strong>💧 ' + n + ' of ' + o.goal + ' glasses</strong> <span style="opacity:.75;">· ' + litres(n * o.ml) + (met ? ' · goal reached ✓' : '') + '</span></div>'
      + '<div class="ctw-row">' + glasses + '</div>'
      + '<div><span class="ctw-st">Goal <button class="btn btn-small" aria-label="Fewer glasses" onclick="ctWaterSetting(\'goal\',-1)">−</button><b>' + o.goal + '</b><button class="btn btn-small" aria-label="More glasses" onclick="ctWaterSetting(\'goal\',1)">+</button></span>'
      + '<span class="ctw-st">Glass <button class="btn btn-small" aria-label="Smaller glass" onclick="ctWaterSetting(\'ml\',-50)">−</button><b>' + o.ml + ' ml</b><button class="btn btn-small" aria-label="Bigger glass" onclick="ctWaterSetting(\'ml\',50)">+</button></span></div>'
      + '<div style="font-size:.66rem;opacity:.65;margin-top:6px;">Last 7 days (green = goal met)</div><div class="ctw-hist">' + hist + '</div>'
      + '<div style="font-size:.66rem;opacity:.55;margin-top:4px;">Kept on this device only. Tap an empty glass to fill up to it, the last full glass to take one back.</div>';
  };
  function wrap(){ return '<div class="panel ct-water-mount" style="margin-top:10px;"><div class="panel-title">💧 Water</div><div class="ct-water-body">' + window.ctWaterPanelHTML() + '</div></div>'; }
  window.ctWaterWrapHTML = wrap;
  function refresh(){
    document.querySelectorAll('.ct-water-body').forEach(function(el){ el.innerHTML = window.ctWaterPanelHTML(); });
  }
  window.ctWaterRefresh = refresh;
  window.ctWaterTap = function(i){
    const o = load(), n = count(o), k = today();
    let next = n;
    if (i >= n) next = i + 1;                      // an empty glass: fill up to it
    else if (i === n - 1) next = n - 1;            // the last full glass: take one back
    else return;                                   // a glass further back: nothing (avoids a lost count)
    o.days[k] = Math.max(0, next); save(o); refresh();
    if (n < o.goal && next >= o.goal && typeof toast === 'function') toast('💧 Goal reached: ' + next + ' glasses today.', 2800);
  };
  window.ctWaterSetting = function(what, d){
    const o = load();
    if (what === 'goal') o.goal = num(o.goal + d, 4, 12, 8); else if (what === 'ml') o.ml = num(o.ml + d, 150, 500, 250);
    save(o); refresh();
  };

  // the Tavern: a panel under Captain's Rewards
  const oldTavern = window.renderTavern;
  if (typeof oldTavern === 'function') window.renderTavern = function(){
    const r = oldTavern.apply(this, arguments);
    try {
      const login = document.getElementById('loginRewards');
      const host = login && login.closest('.panel');
      if (host && !document.getElementById('ctWaterTavern')) {
        host.insertAdjacentHTML('afterend', '<div id="ctWaterTavern">' + wrap().replace(' style="margin-top:10px;"', '') + '</div>');
      }
      refresh();
    } catch (e) {}
    return r;
  };
})();
