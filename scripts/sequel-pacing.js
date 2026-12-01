(function(){
  // -------------------------------------------------------------------
  // SEQUEL PACING: A CHAPTER ALLOWANCE PER SAIL, AND A CAP PER REAL DAY.
  //
  // A save that came through the main story is far past every level gate, so on top of Renown (scripts/sequel-renown.js, spread across each arc) the
  // sequel only lets you read CHAPTERS_PER_DAY story chapters per game day. Game days pass when you sail, so that allowance renews on the next voyage.
  // Sailing alone could therefore be repeated to keep reading, so there is also CHAPTERS_PER_REAL_DAY: the most story chapters you can read in one
  // real (calendar) day, however many times you sail. Each sail still allows CHAPTERS_PER_DAY of them. Counting starts with this build, so nothing
  // already read is affected. Side chapters do not use the allowance. State: game.chPace = { day, n, real: { key, n } }.
  // Tune: CHAPTERS_PER_DAY, CHAPTERS_PER_REAL_DAY.
  // -------------------------------------------------------------------
  const CHAPTERS_PER_DAY = 3;
  const CHAPTERS_PER_REAL_DAY = 10;
  function realKey(){ const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function sequel(){ return !!(typeof game !== 'undefined' && game && game.arc42Complete); }
  function pace(){
    const p = game.chPace = game.chPace || { day: game.day, n: 0 };
    if (p.day !== game.day) { p.day = game.day; p.n = 0; }
    const k = realKey();
    if (!p.real || p.real.key !== k) p.real = { key: k, n: 0 };     // a new real day: the daily cap starts over
    return p;
  }
  function realHold(){ return sequel() && pace().real.n >= CHAPTERS_PER_REAL_DAY; }
  window.pacingRealHold = realHold;                                  // true when only a new real day will open the next chapter
  window.chaptersLeftToday = function(){ return sequel() ? Math.max(0, Math.min(CHAPTERS_PER_DAY - pace().n, CHAPTERS_PER_REAL_DAY - pace().real.n)) : CHAPTERS_PER_DAY; };
  window.pacingHold = function(){ return sequel() && (pace().n >= CHAPTERS_PER_DAY || realHold()); };
  window.pacingLine = function(){
    const p = pace();
    if (realHold()) return 'You have read ' + p.real.n + ' of ' + CHAPTERS_PER_REAL_DAY + ' chapters today.';
    return 'You have read ' + p.n + ' of ' + CHAPTERS_PER_DAY + ' chapters for game day ' + game.day + ' (' + p.real.n + ' of ' + CHAPTERS_PER_REAL_DAY + ' today).';
  };
  window.pacingNoticeHtml = function(){
    if (realHold()) {
      return '<div class="story-chapter locked"><div class="story-chapter-title">🌙 That is enough story for today</div><div class="story-chapter-sub">' + window.pacingLine() +
        ' The next chapter opens tomorrow. Sailing does not change that, but there is plenty to do meanwhile: dailies, raids, trading and the Reach.</div></div>';
    }
    return '<div class="story-chapter locked"><div class="story-chapter-title">🌙 That is enough story for this voyage</div><div class="story-chapter-sub">' + window.pacingLine() +
      ' The crew needs a day before the next chapter. A new game day begins when you set sail, so the voyage to your next port is the break.<br>' +
      '<button class="btn btn-small btn-magic" style="margin-top:6px;" onclick="goScreen(\'navigate\')">⛵ Set Sail</button></div></div>';
  };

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
          if (typeof window.notify === 'function') {
            if (p.real.n >= CHAPTERS_PER_REAL_DAY) window.notify({ icon: '🌙', title: 'That is enough story for today', text: 'You have read ' + CHAPTERS_PER_REAL_DAY + ' chapters today. The next one opens tomorrow.', kind: 'info', duration: 6000 });
            else if (p.n >= CHAPTERS_PER_DAY) window.notify({ icon: '🌙', title: 'That is enough story for this voyage', text: 'The next chapter opens on a new game day. Set sail to pass the time.', kind: 'info', duration: 6000 });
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
