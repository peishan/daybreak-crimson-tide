(function(){
  // -------------------------------------------------------------------
  // SEQUEL PACING: A CHAPTER ALLOWANCE PER SAIL, AND A CAP PER REAL DAY.
  //
  // A save that came through the main story is far past every level gate, so on top of Renown (scripts/sequel-renown.js, spread across each arc) the
  // sequel only lets you read CHAPTERS_PER_DAY story chapters per game day. Game days pass when you sail, so that allowance renews on the next voyage.
  // Sailing alone could therefore be repeated to keep reading, so there is also CHAPTERS_PER_REAL_DAY: the most story chapters you can read in one
  // real (calendar) day, however many times you sail. Each sail still allows CHAPTERS_PER_DAY of them. Counting starts with this build, so nothing
  // already read is affected. Side chapters do not use the allowance. State: game.chPace = { day, n, real: { key, n } }.
  // READING DAYS: from Chapter 200 the real-day cap can be raised for the day to 20 or 30 (see TIERS below), with a small reward for each tier.
  // Tune: CHAPTERS_PER_DAY, CHAPTERS_PER_REAL_DAY, TIERS.
  // -------------------------------------------------------------------
  const CHAPTERS_PER_DAY = 3;
  const CHAPTERS_PER_REAL_DAY = 10;
  // READING DAYS (tiered reading rewards). From Chapter 200 on, a day can be opened as a Free Day or a Long Day, so the daily allowance is not stuck at
  // 10 chapters. You choose the tier for today (it can be raised during the day, never lowered, and it starts again at the next real day), and each tier
  // also pays a small reward the first time you reach its chapter count that day. Rewards are potions and Repair Kits only: no XP, no gold. Level, Renown and
  // trade gates still apply, so a bigger day only lets you get through chapters that were already open. Tune: TIERS (perDay, perSail, reward).
  const UNLOCK_CHAPTER_ID = 200;       // the tiers open once Chapter 199 (id 200) is read, so Chapter 200 is the first read on a tiered day
  const TIERS = [
    null,
    { tier: 1, name: 'Steady day', icon: '🌤️', perDay: 10, perSail: 3, reward: { health_potion: 1, mana_potion: 1 }, blurb: 'The usual: up to 10 chapters, 3 for each voyage.' },
    { tier: 2, name: 'Free day',   icon: '☀️', perDay: 20, perSail: 5, reward: { ship_repair: 2, health_potion: 2, mana_potion: 2 }, blurb: 'Up to 20 chapters, 5 for each voyage.' },
    { tier: 3, name: 'Long day',   icon: '🌅', perDay: 30, perSail: 8, reward: { ship_repair: 3, health_potion: 3, mana_potion: 3 }, blurb: 'Up to 30 chapters, 8 for each voyage.' }
  ];
  const ITEM_NAMES = { ship_repair: 'Repair Kit', health_potion: 'Health Potion', mana_potion: 'Mana Potion' };
  function realKey(){ const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function sequel(){ return !!(typeof game !== 'undefined' && game && game.arc42Complete); }
  function pace(){
    const p = game.chPace = game.chPace || { day: game.day, n: 0 };
    if (p.day !== game.day) { p.day = game.day; p.n = 0; }
    const k = realKey();
    if (!p.real || p.real.key !== k) p.real = { key: k, n: 0 };     // a new real day: the daily cap starts over
    if (!p.real.tier) p.real.tier = 1;
    if (!p.real.claimed) p.real.claimed = {};
    return p;
  }
  function tiersOpen(){ return sequel() && !!(game.comicProgressCrimsonHorizon && game.comicProgressCrimsonHorizon[UNLOCK_CHAPTER_ID]); }
  function tierNow(){ return TIERS[tiersOpen() ? pace().real.tier : 1]; }
  function perDay(){ return tierNow().perDay; }
  function perSail(){ return tierNow().perSail; }
  window.readingTiersOpen = tiersOpen;
  window.readingTier = function(){ return tierNow(); };
  window.READING_TIERS = TIERS;
  window.setReadingTier = function(t){
    t = Number(t);
    if (!tiersOpen() || !TIERS[t] || t < pace().real.tier) return false;
    pace().real.tier = t;
    if (typeof saveGameQuiet === 'function') saveGameQuiet();
    if (typeof window.renderMainGoal === 'function') window.renderMainGoal();
    return true;
  };
  function realHold(){ return sequel() && pace().real.n >= perDay(); }
  window.pacingRealHold = realHold;                                  // true when only a new real day will open the next chapter
  window.chaptersLeftToday = function(){ return sequel() ? Math.max(0, Math.min(perSail() - pace().n, perDay() - pace().real.n)) : CHAPTERS_PER_DAY; };
  window.pacingHold = function(){ return sequel() && (pace().n >= perSail() || realHold()); };
  window.pacingLine = function(){
    const p = pace();
    if (realHold()) return 'You have read ' + p.real.n + ' of ' + perDay() + ' chapters today.';
    return 'You have read ' + p.n + ' of ' + perSail() + ' chapters for game day ' + game.day + ' (' + p.real.n + ' of ' + perDay() + ' today).';
  };
  window.pacingNoticeHtml = function(){
    if (realHold()) {
      return '<div class="story-chapter locked"><div class="story-chapter-title">🌙 That is enough story for today</div><div class="story-chapter-sub">' + window.pacingLine() +
        ' The next chapter opens tomorrow. Sailing does not change that, but there is plenty to do meanwhile: dailies, raids, trading and the Reach.' + dayButton() + '</div></div>';
    }
    return '<div class="story-chapter locked"><div class="story-chapter-title">🌙 That is enough story for this voyage</div><div class="story-chapter-sub">' + window.pacingLine() +
      ' The crew needs a day before the next chapter. A new game day begins when you set sail, so the voyage to your next port is the break.<br>' +
      '<button class="btn btn-small btn-magic" style="margin-top:6px;" onclick="goScreen(\'navigate\')">⛵ Set Sail</button>' + dayButton() + '</div></div>';
  };
  function dayButton(){ return (tiersOpen() && pace().real.tier < 3) ? '<br><button class="btn btn-small" style="margin-top:6px;" onclick="ctReadingDayOpen()">📖 Open a longer reading day</button>' : ''; }

  // ---- level gate, re-based on where you are ----
  // The sequel's own level gates (467 and up) sit far below a save that came through the main story (Level 600+), so they never bite. From the
  // first time this runs, each arc after the one you are on also needs LEVELS_PER_ARC more levels than the one before, counted from your level then
  // (the higher of that and the old gate applies). Story XP alone pays only about 3 levels an arc at these levels, so there is some play between arcs.
  // Like the old gates it hits only at the START of an arc. State: game.chLevelBase = { level, arc }. Tune: LEVELS_PER_ARC.
  const LEVELS_PER_ARC = 6;
  function levelBase(){
    if (game.chLevelBase) return game.chLevelBase;
    const prog = game.comicProgressCrimsonHorizon || {};
    const cur = (window.CRIMSON_HORIZON_CHAPTERS || []).find(function(c){ return !(window.CH_SIDE && window.CH_SIDE[c.id]) && !prog[c.id]; });
    if (!cur || typeof level !== 'function') return null;
    game.chLevelBase = { level: level(), arc: cur.arc };
    return game.chLevelBase;
  }
  const oldArcLevel = window.crimsonHorizonArcLevel;
  if (typeof oldArcLevel === 'function') {
    window.crimsonHorizonArcLevel = function(arc){
      const g = oldArcLevel.apply(this, arguments);
      if (!sequel()) return g;
      const b = levelBase();
      return (b && arc > b.arc) ? Math.max(g, b.level + LEVELS_PER_ARC * (arc - b.arc)) : g;
    };
  }

  // ---- tiered reading rewards ----
  // Reaching a tier's chapter count in a real day pays that tier's reward once that day (the Steady day reward needs 10, a Free day 20, a Long day 30).
  function claimRewards(){
    if (!tiersOpen()) return;
    const r = pace().real;
    for (let t = 1; t <= 3; t++) {
      if (t > r.tier || r.claimed[t] || r.n < TIERS[t].perDay) continue;
      r.claimed[t] = true;
      game.consumables = game.consumables || {};
      const got = [], items = TIERS[t].reward;
      Object.keys(items).forEach(function(k){ game.consumables[k] = (game.consumables[k] || 0) + items[k]; got.push(items[k] + ' ' + ITEM_NAMES[k] + (items[k] > 1 ? 's' : '')); });
      if (typeof window.notify === 'function') window.notify({ icon: TIERS[t].icon, title: 'Reading reward: ' + TIERS[t].name, text: 'You read ' + TIERS[t].perDay + ' chapters today. ' + got.join(', ') + ' added to the hold.', kind: 'info', duration: 7000 });
    }
  }
  window.readingRewardsClaimed = function(){ return Object.assign({}, pace().real.claimed); };

  // ---- the reading-day picker (Log screen panel, and a button when the day's allowance is used) ----
  function pickerHtml(){
    const r = pace().real;
    if (!tiersOpen()) return '<div style="font-size:.84rem;opacity:.85;">Reading days open when you reach Chapter ' + UNLOCK_CHAPTER_ID + '. Until then, the usual allowance applies (' + CHAPTERS_PER_REAL_DAY + ' chapters a day).</div>';
    return '<div style="font-size:.82rem;opacity:.85;margin-bottom:6px;">Today: ' + r.n + ' chapter' + (r.n === 1 ? '' : 's') + ' read. Pick the kind of day you are having. You can raise it during the day, and it starts again tomorrow.</div>' +
      [1, 2, 3].map(function(t){
        const T = TIERS[t], on = r.tier === t, can = t >= r.tier, rew = Object.keys(T.reward).map(function(k){ return T.reward[k] + ' ' + ITEM_NAMES[k] + (T.reward[k] > 1 ? 's' : ''); }).join(', ');
        return '<div style="border:1px solid rgba(255,255,255,.25);border-radius:8px;padding:8px;margin-bottom:6px;' + (on ? 'background:rgba(255,255,255,.1);' : '') + '"><b>' + T.icon + ' ' + T.name + '</b>' + (on ? ' <span style="opacity:.8;">· today</span>' : '') + (r.claimed[t] ? ' <span style="opacity:.8;">· reward taken</span>' : '') +
          '<div style="font-size:.8rem;opacity:.85;">' + T.blurb + ' Reward at ' + T.perDay + ' chapters: ' + rew + '.</div>' +
          (on || !can ? '' : '<button class="btn btn-small btn-magic" style="margin-top:4px;" onclick="ctReadingDayPick(' + t + ')">Open this day</button>') + '</div>';
      }).join('') + '<div style="font-size:.76rem;opacity:.7;">Level, Renown and trade gates still apply, so a longer day only helps while chapters are open.</div>';
  }
  window.ctReadingDayPick = function(t){ if (window.setReadingTier(t)) { window.ctReadingDayRefresh(); if (typeof toast === 'function') toast(TIERS[t].icon + ' ' + TIERS[t].name + ' opened: up to ' + TIERS[t].perDay + ' chapters today.', 3200); } };
  window.ctReadingDayRefresh = function(){
    const o = document.getElementById('ctReadingDay'); if (o) o.querySelector('.rd-body').innerHTML = pickerHtml();
    const p = document.getElementById('ctReadingPanel'); if (p) p.innerHTML = '<div class="panel-title">📖 Reading days</div>' + pickerHtml();
  };
  window.ctReadingDayOpen = function(){
    let o = document.getElementById('ctReadingDay'); if (o) o.remove();
    o = document.createElement('div'); o.id = 'ctReadingDay';
    o.style.cssText = 'position:fixed;inset:0;z-index:99990;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center;padding:16px;';
    o.innerHTML = '<div class="panel" style="max-width:420px;width:100%;max-height:88vh;overflow:auto;"><div class="panel-title">📖 Reading days</div><div class="rd-body"></div><div style="margin-top:8px;text-align:right;"><button class="btn btn-small" onclick="document.getElementById(\'ctReadingDay\').remove()">Close</button></div></div>';
    o.addEventListener('click', function(e){ if (e.target === o) o.remove(); });
    document.body.appendChild(o); o.querySelector('.rd-body').innerHTML = pickerHtml();
  };
  function mountPanel(){
    const anchor = document.getElementById('ctThemePanel') || document.getElementById('ctDifficultyPanel');
    if (!anchor || !sequel()) return;
    let p = document.getElementById('ctReadingPanel');
    if (!p) { p = document.createElement('div'); p.className = 'panel'; p.id = 'ctReadingPanel'; anchor.insertAdjacentElement('beforebegin', p); }
    p.innerHTML = '<div class="panel-title">📖 Reading days</div>' + pickerHtml();
  }
  window.addEventListener('load', function(){ setTimeout(function(){
    const oldGo = window.goScreen;
    if (typeof oldGo === 'function' && !oldGo.__reading) { const g = function(name){ const r = oldGo.apply(this, arguments); if (name === 'log') setTimeout(function(){ try { mountPanel(); } catch (e) {} }, 520); return r; }; g.__reading = true; window.goScreen = g; }
  }, 600); });

  // count a story chapter the moment it is read
  const oldRead = window.markCrimsonHorizonChapterRead;
  if (typeof oldRead === 'function') {
    window.markCrimsonHorizonChapterRead = function(id){
      const prog = function(){ return (game.comicProgressCrimsonHorizon || {})[id]; };
      const wasOpen = sequel() && !prog() && !(window.CH_SIDE && window.CH_SIDE[id]) && window.crimsonHorizonObjectiveState() === ('complete_crimson_horizon_chapter_' + id);
      const r = oldRead.apply(this, arguments);
      try {
        if (wasOpen && prog()) {
          const p = pace(); p.n += 1; p.real.n += 1;
          claimRewards();
          if (typeof window.notify === 'function') {
            if (p.real.n >= perDay()) window.notify({ icon: '🌙', title: 'That is enough story for today', text: 'You have read ' + perDay() + ' chapters today. The next one opens tomorrow.' + (tiersOpen() && p.real.tier < 3 ? ' You can open a longer reading day from the Log screen.' : ''), kind: 'info', duration: 6000 });
            else if (p.n >= perSail()) window.notify({ icon: '🌙', title: 'That is enough story for this voyage', text: 'The next chapter opens on a new game day. Set sail to pass the time.', kind: 'info', duration: 6000 });
          }
          if (typeof saveGameQuiet === 'function') saveGameQuiet();
          if (typeof window.renderMainGoal === 'function') window.renderMainGoal();
        }
      } catch (e) {}
      return r;
    };
  }

  // say why, instead of "follow the current objective", when the chapter is only waiting for tomorrow
  const oldOpen = window.__ctReadCrimsonHorizonChapter;
  if (typeof oldOpen === 'function') {
    window.__ctReadCrimsonHorizonChapter = function(id){
      try {
        if (sequel() && window.crimsonHorizonObjectiveState() === 'crimson_horizon_pacing_hold' && !(game.comicProgressCrimsonHorizon || {})[id] && !(window.CH_SIDE && window.CH_SIDE[id])) {
          const real = realHold(), msg = real ? 'The next chapter opens tomorrow.' : 'The next chapter opens on a new game day. Set sail to pass the time.';
          if (typeof window.notify === 'function') window.notify({ icon: '🌙', title: real ? 'That is enough story for today' : 'That is enough story for this voyage', text: msg, kind: 'info', duration: 5000 });
          else if (typeof toast === 'function') toast('🌙 ' + msg, 4200);
          return;
        }
      } catch (e) {}
      return oldOpen.apply(this, arguments);
    };
  }
})();
